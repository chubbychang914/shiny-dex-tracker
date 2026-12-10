<template>
  <div class="home-container">
    <div class="home-inner">
      <PixelDioramaHeader
        variant="hero"
        :title="`${userPreferencesStore.trainerName}'s Shiny Meadow`"
        :subtitle="`${caughtPokemonStore.nationalCaughtCount} / ${nationalTotal} National shinies · ${caughtPokemonStore.totalUniqueCaught} unique`"
        :interactive="false"
      />

      <div class="progress-tracker">
        <TrackProgressCard
          v-for="dex in visiblePokedexGroups"
          :key="dex.pokedexName"
          :dex-data="dex"
        />
      </div>

      <PixelFenceNav decorative />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import TrackProgressCard from '@/components/molecules/cards/TrackProgressCard.vue'
import PixelDioramaHeader from '@/components/molecules/meadow/PixelDioramaHeader.vue'
import PixelFenceNav from '@/components/molecules/meadow/PixelFenceNav.vue'
import { ALL_POKEDEX_GROUPS } from '@/constants/referenceData'
import { useUserPreferencesStore } from '@/stores/userPreferences/settings'
import { useCaughtPokemonStore } from '@/stores/caughtPokemon'
import { usePokeApiDataStore } from '@/stores/pokeApiData'

const userPreferencesStore = useUserPreferencesStore()
const caughtPokemonStore = useCaughtPokemonStore()
const pokeApiDataStore = usePokeApiDataStore()

// ******************************
// STATE
// ******************************
const visiblePokedexGroups = computed(() => {
  return ALL_POKEDEX_GROUPS.filter((dex) => !userPreferencesStore.isGameGroupHidden(dex.group))
})

const nationalTotal = computed(() => {
  return pokeApiDataStore.pokeApiData.length || 1025
})
</script>

<style lang="scss" scoped>
.home-container {
  width: 100%;
  padding: $Space2 $Space4 $Space5;
}

.home-inner {
  width: 100%;
  max-width: 640px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: $Space4;
}

.progress-tracker {
  width: 100%;
  display: grid;
  gap: $Space2;
}
</style>
