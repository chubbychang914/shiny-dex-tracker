<template>
  <section
    class="switch-stage"
    tabindex="0"
    aria-label="Nintendo Switch game cases carousel"
    @keydown.left.prevent="selectPrevious"
    @keydown.right.prevent="selectNext"
  >
    <!-- Oversized Low-Opacity Region Watermark -->
    <div
      v-if="activeItem"
      class="switch-stage__watermark"
      aria-hidden="true"
    >
      {{ activeItem.visual.regionWatermark }}
    </div>

    <!-- Shifting Radial Ambient Backlight -->
    <div
      v-if="activeItem"
      class="switch-stage__aura"
      :style="{ background: `radial-gradient(circle at 50% 45%, ${activeGlow} 0%, transparent 66%)` }"
      aria-hidden="true"
    />

    <!-- Floating Frosted HUD -->
    <div class="switch-stage__hud">
      <span class="frosted-pill switch-stage__counter"> {{ activeIndex + 1 }} / {{ items.length }} </span>

      <button
        v-if="isWebGLSupported"
        type="button"
        class="frosted-pill switch-stage__spin-btn"
        :style="{ borderColor: isSpinInspect ? activeAccent : undefined }"
        :aria-pressed="isSpinInspect"
        @click="toggleSpinInspect"
      >
        <span
          class="switch-stage__spin-dot"
          :style="{ backgroundColor: isSpinInspect ? activeAccent : 'rgba(255, 255, 255, 0.45)' }"
        />
        <span>{{ isSpinInspect ? 'Exit 360°' : '360° Spin' }}</span>
      </button>
    </div>

    <!-- Three.js WebGL Stage (or CSS Fallback when WebGL is unavailable) -->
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
      <div
        class="fallback-case"
        :style="{
          background: `linear-gradient(155deg, ${activeItem.visual.gradientStart} 0%, ${activeItem.visual.gradientMid} 52%, ${activeItem.visual.gradientEnd} 100%)`,
          borderColor: activeAccent,
          boxShadow: `0 12px 28px rgba(0, 0, 0, 0.55), 0 0 22px ${activeGlow}`
        }"
      >
        <div class="fallback-case__top">
          <span
            class="fallback-case__switch-badge"
            aria-hidden="true"
          >
            SW
          </span>
          <div class="fallback-case__icons">
            <img
              v-for="iconKey in activeItem.game.gameIconList"
              :key="iconKey"
              :src="GAME_ICONS[iconKey]"
              :alt="activeItem.game.displayName"
            />
          </div>
        </div>

        <div class="fallback-case__art">
          <img
            :src="getPokemonSpriteUrl(activeItem.visual.mascotIds[0] ?? 25, 'artwork')"
            :alt="activeItem.game.displayName"
          />
        </div>

        <div class="fallback-case__footer">
          <span class="fallback-case__subtitle">{{ activeItem.visual.subtitle }}</span>
          <strong class="fallback-case__title">{{ activeItem.game.displayName }}</strong>
        </div>
      </div>
    </div>

    <!-- Frosted Left / Right Steppers -->
    <button
      v-if="items.length > 1"
      type="button"
      class="frosted-pill switch-stage__stepper switch-stage__stepper--prev"
      aria-label="Previous game case"
      @click="selectPrevious"
    >
      ‹
    </button>
    <button
      v-if="items.length > 1"
      type="button"
      class="frosted-pill switch-stage__stepper switch-stage__stepper--next"
      aria-label="Next game case"
      @click="selectNext"
    >
      ›
    </button>

    <!-- Tick-Mark Scrubber + High-Contrast Quick-Jump Pills -->
    <div class="switch-stage__bottom">
      <div
        class="tick-scrubber"
        aria-hidden="true"
      >
        <span
          v-for="(item, idx) in items"
          :key="item.game.group"
          class="tick-scrubber__tick"
          :class="{ 'tick-scrubber__tick--active': idx === activeIndex }"
          :style="{ backgroundColor: idx === activeIndex ? activeAccent : undefined }"
        />
      </div>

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
import { computed, ref, toRef } from 'vue'
import { GAME_ICONS } from '@/constants/referenceData'
import { getPokemonSpriteUrl } from '@/utils/helpers'
import { useSwitchCaseCarousel, type SwitchCaseItem } from '@/composables/useSwitchCaseCarousel'

const props = defineProps<{
  items: readonly SwitchCaseItem[]
  activeIndex: number
}>()

const emit = defineEmits<{
  'update:activeIndex': [index: number]
}>()

// ******************************
// STATE
// ******************************
const canvasHostRef = ref<HTMLElement | null>(null)
const isSpinInspect = ref(false)

const activeItem = computed(() => props.items[props.activeIndex] ?? props.items[0])

const activeAccent = computed(() => {
  if (!activeItem.value) return '#f5c451'
  return activeItem.value.progress.percent >= 100 ? '#f5c451' : activeItem.value.visual.accentColor
})

const activeGlow = computed(() => {
  if (!activeItem.value) return 'rgba(245, 196, 81, 0.3)'
  return activeItem.value.progress.percent >= 100 ? 'rgba(245, 196, 81, 0.36)' : activeItem.value.visual.glowColor
})

// ******************************
// METHODS
// ******************************
const selectIndex = (nextIndex: number) => {
  if (!props.items.length) return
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
  isSpinInspect.value = !isSpinInspect.value
}

const { isWebGLSupported, handlePointerDown, handlePointerMove, handlePointerUp, handlePointerCancel } =
  useSwitchCaseCarousel({
    containerRef: canvasHostRef,
    items: toRef(props, 'items'),
    activeIndex: toRef(props, 'activeIndex'),
    isSpinInspect,
    onSelectIndex: selectIndex
  })
</script>

<style lang="scss" scoped>
.switch-stage {
  position: relative;
  width: 100%;
  height: 332px;
  border-radius: 20px;
  overflow: hidden;
  background-color: #0d0e12;
  border: 1px solid rgba(255, 255, 255, 0.09);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  outline: none;

  &:focus-visible {
    outline: 2px solid rgba(255, 255, 255, 0.6);
    outline-offset: -2px;
  }

  &__watermark {
    position: absolute;
    inset: 42px 0 auto;
    text-align: center;
    font-size: 3.75rem;
    font-weight: 900;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    color: rgba(255, 255, 255, 0.045);
    pointer-events: none;
    user-select: none;
    white-space: nowrap;
  }

  &__aura {
    position: absolute;
    inset: 0;
    pointer-events: none;
    transition: background 0.45s ease;
  }

  &__hud {
    position: relative;
    z-index: 4;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 10px 12px 0;
    pointer-events: none;

    > * {
      pointer-events: auto;
    }
  }

  &__counter {
    font-variant-numeric: tabular-nums;
    font-weight: 700;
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
  }

  &__stepper {
    position: absolute;
    top: 50%;
    transform: translateY(-50%);
    z-index: 4;
    width: 34px;
    height: 34px;
    padding: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 1.15rem;
    font-weight: 700;
    cursor: pointer;

    &--prev {
      left: 10px;
    }

    &--next {
      right: 10px;
    }

    &:active {
      transform: translateY(-50%) scale(0.94);
    }
  }

  &__bottom {
    position: relative;
    z-index: 4;
    padding: 0 10px 10px;
    display: flex;
    flex-direction: column;
    gap: 7px;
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
  width: 148px;
  height: 222px;
  border-radius: 10px;
  border: 1.5px solid rgba(255, 255, 255, 0.35);
  overflow: hidden;
  display: flex;
  flex-direction: column;
  justify-content: space-between;

  &__top {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    padding-right: 8px;
  }

  &__switch-badge {
    width: 28px;
    height: 30px;
    background-color: #e60012;
    color: #ffffff;
    font-size: 0.65rem;
    font-weight: 900;
    display: flex;
    align-items: center;
    justify-content: center;
    border-bottom-right-radius: 8px;
  }

  &__icons {
    padding-top: 6px;
    display: flex;
    gap: 4px;

    img {
      width: 20px;
      height: 20px;
      object-fit: contain;
    }
  }

  &__art {
    flex: 1;
    min-height: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 4px;

    img {
      width: 88px;
      height: 88px;
      object-fit: contain;
    }
  }

  &__footer {
    padding: 8px 10px;
    background: linear-gradient(180deg, transparent 0%, rgba(0, 0, 0, 0.85) 100%);
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  &__subtitle {
    font-size: 0.65rem;
    color: rgba(255, 255, 255, 0.72);
  }

  &__title {
    font-size: 0.82rem;
    font-weight: 800;
    color: #ffffff;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
}

.tick-scrubber {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;

  &__tick {
    width: 4px;
    height: 4px;
    border-radius: 9999px;
    background-color: rgba(255, 255, 255, 0.24);
    transition:
      width 0.25s ease,
      background-color 0.25s ease;

    &--active {
      width: 18px;
      height: 5px;
    }
  }
}

.jump-pills {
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
