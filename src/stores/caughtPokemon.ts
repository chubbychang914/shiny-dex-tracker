import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { CaughtEntry, DexGroup } from '@/types'
import { DEX_GROUPS, getDexGroupByPokedexName } from '@/constants/referenceData'
import { usePokeApiDataStore } from '@/stores/pokeApiData'

export const CAUGHT_STORAGE_KEY_V2 = 'pokedex/caught-data-v2'
export const LEGACY_CAUGHT_STORAGE_KEY = 'caught-pokemon-data'

type CaughtByGroup = Record<DexGroup, Record<number, CaughtEntry>>

type CaughtStorageSchema = {
  version: 2
  groups: CaughtByGroup
}

type LegacyCaughtPokemonData = {
  isShiny?: boolean
  timestamp?: number
}

const createEmptyGroups = (): CaughtByGroup => {
  return Object.fromEntries(DEX_GROUPS.map((group) => [group, {}])) as CaughtByGroup
}

const persistCaughtData = (groups: CaughtByGroup) => {
  try {
    const payload: CaughtStorageSchema = { version: 2, groups }
    localStorage.setItem(CAUGHT_STORAGE_KEY_V2, JSON.stringify(payload))
  } catch (err) {
    console.error('[caughtPokemonStore] Failed to persist caught data:', err)
  }
}

const loadOrMigrateCaughtData = (): CaughtByGroup => {
  const groups = createEmptyGroups()

  try {
    const rawV2 = localStorage.getItem(CAUGHT_STORAGE_KEY_V2)
    if (rawV2) {
      const parsed = JSON.parse(rawV2) as Partial<CaughtStorageSchema>
      if (parsed && parsed.version === 2 && parsed.groups) {
        for (const group of DEX_GROUPS) {
          const groupData = parsed.groups[group]
          if (groupData && typeof groupData === 'object') {
            groups[group] = { ...groupData }
          }
        }
        return groups
      }
    }

    // One-time migration from legacy v1 storage into the 'national' group
    const rawLegacy = localStorage.getItem(LEGACY_CAUGHT_STORAGE_KEY)
    if (rawLegacy) {
      const parsedLegacy = JSON.parse(rawLegacy) as Record<string, LegacyCaughtPokemonData>
      if (parsedLegacy && typeof parsedLegacy === 'object') {
        for (const [idKey, entry] of Object.entries(parsedLegacy)) {
          const id = Number(idKey)
          if (!Number.isFinite(id) || !entry) continue
          groups.national[id] = {
            isShiny: true,
            timestamp: typeof entry.timestamp === 'number' ? entry.timestamp : Date.now()
          }
        }
        persistCaughtData(groups)
      }
    }
  } catch (err) {
    console.error('[caughtPokemonStore] Failed to load/migrate caught data:', err)
  }

  return groups
}

export const useCaughtPokemonStore = defineStore('caughtPokemon', () => {
  const caughtByGroup = ref<CaughtByGroup>(loadOrMigrateCaughtData())

  const isCaught = (group: DexGroup, pokemonId: number): boolean => {
    return Boolean(caughtByGroup.value[group]?.[pokemonId])
  }

  const toggleCaught = (group: DexGroup, pokemonId: number): boolean => {
    const groupMap = caughtByGroup.value[group]
    const caught = !groupMap[pokemonId]
    if (caught) {
      groupMap[pokemonId] = { isShiny: true, timestamp: Date.now() }
    } else {
      delete groupMap[pokemonId]
    }
    persistCaughtData(caughtByGroup.value)
    return caught
  }

  const getDexProgress = (pokedexName: string): { caught: number; total: number } => {
    const pokeApiDataStore = usePokeApiDataStore()
    const entries = pokeApiDataStore.getPokemonListByDex(pokedexName)
    const group = getDexGroupByPokedexName(pokedexName)
    const groupMap = caughtByGroup.value[group] ?? {}

    let caught = 0
    for (const entry of entries) {
      if (groupMap[entry.id]) {
        caught += 1
      }
    }

    return { caught, total: entries.length }
  }

  return {
    caughtByGroup,
    isCaught,
    toggleCaught,
    getDexProgress
  }
})
