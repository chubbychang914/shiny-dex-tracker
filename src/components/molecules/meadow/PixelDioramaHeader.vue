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
          <svg
            v-for="n in 2"
            :key="`l-${n}`"
            class="pixel-tree"
            width="42"
            height="48"
            viewBox="0 0 14 16"
            shape-rendering="crispEdges"
          >
            <rect
              x="4"
              y="1"
              width="6"
              height="2"
              class="px-tree-light"
            />
            <rect
              x="2"
              y="3"
              width="10"
              height="3"
              class="px-tree-light"
            />
            <rect
              x="1"
              y="5"
              width="12"
              height="3"
              class="px-tree-mid"
            />
            <rect
              x="3"
              y="4"
              width="3"
              height="2"
              class="px-tree-light"
            />
            <rect
              x="1"
              y="8"
              width="12"
              height="3"
              class="px-tree-dark"
            />
            <rect
              x="3"
              y="7"
              width="8"
              height="2"
              class="px-tree-mid"
            />
            <rect
              x="5"
              y="11"
              width="4"
              height="4"
              class="px-trunk"
            />
            <rect
              x="4"
              y="14"
              width="6"
              height="2"
              class="px-shadow"
            />
          </svg>
        </div>

        <svg
          class="pixel-mart"
          width="112"
          height="92"
          viewBox="0 0 28 24"
          shape-rendering="crispEdges"
        >
          <rect
            x="2"
            y="22"
            width="24"
            height="2"
            class="px-shadow"
          />
          <rect
            x="5"
            y="1"
            width="18"
            height="2"
            class="px-seam"
          />
          <rect
            x="4"
            y="3"
            width="20"
            height="5"
            class="px-roof"
          />
          <rect
            x="6"
            y="3"
            width="16"
            height="2"
            class="px-roof-hi"
          />
          <rect
            x="3"
            y="7"
            width="22"
            height="2"
            class="px-roof-dk"
          />
          <rect
            x="4"
            y="9"
            width="20"
            height="13"
            class="px-wall"
          />
          <rect
            x="21"
            y="9"
            width="3"
            height="13"
            class="px-wall-shade"
          />
          <rect
            x="12"
            y="6"
            width="4"
            height="4"
            class="px-seam"
          />
          <rect
            x="12"
            y="6"
            width="4"
            height="2"
            class="px-accent"
          />
          <rect
            x="12"
            y="8"
            width="4"
            height="2"
            class="px-band"
          />
          <rect
            x="13"
            y="7"
            width="2"
            height="2"
            class="px-seam"
          />
          <rect
            x="6"
            y="12"
            width="5"
            height="5"
            class="px-window"
          />
          <rect
            x="17"
            y="12"
            width="5"
            height="5"
            class="px-window"
          />
          <rect
            x="12"
            y="14"
            width="4"
            height="8"
            class="px-roof-dk"
          />
          <rect
            x="13"
            y="15"
            width="2"
            height="7"
            class="px-window"
          />
          <rect
            x="6"
            y="18"
            width="5"
            height="2"
            class="px-accent"
          />
        </svg>

        <div class="diorama-hero__trees">
          <svg
            v-for="n in 2"
            :key="`r-${n}`"
            class="pixel-tree"
            width="42"
            height="48"
            viewBox="0 0 14 16"
            shape-rendering="crispEdges"
          >
            <rect
              x="4"
              y="1"
              width="6"
              height="2"
              class="px-tree-light"
            />
            <rect
              x="2"
              y="3"
              width="10"
              height="3"
              class="px-tree-light"
            />
            <rect
              x="1"
              y="5"
              width="12"
              height="3"
              class="px-tree-mid"
            />
            <rect
              x="3"
              y="4"
              width="3"
              height="2"
              class="px-tree-light"
            />
            <rect
              x="1"
              y="8"
              width="12"
              height="3"
              class="px-tree-dark"
            />
            <rect
              x="3"
              y="7"
              width="8"
              height="2"
              class="px-tree-mid"
            />
            <rect
              x="5"
              y="11"
              width="4"
              height="4"
              class="px-trunk"
            />
            <rect
              x="4"
              y="14"
              width="6"
              height="2"
              class="px-shadow"
            />
          </svg>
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
        <svg
          class="pixel-tree diorama-compact__tree"
          width="36"
          height="42"
          viewBox="0 0 14 16"
          shape-rendering="crispEdges"
          aria-hidden="true"
        >
          <rect
            x="4"
            y="1"
            width="6"
            height="2"
            class="px-tree-light"
          />
          <rect
            x="2"
            y="3"
            width="10"
            height="3"
            class="px-tree-light"
          />
          <rect
            x="1"
            y="5"
            width="12"
            height="3"
            class="px-tree-mid"
          />
          <rect
            x="3"
            y="4"
            width="3"
            height="2"
            class="px-tree-light"
          />
          <rect
            x="1"
            y="8"
            width="12"
            height="3"
            class="px-tree-dark"
          />
          <rect
            x="3"
            y="7"
            width="8"
            height="2"
            class="px-tree-mid"
          />
          <rect
            x="5"
            y="11"
            width="4"
            height="4"
            class="px-trunk"
          />
          <rect
            x="4"
            y="14"
            width="6"
            height="2"
            class="px-shadow"
          />
        </svg>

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
              x="5"
              y="1"
              width="18"
              height="2"
              class="px-seam"
            />
            <rect
              x="4"
              y="3"
              width="20"
              height="5"
              class="px-roof"
            />
            <rect
              x="6"
              y="3"
              width="16"
              height="2"
              class="px-roof-hi"
            />
            <rect
              x="3"
              y="7"
              width="22"
              height="2"
              class="px-roof-dk"
            />
            <rect
              x="4"
              y="9"
              width="20"
              height="7"
              class="px-wall"
            />
            <rect
              x="21"
              y="9"
              width="3"
              height="7"
              class="px-wall-shade"
            />
            <rect
              x="12"
              y="6"
              width="4"
              height="4"
              class="px-seam"
            />
            <rect
              x="12"
              y="6"
              width="4"
              height="2"
              class="px-accent"
            />
            <rect
              x="12"
              y="8"
              width="4"
              height="2"
              class="px-band"
            />
            <rect
              x="13"
              y="7"
              width="2"
              height="2"
              class="px-seam"
            />
            <rect
              x="6"
              y="11"
              width="5"
              height="4"
              class="px-window"
            />
            <rect
              x="17"
              y="11"
              width="5"
              height="4"
              class="px-window"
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

        <svg
          class="pixel-tree diorama-compact__tree"
          width="36"
          height="42"
          viewBox="0 0 14 16"
          shape-rendering="crispEdges"
          aria-hidden="true"
        >
          <rect
            x="4"
            y="1"
            width="6"
            height="2"
            class="px-tree-light"
          />
          <rect
            x="2"
            y="3"
            width="10"
            height="3"
            class="px-tree-light"
          />
          <rect
            x="1"
            y="5"
            width="12"
            height="3"
            class="px-tree-mid"
          />
          <rect
            x="3"
            y="4"
            width="3"
            height="2"
            class="px-tree-light"
          />
          <rect
            x="1"
            y="8"
            width="12"
            height="3"
            class="px-tree-dark"
          />
          <rect
            x="3"
            y="7"
            width="8"
            height="2"
            class="px-tree-mid"
          />
          <rect
            x="5"
            y="11"
            width="4"
            height="4"
            class="px-trunk"
          />
          <rect
            x="4"
            y="14"
            width="6"
            height="2"
            class="px-shadow"
          />
        </svg>
      </div>
    </template>
  </header>
</template>

<script setup lang="ts">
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

.px-tree-light {
  fill: $MeadowTreeLight;
}
.px-tree-mid {
  fill: $MeadowTreeMid;
}
.px-tree-dark {
  fill: $MeadowTreeDark;
}
.px-trunk {
  fill: $MeadowTrunk;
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

.pixel-tree,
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
