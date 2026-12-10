<template>
  <div class="game-dex-detail-view">
    <DexLayout
      v-if="filteredPokedexData.length"
      :pokemon-list="filteredPokedexData"
      :pokedex-name="pokedexName"
    />
    <NoDataLayout v-else-if="pokeApiDataStore.isLoaded" />
  </div>
</template>

<script setup lang="ts">
import { computed, watch } from 'vue'
import { useRoute } from 'vue-router'
import { usePokeApiDataStore } from '@/stores/pokeApiData'
import { loadSavedFilterForDex, useFilteredPokedex } from '@/composables/useFilteredPokedex'
import DexLayout from '@/components/organisms/layouts/DexLayout.vue'
import NoDataLayout from '@/components/organisms/layouts/NoDataLayout.vue'

defineOptions({
  name: 'GameDexDetailView' // for keep-alive
})

const route = useRoute()
const pokeApiDataStore = usePokeApiDataStore()

const pokedexName = computed(() => (route.params.pokedexName as string) || '')
const { filteredPokedexData } = useFilteredPokedex(pokedexName)

watch(
  pokedexName,
  (newVal) => {
    if (!newVal) return
    loadSavedFilterForDex(newVal)
  },
  { immediate: true }
)
</script>

<style lang="scss" scoped>
.game-dex-detail-view {
  width: 100%;
  height: 100%;
  overflow: hidden;
}
</style>
