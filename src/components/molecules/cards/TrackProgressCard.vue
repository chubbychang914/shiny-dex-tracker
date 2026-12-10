<template>
  <button
    type="button"
    class="progress-card"
    :class="{ 'progress-card--complete': isComplete }"
    @click="navigateToDex(props.dexData.pokedexName)"
  >
    <div class="progress-card__head">
      <div
        v-if="props.dexData.gameIconList.length"
        class="progress-card__icons"
      >
        <img
          v-for="iconKey in props.dexData.gameIconList"
          :key="iconKey"
          :src="GAME_ICONS[iconKey]"
          alt=""
        />
      </div>
      <BallMark v-else />
      <div class="progress-card__meta">
        <div class="progress-card__title">{{ props.dexData.displayName }}</div>
        <div class="progress-card__sub">{{ subtitle }}</div>
      </div>
      <AppIcon
        class="progress-card__chevron"
        name="chevron"
      />
    </div>
    <div class="progress-card__stat">
      <span>{{ progress.caught }}</span>
      <small>/ {{ progress.total }}</small>
      <PixelSparkle
        v-if="isComplete"
        :size="16"
      />
    </div>
    <div
      class="progress-card__bar"
      role="progressbar"
      :aria-label="`${props.dexData.displayName} progress`"
      :aria-valuenow="progress.caught"
      aria-valuemin="0"
      :aria-valuemax="progress.total"
    >
      <div
        class="progress-card__fill"
        :style="{ width: `${percent}%` }"
      />
    </div>
  </button>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import AppIcon from '@/components/atoms/AppIcon.vue'
import BallMark from '@/components/atoms/BallMark.vue'
import PixelSparkle from '@/components/atoms/PixelSparkle.vue'
import { GAME_ICONS } from '@/constants/referenceData'
import { toPercent } from '@/utils/helpers'
import { useCaughtPokemonStore } from '@/stores/caughtPokemon'
import type { AllPokedexGroupsItem } from '@/types/index.ts'

const router = useRouter()
const caughtPokemonStore = useCaughtPokemonStore()

const props = defineProps<{
  dexData: AllPokedexGroupsItem
}>()

// ******************************
// STATE
// ******************************
const progress = computed(() => caughtPokemonStore.getDexProgress(props.dexData.pokedexName))

const percent = computed(() => {
  const { caught, total } = progress.value
  return toPercent(caught, total)
})

const isComplete = computed(() => progress.value.total > 0 && progress.value.caught >= progress.value.total)

const subtitle = computed(() => {
  if (props.dexData.pokedexName === 'national') return 'All games · HOME'
  return props.dexData.dexTag ?? 'Base'
})

// ******************************
// METHODS
// ******************************
const navigateToDex = (dexName: string) => {
  if (dexName === 'national') {
    router.push('/national-dex')
  } else {
    router.push(`/game-dex/${dexName}`)
  }
}
</script>

<style lang="scss" scoped>
.progress-card {
  width: 100%;
  display: grid;
  gap: $Space3;
  padding: $Space4;
  border-radius: $RadiusLg;
  @include meadow-card;
  color: $Ink;
  text-align: left;
  @include pressable;
  @include focus-ring;

  &__head {
    display: flex;
    align-items: center;
    gap: $Space3;
    min-width: 0;
  }

  &__icons {
    display: flex;
    gap: 2px;
    flex-shrink: 0;

    img {
      width: 28px;
      height: 28px;
      object-fit: contain;
    }
  }

  &__meta {
    flex: 1;
    min-width: 0;
  }

  &__title {
    @include text-heading;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__sub {
    @include text-caption;
    color: $InkMuted;
  }

  &__chevron {
    color: $InkMuted;
  }

  &__stat {
    display: flex;
    align-items: baseline;
    gap: $Space2;
    @include text-stat;

    small {
      @include text-body;
      color: $InkMuted;
    }
  }

  &__bar {
    height: 8px;
    border-radius: $RadiusPill;
    background-color: $Surface2;
    overflow: hidden;
  }

  &__fill {
    height: 100%;
    border-radius: inherit;
    background-color: $Accent;
    transition: width $DurBase $EaseOut;
  }

  &--complete {
    .progress-card__stat {
      color: $ShinyInk;
    }

    .progress-card__fill {
      background-color: $Shiny;
    }
  }
}
</style>
