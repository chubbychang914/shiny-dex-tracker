<template>
  <div
    class="settings-row"
    :class="{ 'settings-row--stacked': stacked }"
  >
    <div class="settings-row__meta">
      <div class="settings-row__title-line">
        <span class="settings-row__title">{{ title }}</span>
        <span
          v-if="badge"
          class="settings-row__badge"
        >
          {{ badge }}
        </span>
      </div>
      <p
        v-if="description"
        class="settings-row__description"
      >
        {{ description }}
      </p>
    </div>
    <div class="settings-row__control">
      <slot />
    </div>
  </div>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    title: string
    description?: string
    badge?: string
    stacked?: boolean
  }>(),
  {
    stacked: false
  }
)
</script>

<style lang="scss" scoped>
.settings-row {
  min-height: 56px;
  padding: 14px 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;

  &--stacked {
    flex-direction: column;
    align-items: stretch;
    gap: 12px;
  }

  &__meta {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  &__title-line {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  &__title {
    font-size: 0.925rem;
    font-weight: 600;
    color: $TextPrimary;
    line-height: 1.35;
  }

  &__badge {
    font-size: 0.75rem;
    color: $TextMuted;
    font-variant-numeric: tabular-nums;
    flex-shrink: 0;
  }

  &__description {
    font-size: 0.78rem;
    color: $TextMuted;
    line-height: 1.4;
  }

  &__control {
    flex-shrink: 0;

    .settings-row--stacked & {
      width: 100%;
    }
  }
}
</style>
