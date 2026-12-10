import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { usePokeApiDataStore } from '@/stores/pokeApiData'
import { useFilterQueriesStore } from '@/stores/filterQueries'
import { useUserPreferencesStore } from '@/stores/userPreferences/settings'
import { isExcludedByHomeStrict } from '@/constants/referenceData'
import { DEFAULT_DEX_FILTERS, getSingleDexFilter } from '@/utils/localStorageDB/dexFilters'
import type { PokemonEntry } from '@/types'

const normalizeSearchText = (value: string): string => {
  return value.replace(/[-\s.'’:]/g, '').toLowerCase()
}

export const getEntryDexNumber = (pokemon: PokemonEntry, pokedexName: string): number => {
  return pokemon.dexMap[pokedexName] ?? pokemon.speciesId
}

export const loadSavedFilterForDex = (pokedexName: string) => {
  const filterQueriesStore = useFilterQueriesStore()
  filterQueriesStore.applyFilters(getSingleDexFilter(pokedexName) ?? DEFAULT_DEX_FILTERS)
}

export const useFilteredPokedex = (pokedexNameSource: MaybeRefOrGetter<string>) => {
  const pokeApiDataStore = usePokeApiDataStore()
  const filterQueriesStore = useFilterQueriesStore()
  const userPreferencesStore = useUserPreferencesStore()

  const filteredPokedexData = computed<readonly PokemonEntry[]>(() => {
    const dexKey = toValue(pokedexNameSource)
    let result: readonly PokemonEntry[] = pokeApiDataStore.getPokemonListByDex(dexKey)

    // 0. Optional Pokémon HOME strict dex exclusion (game dexes only)
    if (userPreferencesStore.homeStrictDex && dexKey !== 'national') {
      result = result.filter((pokemon) => !isExcludedByHomeStrict(dexKey, pokemon.id))
    }

    // 1. Filter by origin regions
    if (filterQueriesStore.selectedRegions.length > 0) {
      const selectedRegions = filterQueriesStore.selectedRegions
      result = result.filter((pokemon) => selectedRegions.includes(pokemon.originRegion))
    }

    // 2. Filter by types
    if (filterQueriesStore.selectedTypes.length > 0) {
      const selectedTypes = filterQueriesStore.selectedTypes
      result = result.filter((pokemon) => pokemon.types.some((type) => selectedTypes.includes(type)))
    }

    // 3. Filter by search query (matches displayName, slug, regional dex #, or national species #)
    if (filterQueriesStore.searchQuery) {
      const normalizedQuery = normalizeSearchText(filterQueriesStore.searchQuery)

      result = result.filter(
        (pokemon) =>
          normalizeSearchText(pokemon.displayName).includes(normalizedQuery) ||
          normalizeSearchText(pokemon.slug).includes(normalizedQuery) ||
          getEntryDexNumber(pokemon, dexKey).toString().includes(normalizedQuery) ||
          pokemon.speciesId.toString().includes(normalizedQuery)
      )
    }

    // Store lists are already pre-sorted in ascending dex order, and filter() preserves order
    switch (filterQueriesStore.selectedSortOption) {
      case 'number-desc':
        return [...result].reverse()
      case 'name-asc':
        return [...result].sort((a, b) => a.displayName.localeCompare(b.displayName) || a.id - b.id)
      case 'name-desc':
        return [...result].sort((a, b) => b.displayName.localeCompare(a.displayName) || b.id - a.id)
      case 'number-asc':
      default:
        return result
    }
  })

  return {
    filteredPokedexData
  }
}
