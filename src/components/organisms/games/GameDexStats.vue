<template>
  <section
    class="game-dex-stats"
    :class="{ 'game-dex-stats--complete': isComplete }"
    :aria-label="`${game.displayName} shiny stats`"
  >
    <div class="game-dex-stats__inner">
      <!-- Top Bar -->
      <div class="game-stats__topbar">
        <button
          ref="backBtnRef"
          type="button"
          class="game-stats__back-btn"
          aria-label="Back to game cases"
          @click="emit('back')"
        >
          <AppIcon
            name="back"
            :size="20"
          />
          <span>All games</span>
        </button>

        <span class="game-stats__eyebrow">Switch · HOME group</span>
      </div>

      <!-- Hero Summary Card -->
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
            <h2 class="game-stats__title">{{ game.displayName }}</h2>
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

      <!-- Base & DLC Pokédexes -->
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
import type { AllPokedexGroupsItem, GameCaseVisualMeta, GameGroupMeta } from '@/types'
import type { CaseProgressSnapshot } from '@/utils/switchCaseTexture'
import { GAME_ICONS } from '@/constants/referenceData'
import AppIcon from '@/components/atoms/AppIcon.vue'

const RING_RADIUS = 29
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS

const props = withDefaults(
  defineProps<{
    game: GameGroupMeta
    visual: GameCaseVisualMeta
    dexList: readonly AllPokedexGroupsItem[]
    groupProgress: CaseProgressSnapshot
    dexProgressMap: Readonly<Record<string, { caught: number; total: number }>>
    active?: boolean
  }>(),
  {
    active: true
  }
)

const emit = defineEmits<{
  back: []
  selectDex: [pokedexName: string]
}>()

// ******************************
// STATE
// ******************************
const backBtnRef = ref<HTMLButtonElement | null>(null)

// ******************************
// COMPUTED
// ******************************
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
      percent: total > 0 ? Math.min(100, Math.round((caught / total) * 100)) : 0
    }
  })
})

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
      window.addEventListener('keydown', handleKeydown)
      nextTick(() => {
        backBtnRef.value?.focus()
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
.game-dex-stats {
  width: 100%;
  height: 100%;
  overflow-y: auto;
  background-color: $Surface0;
  color: $Ink;

  &__inner {
    width: 100%;
    max-width: 640px;
    margin: 0 auto;
    padding: $Space3 $Space4 $Space6;
    display: flex;
    flex-direction: column;
    gap: $Space4;
    opacity: var(--morph-content-opacity, 1);
  }

  &--complete .stat-tile__value--caught {
    color: $ShinyInk;
  }
}

.game-stats {
  &__topbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: $Space2;
  }

  &__back-btn {
    min-height: $SizeTap;
    padding: 0 $Space3 0 $Space2;
    margin-left: calc(-1 * #{$Space2});
    border-radius: $RadiusMd;
    display: inline-flex;
    align-items: center;
    gap: $Space1;
    color: $Ink;
    @include text-label;
    font-size: 14px;
    cursor: pointer;
    @include pressable;
    @include focus-ring;
  }

  &__eyebrow {
    padding: $Space1 $Space3;
    border-radius: $RadiusPill;
    background-color: $Surface1;
    border: 1px solid $Border;
    @include text-overline;
    font-size: 11px;
  }

  &__hero {
    padding: $Space4;
    border-radius: $RadiusLg;
    background-color: $Surface1;
    border: 1px solid $Border;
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
    width: 100%;
    height: 8px;
    border-radius: $RadiusPill;
    background-color: $Surface2;
    overflow: hidden;
  }

  &__bar-fill {
    height: 100%;
    border-radius: inherit;
    background-color: $Accent;
    transition: width $DurBase $EaseOut;

    .game-dex-stats--complete & {
      background-color: $Shiny;
    }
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
  border-radius: $RadiusMd;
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
  border-radius: $RadiusMd;
  background-color: $Surface1;
  border: 1px solid $Border;
  display: flex;
  flex-direction: column;
  gap: $Space3;
  text-align: left;
  color: $Ink;
  cursor: pointer;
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

    .game-dex-stats--complete & {
      background-color: $Shiny;
    }
  }
}
</style>
