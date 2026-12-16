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
import { computed, ref, watch } from 'vue'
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

const pokedexName = ref(typeof route.params.pokedexName === 'string' ? route.params.pokedexName : '')
const isActive = computed(() => route.name === 'GameDexDetail')

watch(
  () => [route.name, route.params.pokedexName] as const,
  ([name, nextDex]) => {
    if (name !== 'GameDexDetail' || typeof nextDex !== 'string' || !nextDex) return
    pokedexName.value = nextDex
    loadSavedFilterForDex(nextDex)
  },
  { immediate: true }
)

const { filteredPokedexData } = useFilteredPokedex(pokedexName, isActive)
</script>

<style lang="scss" scoped>
.game-dex-detail-view {
  width: 100%;
  height: 100%;
  overflow: hidden;
}
</style>
