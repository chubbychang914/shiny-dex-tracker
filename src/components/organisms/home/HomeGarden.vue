<template>
  <div
    class="home-garden"
    :class="{ 'is-empty': !roamerIds.length }"
  >
    <div
      v-if="isWebGLSupported"
      ref="containerRef"
      class="home-garden__stage"
      :class="{ 'is-ready': isReady }"
      role="img"
      :aria-label="stageLabel"
      @pointerdown="handlePointerDown"
      @pointermove="handlePointerMove"
      @pointerup="handlePointerUp"
      @pointercancel="handlePointerUp"
      @pointerleave="handlePointerUp"
    />
    <!-- Without WebGL: the badge alone, in 2D -->
    <div
      v-else
      class="home-garden__flat"
    >
      <BallMark :size="72" />
    </div>

    <div
      v-if="total > 0"
      class="home-garden__counter"
      :class="{ 'is-complete': caught >= total }"
      aria-label="National Dex shinies"
    >
      <BallMark :size="16" />
      <span class="home-garden__counter-text">
        <strong>{{ caught }}</strong> / {{ total }} · {{ percent }}%
      </span>
    </div>

    <p
      v-if="!roamerIds.length"
      class="home-garden__prompt"
    >
      Catch your first shiny and it moves into town.
    </p>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, toRef } from 'vue'
import { useShinyGardenScene } from '@/composables/useShinyGardenScene'
import BallMark from '@/components/atoms/BallMark.vue'
import type { InspectOriginRect } from '@/stores/pokemonInspect'
import type { SpriteType, ThemeMode } from '@/types'

const props = withDefaults(
  defineProps<{
    roamerIds: readonly number[]
    progress: number
    caught?: number
    total?: number
    percent?: number
    spriteStyle: SpriteType
    isShiny: boolean
    mode: ThemeMode
    paused?: boolean
  }>(),
  {
    caught: 0,
    total: 0,
    percent: 0,
    paused: false
  }
)

const emit = defineEmits<{
  select: [payload: { id: number; originRect: InspectOriginRect }]
}>()

const containerRef = ref<HTMLElement | null>(null)

const { isWebGLSupported, isReady, handlePointerDown, handlePointerMove, handlePointerUp } = useShinyGardenScene({
  containerRef,
  roamerIds: props.roamerIds,
  progress: toRef(props, 'progress'),
  spriteStyle: props.spriteStyle,
  isShiny: props.isShiny,
  mode: props.mode,
  paused: toRef(() => props.paused),
  onPick: (id, originRect) => emit('select', { id, originRect })
})

const stageLabel = computed(() => {
  const count = props.roamerIds.length
  const who = count ? `${count} of your shiny Pokémon roam` : 'An empty town square waits'
  return `${who} around a Pokémon Center ringed by a golden progress border that is ${Math.round(props.progress * 100)}% filled. Drag to rotate, pinch to zoom, or tap a shiny to inspect.`
})
</script>

<style lang="scss" scoped>
.home-garden {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;

  &__stage {
    position: absolute;
    inset: 0;
    // Sideways drags turn the island; vertical drags still scroll the page
    touch-action: pan-y;
    cursor: grab;
    opacity: 0;
    transition: opacity $DurBase $EaseOut;

    &:active {
      cursor: grabbing;
    }

    &.is-ready {
      opacity: 1;
    }

    @media (prefers-reduced-motion: reduce) {
      transition: none;
    }

    :deep(canvas) {
      display: block;
      width: 100%;
      height: 100%;
    }
  }

  &__flat {
    height: 100%;
    display: grid;
    place-items: center;
  }

  &__counter {
    position: absolute;
    top: $Space2;
    left: 50%;
    transform: translateX(-50%);
    z-index: 1;
    display: inline-flex;
    align-items: center;
    gap: $Space2;
    width: max-content;
    max-width: calc(100% - #{$Space6});
    padding: $Space1 $Space3;
    border-radius: $RadiusPill;
    @include text-caption;
    color: $InkMuted;
    font-variant-numeric: tabular-nums;
    @include meadow-card;
    pointer-events: none;

    strong {
      color: $Ink;
      font-weight: 800;
    }

    &.is-complete strong {
      color: $ShinyInk;
    }
  }

  &__counter-text {
    white-space: nowrap;
  }

  &__prompt {
    position: absolute;
    left: 50%;
    bottom: $Space2;
    transform: translateX(-50%);
    width: max-content;
    max-width: calc(100% - #{$Space6});
    padding: $Space2 $Space3;
    border-radius: $RadiusPill;
    text-align: center;
    @include text-caption;
    color: $Ink;
    @include meadow-card;
    pointer-events: none;
  }
}
</style>
