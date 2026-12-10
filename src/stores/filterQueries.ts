import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { DexFiltersType, SortOption } from '@/types'

export const useFilterQueriesStore = defineStore('filterQueries', () => {
  // ******************************
  // State
  // ******************************
  const searchQuery = ref('')
  const selectedSortOption = ref<SortOption>('number-asc')
  const selectedRegions = ref<string[]>([])
  const selectedTypes = ref<string[]>([])

  // ******************************
  // Actions
  // ******************************
  const setSearchQuery = (input: string) => {
    searchQuery.value = input.trim().toLowerCase()
  }
  const setSelectedSortOption = (selected: SortOption) => {
    selectedSortOption.value = selected
  }
  const setSelectedRegion = (selected: string[]) => {
    selectedRegions.value = [...selected]
  }
  const setSelectedTypes = (selected: string[]) => {
    selectedTypes.value = [...selected]
  }
  const applyFilters = (filters: DexFiltersType) => {
    selectedSortOption.value = filters.sortBy
    selectedRegions.value = [...filters.regions]
    selectedTypes.value = [...filters.types]
  }

  return {
    searchQuery,
    selectedRegions,
    selectedTypes,
    selectedSortOption,
    setSearchQuery,
    setSelectedSortOption,
    setSelectedRegion,
    setSelectedTypes,
    applyFilters
  }
})
