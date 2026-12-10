<template>
  <div class="segmented-control">
    <button
      v-for="option in options"
      :key="option.value"
      type="button"
      class="segmented-control__btn"
      :class="{ 'segmented-control__btn--active': modelValue === option.value }"
      :aria-pressed="modelValue === option.value"
      @click="emit('update:modelValue', option.value)"
    >
      {{ option.label }}
    </button>
  </div>
</template>

<script setup lang="ts" generic="T extends string">
defineProps<{
  modelValue: T
  options: { value: T; label: string }[]
}>()

const emit = defineEmits<{
  'update:modelValue': [value: T]
}>()
</script>

<style lang="scss" scoped>
.segmented-control {
  display: inline-flex;
  padding: 3px;
  border-radius: 11px;
  background-color: rgba(0, 0, 0, 0.32);
  border: 1px solid rgba(255, 255, 255, 0.1);
  gap: 2px;

  &__btn {
    padding: 6px 10px;
    border-radius: 8px;
    font-size: 0.76rem;
    font-weight: 600;
    color: $TextMuted;
    transition:
      background-color 0.2s ease,
      color 0.2s ease;

    &--active {
      background-color: $NavbarBg;
      color: #ffffff;
    }
  }
}
</style>
