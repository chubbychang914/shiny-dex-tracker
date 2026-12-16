import { defineStore } from 'pinia'
import { computed, ref, shallowRef } from 'vue'
import type { PokemonEntry, StructuredPokemonData } from '@/types'
import { getEntryDexNumber, normalizePokemonEntry } from '@/utils/helpers'
import { isExcludedByHomeStrict } from '@/constants/referenceData'
import { useUserPreferencesStore } from '@/stores/userPreferences/settings'

// National Dex size before the catalog loads (the loaded catalog also counts regional forms)
const NATIONAL_DEX_FALLBACK_TOTAL = 1025

const compareByDexOrder =
  (pokedexName: string) =>
  (a: PokemonEntry, b: PokemonEntry): number => {
    const numA = getEntryDexNumber(a, pokedexName)
    const numB = getEntryDexNumber(b, pokedexName)
    if (numA !== numB) return numA - numB
    if (a.isRegionalVariant !== b.isRegionalVariant) return a.isRegionalVariant ? 1 : -1
    return a.id - b.id
  }

export const usePokeApiDataStore = defineStore('pokeApiData', () => {
  // ******************************
  // State (shallowRef avoids wrapping 1000+ static records in deep Proxies)
  // ******************************
  const pokeApiData = shallowRef<readonly PokemonEntry[]>([])
  const pokemonByDex = shallowRef<ReadonlyMap<string, readonly PokemonEntry[]>>(new Map())
  const pokemonById = shallowRef<ReadonlyMap<number, PokemonEntry>>(new Map())
  const isLoaded = ref(false)

  const nationalTotal = computed(() => pokeApiData.value.length || NATIONAL_DEX_FALLBACK_TOTAL)

  let inFlightInit: Promise<void> | null = null

  // ******************************
  // Internal Index Builder
  // ******************************
  const hydrateCatalog = (rawEntries: readonly (StructuredPokemonData | PokemonEntry)[]) => {
    const normalized = rawEntries.map(normalizePokemonEntry)
    const dexBuckets = new Map<string, PokemonEntry[]>()
    const idMap = new Map<number, PokemonEntry>()

    for (const entry of normalized) {
      idMap.set(entry.id, entry)
      for (const dexName of Object.keys(entry.dexMap)) {
        let bucket = dexBuckets.get(dexName)
        if (!bucket) {
          bucket = []
          dexBuckets.set(dexName, bucket)
        }
        bucket.push(entry)
      }
    }

    const sortedDexMap = new Map<string, readonly PokemonEntry[]>()
    for (const [dexName, list] of dexBuckets.entries()) {
      list.sort(compareByDexOrder(dexName))
      sortedDexMap.set(dexName, Object.freeze(list))
    }

    // Every entry has a National Dex number, so the national bucket is the whole catalog in National order
    pokeApiData.value = sortedDexMap.get('national') ?? []
    pokemonByDex.value = sortedDexMap
    pokemonById.value = idMap
    isLoaded.value = true
  }

  // ******************************
  // Actions
  // ******************************
  const initData = async () => {
    if (isLoaded.value) return
    if (inFlightInit) return inFlightInit

    inFlightInit = (async () => {
      try {
        const res = await fetch(`${import.meta.env.BASE_URL}raw-pokemon-data.json`)
        if (!res.ok) {
          throw new Error(`Failed to load Pokémon data (HTTP ${res.status})`)
        }
        const fullData: (StructuredPokemonData | PokemonEntry)[] = await res.json()
        hydrateCatalog(fullData)
      } catch (err) {
        console.error('[pokeApiDataStore] initData failed:', err)
      } finally {
        inFlightInit = null
      }
    })()

    return inFlightInit
  }

  const countedByDex = computed<ReadonlyMap<string, readonly PokemonEntry[]>>(() => {
    const byDex = pokemonByDex.value
    if (!useUserPreferencesStore().homeStrictDex) return byDex
    const filtered = new Map<string, readonly PokemonEntry[]>()
    for (const [dexName, entries] of byDex.entries()) {
      const hasExcluded = entries.some((entry) => isExcludedByHomeStrict(dexName, entry.id))
      filtered.set(
        dexName,
        hasExcluded ? Object.freeze(entries.filter((entry) => !isExcludedByHomeStrict(dexName, entry.id))) : entries
      )
    }
    return filtered
  })

  const getPokemonById = (id: number): PokemonEntry | undefined => {
    return pokemonById.value.get(id)
  }

  const getPokemonListByDex = (pokedexName: string): readonly PokemonEntry[] => {
    return pokemonByDex.value.get(pokedexName) ?? []
  }

  /** Entries that count toward a dex: HOME-excluded ones are left out when the strict HOME setting is on */
  const getCountedDexEntries = (pokedexName: string): readonly PokemonEntry[] => {
    return countedByDex.value.get(pokedexName) ?? []
  }

  return {
    pokeApiData,
    isLoaded,
    nationalTotal,
    initData,
    hydrateCatalog,
    getPokemonById,
    getPokemonListByDex,
    getCountedDexEntries
  }
})
