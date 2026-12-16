<template>
  <div
    class="dex-layout"
    tabindex="0"
    aria-label="Pokémon PC Box"
    @keydown.down.prevent="handleStepKey('next')"
    @keydown.right.prevent="handleStepKey('next')"
    @keydown.page-down.prevent="handleStepKey('next')"
    @keydown.up.prevent="handleStepKey('prev')"
    @keydown.left.prevent="handleStepKey('prev')"
    @keydown.page-up.prevent="handleStepKey('prev')"
  >
    <PixelDioramaHeader
      :title="dioramaCaption"
      :caught="boxCaughtCount"
      :total="currentBoxPokemon.length"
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
      <div
        ref="gridRef"
        class="pokemon-cards-container"
        :class="{
          'box-layout-default': layoutType === 'default',
          'box-layout-mini': layoutType === 'mini'
        }"
      >
        <div
          v-for="(pokemon, slotIndex) in currentBoxPokemon"
          :key="slotIndex"
          class="pokemon-cards-container__inner"
        >
          <PokemonCard
            :single-pokemon-data="pokemon"
            :layout-type="layoutType"
            :pokedex-name="pokedexName"
            :dex-group="dexGroup"
            :sprite-style="userPreferencesStore.spriteStyle"
            :show-shiny-sprites="userPreferencesStore.showShinySprites"
            :show-card-labels="userPreferencesStore.showCardLabels"
            :uncaught-card-style="userPreferencesStore.uncaughtCardStyle"
          />
        </div>
      </div>
    </div>

    <BoxPager
      v-if="totalBoxes > 1"
      :box-index="boxIndex"
      :total-boxes="totalBoxes"
      :pull-direction="pullDirection"
      :armed-direction="armedDirection"
      @prev="goToPreviousBox"
      @next="goToNextBox"
      @open="openBoxJumpDrawer"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onActivated, onBeforeUnmount, onDeactivated, onMounted, ref, watch } from 'vue'
import gsap from 'gsap'
import { useLayoutStore } from '@/stores/userPreferences/layout'
import { useUserPreferencesStore } from '@/stores/userPreferences/settings'
import { useCaughtPokemonStore } from '@/stores/caughtPokemon'
import { useFilterQueriesStore } from '@/stores/filterQueries'
import { useBottomDrawerStore } from '@/stores/bottomDrawer'
import { useDexBoxStore } from '@/stores/dexBox'
import { getDexGroupByPokedexName } from '@/constants/referenceData'
import { formatDexNumber, prefersReducedMotion } from '@/utils/helpers'
import { preloadSpriteImages } from '@/utils/spritePreload'
import {
  BOX_DRAG_START_PX,
  BOX_PULL_COMMIT_PX,
  BOX_WHEEL_COMMIT_PX,
  BOX_WHEEL_COOLDOWN_MS,
  BOX_WHEEL_SETTLE_MS,
  computeRubberBandOffset,
  getBoxGridShape,
  getBoxWheelDelta,
  type BoxTransitionDirection
} from '@/utils/boxTransition'
import type { BoxSummaryItem, PokemonEntry } from '@/types'
import PokemonCard from '@/components/molecules/cards/PokemonCard.vue'
import PixelDioramaHeader from '@/components/molecules/meadow/PixelDioramaHeader.vue'
import BoxPager from '@/components/molecules/meadow/BoxPager.vue'

const DEFAULT_BOX_SIZE = 16 // 4x4 grid
const MINI_BOX_SIZE = 30 // 6x5 PC box

const layoutStore = useLayoutStore()
const userPreferencesStore = useUserPreferencesStore()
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
let isDraggingHorizontal = false
let isDragReducedMotion = false
let suppressNextClick = false
let clickSuppressTimer: ReturnType<typeof setTimeout> | null = null
let wheelAccumulated = 0
let wheelSettleTimer: ReturnType<typeof setTimeout> | null = null
let wheelCooldownUntil = 0
let preloadIdleId: number | null = null
let preloadTimerId: ReturnType<typeof setTimeout> | null = null
let isViewActive = true
let activeExitTween: gsap.core.Tween | null = null
let activeEnterTween: gsap.core.Tween | null = null
let activePullTween: gsap.core.Tween | null = null
// The box a running transition is heading to, committed when its exit ends (or when it is fast-forwarded)
let pendingBoxIndex: number | null = null
// Bumped by every transition and fast-forward, so a superseded exit never starts its entrance
let transitionToken = 0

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
  const group = dexGroup.value
  let caught = 0
  for (const entry of currentBoxPokemon.value) {
    if (caughtPokemonStore.isCaught(group, entry.id)) caught += 1
  }
  return caught
})

const isFiltered = computed(() => {
  return (
    Boolean(filterQueriesStore.searchQuery.trim()) ||
    filterQueriesStore.selectedRegions.length > 0 ||
    filterQueriesStore.selectedTypes.length > 0
  )
})

const getRangeLabelFromBounds = (first: PokemonEntry | undefined, last: PokemonEntry | undefined): string => {
  if (!first || !last) return ''
  if (filterQueriesStore.selectedSortOption.startsWith('name')) {
    const startLetter = first.displayName.slice(0, 3)
    const endLetter = last.displayName.slice(0, 3)
    return `${startLetter}–${endLetter}`
  }
  return `#${formatDexNumber(first, props.pokedexName)}–#${formatDexNumber(last, props.pokedexName)}`
}

const getRangeLabel = (items: readonly PokemonEntry[]): string => {
  return getRangeLabelFromBounds(items[0], items[items.length - 1])
}

// Box number lives in the pager; the header shows what is in this box and its progress
const dioramaCaption = computed(() => {
  if (isFiltered.value) {
    return `Search · ${props.pokemonList.length} found`
  }
  const range = getRangeLabel(currentBoxPokemon.value)
  const count = `${boxCaughtCount.value} / ${currentBoxPokemon.value.length}`
  return range ? `${range} · ${count}` : count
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

const clearInlineAnimationStyles = (el: HTMLElement, clearOpacity = false) => {
  el.style.removeProperty('transform')
  el.style.removeProperty('translate')
  el.style.removeProperty('rotate')
  el.style.removeProperty('scale')
  if (clearOpacity) el.style.removeProperty('opacity')
  Reflect.deleteProperty(el, '_gsap')
}

const killActiveAnimations = (clearStyles = true) => {
  activeExitTween?.kill()
  activeExitTween = null
  activeEnterTween?.kill()
  activeEnterTween = null
  activePullTween?.kill()
  activePullTween = null

  if (clearStyles && gridRef.value) {
    clearInlineAnimationStyles(gridRef.value)
    gridRef.value.querySelectorAll<HTMLElement>('.pokemon-cards-container__inner').forEach((tile) => {
      clearInlineAnimationStyles(tile, true)
    })
  }
}

/**
 * Jump a running box transition to its end: commit its target box and clear every tween, so a new drag or
 * step can start at once instead of waiting for the animation.
 */
const finishTransition = () => {
  if (!isTransitioning.value) return
  transitionToken++
  killActiveAnimations(true)
  if (pendingBoxIndex !== null) {
    dexBoxStore.setBoxIndex(props.pokedexName, pendingBoxIndex, totalBoxes.value)
    if (stageRef.value) stageRef.value.scrollTop = 0
  }
  pendingBoxIndex = null
  isTransitioning.value = false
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
    const grid = gridRef.value
    activePullTween = gsap.to(grid, {
      x: 0,
      duration: 0.42,
      ease: 'elastic.out(1, 0.55)',
      overwrite: 'auto',
      onComplete: () => {
        clearInlineAnimationStyles(grid)
        activePullTween = null
      }
    })
  } else {
    activePullTween?.kill()
    activePullTween = null
    clearInlineAnimationStyles(gridRef.value)
  }
}

const transitionToBox = (targetIndex: number, direction: BoxTransitionDirection) => {
  finishTransition()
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

  if (prefersReducedMotion() || !gridRef.value) {
    isTransitioning.value = false
    dexBoxStore.setBoxIndex(props.pokedexName, clampedTarget, totalBoxes.value)
    if (stageRef.value) stageRef.value.scrollTop = 0
    resetPullState(false)
    return
  }

  isTransitioning.value = true
  pendingBoxIndex = clampedTarget
  const token = ++transitionToken
  const currentTiles = Array.from(gridRef.value.querySelectorAll<HTMLElement>('.pokemon-cards-container__inner'))
  const [rows, cols] = getBoxGridShape(currentTiles.length, layoutType.value)
  const exitX = direction === 'next' ? -18 : 18

  activePullTween?.kill()
  activePullTween = gsap.to(gridRef.value, {
    x: direction === 'next' ? -10 : 10,
    duration: 0.14,
    ease: 'power2.in',
    overwrite: 'auto',
    onComplete: () => {
      activePullTween = null
    }
  })

  activeExitTween = gsap.to(currentTiles, {
    x: exitX,
    opacity: 0,
    scale: 0.94,
    duration: 0.11,
    ease: 'power2.in',
    stagger: {
      amount: 0.06,
      grid: [rows, cols],
      axis: 'x',
      from: direction === 'next' ? 'start' : 'end'
    },
    onComplete: async () => {
      activeExitTween = null
      pendingBoxIndex = null
      dexBoxStore.setBoxIndex(props.pokedexName, clampedTarget, totalBoxes.value)
      if (stageRef.value) stageRef.value.scrollTop = 0
      await nextTick()
      // A drag or another step fast-forwarded this transition meanwhile
      if (token !== transitionToken) return

      if (!gridRef.value) {
        isTransitioning.value = false
        return
      }

      clearInlineAnimationStyles(gridRef.value)
      const nextTiles = Array.from(gridRef.value.querySelectorAll<HTMLElement>('.pokemon-cards-container__inner'))
      const [nextRows, nextCols] = getBoxGridShape(nextTiles.length, layoutType.value)
      const enterFromX = direction === 'next' ? 22 : -22

      activeEnterTween = gsap.fromTo(
        nextTiles,
        {
          x: enterFromX,
          opacity: 0,
          scale: 0.92
        },
        {
          x: 0,
          opacity: 1,
          scale: 1,
          duration: 0.21,
          ease: 'back.out(1.65)',
          stagger: {
            amount: 0.07,
            grid: [nextRows, nextCols],
            axis: 'x',
            from: direction === 'next' ? 'start' : 'end'
          },
          onComplete: () => {
            nextTiles.forEach((tile) => clearInlineAnimationStyles(tile, true))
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
  finishTransition()
  if (hasPrevBox.value) {
    transitionToBox(boxIndex.value - 1, 'prev')
  }
}

const goToNextBox = () => {
  finishTransition()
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
  const list = props.pokemonList
  const group = dexGroup.value
  for (let i = 0; i < totalBoxes.value; i++) {
    const start = i * size
    const end = Math.min(list.length, start + size)
    const total = end - start
    let caught = 0
    for (let j = start; j < end; j++) {
      if (caughtPokemonStore.isCaught(group, list[j]!.id)) caught += 1
    }
    summaries.push({
      index: i,
      label: `Box ${i + 1}`,
      rangeText: getRangeLabelFromBounds(list[start], list[end - 1]),
      caught,
      total,
      isComplete: total > 0 && caught >= total
    })
  }
  dexBoxStore.setJumpContext(props.pokedexName, summaries)
  bottomDrawerStore.openDrawer('box-jump', '72%')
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

  activePointerId = event.pointerId
  pointerStartX = event.clientX
  pointerStartY = event.clientY
  isDraggingHorizontal = false
  isDragReducedMotion = prefersReducedMotion()
}

const handlePointerMove = (event: PointerEvent) => {
  if (activePointerId !== event.pointerId) return
  const dx = event.clientX - pointerStartX
  const dy = event.clientY - pointerStartY

  if (!isDraggingHorizontal) {
    if (Math.abs(dx) < BOX_DRAG_START_PX || Math.abs(dx) <= Math.abs(dy) * 1.2) return

    // A swipe right after the last one: land that box now and drag on from it (no wait for the animation)
    finishTransition()
    isDraggingHorizontal = true
    suppressNextClick = true
    ;(event.currentTarget as HTMLElement | null)?.setPointerCapture?.(event.pointerId)
  }

  const dir: BoxTransitionDirection = dx < 0 ? 'next' : 'prev'
  const hasTarget = dir === 'next' ? hasNextBox.value : hasPrevBox.value
  pullDirection.value = hasTarget ? dir : null
  armedDirection.value = hasTarget && Math.abs(dx) >= BOX_PULL_COMMIT_PX ? dir : null

  if (gridRef.value && !isDragReducedMotion) {
    const visualX = computeRubberBandOffset(dx, hasTarget)
    gsap.set(gridRef.value, { x: visualX })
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

  if (!isDraggingHorizontal) return
  isDraggingHorizontal = false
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
  if (!isDraggingHorizontal) return
  isDraggingHorizontal = false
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
  if (isDraggingHorizontal && event.cancelable) {
    event.preventDefault()
  }
}

const handleWheel = (event: WheelEvent) => {
  const isHorizontal = event.deltaX !== 0 && Math.abs(event.deltaX) >= Math.abs(event.deltaY)
  const delta = isHorizontal
    ? event.deltaX
    : getBoxWheelDelta(event.deltaX, event.deltaY, isAtTopEdge(), isAtBottomEdge())
  if (delta === 0) return

  if (event.cancelable) {
    event.preventDefault()
  }

  if (isTransitioning.value || Date.now() < wheelCooldownUntil) return

  if (wheelAccumulated !== 0 && Math.sign(wheelAccumulated) !== Math.sign(delta)) {
    wheelAccumulated = delta
  } else {
    wheelAccumulated += delta
  }

  const dir: BoxTransitionDirection = wheelAccumulated > 0 ? 'next' : 'prev'
  const hasTarget = dir === 'next' ? hasNextBox.value : hasPrevBox.value
  pullDirection.value = hasTarget ? dir : null

  if (gridRef.value && !prefersReducedMotion()) {
    const visualX = computeRubberBandOffset(-wheelAccumulated, hasTarget)
    activePullTween = gsap.to(gridRef.value, {
      x: visualX,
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

const cancelScheduledPreload = () => {
  if (preloadIdleId !== null) {
    window.cancelIdleCallback?.(preloadIdleId)
    preloadIdleId = null
  }
  if (preloadTimerId !== null) {
    clearTimeout(preloadTimerId)
    preloadTimerId = null
  }
}

const scheduleAdjacentBoxPreload = () => {
  cancelScheduledPreload()
  if (!isViewActive || totalBoxes.value <= 1) return
  const nav = navigator as Navigator & { connection?: { saveData?: boolean } }
  if (nav.connection?.saveData) return

  const style = userPreferencesStore.spriteStyle
  const isShiny = userPreferencesStore.showShinySprites
  const current = boxIndex.value
  const size = boxSize.value
  const total = totalBoxes.value
  const list = props.pokemonList

  const run = () => {
    preloadIdleId = null
    preloadTimerId = null
    if (!isViewActive) return
    const targetBoxes = style === 'default' ? [current + 1, current - 1] : [current + 1]
    const ids: number[] = []
    for (const box of targetBoxes) {
      if (box < 0 || box >= total) continue
      const start = box * size
      const end = Math.min(list.length, start + size)
      for (let i = start; i < end; i++) {
        ids.push(list[i]!.id)
      }
    }
    if (ids.length > 0) preloadSpriteImages(ids, style, isShiny, true)
  }

  if (typeof window.requestIdleCallback === 'function') {
    preloadIdleId = window.requestIdleCallback(run, { timeout: 300 })
  } else {
    preloadTimerId = setTimeout(run, 150)
  }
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
    finishTransition()
    if (req.index === boxIndex.value) return
    const dir: BoxTransitionDirection = req.index > boxIndex.value ? 'next' : 'prev'
    transitionToBox(req.index, dir)
  }
)

const getFilterSignature = () =>
  [
    props.pokedexName,
    layoutType.value,
    filterQueriesStore.searchQuery,
    filterQueriesStore.selectedSortOption,
    filterQueriesStore.selectedRegions.join(','),
    filterQueriesStore.selectedTypes.join(',')
  ].join('|')

let lastFilterSignature = getFilterSignature()

const resetToFirstBox = () => {
  transitionToken++
  pendingBoxIndex = null
  killActiveAnimations(true)
  isTransitioning.value = false
  resetPullState(false)
  dexBoxStore.setBoxIndex(props.pokedexName, 0, totalBoxes.value)
  if (stageRef.value) stageRef.value.scrollTop = 0
}

// Reset to Box 1 when active filters/search/sort, layout, or dex changes (skip while hidden in keep-alive)
watch(getFilterSignature, (nextSignature) => {
  if (!isViewActive || nextSignature === lastFilterSignature) return
  lastFilterSignature = nextSignature
  resetToFirstBox()
})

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

watch(
  [
    boxIndex,
    () => props.pokemonList,
    () => userPreferencesStore.spriteStyle,
    () => userPreferencesStore.showShinySprites
  ],
  scheduleAdjacentBoxPreload,
  {
    flush: 'post'
  }
)

onMounted(() => {
  stageRef.value?.addEventListener('touchmove', handleTouchMove, { passive: false })
  scheduleAdjacentBoxPreload()
})

onActivated(() => {
  isViewActive = true
  scheduleAdjacentBoxPreload()
  void nextTick(() => {
    const nextSignature = getFilterSignature()
    if (isViewActive && nextSignature !== lastFilterSignature) {
      lastFilterSignature = nextSignature
      resetToFirstBox()
    }
  })
})

onDeactivated(() => {
  isViewActive = false
  cancelScheduledPreload()
  clearTimers()
  // Leaving mid-transition still lands on the box it was heading to
  finishTransition()
  activePointerId = null
  isDraggingHorizontal = false
  suppressNextClick = false
  resetPullState(false)
})

onBeforeUnmount(() => {
  stageRef.value?.removeEventListener('touchmove', handleTouchMove)
  cancelScheduledPreload()
  clearTimers()
  killActiveAnimations(true)
})
</script>

<style lang="scss" scoped>
.dex-layout {
  container: dex / size;
  width: 100%;
  height: 100%;
  padding: $Space1 $Space3;
  display: flex;
  flex-direction: column;
  gap: $Space2;
  overflow: hidden;
  outline: none;
}

// The stage is a size container so the box can fit both its width and its height
.meadow-box-stage {
  container: box-stage / size;
  position: relative;
  flex: 1;
  min-height: 0;
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  overflow-y: auto; // only scrolls when tiles hit their minimum size
  overflow-x: hidden;
  overscroll-behavior: contain;
  touch-action: pan-y; // sideways drags switch boxes; vertical drags still scroll if tiles hit min size
}

// Grid width = the smallest of: stage width, max width, and the width at which a full box fills the stage height.
// Rows are sized for a full box, so a partial last box keeps the same tile size and position.
.pokemon-cards-container {
  --col-gap: 3px;
  --row-gap: #{$Space2};
  --min-tile: 40px;
  // Keep a little room so upscaled pixel sprites in the last row don't overflow the stage
  --fit-h: calc(100cqh - #{$Space2});
  --fit-w: calc(
    (var(--fit-h) - (var(--rows) - 1) * var(--row-gap)) / var(--rows) / var(--tile-ratio) * var(--cols) +
      (var(--cols) - 1) * var(--col-gap)
  );
  --grid-w: max(
    calc(var(--cols) * var(--min-tile) + (var(--cols) - 1) * var(--col-gap)),
    min(100cqw, var(--box-max-w), var(--fit-w))
  );
  --tile-w: calc((var(--grid-w) - (var(--cols) - 1) * var(--col-gap)) / var(--cols));

  flex-shrink: 0;
  width: var(--grid-w);
  margin: auto 0;
  display: grid;
  grid-template-columns: repeat(var(--cols), var(--tile-w));
  grid-template-rows: repeat(var(--rows), calc(var(--tile-w) * var(--tile-ratio)));
  gap: var(--row-gap) var(--col-gap);

  &.box-layout-default {
    --cols: 4;
    --rows: 4;
    --tile-ratio: 1.1;
    --box-max-w: 540px;
    --col-gap: #{$Space1};
  }

  &.box-layout-mini {
    --cols: 6;
    --rows: 5;
    --tile-ratio: 1;
    --box-max-w: 640px;
  }

  &__inner {
    width: 100%;
    height: 100%;
    min-width: 0;
  }
}

@container box-stage (min-width: 480px) {
  .pokemon-cards-container.box-layout-mini {
    --col-gap: #{$Space1};
  }
}
</style>
