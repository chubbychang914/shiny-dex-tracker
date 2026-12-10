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
  gap: 8px;

  &__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 4px;
  }

  &__title {
    font-size: 0.75rem;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: $TextMuted;
  }

  &__subtitle {
    font-size: 0.75rem;
    color: $TextMuted;
  }

  &__card {
    background-color: $PokemonCardBg;
    border: 1px solid $PokemonCardBorder;
    border-radius: 16px;
    overflow: hidden;
    transition:
      background-color 0.3s ease,
      border-color 0.3s ease;

    :deep(> *:not(:first-child)) {
      border-top: 1px solid $SettingsDivider;
    }
  }
}
</style>
