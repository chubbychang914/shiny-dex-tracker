<template>
  <div
    ref="containerRef"
    class="inspect-stage"
    @pointerdown="handlePointerDown"
    @pointermove="handlePointerMove"
    @pointerup="handlePointerUp"
    @pointercancel="handlePointerUp"
  />
</template>

<script setup lang="ts">
import { ref, toRef, watch } from 'vue'
import { usePokemonInspectScene } from '@/composables/usePokemonInspectScene'
import type { InspectOriginRect } from '@/stores/pokemonInspect'
import type { SpriteType, ThemeMode } from '@/types'

const props = defineProps<{
  familyIds: readonly number[]
  originId: number
  focusId: number
  caughtIds: ReadonlySet<number>
  spriteStyle: SpriteType
  isShiny: boolean
  mode: ThemeMode
  originRect: InspectOriginRect | null
  restFocusY: number
}>()

const emit = defineEmits<{
  pick: [id: number]
  unsupported: []
}>()

const containerRef = ref<HTMLElement | null>(null)

const { isWebGLSupported, handlePointerDown, handlePointerMove, handlePointerUp, tiltOutAndClose } =
  usePokemonInspectScene({
    containerRef,
    familyIds: props.familyIds,
    originId: props.originId,
    focusId: toRef(props, 'focusId'),
    caughtIds: toRef(props, 'caughtIds'),
    spriteStyle: props.spriteStyle,
    isShiny: props.isShiny,
    mode: props.mode,
    originRect: props.originRect,
    restFocusY: props.restFocusY,
    onPick: (id) => emit('pick', id)
  })

watch(
  isWebGLSupported,
  (supported) => {
    if (!supported) emit('unsupported')
  },
  { immediate: true }
)

defineExpose({ tiltOutAndClose })
</script>

<style lang="scss" scoped>
.inspect-stage {
  position: absolute;
  inset: 0;
  touch-action: none;
  cursor: grab;

  &:active {
    cursor: grabbing;
  }

  :deep(canvas) {
    display: block;
    width: 100%;
    height: 100%;
  }
}
</style>
