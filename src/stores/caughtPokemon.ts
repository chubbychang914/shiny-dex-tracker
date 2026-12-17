import { defineStore } from 'pinia'
import { computed, markRaw, ref, toRaw } from 'vue'
import type { AppBackupPayload, CaughtByGroup, CaughtEntry, DexGroup } from '@/types'
import { DEX_GROUPS, getDexGroupByPokedexName, isThemeMode } from '@/constants/referenceData'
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

type ImportBackupResult = {
  importedEntries: number
}

export type UncatchEffect = {
  removesFromNational: boolean
  stillCaughtIn: DexGroup[]
}

const GAME_GROUPS: readonly DexGroup[] = DEX_GROUPS.filter((group) => group !== 'national')

const createCaughtEntry = (timestamp: number, synced = false): CaughtEntry => {
  return markRaw(synced ? { isShiny: true, timestamp, synced: true } : { isShiny: true, timestamp })
}

const createEmptyGroups = (): CaughtByGroup => {
  return Object.fromEntries(DEX_GROUPS.map((group) => [group, {}])) as CaughtByGroup
}

const createZeroGroupMap = (): Record<DexGroup, number> => {
  return Object.fromEntries(DEX_GROUPS.map((group) => [group, 0])) as Record<DexGroup, number>
}

const countEntries = (groupMap: Record<number, CaughtEntry> | undefined): number => {
  if (!groupMap) return 0
  let count = 0
  for (const key in groupMap) {
    if (Object.prototype.hasOwnProperty.call(groupMap, key)) count += 1
  }
  return count
}

const sanitizeGroupEntries = (rawGroup: unknown, keepSynced = false): Record<number, CaughtEntry> => {
  const sanitized: Record<number, CaughtEntry> = {}
  if (!rawGroup || typeof rawGroup !== 'object') return sanitized

  for (const [idKey, entry] of Object.entries(rawGroup as Record<string, unknown>)) {
    const id = Number(idKey)
    if (!Number.isInteger(id) || id <= 0 || !entry || typeof entry !== 'object') continue
    const candidate = entry as { timestamp?: unknown; synced?: unknown }
    sanitized[id] = createCaughtEntry(
      typeof candidate.timestamp === 'number' && Number.isFinite(candidate.timestamp)
        ? candidate.timestamp
        : Date.now(),
      keepSynced && candidate.synced === true
    )
  }

  return sanitized
}

const persistFullCaughtData = (groups: CaughtByGroup) => {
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
          groups[group] = sanitizeGroupEntries(parsed.groups[group], group === 'national')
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
          groups.national[id] = markRaw({
            isShiny: true,
            timestamp: typeof entry.timestamp === 'number' ? entry.timestamp : Date.now()
          })
        }
        persistFullCaughtData(groups)
      }
    }
  } catch (err) {
    console.error('[caughtPokemonStore] Failed to load/migrate caught data:', err)
  }

  return groups
}

export const useCaughtPokemonStore = defineStore('caughtPokemon', () => {
  const caughtByGroup = ref<CaughtByGroup>(loadOrMigrateCaughtData())
  const groupCounts = ref<Record<DexGroup, number>>(
    Object.fromEntries(DEX_GROUPS.map((group) => [group, countEntries(toRaw(caughtByGroup.value[group]))])) as Record<
      DexGroup,
      number
    >
  )
  const groupVersions = ref<Record<DexGroup, number>>(createZeroGroupMap())
  const serializedGroups = Object.fromEntries(
    DEX_GROUPS.map((group) => [group, JSON.stringify(toRaw(caughtByGroup.value[group]))])
  ) as Record<DexGroup, string>

  const persistCaughtData = (dirtyGroups?: readonly DexGroup[]) => {
    try {
      const targets = dirtyGroups ?? DEX_GROUPS
      for (const group of targets) {
        serializedGroups[group] = JSON.stringify(toRaw(caughtByGroup.value[group]))
      }
      const groupsJson = DEX_GROUPS.map((group) => `"${group}":${serializedGroups[group]}`).join(',')
      localStorage.setItem(CAUGHT_STORAGE_KEY_V2, `{"version":2,"groups":{${groupsJson}}}`)
    } catch (err) {
      console.error('[caughtPokemonStore] Failed to persist caught data:', err)
    }
  }

  // ******************************
  // GETTERS
  // ******************************
  const nationalCaughtCount = computed(() => groupCounts.value.national)

  const totalUniqueCaught = computed(() => {
    const uniqueIds = new Set<number>()
    for (const group of DEX_GROUPS) {
      void groupVersions.value[group]
      const groupMap = toRaw(caughtByGroup.value[group])
      if (!groupMap) continue
      for (const idKey in groupMap) {
        if (Object.prototype.hasOwnProperty.call(groupMap, idKey)) {
          uniqueIds.add(Number(idKey))
        }
      }
    }
    return uniqueIds.size
  })

  const getGroupCaughtCount = (group: DexGroup): number => {
    return groupCounts.value[group]
  }

  const getGroupVersion = (group: DexGroup): number => {
    return groupVersions.value[group]
  }

  const isCaught = (group: DexGroup, pokemonId: number): boolean => {
    return Boolean(caughtByGroup.value[group]?.[pokemonId])
  }

  const getDexProgress = (pokedexName: string): { caught: number; total: number } => {
    const entries = usePokeApiDataStore().getCountedDexEntries(pokedexName)
    const groupMap = caughtByGroup.value[getDexGroupByPokedexName(pokedexName)] ?? {}
    let caught = 0
    for (const entry of entries) {
      if (groupMap[entry.id]) caught += 1
    }
    return { caught, total: entries.length }
  }

  const getGameGroupsHolding = (pokemonId: number, excludedGroup?: DexGroup): DexGroup[] => {
    return GAME_GROUPS.filter((group) => group !== excludedGroup && Boolean(caughtByGroup.value[group][pokemonId]))
  }

  const isOnlySyncedFrom = (group: DexGroup, pokemonId: number): boolean => {
    return (
      group !== 'national' &&
      caughtByGroup.value.national[pokemonId]?.synced === true &&
      getGameGroupsHolding(pokemonId, group).length === 0
    )
  }

  const getUncatchEffect = (group: DexGroup, pokemonId: number): UncatchEffect => {
    return {
      removesFromNational: isOnlySyncedFrom(group, pokemonId),
      stillCaughtIn: group === 'national' ? getGameGroupsHolding(pokemonId) : []
    }
  }

  // ******************************
  // ACTIONS
  // ******************************
  const removeFromGroup = (group: DexGroup, pokemonId: number) => {
    delete caughtByGroup.value[group][pokemonId]
    groupCounts.value[group] = Math.max(0, groupCounts.value[group] - 1)
    groupVersions.value[group] += 1
  }

  const toggleCaught = (group: DexGroup, pokemonId: number): boolean => {
    const groupMap = caughtByGroup.value[group]
    const caught = !groupMap[pokemonId]
    const now = Date.now()
    const dirtyGroups: DexGroup[] = [group]

    if (caught) {
      groupMap[pokemonId] = createCaughtEntry(now)
      groupCounts.value[group] += 1
      groupVersions.value[group] += 1
      if (group !== 'national' && !caughtByGroup.value.national[pokemonId]) {
        caughtByGroup.value.national[pokemonId] = createCaughtEntry(now, true)
        groupCounts.value.national += 1
        groupVersions.value.national += 1
        dirtyGroups.push('national')
      }
    } else {
      const removesFromNational = isOnlySyncedFrom(group, pokemonId)
      removeFromGroup(group, pokemonId)
      if (removesFromNational) {
        removeFromGroup('national', pokemonId)
        dirtyGroups.push('national')
      }
    }

    persistCaughtData(dirtyGroups)
    return caught
  }

  const resetGroup = (group: DexGroup) => {
    const clearedIds = Object.keys(toRaw(caughtByGroup.value[group])).map(Number)
    caughtByGroup.value[group] = {}
    groupCounts.value[group] = 0
    groupVersions.value[group] += 1
    const dirtyGroups: DexGroup[] = [group]

    if (group !== 'national') {
      const syncedOrphans = clearedIds.filter(
        (id) => caughtByGroup.value.national[id]?.synced === true && getGameGroupsHolding(id).length === 0
      )
      for (const id of syncedOrphans) {
        removeFromGroup('national', id)
      }
      if (syncedOrphans.length > 0) dirtyGroups.push('national')
    }

    persistCaughtData(dirtyGroups)
  }

  const resetAllCaught = () => {
    caughtByGroup.value = createEmptyGroups()
    for (const group of DEX_GROUPS) {
      groupCounts.value[group] = 0
      groupVersions.value[group] += 1
    }
    persistCaughtData()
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
      incomingGroupsRaw = candidate.caughtData.groups
    } else if (candidate.version === 2 && candidate.groups) {
      // Also allow raw v2 storage snapshots
      incomingGroupsRaw = candidate.groups
    }

    if (!incomingGroupsRaw) {
      throw new Error('Invalid backup format: missing v2 caughtData groups.')
    }

    const nextGroups = createEmptyGroups()
    const newGameCatches = new Map<number, number>()
    let importedEntries = 0

    for (const group of DEX_GROUPS) {
      const existing: Record<number, CaughtEntry> = mode === 'merge' ? { ...caughtByGroup.value[group] } : {}
      const incoming = sanitizeGroupEntries(incomingGroupsRaw[group], group === 'national')
      const incomingKeys = Object.keys(incoming)

      for (const idKey of incomingKeys) {
        const id = Number(idKey)
        const current = existing[id]
        if (!current || mode === 'replace') {
          importedEntries += 1
        }
        if (mode === 'merge' && group !== 'national' && !current) {
          newGameCatches.set(id, incoming[id]!.timestamp)
        }
        if (group === 'national' && current && !current.synced) continue
        existing[id] = incoming[id]!
      }

      nextGroups[group] = existing
    }

    for (const [id, timestamp] of newGameCatches) {
      if (!nextGroups.national[id]) nextGroups.national[id] = createCaughtEntry(timestamp, true)
    }

    caughtByGroup.value = nextGroups
    for (const group of DEX_GROUPS) {
      groupCounts.value[group] = countEntries(nextGroups[group])
      groupVersions.value[group] += 1
    }
    persistCaughtData()

    if (candidate.preferences && typeof candidate.preferences === 'object') {
      const userPreferencesStore = useUserPreferencesStore()
      const themeStore = useThemeStore()
      const layoutStore = useLayoutStore()

      const { themeMode, gridLayoutType, ...prefFields } = candidate.preferences
      userPreferencesStore.updatePreferences(prefFields)
      if (isThemeMode(themeMode)) {
        themeStore.setThemeMode(themeMode)
      }
      if (gridLayoutType === 'default' || gridLayoutType === 'mini') {
        layoutStore.setGridLayoutType(gridLayoutType)
      }
    }

    return {
      importedEntries
    }
  }

  return {
    caughtByGroup,
    nationalCaughtCount,
    totalUniqueCaught,
    getGroupCaughtCount,
    getGroupVersion,
    isCaught,
    getUncatchEffect,
    toggleCaught,
    getDexProgress,
    resetGroup,
    resetAllCaught,
    createBackupPayload,
    importBackupPayload
  }
})
