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
        <BaseButton @click="handleCancel">
          {{ confirmDialogStore.cancelText }}
        </BaseButton>
        <BaseButton
          :variant="confirmDialogStore.variant"
          @click="handleConfirm"
        >
          {{ confirmDialogStore.confirmText }}
        </BaseButton>
      </div>
    </div>
  </dialog>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import { useConfirmDialogStore } from '@/stores/confirmDialog'
import BaseButton from '@/components/atoms/BaseButton.vue'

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
  width: min(calc(100% - 32px), 340px);
  max-width: 100%;
  color: $Ink;
  overflow: visible;

  &::backdrop {
    background-color: $Scrim;
    backdrop-filter: blur(1.5px);
    -webkit-backdrop-filter: blur(1.5px);
  }

  &__panel {
    background-color: $Surface2;
    border: 1px solid $MeadowBorder;
    border-radius: $RadiusLg;
    padding: $Space5 $Space5 $Space4;
    display: flex;
    flex-direction: column;
    gap: $Space5;
    box-shadow: $ShadowOverlay;
    text-align: center;
  }

  &__content {
    display: flex;
    flex-direction: column;
    gap: $Space2;
  }

  &__title {
    @include text-title;
    color: $Ink;
  }

  &__message {
    @include text-body;
    color: $InkMuted;
  }

  &__actions {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: $Space2;
  }
}
</style>
