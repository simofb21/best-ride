<template>
  <div class="dashboard">
    <p class="greeting">
      {{ $t("dashboard.greeting", { name: user?.firstName || t("fields.user") }) }}
    </p>

    <div v-if="loading" class="state-message">
      {{ $t("dashboard.loadingStats") }}
    </div>

    <template v-else-if="stats">
      <div class="stats-row">
        <div class="stat-card">
          <span class="stat-value">
            {{ stats.yearlyDistanceKm ?? 0 }}<small>km</small>
          </span>
          <span class="stat-label">
            {{ $t("dashboard.stats.riddenThisYear") }}
          </span>
        </div>

        <div class="stat-card">
          <span class="stat-value">
            {{ stats.yearlyHours ?? 0 }}<small>h</small>
          </span>
          <span class="stat-label">
            {{ $t("dashboard.stats.hoursOnBike") }}
          </span>
        </div>

        <div class="stat-card accent" v-if="wkg">
          <span class="stat-value">
            {{ wkg.toLocaleString($i18n.locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) }}<small>W/kg</small>
          </span>
          <span class="stat-label">
            {{ $t("dashboard.stats.currentFtpRatio") }}
          </span>
        </div>
      </div>

      <p v-if="ftpMessage" class="ftp-message">
        {{ ftpMessage }}
      </p>

      <div class="shortcuts">
        <NuxtLink to="/upload" class="shortcut-card">
          <v-icon icon="mdi-cloud-upload-outline" size="26" />
          <span>{{ $t("dashboard.shortcuts.uploadActivity") }}</span>
        </NuxtLink>

        <NuxtLink to="/activity-info" class="shortcut-card">
          <v-icon icon="mdi-chart-line" size="26" />
          <span>{{ $t("dashboard.shortcuts.latestRide") }}</span>
        </NuxtLink>

        <NuxtLink to="/records" class="shortcut-card">
          <v-icon icon="mdi-trophy-outline" size="26" />
          <span>{{ $t("dashboard.shortcuts.myRecords") }}</span>
        </NuxtLink>

        <NuxtLink to="/record-custom" class="shortcut-card">
          <v-icon icon="mdi-star-outline" size="26" />
          <span>{{ $t("dashboard.shortcuts.customRecords") }}</span>
        </NuxtLink>

        <NuxtLink href="https://gamefb-bike-ten.vercel.app/" target="_blank" rel="noopener noreferrer" class="shortcut-card">
          <v-icon icon="mdi-nintendo-game-boy" size="26" />
          <span>{{ $t("dashboard.shortcuts.playGame") }}</span>
        </NuxtLink>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
const { user } = useUserSession();
const { t } = useI18n();
const appToast = useAppToast();

interface ProfileStats {
  weightKg: number | null;
  ftp: number | null;
  yearlyDistanceKm: number | null;
  yearlyHours: number | null;
}

const stats = ref<ProfileStats | null>(null);
const loading = ref(true);

onMounted(async () => {
  try {
    stats.value = await $fetch("/api/profile");
  } catch (error) {
    appToast.error(error, t("notifications.loadDashboardFailed"), {
      toastId: "dashboard-load-failed",
    });
  } finally {
    loading.value = false;
  }
});

const wkg = computed(() => {
  if (!stats.value?.ftp || !stats.value?.weightKg) return null;
  return stats.value.ftp / stats.value.weightKg;
});

const ftpMessage = useFtpMessage(wkg);
</script>

<style scoped>
.dashboard {
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 24px;
}

.greeting {
  font-size: 1.4rem;
  font-weight: 700;
  color: var(--text);
  margin: 0;
}

.state-message {
  color: var(--text-muted);
}

.stats-row {
  display: flex;
  gap: 16px;
  flex-wrap: wrap;
  justify-content: center;
  width: 100%;
}

.stat-card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 14px;
  padding: 20px 28px;
  min-width: 160px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.stat-card.accent {
  border-color: var(--accent);
  background: var(--accent-soft);
}

.stat-value {
  font-family: var(--mono);
  font-variant-numeric: tabular-nums;
  font-size: 28px;
  font-weight: 800;
  color: var(--text);
}
.stat-card.accent .stat-value {
  color: var(--accent-strong);
}
.stat-value small {
  font-size: 14px;
  color: var(--text-muted);
  margin-left: 4px;
  font-weight: 500;
}

.stat-label {
  font-size: 13px;
  color: var(--text-muted);
}

.ftp-message {
  font-size: 14px;
  color: var(--text-muted);
  max-width: 480px;
}

.shortcuts {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 16px;
  width: 100%;
  max-width: 900px;
}

.shortcut-card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 14px;
  padding: 24px 12px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  text-decoration: none;
  color: var(--text);
  font-size: 13px;
  font-weight: 600;
  transition:
    border-color 0.15s,
    transform 0.15s;
}
.shortcut-card:hover {
  border-color: var(--accent);
  transform: translateY(-2px);
}
.shortcut-card .v-icon {
  color: var(--accent-strong);
}

@media (max-width: 700px) {
  .shortcuts {
    grid-template-columns: repeat(2, 1fr);
  }
  .stats-row {
    flex-direction: column;
    align-items: stretch;
  }
}
</style>
