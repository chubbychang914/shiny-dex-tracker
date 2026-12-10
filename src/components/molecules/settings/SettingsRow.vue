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
  min-height: 52px;
  padding: $Space3 $Space4;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: $Space3;

  &--stacked {
    flex-direction: column;
    align-items: stretch;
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
    gap: $Space2;
  }

  &__title {
    @include text-body;
    color: $Ink;
  }

  &__badge {
    @include text-caption;
    color: $InkMuted;
    font-variant-numeric: tabular-nums;
    flex-shrink: 0;
  }

  &__description {
    @include text-caption;
    color: $InkMuted;
  }

  &__control {
    flex-shrink: 0;

    .settings-row--stacked & {
      width: 100%;
    }
  }
}
</style>
