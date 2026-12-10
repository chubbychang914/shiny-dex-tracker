<template>
  <section
    class="game-dock"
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
          <span class="game-dock__caught">★ {{ groupProgress.caught }}</span>
          <span class="game-dock__total"> / {{ groupProgress.total }} Shinies</span>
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
            :stroke="activeColor"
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
            <span
              class="dex-row__tag"
              :style="{ color: activeColor }"
            >
              {{ dex.tag }}
            </span>
            <span class="dex-row__name">{{ dex.displayName }} Pokédex</span>
          </div>
          <span
            class="dex-row__count"
            :style="{ color: activeColor }"
          >
            {{ dex.caught }} / {{ dex.total }} ›
          </span>
        </div>

        <div class="dex-row__bar">
          <div
            class="dex-row__bar-fill"
            :style="{
              width: `${dex.percent}%`,
              backgroundColor: activeColor
            }"
          />
        </div>
      </button>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { AllPokedexGroupsItem, GameCaseVisualMeta, GameGroupMeta } from '@/types'
import type { CaseProgressSnapshot } from '@/utils/switchCaseTexture'
import { GAME_ICONS } from '@/constants/referenceData'

const RING_RADIUS = 17
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS

const props = defineProps<{
  game: GameGroupMeta
  visual: GameCaseVisualMeta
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

const activeColor = computed(() => {
  return isComplete.value ? '#f5c451' : props.visual.accentColor
})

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
  padding: 14px;
  border-radius: 18px;
  background-color: rgba(22, 24, 30, 0.82);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border: 1px solid rgba(255, 255, 255, 0.1);
  display: flex;
  flex-direction: column;
  gap: 12px;

  &__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }

  &__meta {
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 3px;
  }

  &__eyebrow {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 0.72rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: $TextMuted;
  }

  &__status-dot {
    width: 7px;
    height: 7px;
    border-radius: 9999px;
    flex-shrink: 0;
    background-color: $SuccessColor;

    &--complete {
      background-color: $ShinyGold;
    }
  }

  &__title-row {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
  }

  &__icons {
    display: flex;
    align-items: center;
    gap: 3px;
    flex-shrink: 0;

    img {
      width: 24px;
      height: 24px;
      object-fit: contain;
    }
  }

  &__title {
    font-size: 1.05rem;
    font-weight: 800;
    color: #ffffff;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__telemetry {
    font-size: 0.8rem;
    font-variant-numeric: tabular-nums;
  }

  &__caught {
    color: $ShinyGold;
    font-weight: 700;
  }

  &__total {
    color: $TextMuted;
  }

  &__dex-list {
    display: flex;
    flex-direction: column;
    gap: 8px;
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
    stroke: rgba(255, 255, 255, 0.12);
    stroke-width: 3.5;
  }

  &__fill {
    fill: none;
    stroke-width: 3.5;
    stroke-linecap: round;
    transition:
      stroke-dashoffset 0.35s ease,
      stroke 0.3s ease;
  }

  &__label {
    position: absolute;
    font-size: 0.72rem;
    font-weight: 800;
    font-variant-numeric: tabular-nums;
    color: #ffffff;
  }
}

.dex-row {
  width: 100%;
  padding: 10px 12px;
  border-radius: 12px;
  background-color: rgba(8, 9, 12, 0.58);
  border: 1px solid rgba(255, 255, 255, 0.09);
  display: flex;
  flex-direction: column;
  gap: 7px;
  text-align: left;
  cursor: pointer;
  transition:
    transform 0.1s ease,
    border-color 0.2s ease,
    background-color 0.2s ease;

  &:active {
    transform: scale(0.98);
  }

  &__top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  &__name-wrap {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
  }

  &__tag {
    flex-shrink: 0;
    padding: 2px 7px;
    border-radius: 6px;
    background-color: rgba(255, 255, 255, 0.09);
    font-size: 0.7rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }

  &__name {
    font-size: 0.88rem;
    font-weight: 700;
    color: #ffffff;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__count {
    flex-shrink: 0;
    font-size: 0.8rem;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }

  &__bar {
    width: 100%;
    height: 6px;
    border-radius: 9999px;
    background-color: rgba(255, 255, 255, 0.1);
    overflow: hidden;
  }

  &__bar-fill {
    height: 100%;
    border-radius: 9999px;
    transition: width 0.3s ease;
  }
}
</style>
