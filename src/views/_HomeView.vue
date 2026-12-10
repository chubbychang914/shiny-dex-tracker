<template>
  <div class="home-container">
    <div class="progress-tracker">
      <TrackProgressCard
        v-for="dex in visiblePokedexGroups"
        :key="dex.pokedexName"
        :dex-data="dex"
      />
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
  padding: $Space4 $Space4 $Space6;
}

.progress-tracker {
  width: 100%;
  max-width: 640px;
  margin: 0 auto;
  display: grid;
  gap: $Space2;
}
</style>
