<template>
  <div class="share-activity-container" data-export-ignore>
    <div class="d-flex align-center gap-3 wrap">
      <!-- Bottone Social Instagram Story -->
      <v-btn
        color="primary"
        variant="flat"
        rounded="lg"
        size="large"
        :disabled="loading"
        class="text-none font-weight-bold"
        @click="openSocial"
      >
        <template #prepend>
          <v-icon icon="mdi-instagram" size="20" />
        </template>
        {{ t('sharing.social') }}
      </v-btn>

      <!-- Dropdown Coach Share -->
      <v-menu location="bottom end" transition="scale-transition">
        <template #activator="{ props: menuProps }">
          <v-btn
            v-bind="menuProps"
            color="surface-variant"
            variant="tonal"
            rounded="lg"
            size="large"
            :loading="loading"
            :disabled="loading"
            class="text-none font-weight-bold"
          >
            <template #prepend>
              <v-icon icon="mdi-share-variant-outline" size="20" />
            </template>
            {{ t('sharing.coach') }}
            <template #append>
              <v-icon icon="mdi-chevron-down" size="18" />
            </template>
          </v-btn>
        </template>

        <v-list
          density="compact"
          rounded="lg"
          elevation="4"
          class="py-1 min-w-200"
        >
          <v-list-item
            value="png"
            class="py-2"
            @click="handleCoachShare('png')"
          >
            <template #prepend>
              <v-icon icon="mdi-file-image-outline" size="20" class="me-2" />
            </template>
            <v-list-item-title class="font-weight-medium">
              {{ t('sharing.png') }}
            </v-list-item-title>
          </v-list-item>

          <v-divider class="my-1" />

          <v-list-item
            value="pdf"
            class="py-2"
            @click="handleCoachShare('pdf')"
          >
            <template #prepend>
              <v-icon icon="mdi-file-pdf-box" size="20" class="me-2" />
            </template>
            <v-list-item-title class="font-weight-medium">
              {{ t('sharing.pdf') }}
            </v-list-item-title>
          </v-list-item>
        </v-list>
      </v-menu>
    </div>
    <p v-if="failed && !dialog" role="alert">{{ t("sharing.error") }}</p>
    <v-dialog v-model="dialog" max-width="760" scrollable>
      <v-card rounded="xl">
        <div class="d-flex align-center justify-space-between px-5 py-3">
          <h2 class="text-h6">{{ t("sharing.choose") }}</h2>
          <v-btn icon="mdi-close" variant="text" :aria-label="t('sharing.close')" @click="dialog = false" />
        </div>
        <v-card-text class="editor">
          <div class="preview">
            <img v-if="url" :src="url" :alt="t('sharing.preview')" />
            <v-progress-circular v-else-if="!failed && selected.length" indeterminate />
            <span v-else>{{ t(failed ? "sharing.error" : "sharing.empty") }}</span>
          </div>
          <div class="choices">
            <label v-for="item in choices" :key="item.key">
              <input v-model="selected" type="checkbox" :value="item.key" :disabled="item.disabled" />
              {{ item.label }}
            </label>
          </div>
        </v-card-text>
        <v-card-actions class="pa-4 justify-center">
          <v-btn color="primary" :variant="canShare ? 'tonal' : 'flat'" :disabled="!url" prepend-icon="mdi-download" @click="save">
            {{ canShare ? "PNG" : t("sharing.png") }}
          </v-btn>
          <v-btn v-if="canShare" color="primary" variant="flat" :disabled="!url" prepend-icon="mdi-share-variant" @click="send">
            {{ t("sharing.send") }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </div>
</template>

<script setup lang="ts">
import type { ActivitySummary } from "~~/shared/types/activity";
import { socialMetrics, projectTrack, generateSocialImage, downloadImage, exportCoach, type Point } from "~/composables/imageGen";

const props = defineProps<{
  activityData: { title: string; activity: ActivitySummary; gpsTrack?: Point[] | null };
  pageElement: HTMLElement | null;
}>();
const { t, locale } = useI18n();
const dialog = ref(false);
const loading = ref(false);
const failed = ref(false);
const url = ref("");
const file = shallowRef<File>();
const canShare = ref(false);
const selected = ref<string[]>([]);
const metrics = computed(() => socialMetrics(props.activityData.activity, locale.value, t));
const route = computed(() => projectTrack(props.activityData.gpsTrack ?? []));
const choices = computed(() => [
  { key: "name", label: t("sharing.name"), disabled: false },
  { key: "gps", label: t("sharing.gps") + (route.value.length ? "" : " · " + t("sharing.unavailable")), disabled: !route.value.length },
  ...metrics.value.map(m => ({ key: m.key, label: m.label, disabled: false })),
]);

function openSocial() {
  selected.value = choices.value.filter(item => !item.disabled && !["avgHeartRate", "elevationGain"].includes(item.key)).map(item => item.key);
  dialog.value = true;
}

watchEffect(async onCleanup => {
  let active = true;
  let preview = "";
  onCleanup(() => {
    active = false;
    if (preview) URL.revokeObjectURL(preview);
  });
  url.value = "";
  file.value = undefined;
  if (!dialog.value) return;
  failed.value = false;
  const keys = selected.value;
  if (!keys.length) return;
  try {
    const blob = await generateSocialImage(
      keys.includes("name") ? props.activityData.title : "",
      keys.includes("gps") ? route.value : [],
      metrics.value.filter(m => keys.includes(m.key)),
    );
    if (!active) return;
    file.value = new File([blob], "best-ride.png", { type: "image/png" });
    preview = URL.createObjectURL(blob);
    url.value = preview;
    canShare.value = !!navigator.canShare?.({ files: [file.value] });
  } catch (error) {
    if (active) failed.value = true;
    console.error(error);
  }
});

function save() {
  if (file.value) downloadImage(file.value, file.value.name);
}

async function send() {
  if (!file.value) return;
  try {
    await navigator.share({ files: [file.value] });
  } catch (error) {
    if (!(error instanceof DOMException && error.name === "AbortError")) save();
  }
}

async function handleCoachShare(format: "png" | "pdf") {
  if (!props.pageElement || loading.value) return;
  loading.value = true;
  failed.value = false;
  try {
    await exportCoach(props.pageElement, props.activityData.title, format);
  } catch (error) {
    failed.value = true;
    console.error(error);
  } finally {
    loading.value = false;
  }
}
</script>

<style scoped>
.share-activity-container { grid-area: share; }
.gap-3 { gap: 12px; flex-wrap: wrap; }
.editor {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 20px;
  align-items: center;
}
.preview {
  display: grid;
  place-items: center;
  aspect-ratio: 9/16;
  max-height: 60vh;
  width: min(100%, 33.75vh);
  margin: auto;
  border-radius: 18px;
  overflow: hidden;
  color: white;
  text-align: center;
  background: #05150c;
}
.preview img { width: 100%; }
.choices { display: grid; gap: 6px; }
.choices label {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px;
  border-radius: 12px;
  border: 1px solid var(--border);
  cursor: pointer;
}
.choices label:has(:checked) { background: var(--accent-soft); border-color: var(--accent); }
.choices input { accent-color: var(--accent); width: 17px; height: 17px; flex-shrink: 0; }
@media (max-width: 640px) {
  .gap-3 > * { width: 100%; }
  .editor { grid-template-columns: 1fr; gap: 12px; padding: 10px!important; }
  .choices { grid-template-columns: 1fr 1fr; font-size: 13px; }
  .preview { width: 19vh; }
}
</style>
