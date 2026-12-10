import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import type { AppBackupPayload, CaughtByGroup, CaughtEntry, DexGroup } from '@/types'
import {
  DEX_GROUPS,
  getDexGroupByPokedexName,
  isBallTheme,
  isExcludedByHomeStrict,
  isThemeMode
} from '@/constants/referenceData'
import { usePokeApiDataStore } from '@/stores/pokeApiData'
import { useUserPreferencesStore } from '@/stores/userPreferences/settings'
import { useThemeStore } from '@/stores/userPreferences/theme'
import { useLayoutStore } from '@/stores/userPreferences/layout'

export const CAUGHT_STORAGE_KEY_V2 = 'pokedex/caught-data-v2'
export const LEGACY_CAUGHT_STORAGE_KEY = 'caught-pokemon-data'

type CaughtStorageSchema = {
  version: 2
  groups: CaughtByGroup
}

type LegacyCaughtPokemonData = {
  isShiny?: boolean
  timestamp?: number
}

export type ImportBackupMode = 'merge' | 'replace'

export type ImportBackupResult = {
  importedEntries: number
  groupsUpdated: number
  preferencesRestored: boolean
}

const createEmptyGroups = (): CaughtByGroup => {
  return Object.fromEntries(DEX_GROUPS.map((group) => [group, {}])) as CaughtByGroup
}

const sanitizeGroupEntries = (rawGroup: unknown): Record<number, CaughtEntry> => {
  const sanitized: Record<number, CaughtEntry> = {}
  if (!rawGroup || typeof rawGroup !== 'object') return sanitized

  for (const [idKey, entry] of Object.entries(rawGroup as Record<string, unknown>)) {
    const id = Number(idKey)
    if (!Number.isInteger(id) || id <= 0 || !entry || typeof entry !== 'object') continue
    const candidate = entry as { timestamp?: unknown }
    sanitized[id] = {
      isShiny: true,
      timestamp:
        typeof candidate.timestamp === 'number' && Number.isFinite(candidate.timestamp)
          ? candidate.timestamp
          : Date.now()
    }
  }

  return sanitized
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
          groups[group] = sanitizeGroupEntries(parsed.groups[group])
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

  // ******************************
  // GETTERS
  // ******************************
  const nationalCaughtCount = computed(() => Object.keys(caughtByGroup.value.national ?? {}).length)

  const totalUniqueCaught = computed(() => {
    const uniqueIds = new Set<number>()
    for (const group of DEX_GROUPS) {
      for (const idKey of Object.keys(caughtByGroup.value[group] ?? {})) {
        uniqueIds.add(Number(idKey))
      }
    }
    return uniqueIds.size
  })

  const getGroupCaughtCount = (group: DexGroup): number => {
    return Object.keys(caughtByGroup.value[group] ?? {}).length
  }

  const isCaught = (group: DexGroup, pokemonId: number): boolean => {
    return Boolean(caughtByGroup.value[group]?.[pokemonId])
  }

  const getDexProgress = (pokedexName: string): { caught: number; total: number } => {
    const pokeApiDataStore = usePokeApiDataStore()
    const userPreferencesStore = useUserPreferencesStore()
    const entries = pokeApiDataStore.getPokemonListByDex(pokedexName)
    const group = getDexGroupByPokedexName(pokedexName)
    const groupMap = caughtByGroup.value[group] ?? {}
    const useStrictHome = userPreferencesStore.homeStrictDex && pokedexName !== 'national'

    let caught = 0
    let total = 0
    for (const entry of entries) {
      if (useStrictHome && isExcludedByHomeStrict(pokedexName, entry.id)) {
        continue
      }
      total += 1
      if (groupMap[entry.id]) {
        caught += 1
      }
    }

    return { caught, total }
  }

  // ******************************
  // ACTIONS
  // ******************************
  const toggleCaught = (group: DexGroup, pokemonId: number): boolean => {
    const userPreferencesStore = useUserPreferencesStore()
    const groupMap = caughtByGroup.value[group]
    const caught = !groupMap[pokemonId]
    const now = Date.now()

    if (caught) {
      groupMap[pokemonId] = { isShiny: true, timestamp: now }
      if (group !== 'national' && userPreferencesStore.autoSyncToNational && !caughtByGroup.value.national[pokemonId]) {
        caughtByGroup.value.national[pokemonId] = { isShiny: true, timestamp: now }
      }
    } else {
      delete groupMap[pokemonId]
    }

    persistCaughtData(caughtByGroup.value)
    return caught
  }

  const resetGroup = (group: DexGroup) => {
    caughtByGroup.value[group] = {}
    persistCaughtData(caughtByGroup.value)
  }

  const resetAllCaught = () => {
    caughtByGroup.value = createEmptyGroups()
    persistCaughtData(caughtByGroup.value)
  }

  const createBackupPayload = (): AppBackupPayload => {
    const userPreferencesStore = useUserPreferencesStore()
    const themeStore = useThemeStore()
    const layoutStore = useLayoutStore()

    const clonedGroups = createEmptyGroups()
    for (const group of DEX_GROUPS) {
      clonedGroups[group] = { ...caughtByGroup.value[group] }
    }

    return {
      app: 'shiny-dex-tracker',
      backupVersion: 1,
      exportedAt: new Date().toISOString(),
      caughtData: {
        version: 2,
        groups: clonedGroups
      },
      preferences: {
        ...userPreferencesStore.preferences,
        hiddenGameGroups: [...userPreferencesStore.preferences.hiddenGameGroups],
        theme: themeStore.currentTheme,
        themeMode: themeStore.themeMode,
        gridLayoutType: layoutStore.gridLayoutType
      }
    }
  }

  const importBackupPayload = (rawPayload: unknown, mode: ImportBackupMode = 'merge'): ImportBackupResult => {
    if (!rawPayload || typeof rawPayload !== 'object') {
      throw new Error('Invalid backup file: expected a JSON object.')
    }

    const candidate = rawPayload as Partial<AppBackupPayload> & Partial<CaughtStorageSchema>

    let incomingGroupsRaw: Record<string, unknown> | undefined
    if (candidate.caughtData && candidate.caughtData.version === 2 && candidate.caughtData.groups) {
      incomingGroupsRaw = candidate.caughtData.groups as unknown as Record<string, unknown>
    } else if (candidate.version === 2 && candidate.groups) {
      // Also allow raw v2 storage snapshots
      incomingGroupsRaw = candidate.groups as unknown as Record<string, unknown>
    }

    if (!incomingGroupsRaw || typeof incomingGroupsRaw !== 'object') {
      throw new Error('Invalid backup format: missing v2 caughtData groups.')
    }

    const nextGroups = mode === 'replace' ? createEmptyGroups() : createEmptyGroups()
    let importedEntries = 0
    let groupsUpdated = 0

    for (const group of DEX_GROUPS) {
      const existing = mode === 'merge' ? { ...caughtByGroup.value[group] } : {}
      const incoming = sanitizeGroupEntries(incomingGroupsRaw[group])
      const incomingKeys = Object.keys(incoming)

      if (incomingKeys.length > 0) {
        groupsUpdated += 1
      }

      for (const idKey of incomingKeys) {
        const id = Number(idKey)
        if (!existing[id] || mode === 'replace') {
          importedEntries += 1
        }
        existing[id] = incoming[id]!
      }

      nextGroups[group] = existing
    }

    caughtByGroup.value = nextGroups
    persistCaughtData(caughtByGroup.value)

    let preferencesRestored = false
    if (candidate.preferences && typeof candidate.preferences === 'object') {
      const userPreferencesStore = useUserPreferencesStore()
      const themeStore = useThemeStore()
      const layoutStore = useLayoutStore()

      const { theme, themeMode, gridLayoutType, ...prefFields } = candidate.preferences
      userPreferencesStore.updatePreferences(prefFields)
      if (isBallTheme(theme)) {
        themeStore.setTheme(theme)
      }
      if (isThemeMode(themeMode)) {
        themeStore.setThemeMode(themeMode)
      }
      if (gridLayoutType === 'default' || gridLayoutType === 'mini') {
        layoutStore.setGridLayoutType(gridLayoutType)
      }
      preferencesRestored = true
    }

    return {
      importedEntries,
      groupsUpdated,
      preferencesRestored
    }
  }

  return {
    caughtByGroup,
    nationalCaughtCount,
    totalUniqueCaught,
    getGroupCaughtCount,
    isCaught,
    toggleCaught,
    getDexProgress,
    resetGroup,
    resetAllCaught,
    createBackupPayload,
    importBackupPayload
  }
})
