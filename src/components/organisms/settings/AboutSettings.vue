<template>
  <SettingsSection title="About">
    <div class="about-row">
      <span class="about-row__label">App version</span>
      <span class="about-row__value about-row__value--mono">v{{ APP_VERSION }} ({{ BUILD_DATE }})</span>
    </div>
    <div class="about-row">
      <span class="about-row__label">Storage</span>
      <span class="about-row__value">On this device, works offline</span>
    </div>
    <div class="about-row">
      <span class="about-row__label">Data &amp; sprites</span>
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
  min-height: 48px;
  padding: $Space3 $Space4;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: $Space3;
  @include text-body;

  &__label {
    color: $InkMuted;
  }

  &__value {
    color: $Ink;
    text-align: right;

    &--mono {
      font-family: $FontMono;
      font-size: 13px;
    }
  }
}
</style>
