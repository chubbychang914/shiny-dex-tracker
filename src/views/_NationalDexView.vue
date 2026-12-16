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
import { computed, watch } from 'vue'
import { useRoute } from 'vue-router'
import { usePokeApiDataStore } from '@/stores/pokeApiData'
import { loadSavedFilterForDex, useFilteredPokedex } from '@/composables/useFilteredPokedex'
import DexLayout from '@/components/organisms/layouts/DexLayout.vue'
import NoDataLayout from '@/components/organisms/layouts/NoDataLayout.vue'

defineOptions({
  name: 'NationalDexView' // for keep-alive
})

const route = useRoute()
const pokeApiDataStore = usePokeApiDataStore()
const isActive = computed(() => route.name === 'NationalDex')

watch(
  isActive,
  (active) => {
    if (active) loadSavedFilterForDex('national')
  },
  { immediate: true }
)

const { filteredPokedexData } = useFilteredPokedex('national', isActive)
</script>

<style lang="scss" scoped>
.national-dex-view {
  width: 100%;
  height: 100%;
  overflow: hidden;
}
</style>
