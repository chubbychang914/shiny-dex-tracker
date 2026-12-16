import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { usePokeApiDataStore } from '@/stores/pokeApiData'
import { useFilterQueriesStore } from '@/stores/filterQueries'
import { DEFAULT_DEX_FILTERS, getSingleDexFilter } from '@/utils/localStorageDB/dexFilters'
import { getEntryDexNumber } from '@/utils/helpers'
import type { PokemonEntry } from '@/types'

type SearchMeta = {
  name: string
  slug: string
  speciesId: string
}

const searchMetaCache = new WeakMap<PokemonEntry, SearchMeta>()
const nameCollator = new Intl.Collator()

const normalizeSearchText = (value: string): string => {
  return value.replace(/[-\s.'’:]/g, '').toLowerCase()
}

const getSearchMeta = (entry: PokemonEntry): SearchMeta => {
  let cached = searchMetaCache.get(entry)
  if (!cached) {
    cached = {
      name: normalizeSearchText(entry.displayName),
      slug: normalizeSearchText(entry.slug),
      speciesId: String(entry.speciesId)
    }
    searchMetaCache.set(entry, cached)
  }
  return cached
}

export const loadSavedFilterForDex = (pokedexName: string) => {
  const filterQueriesStore = useFilterQueriesStore()
  filterQueriesStore.applyFilters(getSingleDexFilter(pokedexName) ?? DEFAULT_DEX_FILTERS)
}

export const useFilteredPokedex = (
  pokedexNameSource: MaybeRefOrGetter<string>,
  isActiveSource: MaybeRefOrGetter<boolean> = true
) => {
  const pokeApiDataStore = usePokeApiDataStore()
  const filterQueriesStore = useFilterQueriesStore()
  let cachedResult: readonly PokemonEntry[] = []

  const filteredPokedexData = computed<readonly PokemonEntry[]>(() => {
    if (!toValue(isActiveSource)) return cachedResult

    const dexKey = toValue(pokedexNameSource)
    // Starts without the Pokémon HOME-excluded entries when the strict HOME setting is on
    let result = pokeApiDataStore.getCountedDexEntries(dexKey)

    if (filterQueriesStore.selectedRegions.length > 0) {
      const regionSet = new Set(filterQueriesStore.selectedRegions)
      result = result.filter((pokemon) => regionSet.has(pokemon.originRegion))
    }

    if (filterQueriesStore.selectedTypes.length > 0) {
      const typeSet = new Set(filterQueriesStore.selectedTypes)
      result = result.filter((pokemon) => pokemon.types.some((type) => typeSet.has(type)))
    }

    if (filterQueriesStore.searchQuery) {
      const normalizedQuery = normalizeSearchText(filterQueriesStore.searchQuery)

      result = result.filter((pokemon) => {
        const meta = getSearchMeta(pokemon)
        return (
          meta.name.includes(normalizedQuery) ||
          meta.slug.includes(normalizedQuery) ||
          String(getEntryDexNumber(pokemon, dexKey)).includes(normalizedQuery) ||
          meta.speciesId.includes(normalizedQuery)
        )
      })
    }

    // Store lists are already pre-sorted in ascending dex order, and filter() preserves order
    switch (filterQueriesStore.selectedSortOption) {
      case 'number-desc':
        cachedResult = [...result].reverse()
        return cachedResult
      case 'name-asc':
        cachedResult = [...result].sort((a, b) => nameCollator.compare(a.displayName, b.displayName) || a.id - b.id)
        return cachedResult
      case 'name-desc':
        cachedResult = [...result].sort((a, b) => nameCollator.compare(b.displayName, a.displayName) || b.id - a.id)
        return cachedResult
      case 'number-asc':
      default:
        cachedResult = result
        return cachedResult
    }
  })

  return {
    filteredPokedexData
  }
}
