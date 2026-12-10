import { defineStore } from 'pinia'
import { ref } from 'vue'

export type ConfirmDialogVariant = 'primary' | 'danger'

export type ConfirmDialogOptions = {
  title: string
  message: string
  confirmText?: string
  cancelText?: string
  variant?: ConfirmDialogVariant
}

export const useConfirmDialogStore = defineStore('confirmDialog', () => {
  // ******************************
  // STATE
  // ******************************
  const isOpen = ref(false)
  const title = ref('')
  const message = ref('')
  const confirmText = ref('Confirm')
  const cancelText = ref('Cancel')
  const variant = ref<ConfirmDialogVariant>('primary')

  let pendingResolver: ((result: boolean) => void) | null = null

  // ******************************
  // ACTIONS
  // ******************************
  const confirm = (options: ConfirmDialogOptions): Promise<boolean> => {
    if (pendingResolver) {
      pendingResolver(false)
      pendingResolver = null
    }

    title.value = options.title
    message.value = options.message
    confirmText.value = options.confirmText ?? 'Confirm'
    cancelText.value = options.cancelText ?? 'Cancel'
    variant.value = options.variant ?? 'primary'
    isOpen.value = true

    return new Promise<boolean>((resolve) => {
      pendingResolver = resolve
    })
  }

  const resolveDialog = (confirmed: boolean) => {
    isOpen.value = false
    if (pendingResolver) {
      const resolver = pendingResolver
      pendingResolver = null
      resolver(confirmed)
    }
  }

  return {
    isOpen,
    title,
    message,
    confirmText,
    cancelText,
    variant,
    confirm,
    resolveDialog
  }
})
