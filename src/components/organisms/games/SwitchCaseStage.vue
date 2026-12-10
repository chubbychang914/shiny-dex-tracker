<template>
  <section
    ref="stageRef"
    class="switch-stage"
    tabindex="0"
    aria-label="Nintendo Switch game cases carousel"
    @keydown.left.prevent="selectPrevious"
    @keydown.right.prevent="selectNext"
    @keydown.enter.prevent="requestOpenActive"
    @keydown.space.prevent="requestOpenActive"
  >
    <!-- Layered Collector's Showcase Backdrop -->
    <div
      v-if="activeItem"
      class="switch-stage__backdrop"
      :class="{ 'switch-stage__backdrop--dim': isChromeHidden }"
      aria-hidden="true"
    >
      <div
        class="switch-stage__orb switch-stage__orb--a"
        :style="{ background: `radial-gradient(circle, ${activeGlow} 0%, transparent 70%)` }"
      />
      <div
        class="switch-stage__orb switch-stage__orb--b"
        :style="{ background: `radial-gradient(circle, ${activeSecondaryGlow} 0%, transparent 72%)` }"
      />
      <div
        class="switch-stage__aura"
        :style="{ background: `radial-gradient(circle at 50% 45%, ${activeGlow} 0%, transparent 66%)` }"
      />
      <div class="switch-stage__vignette" />

      <div class="switch-stage__watermark">
        {{ activeItem.visual.regionWatermark }}
      </div>

      <svg
        class="switch-stage__pokeball-ring"
        :style="{ color: activeAccent }"
        viewBox="0 0 200 200"
        fill="none"
      >
        <circle
          cx="100"
          cy="100"
          r="88"
          stroke="currentColor"
          stroke-width="1"
        />
        <circle
          cx="100"
          cy="100"
          r="74"
          stroke="currentColor"
          stroke-width="0.75"
          stroke-dasharray="4 6"
        />
        <line
          x1="12"
          y1="100"
          x2="72"
          y2="100"
          stroke="currentColor"
          stroke-width="1"
        />
        <line
          x1="128"
          y1="100"
          x2="188"
          y2="100"
          stroke="currentColor"
          stroke-width="1"
        />
        <circle
          cx="100"
          cy="100"
          r="28"
          stroke="currentColor"
          stroke-width="1"
        />
        <circle
          cx="100"
          cy="100"
          r="12"
          stroke="currentColor"
          stroke-width="1"
        />
      </svg>
    </div>

    <!-- Floating Frosted HUD -->
    <div
      class="switch-stage__hud"
      :class="{ 'switch-stage__chrome--hidden': isChromeHidden }"
    >
      <button
        v-if="isWebGLSupported"
        type="button"
        class="frosted-pill switch-stage__spin-btn"
        :style="{ borderColor: isSpinInspect ? activeAccent : undefined }"
        :aria-pressed="isSpinInspect"
        :aria-label="isSpinInspect ? 'Exit 360° spin' : '360° spin'"
        :tabindex="isChromeHidden ? -1 : 0"
        @click="toggleSpinInspect"
      >
        <span
          class="switch-stage__spin-dot"
          :style="{ backgroundColor: isSpinInspect ? activeAccent : 'rgba(255, 255, 255, 0.45)' }"
        />
        <span>{{ isSpinInspect ? 'Done' : '360°' }}</span>
      </button>
    </div>

    <!-- Three.js WebGL Stage (or 3D CSS Fallback when WebGL is unavailable) -->
    <div
      v-if="isWebGLSupported"
      ref="canvasHostRef"
      class="switch-stage__canvas-host"
      :class="{ 'switch-stage__canvas-host--inspect': isSpinInspect }"
      @pointerdown="handlePointerDown"
      @pointermove="handlePointerMove"
      @pointerup="handlePointerUp"
      @pointercancel="handlePointerCancel"
    />

    <div
      v-else-if="activeItem"
      class="switch-stage__fallback"
    >
      <button
        ref="fallbackBtnRef"
        type="button"
        class="fallback-case"
        :class="{ 'fallback-case--flipping': props.flipState !== 'front' }"
        :style="{ visibility: isFallbackHidden ? 'hidden' : 'visible' }"
        :aria-label="`Open ${activeItem.game.displayName} stats`"
        @click="requestOpenActive"
      >
        <span
          class="fallback-case__box"
          :style="fallbackBoxStyle"
        >
          <span
            class="fallback-case__face fallback-case__face--front"
            :style="{
              background: `linear-gradient(155deg, ${activeItem.visual.gradientStart} 0%, ${activeItem.visual.gradientMid} 52%, ${activeItem.visual.gradientEnd} 100%)`,
              borderColor: activeAccent,
              boxShadow: `0 16px 34px rgba(0, 0, 0, 0.6), 0 0 24px ${activeGlow}`
            }"
          >
            <span class="fallback-case__top">
              <span
                class="fallback-case__switch-badge"
                aria-hidden="true"
              >
                SW
              </span>
              <span class="fallback-case__icons">
                <img
                  v-for="iconKey in activeItem.game.gameIconList"
                  :key="iconKey"
                  :src="GAME_ICONS[iconKey]"
                  :alt="activeItem.game.displayName"
                />
              </span>
            </span>

            <span class="fallback-case__art">
              <img
                :src="getPokemonSpriteUrl(activeItem.visual.mascotIds[0] ?? 25, 'artwork')"
                :alt="activeItem.game.displayName"
              />
            </span>

            <span class="fallback-case__footer">
              <span class="fallback-case__subtitle">{{ activeItem.visual.subtitle }}</span>
              <strong class="fallback-case__title">{{ activeItem.game.displayName }}</strong>
            </span>
          </span>
        </span>
      </button>
    </div>

    <!-- Frosted Left / Right Steppers -->
    <button
      v-if="items.length > 1"
      type="button"
      class="frosted-pill switch-stage__stepper switch-stage__stepper--prev"
      :class="{ 'switch-stage__chrome--hidden': isChromeHidden }"
      aria-label="Previous game case"
      :tabindex="isChromeHidden ? -1 : 0"
      @click="selectPrevious"
    >
      ‹
    </button>
    <button
      v-if="items.length > 1"
      type="button"
      class="frosted-pill switch-stage__stepper switch-stage__stepper--next"
      :class="{ 'switch-stage__chrome--hidden': isChromeHidden }"
      aria-label="Next game case"
      :tabindex="isChromeHidden ? -1 : 0"
      @click="selectNext"
    >
      ›
    </button>

    <!-- Active Game Caption + High-Contrast Quick-Jump Pills -->
    <div
      class="switch-stage__bottom"
      :class="{ 'switch-stage__chrome--hidden': isChromeHidden }"
    >
      <button
        v-if="activeItem"
        type="button"
        class="switch-stage__caption"
        :tabindex="isChromeHidden ? -1 : 0"
        @click="requestOpenActive"
      >
        <span class="switch-stage__caption-title">{{ activeItem.game.displayName }}</span>
        <span class="switch-stage__caption-sub">
          {{ activeItem.progress.caught }} / {{ activeItem.progress.total }} shinies · Tap case for stats
        </span>
      </button>

      <div
        class="jump-pills"
        role="tablist"
        aria-label="Select Switch game"
      >
        <button
          v-for="(item, idx) in items"
          :key="item.game.group"
          type="button"
          role="tab"
          :aria-selected="idx === activeIndex"
          :tabindex="isChromeHidden ? -1 : 0"
          class="jump-pills__btn"
          :class="{ 'jump-pills__btn--active': idx === activeIndex }"
          @click="selectIndex(idx)"
        >
          {{ item.game.shortName }}
        </button>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, toRef, watch } from 'vue'
import { GAME_ICONS } from '@/constants/referenceData'
import { getPokemonSpriteUrl } from '@/utils/helpers'
import {
  easeInOutCubic,
  useSwitchCaseCarousel,
  type CaseFlipState,
  type CaseScreenRect,
  type SwitchCaseItem
} from '@/composables/useSwitchCaseCarousel'

const FALLBACK_OPEN_MS = 560
const FALLBACK_CLOSE_MS = 480
const FALLBACK_TICK_MS = 16

const props = withDefaults(
  defineProps<{
    items: readonly SwitchCaseItem[]
    activeIndex: number
    flipState?: CaseFlipState
    paused?: boolean
    onFlipProgress?: (progress: number, rect: CaseScreenRect | null) => void
  }>(),
  {
    flipState: 'front',
    paused: false
  }
)

const emit = defineEmits<{
  'update:activeIndex': [index: number]
  openActive: []
  flipComplete: [side: 'front' | 'back']
}>()

// ******************************
// STATE
// ******************************
const stageRef = ref<HTMLElement | null>(null)
const canvasHostRef = ref<HTMLElement | null>(null)
const fallbackBtnRef = ref<HTMLButtonElement | null>(null)
const isSpinInspect = ref(false)
const fallbackProgress = ref(props.flipState === 'back' ? 1 : 0)
let fallbackFlipTimer: ReturnType<typeof setInterval> | null = null

const activeItem = computed(() => props.items[props.activeIndex] ?? props.items[0])
const isChromeHidden = computed(() => props.flipState !== 'front')
const isFallbackHidden = computed(() => props.flipState === 'back' || fallbackProgress.value >= 0.5)
const fallbackBoxStyle = computed(() => {
  if (props.flipState === 'front' && fallbackProgress.value === 0) return undefined
  const deg = Math.min(90, Math.max(0, fallbackProgress.value * 180))
  return { transform: `rotateY(${deg.toFixed(2)}deg)` }
})

const activeAccent = computed(() => {
  if (!activeItem.value) return '#f5c451'
  return activeItem.value.progress.percent >= 100 ? '#f5c451' : activeItem.value.visual.accentColor
})

const activeGlow = computed(() => {
  if (!activeItem.value) return 'rgba(245, 196, 81, 0.3)'
  return activeItem.value.progress.percent >= 100 ? 'rgba(245, 196, 81, 0.36)' : activeItem.value.visual.glowColor
})

const activeSecondaryGlow = computed(() => {
  if (!activeItem.value) return 'rgba(245, 196, 81, 0.2)'
  return activeItem.value.progress.percent >= 100 ? 'rgba(217, 119, 6, 0.32)' : activeItem.value.visual.gradientMid
})

// ******************************
// METHODS
// ******************************
const selectIndex = (nextIndex: number) => {
  if (props.flipState !== 'front' || !props.items.length) return
  const normalized = ((nextIndex % props.items.length) + props.items.length) % props.items.length
  emit('update:activeIndex', normalized)
}

const selectPrevious = () => {
  selectIndex(props.activeIndex - 1)
}

const selectNext = () => {
  selectIndex(props.activeIndex + 1)
}

const toggleSpinInspect = () => {
  if (props.flipState !== 'front') return
  isSpinInspect.value = !isSpinInspect.value
}

const requestOpenActive = () => {
  if (props.flipState !== 'front' || isSpinInspect.value || !activeItem.value) return
  emit('openActive')
}

const focusStage = () => {
  stageRef.value?.focus()
}

const clearFallbackTimer = () => {
  if (fallbackFlipTimer !== null) {
    clearInterval(fallbackFlipTimer)
    fallbackFlipTimer = null
  }
}

const getFallbackCaseRect = (): CaseScreenRect => {
  const stageEl = stageRef.value
  const btnEl = fallbackBtnRef.value
  const stageRect = stageEl?.getBoundingClientRect()
  const stageWidth = stageRect?.width || stageEl?.clientWidth || 390
  const stageHeight = stageRect?.height || stageEl?.clientHeight || 724

  if (stageRect && btnEl) {
    const btnRect = btnEl.getBoundingClientRect()
    if (btnRect.width > 0 && btnRect.height > 0) {
      return {
        left: Math.max(0, btnRect.left - stageRect.left),
        top: Math.max(0, btnRect.top - stageRect.top),
        width: btnRect.width,
        height: btnRect.height,
        stageWidth,
        stageHeight
      }
    }
  }

  const width = Math.min(210, stageWidth * 0.65)
  const height = Math.min(340, stageHeight * 0.55)
  return {
    left: (stageWidth - width) / 2,
    top: (stageHeight - height) / 2,
    width,
    height,
    stageWidth,
    stageHeight
  }
}

const {
  isWebGLSupported,
  getActiveCaseRect: getCarouselCaseRect,
  handlePointerDown,
  handlePointerMove,
  handlePointerUp,
  handlePointerCancel
} = useSwitchCaseCarousel({
  containerRef: canvasHostRef,
  stageRef,
  items: toRef(props, 'items'),
  activeIndex: toRef(props, 'activeIndex'),
  isSpinInspect,
  flipState: toRef(props, 'flipState'),
  paused: toRef(props, 'paused'),
  onSelectIndex: selectIndex,
  onOpenActiveCase: requestOpenActive,
  onFlipProgress: (progress, rect) => props.onFlipProgress?.(progress, rect),
  onFlipComplete: (side) => emit('flipComplete', side)
})

const getActiveCaseRect = (): CaseScreenRect | null => {
  if (isWebGLSupported.value) {
    return getCarouselCaseRect()
  }
  return getFallbackCaseRect()
}

defineExpose({ focusStage, getActiveCaseRect })

watch(
  () => props.flipState,
  (nextState) => {
    if (isWebGLSupported.value) return
    clearFallbackTimer()

    if (nextState === 'front') {
      fallbackProgress.value = 0
      return
    }
    if (nextState === 'back') {
      fallbackProgress.value = 1
      return
    }

    const isOpening = nextState === 'flipping-to-back'
    const duration = isOpening ? FALLBACK_OPEN_MS : FALLBACK_CLOSE_MS
    const fallbackRect = getFallbackCaseRect()
    let elapsed = 0
    fallbackProgress.value = isOpening ? 0 : 1
    props.onFlipProgress?.(fallbackProgress.value, fallbackRect)

    fallbackFlipTimer = setInterval(() => {
      elapsed += FALLBACK_TICK_MS
      const rawT = Math.min(1, elapsed / duration)
      const eased = easeInOutCubic(rawT)
      fallbackProgress.value = isOpening ? eased : 1 - eased
      props.onFlipProgress?.(fallbackProgress.value, fallbackRect)

      if (rawT >= 1) {
        clearFallbackTimer()
        emit('flipComplete', isOpening ? 'back' : 'front')
      }
    }, FALLBACK_TICK_MS)
  }
)

onBeforeUnmount(() => {
  clearFallbackTimer()
})
</script>

<style lang="scss" scoped>
@keyframes orb-drift-a {
  0%,
  100% {
    transform: translate(0, 0) scale(1);
  }
  50% {
    transform: translate(24px, 16px) scale(1.1);
  }
}

@keyframes orb-drift-b {
  0%,
  100% {
    transform: translate(0, 0) scale(1);
  }
  50% {
    transform: translate(-22px, -18px) scale(1.08);
  }
}

@keyframes ring-spin {
  from {
    transform: translate(-50%, -50%) rotate(0deg);
  }
  to {
    transform: translate(-50%, -50%) rotate(360deg);
  }
}

.switch-stage {
  position: relative;
  width: 100%;
  height: 100%;
  border-radius: 0;
  border: none;
  overflow: hidden;
  background-color: #0d0e12;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  outline: none;

  &:focus-visible {
    outline: 2px solid rgba(255, 255, 255, 0.6);
    outline-offset: -2px;
  }

  &__backdrop {
    position: absolute;
    inset: 0;
    pointer-events: none;
    overflow: hidden;
    transition: opacity 0.28s ease;

    &--dim {
      .switch-stage__watermark,
      .switch-stage__pokeball-ring {
        opacity: 0.03;
      }
    }
  }

  &__orb {
    position: absolute;
    width: 300px;
    height: 300px;
    border-radius: 9999px;
    filter: blur(52px);
    opacity: 0.9;
    transition: background 0.55s ease;

    &--a {
      top: -64px;
      left: -64px;
      animation: orb-drift-a 12s ease-in-out infinite;
    }

    &--b {
      bottom: -64px;
      right: -64px;
      opacity: 0.72;
      animation: orb-drift-b 15s ease-in-out infinite;
    }
  }

  &__aura {
    position: absolute;
    inset: 0;
    transition: background 0.45s ease;
  }

  &__vignette {
    position: absolute;
    inset: 0;
    background: radial-gradient(circle at 50% 44%, transparent 34%, rgba(7, 8, 12, 0.72) 100%);
  }

  &__watermark {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: clamp(56px, 16vw, 96px);
    font-weight: 900;
    letter-spacing: 0.18em;
    color: #ffffff;
    opacity: 0.055;
    user-select: none;
    transition: opacity 0.3s ease;
  }

  &__pokeball-ring {
    position: absolute;
    top: 46%;
    left: 50%;
    width: clamp(280px, 78vw, 420px);
    height: clamp(280px, 78vw, 420px);
    opacity: 0.11;
    animation: ring-spin 48s linear infinite;
    transition:
      color 0.45s ease,
      opacity 0.3s ease;
  }

  &__hud {
    position: absolute;
    top: 12px;
    right: 12px;
    z-index: 4;
    transition: opacity 0.2s ease;
  }

  &__spin-btn {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-weight: 600;
    cursor: pointer;

    &:active {
      transform: scale(0.96);
    }
  }

  &__spin-dot {
    width: 8px;
    height: 8px;
    border-radius: 9999px;
    transition: background-color 0.2s ease;
  }

  &__canvas-host {
    position: relative;
    z-index: 2;
    flex: 1;
    min-height: 0;
    width: 100%;
    touch-action: pan-y;
    cursor: grab;
    user-select: none;

    &:active {
      cursor: grabbing;
    }

    // Let vertical drags tilt the case instead of scrolling the page while inspecting
    &--inspect {
      touch-action: none;
    }
  }

  &__fallback {
    position: relative;
    z-index: 2;
    flex: 1;
    min-height: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 8px 44px;
    perspective: 1100px;
  }

  &__stepper {
    position: absolute;
    top: 50%;
    transform: translateY(-50%);
    z-index: 4;
    width: 36px;
    height: 36px;
    padding: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 1.2rem;
    font-weight: 700;
    cursor: pointer;
    transition:
      opacity 0.2s ease,
      transform 0.12s ease;

    &--prev {
      left: 12px;
    }

    &--next {
      right: 12px;
    }

    &:active {
      transform: translateY(-50%) scale(0.94);
    }

    // Touch users swipe or tap the pills; the steppers would only cover the peeking cases
    @media (hover: none) {
      display: none;
    }
  }

  &__bottom {
    position: relative;
    z-index: 4;
    padding: 0 12px 14px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 10px;
    transition: opacity 0.2s ease;
  }

  &__caption {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
    padding: 6px 14px;
    border-radius: $RadiusMd;
    text-align: center;
    color: #ffffff;
    cursor: pointer;
    transition:
      background-color 0.15s ease,
      transform 0.12s ease;

    &:hover {
      background-color: rgba(255, 255, 255, 0.08);
    }

    &:active {
      transform: scale(0.97);
    }

    &:focus-visible {
      outline: 2px solid rgba(255, 255, 255, 0.75);
      outline-offset: 2px;
    }
  }

  &__caption-title {
    @include text-heading;
    color: #ffffff;
  }

  &__caption-sub {
    @include text-caption;
    color: rgba(255, 255, 255, 0.72);
    font-variant-numeric: tabular-nums;
  }

  &__chrome--hidden {
    opacity: 0;
    pointer-events: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .switch-stage__orb--a,
  .switch-stage__orb--b,
  .switch-stage__pokeball-ring {
    animation: none;
  }
}

.frosted-pill {
  padding: 5px 11px;
  border-radius: 9999px;
  font-size: 0.75rem;
  color: #ffffff;
  background-color: rgba(18, 20, 26, 0.72);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border: 1px solid rgba(255, 255, 255, 0.14);
  transition:
    transform 0.12s ease,
    border-color 0.2s ease;
}

.fallback-case {
  width: 210px;
  height: 340px;
  padding: 0;
  border: none;
  background: transparent;
  cursor: pointer;
  transform-style: preserve-3d;

  &__box {
    position: relative;
    display: block;
    width: 100%;
    height: 100%;
    transform-style: preserve-3d;
  }

  &__face {
    position: absolute;
    inset: 0;
    border-radius: 12px;
    border: 1.5px solid rgba(255, 255, 255, 0.35);
    overflow: hidden;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    backface-visibility: hidden;
    -webkit-backface-visibility: hidden;
  }

  &__top {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    padding-right: 10px;
  }

  &__switch-badge {
    width: 34px;
    height: 36px;
    background-color: #e60012;
    color: #ffffff;
    font-size: 0.7rem;
    font-weight: 900;
    display: flex;
    align-items: center;
    justify-content: center;
    border-bottom-right-radius: 10px;
  }

  &__icons {
    padding-top: 8px;
    display: flex;
    gap: 4px;

    img {
      width: 22px;
      height: 22px;
      object-fit: contain;
    }
  }

  &__art {
    flex: 1;
    min-height: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 8px;

    img {
      width: 124px;
      height: 124px;
      object-fit: contain;
    }
  }

  &__footer {
    padding: 12px;
    background: linear-gradient(180deg, transparent 0%, rgba(0, 0, 0, 0.88) 100%);
    display: flex;
    flex-direction: column;
    gap: 2px;
    text-align: left;
  }

  &__subtitle {
    font-size: 0.72rem;
    color: rgba(255, 255, 255, 0.72);
  }

  &__title {
    font-size: 0.95rem;
    font-weight: 800;
    color: #ffffff;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
}

.jump-pills {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  overflow-x: auto;
  scrollbar-width: none;

  &::-webkit-scrollbar {
    display: none;
  }

  &__btn {
    flex-shrink: 0;
    padding: 5px 11px;
    border-radius: 9999px;
    font-size: 0.75rem;
    font-weight: 700;
    color: #e6e8ee;
    background-color: rgba(255, 255, 255, 0.06);
    border: 1px solid rgba(255, 255, 255, 0.14);
    cursor: pointer;
    transition:
      background-color 0.2s ease,
      color 0.2s ease,
      border-color 0.2s ease,
      transform 0.1s ease;

    &:active {
      transform: scale(0.95);
    }

    &--active {
      background-color: #ffffff;
      border-color: #ffffff;
      color: #0d0e12;
    }
  }
}
</style>
