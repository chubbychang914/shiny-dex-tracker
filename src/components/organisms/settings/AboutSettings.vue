<template>
  <SettingsSection title="About">
    <div class="about-row">
      <span class="about-row__label">App Version</span>
      <span class="about-row__value about-row__value--mono">v{{ APP_VERSION }} ({{ BUILD_DATE }})</span>
    </div>
    <div class="about-row">
      <span class="about-row__label">Storage Mode</span>
      <span class="about-row__value">Local PWA (Offline-Ready)</span>
    </div>
    <div class="about-row">
      <span class="about-row__label">Data &amp; Sprites</span>
      <span class="about-row__value">PokéAPI</span>
    </div>
  </SettingsSection>
</template>

<script setup lang="ts">
import { APP_VERSION, BUILD_DATE } from '@/config/version'
import SettingsSection from '@/components/molecules/settings/SettingsSection.vue'
</script>

<style lang="scss" scoped>
.about-row {
  padding: 12px 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  font-size: 0.82rem;

  &__label {
    color: $TextMuted;
  }

  &__value {
    color: $TextPrimary;
    font-weight: 600;

    &--mono {
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 0.78rem;
    }
  }
}
</style>
