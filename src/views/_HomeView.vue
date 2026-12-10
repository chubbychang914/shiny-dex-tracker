<template>
  <div class="home-container">
    <div class="progress-tracker">
      <div
        v-for="dex in visiblePokedexGroups"
        class="title-container"
        :key="dex.pokedexName"
      >
        <TrackProgressCard :dex-data="dex" />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import TrackProgressCard from '@/components/molecules/cards/TrackProgressCard.vue'
import { ALL_POKEDEX_GROUPS } from '@/constants/referenceData'
import { useUserPreferencesStore } from '@/stores/userPreferences/settings'

const userPreferencesStore = useUserPreferencesStore()

// ******************************
// STATE
// ******************************
const visiblePokedexGroups = computed(() => {
  return ALL_POKEDEX_GROUPS.filter((dex) => !userPreferencesStore.isGameGroupHidden(dex.group))
})
</script>

<style lang="scss" scoped>
.home-container {
  width: 100%;
}

.title-container {
  width: 100%;
  display: flex;
  justify-content: center;
  align-items: center;
}
</style>
