<template>
  <div class="national-dex-view">
    <DexLayout
      v-if="filteredPokedexData.length"
      :pokemon-list="filteredPokedexData"
      pokedex-name="national"
    />
    <NoDataLayout v-else-if="pokeApiDataStore.isLoaded" />
  </div>
</template>

<script setup lang="ts">
import { onActivated } from 'vue'
import { usePokeApiDataStore } from '@/stores/pokeApiData'
import { loadSavedFilterForDex, useFilteredPokedex } from '@/composables/useFilteredPokedex'
import DexLayout from '@/components/organisms/layouts/DexLayout.vue'
import NoDataLayout from '@/components/organisms/layouts/NoDataLayout.vue'

defineOptions({
  name: 'NationalDexView' // for keep-alive
})

const pokeApiDataStore = usePokeApiDataStore()
const { filteredPokedexData } = useFilteredPokedex('national')

onActivated(() => {
  loadSavedFilterForDex('national')
})
</script>

<style lang="scss" scoped>
.national-dex-view {
  width: 100%;
  height: 100%;
  overflow: hidden;
}
</style>
