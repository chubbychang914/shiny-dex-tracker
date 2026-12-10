<template>
  <div class="settings-view">
    <div class="settings-container">
      <!-- Feedback Banner -->
      <div
        v-if="statusBanner"
        class="status-banner"
        :class="`status-banner--${statusBanner.type}`"
        role="status"
      >
        <span>{{ statusBanner.message }}</span>
        <button
          type="button"
          class="status-banner__close"
          aria-label="Dismiss notification"
          @click="statusBanner = null"
        >
          ✕
        </button>
      </div>

      <TrainerProfileCard />
      <AppearanceSettings />
      <HomeRulesSettings />
      <DataStorageSettings @status="showStatusBanner" />
      <AboutSettings />
    </div>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import type { SettingsStatusType } from '@/composables/useSettingsActions'
import TrainerProfileCard from '@/components/molecules/settings/TrainerProfileCard.vue'
import AppearanceSettings from '@/components/organisms/settings/AppearanceSettings.vue'
import HomeRulesSettings from '@/components/organisms/settings/HomeRulesSettings.vue'
import DataStorageSettings from '@/components/organisms/settings/DataStorageSettings.vue'
import AboutSettings from '@/components/organisms/settings/AboutSettings.vue'

// ******************************
// STATE
// ******************************
const statusBanner = ref<{ type: SettingsStatusType; message: string } | null>(null)
let bannerTimer: ReturnType<typeof setTimeout> | null = null

// ******************************
// METHODS
// ******************************
const showStatusBanner = (type: SettingsStatusType, message: string) => {
  statusBanner.value = { type, message }
  if (bannerTimer !== null) {
    clearTimeout(bannerTimer)
  }
  bannerTimer = setTimeout(() => {
    statusBanner.value = null
    bannerTimer = null
  }, 4000)
}

onBeforeUnmount(() => {
  if (bannerTimer !== null) {
    clearTimeout(bannerTimer)
  }
})
</script>

<style lang="scss" scoped>
.settings-view {
  width: 100%;
  padding: 16px 14px 36px;
}

.settings-container {
  width: 100%;
  max-width: 640px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.status-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 14px;
  border-radius: 12px;
  font-size: 0.82rem;
  font-weight: 600;

  &--success {
    background-color: $SuccessSoft;
    border: 1px solid rgba(48, 164, 108, 0.55);
    color: #8ce9b5;
  }

  &--error {
    background-color: $DangerSoft;
    border: 1px solid $DangerBorder;
    color: #ff9b9f;
  }

  &__close {
    color: inherit;
    opacity: 0.8;
    font-size: 0.85rem;
    padding: 2px 4px;
  }
}
</style>
