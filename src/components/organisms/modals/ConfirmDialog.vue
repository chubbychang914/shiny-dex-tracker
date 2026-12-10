<template>
  <dialog
    ref="dialogRef"
    class="confirm-dialog"
    @cancel.prevent="handleCancel"
    @click="handleBackdropClick"
  >
    <div class="confirm-dialog__panel">
      <div class="confirm-dialog__content">
        <h2 class="confirm-dialog__title">{{ confirmDialogStore.title }}</h2>
        <p class="confirm-dialog__message">{{ confirmDialogStore.message }}</p>
      </div>
      <div class="confirm-dialog__actions">
        <button
          type="button"
          class="confirm-dialog__btn confirm-dialog__btn--cancel"
          @click="handleCancel"
        >
          {{ confirmDialogStore.cancelText }}
        </button>
        <button
          type="button"
          class="confirm-dialog__btn"
          :class="{
            'confirm-dialog__btn--danger': confirmDialogStore.variant === 'danger',
            'confirm-dialog__btn--primary': confirmDialogStore.variant !== 'danger'
          }"
          @click="handleConfirm"
        >
          {{ confirmDialogStore.confirmText }}
        </button>
      </div>
    </div>
  </dialog>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import { useConfirmDialogStore } from '@/stores/confirmDialog'

const confirmDialogStore = useConfirmDialogStore()
const dialogRef = ref<HTMLDialogElement | null>(null)

// ******************************
// METHODS
// ******************************
const handleCancel = () => {
  confirmDialogStore.resolveDialog(false)
}

const handleConfirm = () => {
  confirmDialogStore.resolveDialog(true)
}

const handleBackdropClick = (event: MouseEvent) => {
  if (event.target === dialogRef.value) {
    handleCancel()
  }
}

// ******************************
// WATCHERS
// ******************************
watch(
  () => confirmDialogStore.isOpen,
  (open) => {
    const dialog = dialogRef.value
    if (!dialog) return

    if (open && !dialog.open) {
      if (typeof dialog.showModal === 'function') {
        dialog.showModal()
      } else {
        dialog.setAttribute('open', '')
      }
    } else if (!open && dialog.open) {
      if (typeof dialog.close === 'function') {
        dialog.close()
      } else {
        dialog.removeAttribute('open')
      }
    }
  }
)
</script>

<style lang="scss" scoped>
.confirm-dialog {
  margin: auto;
  padding: 0;
  border: none;
  background: transparent;
  width: min(calc(100% - 32px), 360px);
  max-width: 100%;
  color: $TextPrimary;
  overflow: visible;

  &::backdrop {
    background-color: rgba(0, 0, 0, 0.72);
    backdrop-filter: blur(4px);
  }

  &__panel {
    background-color: $PokemonCardBg;
    border: 1px solid $PokemonCardBorder;
    border-radius: 16px;
    padding: 20px;
    display: flex;
    flex-direction: column;
    gap: 18px;
    box-shadow: 0 20px 44px rgba(0, 0, 0, 0.55);
  }

  &__content {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  &__title {
    font-size: 1.05rem;
    font-weight: 700;
    color: $TextPrimary;
    line-height: 1.3;
  }

  &__message {
    font-size: 0.875rem;
    color: $TextMuted;
    line-height: 1.5;
  }

  &__actions {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }

  &__btn {
    padding: 11px 14px;
    border-radius: 12px;
    font-size: 0.875rem;
    font-weight: 600;
    transition:
      opacity 0.15s ease,
      transform 0.1s ease;

    &:active {
      transform: scale(0.97);
    }

    &--cancel {
      background-color: rgba(255, 255, 255, 0.1);
      color: $TextPrimary;

      &:hover {
        background-color: rgba(255, 255, 255, 0.16);
      }
    }

    &--primary {
      background-color: $NavbarBg;
      color: #ffffff;
    }

    &--danger {
      background-color: $DangerColor;
      color: #ffffff;
    }
  }
}
</style>
