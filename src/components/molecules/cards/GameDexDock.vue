<template>
  <section
    class="game-dock"
    :class="{ 'game-dock--complete': isComplete }"
    aria-label="Selected game Pokédexes"
  >
    <!-- Tier 1 & 2: Eyebrow, Title, Telemetry & SVG Radial Completion Ring -->
    <div class="game-dock__header">
      <div class="game-dock__meta">
        <div class="game-dock__eyebrow">
          <span
            class="game-dock__status-dot"
            :class="{ 'game-dock__status-dot--complete': isComplete }"
          />
          <span>Switch · HOME Group</span>
        </div>

        <div class="game-dock__title-row">
          <div class="game-dock__icons">
            <img
              v-for="iconKey in game.gameIconList"
              :key="iconKey"
              :src="GAME_ICONS[iconKey]"
              :alt="game.displayName"
            />
          </div>
          <h2 class="game-dock__title">{{ game.displayName }}</h2>
        </div>

        <div class="game-dock__telemetry">
          <span class="game-dock__caught">{{ groupProgress.caught }}</span>
          <span class="game-dock__total"> / {{ groupProgress.total }} shinies</span>
        </div>
      </div>

      <div
        class="radial-ring"
        role="img"
        :aria-label="`${groupProgress.percent}% complete`"
      >
        <svg
          class="radial-ring__svg"
          viewBox="0 0 44 44"
          aria-hidden="true"
        >
          <circle
            class="radial-ring__track"
            cx="22"
            cy="22"
            :r="RING_RADIUS"
          />
          <circle
            class="radial-ring__fill"
            cx="22"
            cy="22"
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

    <!-- Tier 3: Base & DLC Pokédex Rows -->
    <div class="game-dock__dex-list">
      <button
        v-for="dex in dexRows"
        :key="dex.pokedexName"
        type="button"
        class="dex-row"
        @click="emit('selectDex', dex.pokedexName)"
      >
        <div class="dex-row__top">
          <div class="dex-row__name-wrap">
            <span class="dex-row__tag">
              {{ dex.tag }}
            </span>
            <span class="dex-row__name">{{ dex.displayName }} Pokédex</span>
          </div>
          <span class="dex-row__count">
            {{ dex.caught }} / {{ dex.total }}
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
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { AllPokedexGroupsItem, GameGroupMeta } from '@/types'
import type { CaseProgressSnapshot } from '@/utils/switchCaseTexture'
import { GAME_ICONS } from '@/constants/referenceData'
import AppIcon from '@/components/atoms/AppIcon.vue'

const RING_RADIUS = 17
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS

const props = defineProps<{
  game: GameGroupMeta
  dexList: readonly AllPokedexGroupsItem[]
  groupProgress: CaseProgressSnapshot
  dexProgressMap: Readonly<Record<string, { caught: number; total: number }>>
}>()

const emit = defineEmits<{
  selectDex: [pokedexName: string]
}>()

// ******************************
// COMPUTED
// ******************************
const isComplete = computed(() => props.groupProgress.percent >= 100)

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
      percent: total > 0 ? Math.min(100, Math.round((caught / total) * 100)) : 0
    }
  })
})
</script>

<style lang="scss" scoped>
.game-dock {
  width: 100%;
  padding: $Space4;
  border-radius: $RadiusLg;
  background-color: $Surface1;
  border: 1px solid $Border;
  display: flex;
  flex-direction: column;
  gap: $Space3;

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
    gap: 2px;
  }

  &__eyebrow {
    display: flex;
    align-items: center;
    gap: $Space1;
    @include text-overline;
  }

  &__status-dot {
    width: 8px;
    height: 8px;
    border-radius: $RadiusPill;
    flex-shrink: 0;
    background-color: $Accent;

    &--complete {
      background-color: $Shiny;
    }
  }

  &__title-row {
    display: flex;
    align-items: center;
    gap: $Space2;
    min-width: 0;
  }

  &__icons {
    display: flex;
    align-items: center;
    gap: 2px;
    flex-shrink: 0;

    img {
      width: 24px;
      height: 24px;
      object-fit: contain;
    }
  }

  &__title {
    @include text-title;
    color: $Ink;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__telemetry {
    @include text-body;
    font-variant-numeric: tabular-nums;
  }

  &__caught {
    color: $Ink;
    font-weight: 700;
  }

  &__total {
    color: $InkMuted;
  }

  &__dex-list {
    display: flex;
    flex-direction: column;
    gap: $Space2;
  }

  &--complete .game-dock__caught {
    color: $ShinyInk;
  }
}

.radial-ring {
  position: relative;
  width: 48px;
  height: 48px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;

  &__svg {
    width: 48px;
    height: 48px;
    transform: rotate(-90deg);
  }

  &__track {
    fill: none;
    stroke: $Surface2;
    stroke-width: 3.5;
  }

  &__fill {
    fill: none;
    stroke: $Accent;
    stroke-width: 3.5;
    stroke-linecap: round;
    transition: stroke-dashoffset $DurBase $EaseOut;

    .game-dock--complete & {
      stroke: $Shiny;
    }
  }

  &__label {
    position: absolute;
    @include text-label;
    font-size: 11px;
    font-variant-numeric: tabular-nums;
    color: $Ink;
  }
}

.dex-row {
  width: 100%;
  padding: $Space3;
  border-radius: $RadiusMd;
  background-color: $Surface0;
  border: 1px solid $Border;
  display: flex;
  flex-direction: column;
  gap: $Space2;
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
    @include text-label;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__count {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    flex-shrink: 0;
    @include text-label;
    font-variant-numeric: tabular-nums;
    color: $InkMuted;
  }

  &__bar {
    width: 100%;
    height: 6px;
    border-radius: $RadiusPill;
    background-color: $Surface2;
    overflow: hidden;
  }

  &__bar-fill {
    height: 100%;
    border-radius: inherit;
    background-color: $Accent;
    transition: width $DurBase $EaseOut;

    .game-dock--complete & {
      background-color: $Shiny;
    }
  }
}
</style>
