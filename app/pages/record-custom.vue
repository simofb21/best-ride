<!-- app/pages/records-custom.vue -->
<template>
  <div class="custom-records-page">
    <h1>{{ $t("customRecords.title") }}</h1>
    <p class="eyebrow">{{ $t("customRecords.eyebrow") }}</p>

    <p v-if="errorMessage" class="error-banner">{{ t(errorMessage) }}</p>

    <button class="create-btn" @click="openCreateForm">
      <v-icon icon="mdi-plus" size="16" />
      {{ $t("customRecords.newRecord") }}
    </button>

    <div class="custom-records-grid">
      <RecordCard
        v-for="record in customRecords"
        :key="record.id"
        :label="record.label"
        :unit="record.unit"
        :entries="record.entries"
        :deletable="true"
        :editable-label="true"
        @save-entry="(rank, entry) => saveEntry(record.id, rank, entry)"
        @add-entry="() => openAddEntryForm(record.id, record.unit)"
        @delete-entry="(rank) => confirmDeleteEntry(record.id, rank)"
        @delete-record="() => confirmDeleteRecord(record.id)"
        @rename="(newLabel) => renameRecord(record.id, newLabel)"
      />
    </div>

    <!-- Dialog: crea nuovo record custom -->
    <v-dialog v-model="showCreateDialog" max-width="360">
      <v-card>
        <v-card-title>{{ $t("customRecords.newRecord") }}</v-card-title>
        <v-card-text class="dialog-form">
          <label>
            {{ $t("common.name") }}
            <input
              v-model="newRecord.label"
              type="text"
              :placeholder="$t('customRecords.namePlaceholder')"
            />
          </label>

          <label>
            {{ $t("common.type") }}
            <select v-model="newRecord.unitType" @change="onUnitTypeChange">
              <option
                v-for="opt in UNIT_TYPE_OPTIONS"
                :key="opt.value"
                :value="opt.value"
              >
                {{ $t(`unitLabels.${opt.value}`) }}
              </option>
            </select>
          </label>

          <label v-if="newRecord.unitType === 'other'">
            {{ $t("customRecords.customUnit") }}
            <input
              v-model="newRecord.customUnit"
              type="text"
              maxlength="20"
              :placeholder="$t('customRecords.unitPlaceholder')"
            />
          </label>

          <label class="toggle-label">
            <input type="checkbox" v-model="newRecord.lowerIsBetter" />
            {{ $t("customRecords.lowerIsBetter") }}
          </label>
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="showCreateDialog = false">{{ $t("common.cancel") }}</v-btn>
          <v-btn color="primary" @click="submitNewRecord">{{ $t("common.create") }}</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- Dialog: aggiungi nuova performance a un record esistente -->
    <v-dialog v-model="showAddEntryDialog" max-width="360">
      <v-card>
        <v-card-title>{{ $t("customRecords.newPerformance") }}</v-card-title>
        <v-card-text class="dialog-form">
          <label>
            {{ $t("common.value") }}
            <TimeInput
              v-if="isTimeUnit(addingRecordUnit)"
              v-model="newEntry.value"
            />
            <input v-else v-model.number="newEntry.value" type="number" />
          </label>
          <label>
            {{ $t("common.date") }}
            <input v-model="newEntry.date" type="date" />
          </label>
          <label>
            {{ $t("common.descriptionOptional") }}
            <input v-model="newEntry.description" type="text" />
          </label>
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="showAddEntryDialog = false"
            >{{ $t("common.cancel") }}</v-btn
          >
          <v-btn color="primary" @click="submitNewEntry">{{ $t("common.save") }}</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- Dialog: conferma cancellazione entry -->
    <v-dialog v-model="showDeleteEntryDialog" max-width="340">
      <v-card>
        <v-card-title>{{ $t("customRecords.deletePerformance") }}</v-card-title>
        <v-card-text>{{ $t("common.cannotUndo") }}</v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="showDeleteEntryDialog = false"
            >{{ $t("common.cancel") }}</v-btn
          >
          <v-btn color="error" @click="performDeleteEntry">{{ $t("common.delete") }}</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- Dialog: conferma cancellazione intero record -->
    <v-dialog v-model="showDeleteRecordDialog" max-width="340">
      <v-card>
        <v-card-title>{{ $t("records.deleteTitle") }}</v-card-title>
        <v-card-text
          >{{ $t("customRecords.deleteRecordText") }}</v-card-text
        >
        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="showDeleteRecordDialog = false"
            >{{ $t("common.cancel") }}</v-btn
          >
          <v-btn color="error" @click="performDeleteRecord">{{ $t("common.delete") }}</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </div>
</template>

<script setup lang="ts">
import RecordCard from "~/components/records/RecordCard.vue";
import { onMounted } from "vue";

const { t } = useI18n();
const appToast = useAppToast();

useHead(() => ({ title: `${t("customRecords.title")} - Best Ride` }));
definePageMeta({ middleware: "auth" });

interface CustomRecordEntry {
  value: number;
  date: string;
  description?: string | null;
}

interface CustomRecordItem {
  id: number;
  label: string;
  unit: string;
  lowerIsBetter: boolean;
  entries: CustomRecordEntry[];
}

const customRecords = ref<CustomRecordItem[]>([]);
const errorMessage = ref("");

function reportError(error: unknown, fallbackKey: string, toastId: string) {
  errorMessage.value = fallbackKey;
  const fallback = t(errorMessage.value);
  appToast.error(error, fallback, { toastId });
}

function warnRequiredFields(toastId: string) {
  errorMessage.value = "notifications.requiredFields";
  const message = t(errorMessage.value);
  appToast.warning(message, { toastId });
}

async function renameRecord(recordId: number, newLabel: string) {
  const label = newLabel.trim();
  if (!recordId || !label) {
    warnRequiredFields("custom-record-rename-required");
    return;
  }

  errorMessage.value = "";
  try {
    await $fetch(`/api/custom-records/${recordId}/rename`, {
      method: "PATCH",
      body: { label },
    });
    appToast.success(t("notifications.customRecordRenamed"), {
      toastId: "custom-record-renamed",
    });
    await fetchCustomRecords();
  } catch (err: unknown) {
    reportError(
      err,
      "notifications.genericError",
      "custom-record-rename-failed",
    );
  }
}
async function fetchCustomRecords() {
  try {
    customRecords.value = await $fetch<CustomRecordItem[]>(
      "/api/custom-records",
    );
    errorMessage.value = "";
  } catch (err: unknown) {
    reportError(
      err,
      "notifications.loadCustomRecordsFailed",
      "custom-records-load-failed",
    );
  }
}
onMounted(fetchCustomRecords);

// --- Creazione nuovo record custom ---
const showCreateDialog = ref(false);
const newRecord = ref({
  label: "",
  unitType: "time" as string,
  customUnit: "",
  lowerIsBetter: true,
});

function onUnitTypeChange() {
  const typeConfig = UNIT_TYPE_OPTIONS.find(
    (t) => t.value === newRecord.value.unitType,
  );
  newRecord.value.lowerIsBetter = typeConfig?.lowerIsBetterDefault ?? false;
}

function openCreateForm() {
  newRecord.value = {
    label: "",
    unitType: "time",
    customUnit: "",
    lowerIsBetter: true,
  };
  showCreateDialog.value = true;
}

async function submitNewRecord() {
  if (!newRecord.value.label.trim()) {
    warnRequiredFields("custom-record-create-required");
    return;
  }

  if (
    newRecord.value.unitType === "other" &&
    !newRecord.value.customUnit.trim()
  ) {
    errorMessage.value = "notifications.customUnitRequired";
    const message = t(errorMessage.value);
    appToast.warning(message, { toastId: "custom-unit-required" });
    return;
  }

  errorMessage.value = "";
  try {
    await $fetch("/api/custom-records", {
      method: "POST",
      body: {
        ...newRecord.value,
        label: newRecord.value.label.trim(),
        customUnit: newRecord.value.customUnit.trim(),
      },
    });
    showCreateDialog.value = false;
    appToast.success(t("notifications.customRecordCreated"), {
      toastId: "custom-record-created",
    });
    await fetchCustomRecords();
  } catch (err: unknown) {
    reportError(
      err,
      "notifications.genericError",
      "custom-record-create-failed",
    );
  }
}

// --- Salvataggio entry (creazione o modifica), delegato dal componente ---
async function saveEntry(
  recordId: number,
  rank: number,
  entry: CustomRecordEntry,
) {
  if (!recordId || rank < 1 || !entry.date || !Number.isFinite(entry.value)) {
    warnRequiredFields("custom-entry-update-required");
    return;
  }

  errorMessage.value = "";
  try {
    await $fetch(`/api/custom-records/${recordId}`, {
      method: "PATCH",
      body: {
        rank,
        value: entry.value,
        date: entry.date,
        description: entry.description,
      },
    });
    appToast.success(t("notifications.recordUpdated"), {
      toastId: "custom-entry-updated",
    });
    await fetchCustomRecords();
  } catch (err: unknown) {
    reportError(
      err,
      "notifications.genericError",
      "custom-entry-update-failed",
    );
  }
}

// --- Aggiunta nuova performance ---
const showAddEntryDialog = ref(false);
const addingRecordId = ref<number | null>(null);
const addingRecordUnit = ref<string>("");
const newEntry = ref({ value: 0, date: "", description: "" });

function openAddEntryForm(recordId: number, unit: string) {
  addingRecordId.value = recordId;
  addingRecordUnit.value = unit;
  newEntry.value = {
    value: 0,
    date: new Date().toISOString().split("T")[0],
    description: "",
  };
  showAddEntryDialog.value = true;
}

async function submitNewEntry() {
  if (
    !addingRecordId.value ||
    !newEntry.value.date ||
    !Number.isFinite(newEntry.value.value)
  ) {
    warnRequiredFields("custom-entry-create-required");
    return;
  }

  errorMessage.value = "";
  try {
    await $fetch(`/api/custom-records/${addingRecordId.value}`, {
      method: "PATCH",
      body: {
        value: newEntry.value.value,
        date: newEntry.value.date,
        description: newEntry.value.description || null,
      },
    });
    showAddEntryDialog.value = false;
    appToast.success(t("notifications.recordCreated"), {
      toastId: "custom-entry-created",
    });
    await fetchCustomRecords();
  } catch (err: unknown) {
    reportError(
      err,
      "notifications.genericError",
      "custom-entry-create-failed",
    );
  }
}

// --- Cancellazione singola entry ---
const showDeleteEntryDialog = ref(false);
const pendingDeleteEntry = ref<{ recordId: number; rank: number } | null>(null);

function confirmDeleteEntry(recordId: number, rank: number) {
  pendingDeleteEntry.value = { recordId, rank };
  showDeleteEntryDialog.value = true;
}

async function performDeleteEntry() {
  if (!pendingDeleteEntry.value) {
    reportError(
      null,
      "notifications.genericError",
      "custom-entry-delete-missing",
    );
    return;
  }

  errorMessage.value = "";
  try {
    await $fetch(
      `/api/custom-records/${pendingDeleteEntry.value.recordId}/entries/${pendingDeleteEntry.value.rank}`,
      { method: "DELETE" },
    );
    showDeleteEntryDialog.value = false;
    pendingDeleteEntry.value = null;
    appToast.success(t("notifications.recordDeleted"), {
      toastId: "custom-entry-deleted",
    });
    await fetchCustomRecords();
  } catch (err: unknown) {
    reportError(
      err,
      "notifications.genericError",
      "custom-entry-delete-failed",
    );
    showDeleteEntryDialog.value = false;
  }
}

// --- Cancellazione intero record custom ---
const showDeleteRecordDialog = ref(false);
const pendingDeleteRecordId = ref<number | null>(null);

function confirmDeleteRecord(recordId: number) {
  pendingDeleteRecordId.value = recordId;
  showDeleteRecordDialog.value = true;
}

async function performDeleteRecord() {
  if (!pendingDeleteRecordId.value) {
    reportError(
      null,
      "notifications.genericError",
      "custom-record-delete-missing",
    );
    return;
  }

  errorMessage.value = "";
  try {
    await $fetch(`/api/custom-records/${pendingDeleteRecordId.value}`, {
      method: "DELETE",
    });
    showDeleteRecordDialog.value = false;
    pendingDeleteRecordId.value = null;
    appToast.success(t("notifications.customRecordDeleted"), {
      toastId: "custom-record-deleted",
    });
    await fetchCustomRecords();
  } catch (err: unknown) {
    reportError(
      err,
      "notifications.genericError",
      "custom-record-delete-failed",
    );
    showDeleteRecordDialog.value = false;
  }
}
</script>

<style scoped>
.custom-records-page {
  max-width: 1200px;
  margin: 0 auto;
  padding: 32px;
}
.custom-records-page h1 {
  font-size: 1.8rem;
  font-weight: 700;
  color: var(--text);
  margin-bottom: 8px;
}
.subtitle {
  color: var(--text-muted);
  margin-bottom: 20px;
}
.create-btn {
  display: flex;
  align-items: center;
  gap: 6px;
  background: var(--accent);
  color: #fff;
  border: none;
  padding: 10px 16px;
  border-radius: 8px;
  font-weight: 600;
  cursor: pointer;
  margin-bottom: 24px;
}
.custom-records-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(340px, 1fr));
  gap: 16px;
}
.dialog-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding-top: 8px;
}
.dialog-form label {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
  color: var(--text-muted);
}
.dialog-form input,
.dialog-form select {
  padding: 8px 10px;
  border-radius: 8px;
  border: 1px solid var(--border);
  background: var(--bg);
  color: var(--text);
}
.toggle-label {
  flex-direction: row !important;
  align-items: center;
  gap: 8px !important;
}
.error-banner {
  background: rgba(239, 68, 68, 0.1);
  border: 1px solid rgba(239, 68, 68, 0.3);
  color: #ef4444;
  padding: 10px 14px;
  border-radius: 8px;
  font-size: 13px;
  margin-bottom: 20px;
}

@media (max-width: 480px) {
  .custom-records-grid,
  .metrics-grid {
    grid-template-columns: 1fr;
  }

  .entry-row {
    grid-template-columns: 24px 1fr auto;
    grid-template-areas:
      "medal value actions"
      "medal date actions"
      "medal desc actions";
    row-gap: 4px;
  }

  .value-display,
  .value-input {
    grid-area: value;
  }
  .date-display,
  .date-input {
    grid-area: date;
  }
  .description-display,
  .description-input {
    grid-area: desc;
  }
  .rank-medal {
    grid-area: medal;
  }
  .row-actions {
    grid-area: actions;
  }
}
.custom-records-page {
  max-width: 1200px;
  margin: 0 auto;
  padding: 32px;
  min-height: 100vh;
  background: var(--bg);
  color: var(--text);
}

@media (max-width: 600px) {
  .custom-records-page {
    padding: 24px 16px;
  }

  .custom-records-page h1 {
    font-size: clamp(1.125rem, 5.5vw, 1.375rem);
    line-height: 1.25;
  }
}
</style>
