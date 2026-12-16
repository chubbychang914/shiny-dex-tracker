<template>
  <section
    class="game-dex-stats"
    :class="{ 'game-dex-stats--complete': isComplete, 'game-dex-stats--sheet': sheet }"
    :style="sheetDragStyle"
    :aria-label="`${game.displayName} shiny stats`"
  >
    <div
      v-if="sheet"
      class="game-dex-stats__sheet-bar"
      @pointerdown="handleSheetPointerDown"
      @pointermove="handleSheetPointerMove"
      @pointerup="handleSheetPointerUp"
      @pointercancel="handleSheetPointerUp"
    >
      <span
        class="game-dex-stats__grabber"
        aria-hidden="true"
      />
      <button
        type="button"
        class="game-dex-stats__close"
        aria-label="Close stats"
        @pointerdown.stop
        @click="emit('back')"
      >
        <AppIcon
          name="close"
          :size="20"
        />
      </button>
    </div>
    <div class="game-dex-stats__inner">
      <div class="game-stats__hero">
        <div class="game-stats__header">
          <div class="game-stats__meta">
            <div class="game-stats__icons">
              <img
                v-for="iconKey in game.gameIconList"
                :key="iconKey"
                :src="GAME_ICONS[iconKey]"
                :alt="game.displayName"
              />
            </div>
            <h2
              ref="titleRef"
              class="game-stats__title"
              tabindex="-1"
            >
              {{ game.displayName }}
            </h2>
            <p class="game-stats__subtitle">{{ visual.subtitle }}</p>
          </div>

          <div
            class="radial-ring"
            role="img"
            :aria-label="`${groupProgress.percent}% complete`"
          >
            <svg
              class="radial-ring__svg"
              viewBox="0 0 72 72"
              aria-hidden="true"
            >
              <circle
                class="radial-ring__track"
                cx="36"
                cy="36"
                :r="RING_RADIUS"
              />
              <circle
                class="radial-ring__fill"
                cx="36"
                cy="36"
                :r="RING_RADIUS"
                :stroke-dasharray="RING_CIRCUMFERENCE"
                :stroke-dashoffset="ringDashOffset"
              />
            </svg>
            <span
              class="radial-ring__label"
              aria-hidden="true"
            >
              {{ groupProgress.percent }}%
            </span>
          </div>
        </div>

        <div class="game-stats__tiles">
          <div class="stat-tile">
            <span class="stat-tile__value stat-tile__value--caught">{{ groupProgress.caught }}</span>
            <span class="stat-tile__label">Caught</span>
          </div>
          <div class="stat-tile">
            <span class="stat-tile__value">{{ remainingCount }}</span>
            <span class="stat-tile__label">Remaining</span>
          </div>
          <div class="stat-tile">
            <span class="stat-tile__value">{{ groupProgress.total }}</span>
            <span class="stat-tile__label">Total</span>
          </div>
        </div>

        <div class="game-stats__progress-wrap">
          <div
            class="game-stats__bar"
            role="progressbar"
            :aria-label="`${game.displayName} progress`"
            :aria-valuenow="groupProgress.caught"
            aria-valuemin="0"
            :aria-valuemax="groupProgress.total"
          >
            <div
              class="game-stats__bar-fill"
              :style="{ width: `${groupProgress.percent}%` }"
            />
          </div>

          <p
            v-if="isComplete"
            class="game-stats__complete-banner"
          >
            <AppIcon
              name="sparkle"
              :size="16"
            />
            <span>{{ game.displayName }} complete — {{ groupProgress.caught }} / {{ groupProgress.total }}</span>
          </p>
          <p
            v-else
            class="game-stats__telemetry"
          >
            {{ groupProgress.caught }} / {{ groupProgress.total }} shinies
          </p>
        </div>
      </div>

      <div class="game-stats__section">
        <h3 class="game-stats__section-title">Pokédexes</h3>
        <div class="game-stats__dex-list">
          <button
            v-for="dex in dexRows"
            :key="dex.pokedexName"
            type="button"
            class="dex-row"
            @click="emit('selectDex', dex.pokedexName)"
          >
            <div class="dex-row__top">
              <div class="dex-row__name-wrap">
                <span class="dex-row__tag">{{ dex.tag }}</span>
                <span class="dex-row__name">{{ dex.displayName }} Pokédex</span>
              </div>
              <span class="dex-row__count">
                <span>{{ dex.caught }} / {{ dex.total }}</span>
                <span class="dex-row__pct">{{ dex.percent }}%</span>
                <AppIcon
                  name="chevron"
                  :size="16"
                />
              </span>
            </div>

            <div class="dex-row__bar">
              <div
                class="dex-row__bar-fill"
                :style="{ width: `${dex.percent}%` }"
              />
            </div>
          </button>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import type { AllPokedexGroupsItem, GameCardVisualMeta, GameGroupMeta, GameProgressSnapshot } from '@/types'
import { GAME_ICONS } from '@/constants/referenceData'
import { toPercent } from '@/utils/helpers'
import AppIcon from '@/components/atoms/AppIcon.vue'

const RING_RADIUS = 29
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS

const props = withDefaults(
  defineProps<{
    game: GameGroupMeta
    visual: GameCardVisualMeta
    dexList: readonly AllPokedexGroupsItem[]
    groupProgress: GameProgressSnapshot
    dexProgressMap: Readonly<Record<string, { caught: number; total: number }>>
    active?: boolean
    sheet?: boolean
  }>(),
  {
    active: true,
    sheet: false
  }
)

const emit = defineEmits<{
  back: []
  selectDex: [pokedexName: string]
}>()

// ******************************
// STATE
// ******************************
// Back lives in the navbar; focus lands on the title so screen readers start at the game name
const titleRef = ref<HTMLElement | null>(null)
const dragOffset = ref(0)
const isDraggingSheet = ref(false)
let dragPointerId: number | null = null
let dragStartY = 0
let dragLastY = 0
let dragLastTime = 0
let dragVelocity = 0

// ******************************
// COMPUTED
// ******************************
const sheetDragStyle = computed(() => {
  if (!props.sheet || (!isDraggingSheet.value && dragOffset.value === 0)) return undefined
  return {
    transform: `translateY(${dragOffset.value}px)`,
    transition: isDraggingSheet.value ? 'none' : undefined
  }
})
const isComplete = computed(() => props.groupProgress.total > 0 && props.groupProgress.percent >= 100)

const remainingCount = computed(() => Math.max(0, props.groupProgress.total - props.groupProgress.caught))

const ringDashOffset = computed(() => {
  const clamped = Math.max(0, Math.min(100, props.groupProgress.percent))
  return RING_CIRCUMFERENCE * (1 - clamped / 100)
})

const dexRows = computed(() => {
  return props.dexList.map((dex) => {
    const { caught, total } = props.dexProgressMap[dex.pokedexName] ?? { caught: 0, total: 0 }
    return {
      pokedexName: dex.pokedexName,
      displayName: dex.displayName,
      tag: dex.dexTag ?? 'Base',
      caught,
      total,
      percent: toPercent(caught, total)
    }
  })
})

// ******************************
// SHEET DRAG DISMISSAL
// ******************************
const handleSheetPointerDown = (event: PointerEvent) => {
  if (!props.sheet || dragPointerId !== null || event.button > 0) return
  dragPointerId = event.pointerId
  dragStartY = event.clientY
  dragLastY = event.clientY
  dragLastTime = event.timeStamp
  dragVelocity = 0
  isDraggingSheet.value = true
  try {
    ;(event.currentTarget as Element | null)?.setPointerCapture?.(event.pointerId)
  } catch {
    // Pointer already lifted before capture
  }
}

const handleSheetPointerMove = (event: PointerEvent) => {
  if (!props.sheet || event.pointerId !== dragPointerId) return
  const dy = event.clientY - dragStartY
  const dt = Math.max(1, event.timeStamp - dragLastTime)
  dragVelocity = (event.clientY - dragLastY) / dt
  dragLastY = event.clientY
  dragLastTime = event.timeStamp
  dragOffset.value = dy > 0 ? dy : dy * 0.15
}

const handleSheetPointerUp = (event: PointerEvent) => {
  if (event.pointerId !== dragPointerId) return
  dragPointerId = null
  isDraggingSheet.value = false
  if (event.type !== 'pointercancel' && (dragOffset.value > 72 || (dragOffset.value > 20 && dragVelocity > 0.45))) {
    emit('back')
    return
  }
  dragOffset.value = 0
}

// ******************************
// LIFECYCLE
// ******************************
const handleKeydown = (event: KeyboardEvent) => {
  if (event.key === 'Escape') {
    event.preventDefault()
    emit('back')
  }
}

watch(
  () => props.active,
  (isActive) => {
    window.removeEventListener('keydown', handleKeydown)
    if (isActive) {
      dragOffset.value = 0
      window.addEventListener('keydown', handleKeydown)
      nextTick(() => {
        titleRef.value?.focus({ preventScroll: true })
      })
    }
  },
  { immediate: true }
)

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeydown)
})
</script>

<style lang="scss" scoped>
// Progress bar shared by the game summary and each Pokédex row (only the height differs)
%progress-track {
  width: 100%;
  border-radius: $RadiusPill;
  background-color: $Surface2;
  overflow: hidden;
}

%progress-fill {
  height: 100%;
  border-radius: inherit;
  background-color: $Accent;
  transition: width $DurBase $EaseOut;

  .game-dex-stats--complete & {
    background-color: $Shiny;
  }
}

.game-dex-stats {
  width: 100%;
  height: 100%;
  overflow-y: auto;
  @include meadow-ground;
  color: $Ink;

  &__inner {
    width: 100%;
    max-width: 640px;
    margin: 0 auto;
    padding: $Space3 $Space4 calc(#{$Space6} + var(--dock-clearance, 0px));
    display: flex;
    flex-direction: column;
    gap: $Space4;
    opacity: var(--morph-content-opacity, 1);
  }

  &--complete .stat-tile__value--caught {
    color: $ShinyInk;
  }

  &__sheet-bar {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    height: $SizeTap;
    cursor: grab;
    touch-action: none;
    user-select: none;

    &:active {
      cursor: grabbing;
    }
  }

  &__grabber {
    width: 36px;
    height: 4px;
    border-radius: $RadiusPill;
    background-color: $BorderStrong;
    opacity: 0.55;
  }

  &__close {
    position: absolute;
    top: 0;
    right: $Space2;
    display: grid;
    place-items: center;
    width: $SizeTap;
    height: $SizeTap;
    border-radius: $RadiusPill;
    color: $InkMuted;
    @include pressable;
    @include focus-ring;

    &:hover {
      color: $Ink;
      background-color: $Surface2;
    }
  }

  &--sheet {
    pointer-events: auto;
    width: 100%;
    max-width: 680px;
    height: 100%;
    margin: 0 auto;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    background-color: $Surface1;
    background-image: $HdKeyLight;
    border-radius: $RadiusSheet $RadiusSheet 0 0;
    border: 2px solid color-mix(in srgb, $Accent 38%, $MeadowBorder);
    border-bottom: none;
    // Bottom apron keeps spring overshoot from revealing a gap below the sheet
    box-shadow:
      inset 0 1px 0 $GlassHighlight,
      $ShadowOverlay,
      0 64px 0 0 $Surface1;
    transition: transform $DurBase $EaseSpring;

    .game-dex-stats__inner {
      flex: 1;
      min-height: 0;
      overflow-y: auto;
      overscroll-behavior: contain;
      padding: $Space1 $Space4 calc(#{$Space5} + var(--dock-clearance, 0px));
      gap: $Space3;
    }

    .game-stats__hero {
      padding: 0;
      background: none;
      border: none;
      box-shadow: none;
      border-radius: 0;
      gap: $Space3;
    }

    .dex-row {
      background-color: $Surface2;
      background-image: $HdKeyLight;
      border: 1.5px solid color-mix(in srgb, $Accent 34%, $Border);
      box-shadow:
        inset 0 1px 0 $GlassHighlight,
        $ShadowRaised;
    }

    .dex-row__bar {
      background-color: $Surface1;
    }
  }
}

.game-stats {
  &__hero {
    padding: $Space4;
    @include card-frame;
    display: flex;
    flex-direction: column;
    gap: $Space4;
  }

  &__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: $Space3;
  }

  &__meta {
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: $Space1;
  }

  &__icons {
    display: flex;
    align-items: center;
    gap: $Space1;

    img {
      width: 32px;
      height: 32px;
      object-fit: contain;
    }
  }

  &__title {
    @include text-title;
    color: $Ink;
    outline: none;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__subtitle {
    @include text-caption;
    color: $InkMuted;
  }

  &__tiles {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: $Space2;
  }

  &__progress-wrap {
    display: flex;
    flex-direction: column;
    gap: $Space2;
  }

  &__bar {
    @extend %progress-track;
    height: 8px;
  }

  &__bar-fill {
    @extend %progress-fill;
  }

  &__telemetry {
    @include text-caption;
    color: $InkMuted;
    font-variant-numeric: tabular-nums;
  }

  &__complete-banner {
    display: inline-flex;
    align-items: center;
    gap: $Space1;
    @include text-label;
    color: $ShinyInk;
    font-variant-numeric: tabular-nums;
  }

  &__section {
    display: flex;
    flex-direction: column;
    gap: $Space2;
  }

  &__section-title {
    @include text-overline;
    padding-left: 2px;
  }

  &__dex-list {
    display: flex;
    flex-direction: column;
    gap: $Space2;
  }
}

.stat-tile {
  padding: $Space3 $Space2;
  border-radius: $RadiusCard;
  background-color: $Surface2;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 2px;

  &__value {
    @include text-stat;
    font-size: 22px;
    line-height: 28px;
    color: $Ink;
  }

  &__label {
    @include text-caption;
    color: $InkMuted;
  }
}

.radial-ring {
  position: relative;
  width: 72px;
  height: 72px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;

  &__svg {
    width: 72px;
    height: 72px;
    transform: rotate(-90deg);
  }

  &__track {
    fill: none;
    stroke: $Surface2;
    stroke-width: 5.5;
  }

  &__fill {
    fill: none;
    stroke: $Accent;
    stroke-width: 5.5;
    stroke-linecap: round;
    transition: stroke-dashoffset $DurBase $EaseOut;

    .game-dex-stats--complete & {
      stroke: $Shiny;
    }
  }

  &__label {
    position: absolute;
    @include text-label;
    font-size: 14px;
    font-variant-numeric: tabular-nums;
    color: $Ink;
  }
}

.dex-row {
  width: 100%;
  padding: $Space4;
  @include card-frame;
  display: flex;
  flex-direction: column;
  gap: $Space3;
  text-align: left;
  color: $Ink;
  @include pressable;
  @include focus-ring;

  &__top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: $Space2;
  }

  &__name-wrap {
    display: flex;
    align-items: center;
    gap: $Space2;
    min-width: 0;
  }

  &__tag {
    flex-shrink: 0;
    padding: 2px $Space2;
    border-radius: $RadiusSm;
    background-color: $AccentSoft;
    color: $AccentInk;
    @include text-caption;
    font-weight: 600;
  }

  &__name {
    @include text-heading;
    font-size: 15px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__count {
    display: inline-flex;
    align-items: center;
    gap: $Space2;
    flex-shrink: 0;
    @include text-label;
    font-variant-numeric: tabular-nums;
    color: $InkMuted;
  }

  &__pct {
    color: $Ink;
  }

  &__bar {
    @extend %progress-track;
    height: 6px;
  }

  &__bar-fill {
    @extend %progress-fill;
  }
}
</style>
