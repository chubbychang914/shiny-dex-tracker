<template>
  <button
    :type="type"
    class="base-button"
    :class="[`base-button--${variant}`, { 'base-button--block': block }]"
  >
    <slot name="icon" />
    <span><slot /></span>
  </button>
</template>

<script setup lang="ts">
// Design system Button: primary (one per screen/sheet), secondary (default), ghost, danger.
withDefaults(
  defineProps<{
    variant?: 'primary' | 'secondary' | 'ghost' | 'danger'
    block?: boolean
    type?: 'button' | 'submit'
  }>(),
  { variant: 'secondary', block: false, type: 'button' }
)
</script>

<style lang="scss" scoped>
.base-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: $Space2;
  min-height: $SizeTap;
  padding: 0 $Space4;
  border-radius: $RadiusMd;
  @include text-label;
  letter-spacing: 0.2px;
  @include pressable;
  @include focus-ring;

  &--primary {
    background-color: $Accent;
    color: $OnAccent;

    &:active {
      background-color: $AccentPressed;
    }
  }

  &--secondary {
    background-color: $Surface1;
    box-shadow: inset 0 0 0 1px $BorderStrong;
    color: $Ink;
  }

  &--ghost {
    background-color: transparent;
    color: $AccentInk;

    &:active {
      background-color: $AccentSoft;
    }
  }

  &--danger {
    background-color: $DangerFill;
    color: $OnDanger;
  }

  &--block {
    width: 100%;
  }

  &:disabled {
    opacity: 0.4;
    cursor: not-allowed;
    transform: none;
  }
}
</style>
