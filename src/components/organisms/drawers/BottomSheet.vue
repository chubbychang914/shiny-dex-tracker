<template>
  <dialog
    ref="dialogRef"
    class="bottom-sheet"
    :class="{ 'is-entered': isEntered }"
    :style="{ '--sheet-size': normalizedSize }"
    @cancel.prevent="requestClose"
    @click="handleBackdropClick"
  >
    <div
      ref="panelRef"
      class="bottom-sheet__panel"
      @transitionend="handleTransitionEnd"
    >
      <slot v-if="isRendered" />
    </div>
  </dialog>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { prefersReducedMotion } from '@/utils/helpers'

const SHEET_CLOSE_FALLBACK_MS = 320

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    size?: string | number
  }>(),
  {
    size: '40%'
  }
)

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  closed: []
}>()

const dialogRef = ref<HTMLDialogElement | null>(null)
const panelRef = ref<HTMLElement | null>(null)
const isRendered = ref(false)
const isEntered = ref(false)

let rafId: number | null = null
let closeFallbackTimer: ReturnType<typeof setTimeout> | null = null

const normalizedSize = computed(() => (typeof props.size === 'number' ? `${props.size}px` : props.size))

const clearPendingTimers = () => {
  if (rafId !== null) {
    cancelAnimationFrame(rafId)
    rafId = null
  }
  if (closeFallbackTimer !== null) {
    clearTimeout(closeFallbackTimer)
    closeFallbackTimer = null
  }
}

const finishClose = () => {
  clearPendingTimers()
  const dialog = dialogRef.value
  if (dialog?.open) {
    if (typeof dialog.close === 'function') {
      dialog.close()
    } else {
      dialog.removeAttribute('open')
    }
  }
  if (!isRendered.value) return
  isRendered.value = false
  emit('closed')
}

const openSheet = async () => {
  clearPendingTimers()
  isRendered.value = true
  await nextTick()
  const dialog = dialogRef.value
  if (!dialog || !props.modelValue) return

  if (!dialog.open) {
    if (typeof dialog.showModal === 'function') {
      dialog.showModal()
    } else {
      dialog.setAttribute('open', '')
    }
  }

  if (prefersReducedMotion() || typeof dialog.showModal !== 'function') {
    isEntered.value = true
    return
  }

  // Ensure initial translateY(100%) frame commits before transitioning to entered state
  rafId = requestAnimationFrame(() => {
    rafId = requestAnimationFrame(() => {
      rafId = null
      if (props.modelValue) isEntered.value = true
    })
  })
}

const closeSheet = () => {
  clearPendingTimers()
  const dialog = dialogRef.value
  if (!dialog || !isRendered.value) return

  isEntered.value = false
  if (prefersReducedMotion() || typeof dialog.showModal !== 'function') {
    finishClose()
    return
  }

  closeFallbackTimer = setTimeout(finishClose, SHEET_CLOSE_FALLBACK_MS)
}

const handleTransitionEnd = (event: TransitionEvent) => {
  if (event.target !== panelRef.value || event.propertyName !== 'transform') return
  if (!props.modelValue && !isEntered.value) {
    finishClose()
  }
}

const requestClose = () => {
  if (props.modelValue) {
    emit('update:modelValue', false)
  }
}

const handleBackdropClick = (event: MouseEvent) => {
  if (event.target === dialogRef.value) {
    requestClose()
  }
}

watch(
  () => props.modelValue,
  (open) => {
    if (open) {
      void openSheet()
    } else {
      closeSheet()
    }
  },
  { immediate: true }
)

onBeforeUnmount(() => {
  clearPendingTimers()
})
</script>

<style lang="scss" scoped>
.bottom-sheet {
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100%;
  max-width: none;
  max-height: none;
  margin: 0;
  padding: 0;
  border: none;
  background: transparent;
  overflow: hidden;

  &[open] {
    display: flex;
    align-items: flex-end;
    justify-content: center;
  }

  &::backdrop {
    background-color: $Scrim;
    backdrop-filter: blur(1.5px);
    -webkit-backdrop-filter: blur(1.5px);
    opacity: 0;
    transition: opacity $DurSheet $EaseOut;
  }

  &.is-entered::backdrop {
    opacity: 1;
  }

  &__panel {
    width: 100%;
    height: var(--sheet-size, 40%);
    max-height: 100%;
    background-color: $Surface2;
    color: $Ink;
    border-radius: $RadiusSheet $RadiusSheet 0 0;
    border-top: 1px solid $MeadowBorder;
    // The second shadow fills in below the sheet while its spring overshoots upward
    box-shadow:
      $ShadowOverlay,
      0 64px 0 0 $Surface2;
    overflow: hidden;
    transform: translateY(100%);
    transition: transform $DurSheet $EaseOut;
  }

  &.is-entered &__panel {
    transform: translateY(0);
    transition-timing-function: $EaseSpring;
  }
}

@media (prefers-reduced-motion: reduce) {
  .bottom-sheet,
  .bottom-sheet::backdrop,
  .bottom-sheet__panel {
    transition: none;
  }
}
</style>
