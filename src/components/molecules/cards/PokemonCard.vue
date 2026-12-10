<template>
  <div class="pokemon-card-container">
    <div
      class="pokemon-card"
      role="button"
      tabindex="0"
      :aria-pressed="isCaught"
      :aria-label="`${singlePokemonData.displayName}, #${displayDexNumber}`"
      :class="{
        'is-caught': isCaught,
        'is-dimmed-uncaught': isDimmedUncaught,
        'card-layout-default': layoutType === 'default' && showLabels,
        'card-layout-mini': layoutType === 'mini' || !showLabels
      }"
      @click="handleToggleCaughtStatus"
      @keydown.enter.prevent="handleToggleCaughtStatus"
      @keydown.space.prevent="handleToggleCaughtStatus"
    >
      <div class="slide-in top"></div>
      <div class="slide-in bottom"></div>
      <div
        class="pokemon-card__header"
        v-show="layoutType === 'default' && showLabels"
      >
        <span class="dexNum">#{{ displayDexNumber }}</span>
      </div>
      <div class="pokemon-card__body">
        <div class="image-container">
          <img
            :src="pokemonCardImage"
            :alt="singlePokemonData.displayName"
            loading="lazy"
            @error="handleImageError"
          />
        </div>
      </div>
      <div
        class="pokemon-card__footer"
        v-show="layoutType === 'default' && showLabels"
      >
        <span :style="{ 'font-size': nameFontSize }">{{ singlePokemonData.displayName }}</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { getPokemonSpriteUrl } from '@/utils/helpers'
import { getEntryDexNumber } from '@/composables/useFilteredPokedex'
import { useCaughtPokemonStore } from '@/stores/caughtPokemon'
import { useUserPreferencesStore } from '@/stores/userPreferences/settings'
import { useConfirmDialogStore } from '@/stores/confirmDialog'
import type { DexGroup, PokemonEntry } from '@/types'

// ******************************
// Props
// ******************************
const props = withDefaults(
  defineProps<{
    singlePokemonData: PokemonEntry
    layoutType: string // 'default' or 'mini'
    pokedexName?: string
    dexGroup?: DexGroup
  }>(),
  {
    pokedexName: 'national',
    dexGroup: 'national'
  }
)

const caughtPokemonStore = useCaughtPokemonStore()
const userPreferencesStore = useUserPreferencesStore()
const confirmDialogStore = useConfirmDialogStore()

// ******************************
// STATE
// ******************************
const useFallbackArtwork = ref(false)

watch(
  () => [props.singlePokemonData.id, userPreferencesStore.spriteStyle] as const,
  () => {
    useFallbackArtwork.value = false
  }
)

const isCaught = computed(() => {
  return caughtPokemonStore.isCaught(props.dexGroup, props.singlePokemonData.id)
})

const showLabels = computed(() => userPreferencesStore.showCardLabels)

const isDimmedUncaught = computed(() => {
  return !isCaught.value && userPreferencesStore.uncaughtCardStyle === 'dimmed'
})

const displayDexNumber = computed(() => {
  // Dex numbers are always 4 digits (design system: dex-number)
  return String(getEntryDexNumber(props.singlePokemonData, props.pokedexName)).padStart(4, '0')
})

const pokemonCardImage = computed(() => {
  const { id, spriteType } = props.singlePokemonData
  const preferredSprite = userPreferencesStore.spriteStyle ?? spriteType ?? 'showdown'
  return getPokemonSpriteUrl(id, useFallbackArtwork.value ? 'artwork' : preferredSprite)
})

const nameFontSize = computed(() => {
  const length = props.singlePokemonData.displayName.length
  // label (13px) shrinking to caption sizes for long names, then ellipsis
  if (length > 15) {
    return '11px'
  } else if (length > 10) {
    return '12px'
  }
  return '13px'
})

// ******************************
// Methods
// ******************************
const handleToggleCaughtStatus = async () => {
  if (isCaught.value && userPreferencesStore.confirmBeforeUncatch) {
    const confirmed = await confirmDialogStore.confirm({
      title: `Remove Shiny ${props.singlePokemonData.displayName}?`,
      message: `Unmark ${props.singlePokemonData.displayName} (#${displayDexNumber.value}) from this Pokédex group?`,
      confirmText: 'Remove',
      cancelText: 'Keep',
      variant: 'danger'
    })
    if (!confirmed) return
  }

  caughtPokemonStore.toggleCaught(props.dexGroup, props.singlePokemonData.id)
}

const handleImageError = () => {
  if (!useFallbackArtwork.value) {
    useFallbackArtwork.value = true
  }
}
</script>

<style lang="scss" scoped>
.pokemon-card-container {
  width: 100%;
  height: 100%;
}

.pokemon-card {
  position: relative;
  width: 100%;
  height: 100%;
  display: grid;
  overflow: hidden;
  border-radius: $RadiusMd;
  border: 1px solid $Border;
  background-color: $Surface1;
  color: $Ink;
  cursor: pointer;
  user-select: none;
  -webkit-tap-highlight-color: transparent;
  @include focus-ring;

  .dexNum {
    @include text-dex-number;
    color: $InkMuted;
    transition: color $DurBase $EaseOut;
  }

  &.card-layout-default {
    grid-template-rows: minmax(0, 1fr) minmax(0, 4fr) minmax(0, 1fr);
  }

  &.card-layout-mini {
    grid-template-rows: minmax(0, 1fr);
  }

  &__header,
  &__body,
  &__footer {
    width: 100%;
    min-height: 0;
    position: relative;
    z-index: 2;
  }

  &__header {
    display: flex;
    align-items: center;
    padding: 0 $Space2;
  }

  &__body {
    padding: $Space1 $Space2;
    @extend %center;
  }

  &__footer {
    @include text-label;
    padding: 0 $Space1;
    transition: color $DurBase $EaseOut;
    @extend %center;

    span {
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
  }

  .slide-in {
    position: absolute;
    left: 0;
    z-index: 1;
    width: 100%;
    height: 50%;
    transition: transform $DurBase $EaseOut;

    &.top {
      top: 0;
      background-color: $Accent;
      transform: translateY(-101%);
      border-bottom: $SizeSeam solid $Seam;
    }

    &.bottom {
      bottom: 0;
      background-color: $BallBand;
      transform: translateY(101%);
      border-top: $SizeSeam solid $Seam;
    }
  }
}

.image-container {
  width: 100%;
  height: 100%;
  @extend %center;

  img {
    width: 100%;
    height: 100%;
    object-fit: contain;
    transition:
      filter $DurBase $EaseOut,
      opacity $DurBase $EaseOut;
  }
}

.is-dimmed-uncaught {
  .image-container img {
    filter: grayscale(0.85) brightness(0.7);
    opacity: 0.55;
  }
}

.is-caught {
  border-color: $Seam;

  .dexNum {
    color: $OnAccent;
  }

  .pokemon-card__footer {
    color: $OnBand;
  }

  .slide-in {
    &.top,
    &.bottom {
      transform: translateY(0);
    }
  }

  // Lifts the sprite off the closed ball's halves
  .image-container img {
    filter: drop-shadow(0 0 4px rgba(0, 0, 0, 0.55));
  }
}

%center {
  display: flex;
  justify-content: center;
  align-items: center;
}
</style>
