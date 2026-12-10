<template>
  <header
    class="diorama-header"
    :class="`diorama-header--${variant}`"
  >
    <!-- Hero variant: Full Poké Mart + 4 trees diorama -->
    <template v-if="variant === 'hero'">
      <div
        class="diorama-hero"
        aria-hidden="true"
      >
        <div class="diorama-hero__trees">
          <PixelTree
            v-for="n in 2"
            :key="`l-${n}`"
          />
        </div>

        <svg
          class="pixel-mart"
          width="112"
          height="92"
          viewBox="0 0 28 24"
          shape-rendering="crispEdges"
          aria-hidden="true"
        >
          <rect
            v-for="(pixel, index) in HERO_MART_PIXELS"
            :key="index"
            :x="pixel.x"
            :y="pixel.y"
            :width="pixel.w"
            :height="pixel.h"
            :class="`px-${pixel.tone}`"
          />
        </svg>

        <div class="diorama-hero__trees">
          <PixelTree
            v-for="n in 2"
            :key="`r-${n}`"
          />
        </div>
      </div>

      <div
        v-if="title"
        class="diorama-hero__caption"
      >
        <h2 class="diorama-hero__title">{{ title }}</h2>
        <p
          v-if="subtitle"
          class="diorama-hero__subtitle"
        >
          {{ subtitle }}
        </p>
      </div>
    </template>

    <!-- Compact variant: Flanking trees + mini Poké Mart roof crest + Box Signboard -->
    <template v-else>
      <div class="diorama-compact">
        <PixelTree
          class="diorama-compact__tree"
          :width="36"
          :height="42"
        />

        <button
          type="button"
          class="signboard-wrap"
          :disabled="!interactive"
          :aria-label="title ? `${title}. Open box jump` : 'Open box jump'"
          @click="emit('select')"
        >
          <svg
            class="signboard-wrap__mart"
            width="64"
            height="34"
            viewBox="0 0 28 16"
            shape-rendering="crispEdges"
            aria-hidden="true"
          >
            <rect
              v-for="(pixel, index) in SIGNBOARD_MART_PIXELS"
              :key="index"
              :x="pixel.x"
              :y="pixel.y"
              :width="pixel.w"
              :height="pixel.h"
              :class="`px-${pixel.tone}`"
            />
          </svg>

          <div class="signboard">
            <div class="signboard__text">
              <div class="signboard__title">{{ title }}</div>
              <div
                v-if="subtitle"
                class="signboard__sub"
              >
                {{ subtitle }}
              </div>
            </div>
            <span
              v-if="badgeText"
              class="signboard__badge"
            >
              <span>{{ badgeText }}</span>
              <span
                class="signboard__caret"
                aria-hidden="true"
              >
                ▾
              </span>
            </span>
          </div>
        </button>

        <PixelTree
          class="diorama-compact__tree"
          :width="36"
          :height="42"
        />
      </div>
    </template>
  </header>
</template>

<script setup lang="ts">
import PixelTree from '@/components/atoms/PixelTree.vue'

type MartPixel = { x: number; y: number; w: number; h: number; tone: string }

// Poké Mart roof with its Poké Ball crest, shared by the full hero building and the signboard's mini roof
const MART_ROOF_PIXELS: readonly MartPixel[] = [
  { x: 5, y: 1, w: 18, h: 2, tone: 'seam' },
  { x: 4, y: 3, w: 20, h: 5, tone: 'roof' },
  { x: 6, y: 3, w: 16, h: 2, tone: 'roof-hi' },
  { x: 3, y: 7, w: 22, h: 2, tone: 'roof-dk' }
]
const MART_CREST_PIXELS: readonly MartPixel[] = [
  { x: 12, y: 6, w: 4, h: 4, tone: 'seam' },
  { x: 12, y: 6, w: 4, h: 2, tone: 'accent' },
  { x: 12, y: 8, w: 4, h: 2, tone: 'band' },
  { x: 13, y: 7, w: 2, h: 2, tone: 'seam' }
]

// Full building on a 28×24 grid: tall wall, two windows, door, and a ground shadow
const HERO_MART_PIXELS: readonly MartPixel[] = [
  { x: 2, y: 22, w: 24, h: 2, tone: 'shadow' },
  ...MART_ROOF_PIXELS,
  { x: 4, y: 9, w: 20, h: 13, tone: 'wall' },
  { x: 21, y: 9, w: 3, h: 13, tone: 'wall-shade' },
  ...MART_CREST_PIXELS,
  { x: 6, y: 12, w: 5, h: 5, tone: 'window' },
  { x: 17, y: 12, w: 5, h: 5, tone: 'window' },
  { x: 12, y: 14, w: 4, h: 8, tone: 'roof-dk' },
  { x: 13, y: 15, w: 2, h: 7, tone: 'window' },
  { x: 6, y: 18, w: 5, h: 2, tone: 'accent' }
]

// Signboard topper on a 28×16 grid: the same roof over a short wall strip
const SIGNBOARD_MART_PIXELS: readonly MartPixel[] = [
  ...MART_ROOF_PIXELS,
  { x: 4, y: 9, w: 20, h: 7, tone: 'wall' },
  { x: 21, y: 9, w: 3, h: 7, tone: 'wall-shade' },
  ...MART_CREST_PIXELS,
  { x: 6, y: 11, w: 5, h: 4, tone: 'window' },
  { x: 17, y: 11, w: 5, h: 4, tone: 'window' }
]

withDefaults(
  defineProps<{
    variant?: 'hero' | 'compact'
    title?: string
    subtitle?: string
    badgeText?: string
    interactive?: boolean
  }>(),
  {
    variant: 'compact',
    interactive: true
  }
)

const emit = defineEmits<{
  select: []
}>()
</script>

<style lang="scss" scoped>
.diorama-header {
  width: 100%;
  flex-shrink: 0;
}

.px-shadow {
  fill: rgba(16, 24, 42, 0.2);
}
.px-seam {
  fill: $Seam;
}
.px-roof {
  fill: $MeadowRoof;
}
.px-roof-hi {
  fill: $MeadowRoofHi;
}
.px-roof-dk {
  fill: $MeadowRoofDk;
}
.px-wall {
  fill: $MeadowWall;
}
.px-wall-shade {
  fill: $MeadowWallShade;
}
.px-window {
  fill: $MeadowWindow;
}
.px-accent {
  fill: $Accent;
}
.px-band {
  fill: $BallBand;
}

.pixel-mart {
  flex-shrink: 0;
}

// ******************************
// HERO VARIANT (HOME)
// ******************************
.diorama-hero {
  display: flex;
  align-items: flex-end;
  justify-content: center;
  gap: $Space2;

  &__trees {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  &__caption {
    margin-top: $Space1;
    text-align: center;
  }

  &__title {
    @include text-heading;
    color: $Ink;
    text-shadow: var(--meadow-text-halo);
  }

  &__subtitle {
    @include text-caption;
    font-weight: 600;
    color: $InkMuted;
    text-shadow: var(--meadow-text-halo);
  }
}

// ******************************
// COMPACT VARIANT (DEX BOX)
// ******************************
.diorama-compact {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: $Space2;
  max-width: 560px;
  margin: 0 auto;
  padding: 0 $Space1;
}

.signboard-wrap {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  @include pressable;
  @include focus-ring;

  &__mart {
    margin-bottom: -4px;
    z-index: 1;
  }
}

.signboard {
  width: 100%;
  @include meadow-card;
  border-radius: $RadiusLg;
  padding: $Space1 $Space3;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: $Space2;
  text-align: left;

  &__text {
    flex: 1;
    min-width: 0;
  }

  &__title {
    @include text-label;
    color: $Ink;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__sub {
    font-size: 11px;
    line-height: 14px;
    color: $InkMuted;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__badge {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    flex-shrink: 0;
    padding: 3px $Space2;
    border-radius: $RadiusPill;
    background-color: $AccentSoft;
    color: $AccentInk;
    font-size: 11px;
    line-height: 14px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }

  &__caret {
    font-size: 10px;
  }
}
</style>
