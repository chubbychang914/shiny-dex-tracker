import { defineStore } from 'pinia'
import { ref, shallowRef } from 'vue'
import type { PokemonEntry, StructuredPokemonData } from '@/types'
import { normalizePokemonEntry } from '@/utils/helpers'

const compareByDexOrder =
  (pokedexName: string) =>
  (a: PokemonEntry, b: PokemonEntry): number => {
    const numA = a.dexMap[pokedexName] ?? a.speciesId
    const numB = b.dexMap[pokedexName] ?? b.speciesId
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
  const isLoaded = ref(false)

  let inFlightInit: Promise<void> | null = null

  // ******************************
  // Internal Index Builder
  // ******************************
  const hydrateCatalog = (rawEntries: readonly (StructuredPokemonData | PokemonEntry)[]) => {
    const normalized = rawEntries.map(normalizePokemonEntry)
    const dexBuckets = new Map<string, PokemonEntry[]>()

    for (const entry of normalized) {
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

    const nationalSorted = [...normalized].sort(compareByDexOrder('national'))
    pokeApiData.value = Object.freeze(nationalSorted)
    pokemonByDex.value = sortedDexMap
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

  const getPokemonListByDex = (pokedexName: string): readonly PokemonEntry[] => {
    if (pokedexName === 'national') {
      return pokeApiData.value
    }
    return pokemonByDex.value.get(pokedexName) ?? []
  }

  return {
    pokeApiData,
    isLoaded,
    initData,
    hydrateCatalog,
    getPokemonListByDex
  }
})
