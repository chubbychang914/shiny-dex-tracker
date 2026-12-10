<template>
  <div
    class="segmented-control"
    role="radiogroup"
  >
    <button
      v-for="option in options"
      :key="option.value"
      type="button"
      class="segmented-control__btn"
      :class="{ 'segmented-control__btn--active': modelValue === option.value }"
      role="radio"
      :aria-checked="modelValue === option.value"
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
  display: inline-grid;
  grid-auto-flow: column;
  grid-auto-columns: 1fr;
  gap: 2px;
  padding: 3px;
  border-radius: $RadiusPill;
  background-color: $Surface2;

  &__btn {
    min-height: 34px;
    padding: 0 $Space4;
    border-radius: $RadiusPill;
    @include text-label;
    color: $InkMuted;
    white-space: nowrap;
    transition:
      background-color $DurFast $EaseOut,
      color $DurFast $EaseOut;

    &--active {
      background-color: $Accent;
      color: $OnAccent;
      box-shadow: $ShadowRaised;
    }
  }
}
</style>
