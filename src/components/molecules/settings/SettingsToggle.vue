<template>
  <button
    type="button"
    role="switch"
    class="settings-toggle"
    :class="{ 'settings-toggle--checked': modelValue }"
    :aria-checked="modelValue"
    :aria-label="label"
    @click="$emit('update:modelValue', !modelValue)"
  >
    <span class="settings-toggle__thumb" />
  </button>
</template>

<script setup lang="ts">
defineProps<{
  modelValue: boolean
  label: string
}>()

defineEmits<{
  'update:modelValue': [value: boolean]
}>()
</script>

<style lang="scss" scoped>
.settings-toggle {
  position: relative;
  width: 46px;
  height: 28px;
  border-radius: 9999px;
  background-color: $SystemMediumGray;
  transition: background-color 0.2s ease;
  flex-shrink: 0;

  &:focus-visible {
    outline: 2px solid $TextPrimary;
    outline-offset: 2px;
  }

  &--checked {
    background-color: $NavbarBg;

    .settings-toggle__thumb {
      transform: translateX(18px);
    }
  }

  &__thumb {
    position: absolute;
    top: 3px;
    left: 3px;
    width: 22px;
    height: 22px;
    border-radius: 9999px;
    background-color: #f5f5f5;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.45);
    transition: transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1);
  }
}
</style>
