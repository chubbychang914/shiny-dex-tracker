<template>
  <div
    class="dex-layout"
    tabindex="0"
    aria-label="Pokémon PC Box"
    @keydown.down.prevent="handleStepKey('next')"
    @keydown.page-down.prevent="handleStepKey('next')"
    @keydown.up.prevent="handleStepKey('prev')"
    @keydown.page-up.prevent="handleStepKey('prev')"
  >
    <PixelDioramaHeader
      :title="dioramaCaption"
      @select="openBoxJumpDrawer"
    />

    <div
      ref="stageRef"
      class="meadow-box-stage"
      @pointerdown="handlePointerDown"
      @pointermove="handlePointerMove"
      @pointerup="handlePointerEnd"
      @pointercancel="handlePointerCancel"
      @click.capture="handleStageClickCapture"
      @wheel="handleWheel"
    >
      <button
        v-if="hasPrevBox"
        type="button"
        class="box-edge-cue box-edge-cue--prev"
        :class="{
          'is-pulling': pullDirection === 'prev',
          'is-armed': armedDirection === 'prev'
        }"
        :aria-label="`Previous box, Box ${boxIndex}`"
        @click="goToPreviousBox"
      >
        <span
          class="box-edge-cue__arrow"
          aria-hidden="true"
        >
          ↑
        </span>
        <span>{{ armedDirection === 'prev' ? `Release for Box ${boxIndex}` : `Box ${boxIndex}` }}</span>
      </button>

      <div
        ref="gridRef"
        class="pokemon-cards-container"
        :class="{
          'box-layout-default': layoutType === 'default',
          'box-layout-mini': layoutType === 'mini'
        }"
      >
        <div
          v-for="pokemon in currentBoxPokemon"
          :key="pokemon.id"
          class="pokemon-cards-container__inner"
        >
          <PokemonCard
            :single-pokemon-data="pokemon"
            :layout-type="layoutType"
            :pokedex-name="pokedexName"
            :dex-group="dexGroup"
            @inspect="handleInspectPokemon"
          />
        </div>
      </div>

      <button
        v-if="hasNextBox"
        type="button"
        class="box-edge-cue box-edge-cue--next"
        :class="{
          'is-pulling': pullDirection === 'next',
          'is-armed': armedDirection === 'next'
        }"
        :aria-label="`Next box, Box ${boxIndex + 2}`"
        @click="goToNextBox"
      >
        <span>{{ armedDirection === 'next' ? `Release for Box ${boxIndex + 2}` : `Box ${boxIndex + 2}` }}</span>
        <span
          class="box-edge-cue__arrow"
          aria-hidden="true"
        >
          ↓
        </span>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onDeactivated, onMounted, ref, watch } from 'vue'
import gsap from 'gsap'
import { useLayoutStore } from '@/stores/userPreferences/layout'
import { useCaughtPokemonStore } from '@/stores/caughtPokemon'
import { useFilterQueriesStore } from '@/stores/filterQueries'
import { useBottomDrawerStore } from '@/stores/bottomDrawer'
import { useDexBoxStore } from '@/stores/dexBox'
import { getDexGroupByPokedexName } from '@/constants/referenceData'
import { formatDexNumber, prefersReducedMotion } from '@/utils/helpers'
import {
  BOX_DRAG_START_PX,
  BOX_PULL_COMMIT_PX,
  BOX_WHEEL_COMMIT_PX,
  BOX_WHEEL_COOLDOWN_MS,
  BOX_WHEEL_SETTLE_MS,
  computeRubberBandOffset,
  getBoxGridShape,
  type BoxTransitionDirection
} from '@/utils/boxTransition'
import type { BoxSummaryItem, PokemonEntry } from '@/types'
import PokemonCard from '@/components/molecules/cards/PokemonCard.vue'
import PixelDioramaHeader from '@/components/molecules/meadow/PixelDioramaHeader.vue'

const DEFAULT_BOX_SIZE = 16 // 4x4 grid
const MINI_BOX_SIZE = 30 // 6x5 PC box

const layoutStore = useLayoutStore()
const caughtPokemonStore = useCaughtPokemonStore()
const filterQueriesStore = useFilterQueriesStore()
const bottomDrawerStore = useBottomDrawerStore()
const dexBoxStore = useDexBoxStore()

// ******************************
// PROPS
// ******************************
const props = withDefaults(
  defineProps<{
    pokemonList: readonly PokemonEntry[]
    pokedexName?: string
  }>(),
  {
    pokedexName: 'national'
  }
)

// ******************************
// STATE & REFS
// ******************************
const stageRef = ref<HTMLElement | null>(null)
const gridRef = ref<HTMLElement | null>(null)
const pullDirection = ref<BoxTransitionDirection | null>(null)
const armedDirection = ref<BoxTransitionDirection | null>(null)
const isTransitioning = ref(false)

let activePointerId: number | null = null
let pointerStartX = 0
let pointerStartY = 0
let isDraggingVertical = false
let suppressNextClick = false
let clickSuppressTimer: ReturnType<typeof setTimeout> | null = null
let wheelAccumulated = 0
let wheelSettleTimer: ReturnType<typeof setTimeout> | null = null
let wheelCooldownUntil = 0
let activeExitTween: gsap.core.Tween | null = null
let activeEnterTween: gsap.core.Tween | null = null
let activePullTween: gsap.core.Tween | null = null

// ******************************
// COMPUTED
// ******************************
const layoutType = computed(() => layoutStore.gridLayoutType)
const boxSize = computed(() => (layoutType.value === 'mini' ? MINI_BOX_SIZE : DEFAULT_BOX_SIZE))
const dexGroup = computed(() => getDexGroupByPokedexName(props.pokedexName))

const totalBoxes = computed(() => {
  return Math.max(1, Math.ceil(props.pokemonList.length / boxSize.value))
})

const boxIndex = computed(() => {
  const stored = dexBoxStore.getBoxIndex(props.pokedexName)
  return Math.min(Math.max(0, stored), totalBoxes.value - 1)
})

const hasPrevBox = computed(() => boxIndex.value > 0)
const hasNextBox = computed(() => boxIndex.value < totalBoxes.value - 1)

const currentBoxPokemon = computed<readonly PokemonEntry[]>(() => {
  const start = boxIndex.value * boxSize.value
  return props.pokemonList.slice(start, start + boxSize.value)
})

const boxCaughtCount = computed(() => {
  return currentBoxPokemon.value.filter((entry) => caughtPokemonStore.isCaught(dexGroup.value, entry.id)).length
})

const isFiltered = computed(() => {
  return (
    Boolean(filterQueriesStore.searchQuery.trim()) ||
    filterQueriesStore.selectedRegions.length > 0 ||
    filterQueriesStore.selectedTypes.length > 0
  )
})

const getRangeLabel = (items: readonly PokemonEntry[]): string => {
  const first = items[0]
  const last = items[items.length - 1]
  if (!first || !last) return ''
  if (filterQueriesStore.selectedSortOption.startsWith('name')) {
    const startLetter = first.displayName.slice(0, 3)
    const endLetter = last.displayName.slice(0, 3)
    return `${startLetter}–${endLetter}`
  }
  return `#${formatDexNumber(first, props.pokedexName)}–#${formatDexNumber(last, props.pokedexName)}`
}

const dioramaCaption = computed(() => {
  if (isFiltered.value) {
    return `Search · ${props.pokemonList.length} found`
  }
  const range = getRangeLabel(currentBoxPokemon.value)
  const count = `(${boxCaughtCount.value}/${currentBoxPokemon.value.length})`
  return range ? `Box ${boxIndex.value + 1} · ${range} ${count}` : `Box ${boxIndex.value + 1} ${count}`
})

// ******************************
// GSAP ANIMATION & TRANSITION
// ******************************
const clearTimers = () => {
  if (wheelSettleTimer !== null) {
    clearTimeout(wheelSettleTimer)
    wheelSettleTimer = null
  }
  if (clickSuppressTimer !== null) {
    clearTimeout(clickSuppressTimer)
    clickSuppressTimer = null
  }
}

const killActiveAnimations = (clearStyles = true) => {
  activeExitTween?.kill()
  activeExitTween = null
  activeEnterTween?.kill()
  activeEnterTween = null
  activePullTween?.kill()
  activePullTween = null

  if (clearStyles && gridRef.value) {
    gsap.set(gridRef.value, { clearProps: 'transform' })
    const tiles = gridRef.value.querySelectorAll('.pokemon-cards-container__inner')
    if (tiles.length > 0) {
      gsap.set(tiles, { clearProps: 'transform,opacity' })
    }
  }
}

const resetPullState = (animateBounceBack: boolean) => {
  pullDirection.value = null
  armedDirection.value = null
  wheelAccumulated = 0
  if (wheelSettleTimer !== null) {
    clearTimeout(wheelSettleTimer)
    wheelSettleTimer = null
  }

  if (!gridRef.value) return
  if (animateBounceBack && !prefersReducedMotion()) {
    activePullTween?.kill()
    activePullTween = gsap.to(gridRef.value, {
      y: 0,
      duration: 0.42,
      ease: 'elastic.out(1, 0.55)',
      overwrite: 'auto',
      clearProps: 'transform',
      onComplete: () => {
        activePullTween = null
      }
    })
  } else {
    gsap.set(gridRef.value, { y: 0, clearProps: 'transform' })
  }
}

const transitionToBox = (targetIndex: number, direction: BoxTransitionDirection) => {
  const clampedTarget = Math.min(Math.max(0, Math.floor(targetIndex)), totalBoxes.value - 1)
  if (clampedTarget === boxIndex.value) {
    resetPullState(true)
    return
  }

  pullDirection.value = null
  armedDirection.value = null
  wheelAccumulated = 0
  if (wheelSettleTimer !== null) {
    clearTimeout(wheelSettleTimer)
    wheelSettleTimer = null
  }

  if (isTransitioning.value) {
    killActiveAnimations(true)
  }

  if (prefersReducedMotion() || !gridRef.value) {
    isTransitioning.value = false
    dexBoxStore.setBoxIndex(props.pokedexName, clampedTarget, totalBoxes.value)
    if (stageRef.value) stageRef.value.scrollTop = 0
    resetPullState(false)
    return
  }

  isTransitioning.value = true
  const currentTiles = Array.from(gridRef.value.querySelectorAll<HTMLElement>('.pokemon-cards-container__inner'))
  const [rows, cols] = getBoxGridShape(currentTiles.length, layoutType.value)
  const exitY = direction === 'next' ? -18 : 18

  activePullTween?.kill()
  activePullTween = gsap.to(gridRef.value, {
    y: direction === 'next' ? -10 : 10,
    duration: 0.14,
    ease: 'power2.in',
    overwrite: 'auto',
    onComplete: () => {
      activePullTween = null
    }
  })

  activeExitTween = gsap.to(currentTiles, {
    y: exitY,
    opacity: 0,
    scale: 0.94,
    duration: 0.11,
    ease: 'power2.in',
    stagger: {
      amount: 0.06,
      grid: [rows, cols],
      axis: 'y',
      from: direction === 'next' ? 'start' : 'end'
    },
    onComplete: async () => {
      activeExitTween = null
      dexBoxStore.setBoxIndex(props.pokedexName, clampedTarget, totalBoxes.value)
      if (stageRef.value) stageRef.value.scrollTop = 0
      await nextTick()

      if (!gridRef.value) {
        isTransitioning.value = false
        return
      }

      gsap.set(gridRef.value, { y: 0, clearProps: 'transform' })
      const nextTiles = Array.from(gridRef.value.querySelectorAll<HTMLElement>('.pokemon-cards-container__inner'))
      const [nextRows, nextCols] = getBoxGridShape(nextTiles.length, layoutType.value)
      const enterFromY = direction === 'next' ? 22 : -22

      activeEnterTween = gsap.fromTo(
        nextTiles,
        {
          y: enterFromY,
          opacity: 0,
          scale: 0.92
        },
        {
          y: 0,
          opacity: 1,
          scale: 1,
          duration: 0.21,
          ease: 'back.out(1.65)',
          stagger: {
            amount: 0.07,
            grid: [nextRows, nextCols],
            axis: 'y',
            from: direction === 'next' ? 'start' : 'end'
          },
          clearProps: 'transform,opacity',
          onComplete: () => {
            activeEnterTween = null
            isTransitioning.value = false
          }
        }
      )
    }
  })
}

// ******************************
// NAVIGATION & ACTIONS
// ******************************
const goToPreviousBox = () => {
  if (hasPrevBox.value) {
    transitionToBox(boxIndex.value - 1, 'prev')
  }
}

const goToNextBox = () => {
  if (hasNextBox.value) {
    transitionToBox(boxIndex.value + 1, 'next')
  }
}

const handleStepKey = (direction: BoxTransitionDirection) => {
  if (direction === 'next') {
    goToNextBox()
  } else {
    goToPreviousBox()
  }
}

const openBoxJumpDrawer = () => {
  const summaries: BoxSummaryItem[] = []
  const size = boxSize.value
  for (let i = 0; i < totalBoxes.value; i++) {
    const slice = props.pokemonList.slice(i * size, (i + 1) * size)
    const caught = slice.filter((entry) => caughtPokemonStore.isCaught(dexGroup.value, entry.id)).length
    summaries.push({
      index: i,
      label: `Box ${i + 1}`,
      rangeText: getRangeLabel(slice),
      caught,
      total: slice.length,
      isComplete: slice.length > 0 && caught >= slice.length
    })
  }
  dexBoxStore.setJumpContext(props.pokedexName, summaries)
  bottomDrawerStore.openDrawer('box-jump', '72%')
}

const handleInspectPokemon = (pokemon: PokemonEntry) => {
  dexBoxStore.openInspect({
    pokemon,
    pokedexName: props.pokedexName,
    dexGroup: dexGroup.value
  })
}

// ******************************
// GESTURE & WHEEL DETENTS
// ******************************
const isAtTopEdge = (): boolean => {
  const stage = stageRef.value
  return !stage || stage.scrollTop <= 2
}

const isAtBottomEdge = (): boolean => {
  const stage = stageRef.value
  return !stage || stage.scrollTop + stage.clientHeight >= stage.scrollHeight - 2
}

const handlePointerDown = (event: PointerEvent) => {
  if (event.button && event.button !== 0) return
  if (isTransitioning.value) return
  if ((event.target as HTMLElement | null)?.closest('.box-edge-cue')) return

  activePointerId = event.pointerId
  pointerStartX = event.clientX
  pointerStartY = event.clientY
  isDraggingVertical = false
}

const handlePointerMove = (event: PointerEvent) => {
  if (activePointerId !== event.pointerId || isTransitioning.value) return
  const dx = event.clientX - pointerStartX
  const dy = event.clientY - pointerStartY

  if (!isDraggingVertical) {
    if (Math.abs(dy) < BOX_DRAG_START_PX || Math.abs(dy) <= Math.abs(dx) * 1.2) return
    if (dy < 0 && !isAtBottomEdge()) return
    if (dy > 0 && !isAtTopEdge()) return

    isDraggingVertical = true
    suppressNextClick = true
    ;(event.currentTarget as HTMLElement | null)?.setPointerCapture?.(event.pointerId)
  }

  const dir: BoxTransitionDirection = dy < 0 ? 'next' : 'prev'
  const hasTarget = dir === 'next' ? hasNextBox.value : hasPrevBox.value
  pullDirection.value = hasTarget ? dir : null
  armedDirection.value = hasTarget && Math.abs(dy) >= BOX_PULL_COMMIT_PX ? dir : null

  if (gridRef.value && !prefersReducedMotion()) {
    const visualY = computeRubberBandOffset(dy, hasTarget)
    gsap.set(gridRef.value, { y: visualY })
  }
}

const scheduleClickSuppressionClear = () => {
  if (clickSuppressTimer !== null) clearTimeout(clickSuppressTimer)
  clickSuppressTimer = setTimeout(() => {
    suppressNextClick = false
    clickSuppressTimer = null
  }, 80)
}

const handlePointerEnd = (event: PointerEvent) => {
  if (activePointerId !== event.pointerId) return
  try {
    ;(event.currentTarget as HTMLElement | null)?.releasePointerCapture?.(event.pointerId)
  } catch {
    // Ignore when pointer capture was not acquired
  }
  activePointerId = null

  if (!isDraggingVertical) return
  isDraggingVertical = false
  scheduleClickSuppressionClear()

  if (armedDirection.value === 'next' && hasNextBox.value) {
    transitionToBox(boxIndex.value + 1, 'next')
  } else if (armedDirection.value === 'prev' && hasPrevBox.value) {
    transitionToBox(boxIndex.value - 1, 'prev')
  } else {
    resetPullState(true)
  }
}

const handlePointerCancel = () => {
  activePointerId = null
  if (!isDraggingVertical) return
  isDraggingVertical = false
  scheduleClickSuppressionClear()
  resetPullState(true)
}

const handleStageClickCapture = (event: MouseEvent) => {
  if (!suppressNextClick) return
  event.stopPropagation()
  event.preventDefault()
  suppressNextClick = false
  if (clickSuppressTimer !== null) {
    clearTimeout(clickSuppressTimer)
    clickSuppressTimer = null
  }
}

const handleTouchMove = (event: TouchEvent) => {
  if (isDraggingVertical && event.cancelable) {
    event.preventDefault()
  }
}

const handleWheel = (event: WheelEvent) => {
  if (event.deltaY === 0 || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return
  if (event.deltaY > 0 && !isAtBottomEdge()) return
  if (event.deltaY < 0 && !isAtTopEdge()) return

  if (event.cancelable) {
    event.preventDefault()
  }

  if (isTransitioning.value || Date.now() < wheelCooldownUntil) return

  if (wheelAccumulated !== 0 && Math.sign(wheelAccumulated) !== Math.sign(event.deltaY)) {
    wheelAccumulated = event.deltaY
  } else {
    wheelAccumulated += event.deltaY
  }

  const dir: BoxTransitionDirection = wheelAccumulated > 0 ? 'next' : 'prev'
  const hasTarget = dir === 'next' ? hasNextBox.value : hasPrevBox.value
  pullDirection.value = hasTarget ? dir : null

  if (gridRef.value && !prefersReducedMotion()) {
    const visualY = computeRubberBandOffset(-wheelAccumulated, hasTarget)
    activePullTween = gsap.to(gridRef.value, {
      y: visualY,
      duration: 0.1,
      ease: 'power2.out',
      overwrite: 'auto'
    })
  }

  if (wheelSettleTimer !== null) {
    clearTimeout(wheelSettleTimer)
    wheelSettleTimer = null
  }

  if (hasTarget && Math.abs(wheelAccumulated) >= BOX_WHEEL_COMMIT_PX) {
    armedDirection.value = dir
    wheelAccumulated = 0
    wheelCooldownUntil = Date.now() + BOX_WHEEL_COOLDOWN_MS
    transitionToBox(dir === 'next' ? boxIndex.value + 1 : boxIndex.value - 1, dir)
    return
  }

  wheelSettleTimer = setTimeout(() => {
    wheelSettleTimer = null
    resetPullState(true)
  }, BOX_WHEEL_SETTLE_MS)
}

// ******************************
// WATCHERS & LIFECYCLE
// ******************************
watch(
  () => dexBoxStore.jumpRequestId,
  () => {
    const req = dexBoxStore.pendingJump
    if (!req || req.dexName !== props.pokedexName) return
    dexBoxStore.clearPendingJump()
    if (req.index === boxIndex.value) return
    const dir: BoxTransitionDirection = req.index > boxIndex.value ? 'next' : 'prev'
    transitionToBox(req.index, dir)
  }
)

// Reset to Box 1 when active filters/search/sort, layout, or dex changes
watch(
  () =>
    [
      props.pokedexName,
      layoutType.value,
      filterQueriesStore.searchQuery,
      filterQueriesStore.selectedSortOption,
      filterQueriesStore.selectedRegions.join(','),
      filterQueriesStore.selectedTypes.join(',')
    ] as const,
  () => {
    killActiveAnimations(true)
    isTransitioning.value = false
    resetPullState(false)
    dexBoxStore.setBoxIndex(props.pokedexName, 0, totalBoxes.value)
    if (stageRef.value) stageRef.value.scrollTop = 0
  }
)

// Clamp active box index if list shrinks
watch(
  () => [totalBoxes.value, props.pokedexName] as const,
  ([boxes, dex]) => {
    const current = dexBoxStore.getBoxIndex(dex)
    if (current >= boxes) {
      dexBoxStore.setBoxIndex(dex, Math.max(0, boxes - 1), boxes)
    }
  }
)

onMounted(() => {
  stageRef.value?.addEventListener('touchmove', handleTouchMove, { passive: false })
})

onDeactivated(() => {
  clearTimers()
  killActiveAnimations(true)
  isTransitioning.value = false
  activePointerId = null
  isDraggingVertical = false
  suppressNextClick = false
  resetPullState(false)
})

onBeforeUnmount(() => {
  stageRef.value?.removeEventListener('touchmove', handleTouchMove)
  clearTimers()
  killActiveAnimations(true)
})
</script>

<style lang="scss" scoped>
.dex-layout {
  width: 100%;
  height: 100%;
  padding: $Space1 $Space3 $Space1;
  display: flex;
  flex-direction: column;
  gap: $Space2;
  overflow: hidden;
  outline: none;
}

.meadow-box-stage {
  position: relative;
  flex: 1;
  min-height: 0;
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: space-between;
  gap: $Space1;
  padding: $Space1 0 $Space2;
  overflow-y: auto;
  overflow-x: hidden;
  overscroll-behavior-y: contain;
}

.pokemon-cards-container {
  width: 100%;
  margin: auto 0;
  display: grid;
  align-content: center;
  justify-items: stretch;
  will-change: transform;

  &.box-layout-default {
    max-width: 540px;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: $Space2 $Space1;
  }

  &.box-layout-mini {
    max-width: 640px;
    grid-template-columns: repeat(6, minmax(0, 1fr));
    gap: $Space2 3px;

    @media (min-width: 480px) {
      gap: $Space2 $Space1;
    }
  }

  &__inner {
    width: 100%;
    aspect-ratio: 1 / 1.1;
  }

  .box-layout-mini &__inner {
    aspect-ratio: 1 / 1;
  }
}

.box-edge-cue {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px $Space3;
  min-height: 28px;
  border-radius: $RadiusPill;
  @include meadow-card;
  @include text-caption;
  font-weight: 600;
  color: $InkMuted;
  opacity: 0.72;
  transition:
    opacity $DurFast $EaseOut,
    transform $DurFast $EaseOut,
    color $DurFast $EaseOut,
    border-color $DurFast $EaseOut,
    background-color $DurFast $EaseOut;
  @include pressable;
  @include focus-ring;

  &__arrow {
    font-weight: 700;
    line-height: 1;
  }

  &.is-pulling {
    opacity: 0.94;
    color: $Ink;
    transform: scale(1.03);
  }

  &.is-armed {
    opacity: 1;
    color: $OnAccent;
    background-color: $Accent;
    border-color: $Accent;
    transform: scale(1.07);
  }
}
</style>
