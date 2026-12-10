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
  border-radius: $RadiusPill;
  background-color: $Surface2;
  box-shadow: inset 0 0 0 1px $BorderStrong;
  transition: background-color $DurFast $EaseOut;
  flex-shrink: 0;
  @include focus-ring;

  &--checked {
    background-color: $Accent;
    box-shadow: none;

    .settings-toggle__thumb {
      transform: translateX(18px);
      background-color: $OnAccent;
    }
  }

  &__thumb {
    position: absolute;
    top: 3px;
    left: 3px;
    width: 22px;
    height: 22px;
    border-radius: $RadiusPill;
    background-color: $InkMuted;
    box-shadow: $ShadowRaised;
    transition:
      transform $DurFast $EaseOut,
      background-color $DurFast $EaseOut;
  }
}
</style>
