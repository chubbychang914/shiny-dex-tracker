<template>
  <section class="settings-section">
    <div
      v-if="title"
      class="settings-section__header"
    >
      <h2 class="settings-section__title">{{ title }}</h2>
      <span
        v-if="subtitle"
        class="settings-section__subtitle"
      >
        {{ subtitle }}
      </span>
    </div>
    <div class="settings-section__card">
      <slot />
    </div>
  </section>
</template>

<script setup lang="ts">
defineProps<{
  title?: string
  subtitle?: string
}>()
</script>

<style lang="scss" scoped>
.settings-section {
  display: flex;
  flex-direction: column;
  gap: $Space2;

  &__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 $Space4;
  }

  &__title {
    @include text-overline;
    text-shadow: var(--meadow-text-halo);
  }

  &__subtitle {
    @include text-caption;
    color: $InkMuted;
    text-shadow: var(--meadow-text-halo);
  }

  &__card {
    @include meadow-card;
    border-radius: $RadiusLg;
    overflow: hidden;

    :deep(> *:not(:first-child)) {
      border-top: 1px solid $Border;
    }
  }
}
</style>
