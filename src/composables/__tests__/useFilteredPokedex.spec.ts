import { describe, it, expect, beforeEach } from 'vitest'
import { ref } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { usePokeApiDataStore } from '@/stores/pokeApiData'
import { useFilterQueriesStore } from '@/stores/filterQueries'
import { useUserPreferencesStore } from '@/stores/userPreferences/settings'
import { useFilteredPokedex } from '@/composables/useFilteredPokedex'
import type { PokemonEntry } from '@/types'

const testEntries: PokemonEntry[] = [
  {
    id: 122,
    speciesId: 122,
    slug: 'mr-mime',
    displayName: 'Mr. Mime',
    types: ['psychic', 'fairy'],
    originRegion: 'kanto',
    isRegionalVariant: false,
    dexMap: { national: 122, galar: 365 }
  },
  {
    id: 25,
    speciesId: 25,
    slug: 'pikachu',
    displayName: 'Pikachu',
    types: ['electric'],
    originRegion: 'kanto',
    isRegionalVariant: false,
    dexMap: { national: 25, galar: 194, paldea: 74 }
  },
  {
    id: 37,
    speciesId: 37,
    slug: 'vulpix',
    displayName: 'Vulpix',
    types: ['fire'],
    originRegion: 'kanto',
    isRegionalVariant: false,
    dexMap: { national: 37, galar: 68 }
  },
  {
    id: 10103,
    speciesId: 37,
    slug: 'vulpix-alola',
    displayName: 'Alolan Vulpix',
    types: ['ice'],
    originRegion: 'alola',
    isRegionalVariant: true,
    dexMap: { national: 37 }
  },
  {
    id: 1006,
    speciesId: 1006,
    slug: 'iron-valiant',
    displayName: 'Iron Valiant',
    types: ['fairy', 'fighting'],
    originRegion: 'paldea',
    isRegionalVariant: false,
    dexMap: { national: 1006, paldea: 398 }
  },
  {
    id: 151,
    speciesId: 151,
    slug: 'mew',
    displayName: 'Mew',
    types: ['psychic'],
    originRegion: 'kanto',
    isRegionalVariant: false,
    dexMap: { national: 151, 'letsgo-kanto': 151 }
  }
]

describe('useFilteredPokedex', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    const dataStore = usePokeApiDataStore()
    dataStore.hydrateCatalog(testEntries)
  })

  it('sorts Game Dex views by regional dex number instead of National ID', () => {
    const { filteredPokedexData } = useFilteredPokedex('galar')
    // Galar dex numbers: Vulpix #68, Pikachu #194, Mr. Mime #365
    expect(filteredPokedexData.value.map((p) => p.id)).toEqual([37, 25, 122])
  })

  it('places base species immediately before regional variants in National Dex order', () => {
    const { filteredPokedexData } = useFilteredPokedex('national')
    // National: 25, 37 (base), 10103 (Alolan Vulpix, species 37), 122, 151, 1006
    expect(filteredPokedexData.value.map((p) => p.id)).toEqual([25, 37, 10103, 122, 151, 1006])
  })

  it('filters by region, type, and punctuation-insensitive search query', () => {
    const filterStore = useFilterQueriesStore()
    const { filteredPokedexData } = useFilteredPokedex('national')

    filterStore.applyFilters({ sortBy: 'number-asc', regions: [], types: ['fairy'] })
    expect(filteredPokedexData.value.map((p) => p.id)).toEqual([122, 1006])

    filterStore.applyFilters({ sortBy: 'number-asc', regions: ['paldea'], types: ['fairy'] })
    expect(filteredPokedexData.value.map((p) => p.id)).toEqual([1006])

    filterStore.applyFilters({ sortBy: 'number-asc', regions: [], types: [] })
    filterStore.setSearchQuery('mrmime')
    expect(filteredPokedexData.value.map((p) => p.id)).toEqual([122])

    // Search by regional dex number in Galar
    const dex = ref('galar')
    const { filteredPokedexData: galarList } = useFilteredPokedex(dex)
    filterStore.setSearchQuery('194')
    expect(galarList.value.map((p) => p.id)).toEqual([25])
  })

  it('does not mutate the underlying frozen store array when sorting', () => {
    const dataStore = usePokeApiDataStore()
    const filterStore = useFilterQueriesStore()
    const { filteredPokedexData } = useFilteredPokedex('galar')

    const beforeIds = dataStore.getPokemonListByDex('galar').map((p) => p.id)
    filterStore.applyFilters({ sortBy: 'number-desc', regions: [], types: [] })
    expect(filteredPokedexData.value.map((p) => p.id)).toEqual([122, 25, 37])

    filterStore.applyFilters({ sortBy: 'name-asc', regions: [], types: [] })
    expect(filteredPokedexData.value.map((p) => p.displayName)).toEqual(['Mr. Mime', 'Pikachu', 'Vulpix'])

    filterStore.applyFilters({ sortBy: 'name-desc', regions: [], types: [] })
    expect(filteredPokedexData.value.map((p) => p.displayName)).toEqual(['Vulpix', 'Pikachu', 'Mr. Mime'])

    const afterIds = dataStore.getPokemonListByDex('galar').map((p) => p.id)
    expect(afterIds).toEqual(beforeIds)
  })

  it('excludes HOME-omitted entries in game dexes when homeStrictDex is enabled', () => {
    const prefsStore = useUserPreferencesStore()
    const { filteredPokedexData: lgpeList } = useFilteredPokedex('letsgo-kanto')
    const { filteredPokedexData: nationalList } = useFilteredPokedex('national')

    expect(lgpeList.value.map((p) => p.id)).toEqual([151])
    expect(nationalList.value.some((p) => p.id === 151)).toBe(true)

    prefsStore.setHomeStrictDex(true)
    expect(lgpeList.value.map((p) => p.id)).toEqual([])
    expect(nationalList.value.some((p) => p.id === 151)).toBe(true)
  })

  it('freezes filtered output while deactivated in keep-alive and resumes on activation', () => {
    const filterStore = useFilterQueriesStore()
    const isActive = ref(true)
    const { filteredPokedexData } = useFilteredPokedex('national', isActive)

    expect(filteredPokedexData.value.map((p) => p.id)).toEqual([25, 37, 10103, 122, 151, 1006])

    isActive.value = false
    filterStore.setSearchQuery('pikachu')
    expect(filteredPokedexData.value.map((p) => p.id)).toEqual([25, 37, 10103, 122, 151, 1006])

    isActive.value = true
    expect(filteredPokedexData.value.map((p) => p.id)).toEqual([25])
  })
})
