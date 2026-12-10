<template>
  <div class="pokemon-card-container">
    <div
      class="pokemon-card"
      :class="{
        'is-caught': isCaught,
        'card-layout-default': layoutType === 'default',
        'card-layout-mini': layoutType === 'mini'
      }"
      @click="handleToggleCaughtStatus"
    >
      <div class="slide-in top"></div>
      <div class="slide-in bottom"></div>
      <div
        class="pokemon-card__header"
        v-show="layoutType === 'default'"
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
        v-show="layoutType === 'default'"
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

// ******************************
// STATE
// ******************************
const useFallbackArtwork = ref(false)

watch(
  () => props.singlePokemonData.id,
  () => {
    useFallbackArtwork.value = false
  }
)

const isCaught = computed(() => {
  return caughtPokemonStore.isCaught(props.dexGroup, props.singlePokemonData.id)
})

const displayDexNumber = computed(() => {
  return getEntryDexNumber(props.singlePokemonData, props.pokedexName)
})

const pokemonCardImage = computed(() => {
  const { id, spriteType } = props.singlePokemonData
  return getPokemonSpriteUrl(id, useFallbackArtwork.value ? 'artwork' : (spriteType ?? 'showdown'))
})

const nameFontSize = computed(() => {
  const length = props.singlePokemonData.displayName.length
  if (length > 20) {
    return '0.7rem'
  } else if (length > 15) {
    return '0.8rem'
  } else if (length > 10) {
    return '0.9rem'
  }
  return '1rem'
})

// ******************************
// Methods
// ******************************
const handleToggleCaughtStatus = () => {
  caughtPokemonStore.toggleCaught(props.dexGroup, props.singlePokemonData.id)
}

const handleImageError = () => {
  if (!useFallbackArtwork.value) {
    useFallbackArtwork.value = true
  }
}
</script>

<style lang="scss" scoped>
$borderRadius: 10px;
.pokemon-card-container {
  width: 100%;
  height: 100%;
  overflow: hidden;
  border-radius: $borderRadius;
}

.pokemon-card {
  position: relative;
  width: 100%;
  height: 100%;
  display: grid;
  overflow: hidden;
  border-radius: $borderRadius;
  border: 1px solid $PokemonCardBorder;
  background-color: $PokemonCardBg;

  .dexNum {
    color: $PokemonCardText;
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
    position: relative;
    z-index: 2;
  }

  &__header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 0 5px;
  }

  &__body {
    padding: 10px;
    @extend %center;
  }

  &__footer {
    transition: color 0.3s ease;
    @extend %center;
  }

  .slide-in {
    position: absolute;
    left: 0;
    z-index: 1;
    width: 100%;
    height: 50%;
    transition: transform 0.2s ease-out;
    opacity: 0.8;
    &.top {
      top: 0;
      background-color: $NavbarBg;
      transform: translateY(-101%);
      transform-origin: bottom center;
      border-bottom: 4px solid $SystemBlack;
    }
    &.bottom {
      bottom: 0;
      background-color: $SystemWhite;
      transform: translateY(101%);
      transform-origin: top center;
      border-top: 4px solid $SystemBlack;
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
    transition: filter 0.3s ease;
    filter: drop-shadow(0 0 2px rgba(255, 255, 255, 0.2));
  }
}

.is-caught {
  .pokemon-card__footer {
    color: $SystemBlack;
  }

  .slide-in {
    &.top,
    &.bottom {
      transform: translateY(0);
    }
  }

  .image-container img {
    filter: drop-shadow(0 0 5px rgba(0, 0, 0, 0.8));
  }
}

%center {
  display: flex;
  justify-content: center;
  align-items: center;
}
</style>
