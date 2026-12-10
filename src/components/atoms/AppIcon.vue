<template>
  <svg
    class="app-icon"
    :class="{ 'app-icon--filled': name === 'sparkle' }"
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    aria-hidden="true"
    v-html="APP_ICONS[name]"
  />
</template>

<script setup lang="ts">
import { APP_ICONS, type AppIconName } from '@/constants/icons'

withDefaults(
  defineProps<{
    name: AppIconName
    size?: number
  }>(),
  { size: 20 }
)
</script>

<style lang="scss" scoped>
.app-icon {
  flex-shrink: 0;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.75;
  stroke-linecap: round;
  stroke-linejoin: round;

  &--filled {
    fill: currentColor;
    stroke: none;
  }
}
</style>
