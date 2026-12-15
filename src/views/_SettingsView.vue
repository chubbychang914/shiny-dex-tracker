<template>
  <div class="settings-view">
    <div class="settings-container">
      <!-- Feedback Banner -->
      <div
        v-if="statusBanner"
        class="status-banner"
        :class="`status-banner--${statusBanner.type}`"
        :role="statusBanner.type === 'success' ? 'status' : 'alert'"
      >
        <AppIcon :name="statusBanner.type === 'success' ? 'check' : 'close'" />
        <span class="status-banner__text">{{ statusBanner.message }}</span>
        <button
          type="button"
          class="status-banner__close"
          aria-label="Dismiss notification"
          @click="statusBanner = null"
        >
          <AppIcon
            name="close"
            :size="16"
          />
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
import AppIcon from '@/components/atoms/AppIcon.vue'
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
  padding: $Space4 $Space4 $Space6;
}

.settings-container {
  width: 100%;
  max-width: 640px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: $Space5;
}

.status-banner {
  display: flex;
  align-items: center;
  gap: $Space2;
  padding: $Space3 $Space4;
  border-radius: $RadiusCard;
  @include text-body;

  &__text {
    flex: 1;
    min-width: 0;
  }

  &--success {
    background-color: $SuccessSoft;
    color: $Success;
  }

  &--error {
    background-color: $DangerSoft;
    color: $Danger;
  }

  &__close {
    display: grid;
    place-items: center;
    width: 28px;
    height: 28px;
    border-radius: $RadiusPill;
    color: inherit;
  }
}
</style>
