import { describe, it, expect, beforeEach } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useCaughtPokemonStore, CAUGHT_STORAGE_KEY_V2, LEGACY_CAUGHT_STORAGE_KEY } from '@/stores/caughtPokemon'
import { usePokeApiDataStore } from '@/stores/pokeApiData'
import { useUserPreferencesStore } from '@/stores/userPreferences/settings'
import { useThemeStore } from '@/stores/userPreferences/theme'
import type { PokemonEntry } from '@/types'

const sampleCatalog: PokemonEntry[] = [
  {
    id: 25,
    speciesId: 25,
    slug: 'pikachu',
    displayName: 'Pikachu',
    types: ['electric'],
    originRegion: 'kanto',
    isRegionalVariant: false,
    dexMap: { national: 25, paldea: 74, kitakami: 21, galar: 194 }
  },
  {
    id: 1,
    speciesId: 1,
    slug: 'bulbasaur',
    displayName: 'Bulbasaur',
    types: ['grass', 'poison'],
    originRegion: 'kanto',
    isRegionalVariant: false,
    dexMap: { national: 1, 'isle-of-armor': 68, blueberry: 164 }
  },
  {
    id: 10103,
    speciesId: 37,
    slug: 'vulpix-alola',
    displayName: 'Alolan Vulpix',
    types: ['ice'],
    originRegion: 'alola',
    isRegionalVariant: true,
    dexMap: { national: 37, blueberry: 157 }
  },
  {
    id: 1025,
    speciesId: 1025,
    slug: 'pecharunt',
    displayName: 'Pecharunt',
    types: ['poison', 'ghost'],
    originRegion: 'paldea',
    isRegionalVariant: false,
    dexMap: { national: 1025, blueberry: 243 }
  }
]

describe('useCaughtPokemonStore', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
  })

  it('tracks caught status per game group (HOME-style) and syncs game catches to National Dex', () => {
    const caughtStore = useCaughtPokemonStore()

    expect(caughtStore.isCaught('sv', 25)).toBe(false)
    expect(caughtStore.isCaught('swsh', 25)).toBe(false)
    expect(caughtStore.isCaught('national', 25)).toBe(false)

    caughtStore.toggleCaught('sv', 25)

    expect(caughtStore.isCaught('sv', 25)).toBe(true)
    expect(caughtStore.isCaught('swsh', 25)).toBe(false)
    expect(caughtStore.isCaught('national', 25)).toBe(true)

    caughtStore.toggleCaught('national', 1)
    expect(caughtStore.isCaught('national', 1)).toBe(true)
    expect(caughtStore.isCaught('sv', 1)).toBe(false)
    expect(caughtStore.isCaught('swsh', 1)).toBe(false)
  })

  it('shares caught progress across DLC dexes in the same game group', () => {
    const pokeApiStore = usePokeApiDataStore()
    pokeApiStore.hydrateCatalog(sampleCatalog)
    const caughtStore = useCaughtPokemonStore()

    // Catch Pikachu in SV (appears in both Paldea and Kitakami)
    caughtStore.toggleCaught('sv', 25)

    expect(caughtStore.getDexProgress('paldea')).toEqual({ caught: 1, total: 1 })
    expect(caughtStore.getDexProgress('kitakami')).toEqual({ caught: 1, total: 1 })
    expect(caughtStore.getDexProgress('blueberry')).toEqual({ caught: 0, total: 3 })
    expect(caughtStore.getDexProgress('galar')).toEqual({ caught: 0, total: 1 })

    // Catch Alolan Vulpix in SV (Blueberry)
    caughtStore.toggleCaught('sv', 10103)
    expect(caughtStore.getDexProgress('blueberry')).toEqual({ caught: 1, total: 3 })
    expect(caughtStore.getDexProgress('national')).toEqual({ caught: 2, total: 4 })
  })

  it('persists caught state to v2 storage and restores cleanly', () => {
    const store1 = useCaughtPokemonStore()
    store1.toggleCaught('pla', 25)
    store1.toggleCaught('national', 1)

    const raw = localStorage.getItem(CAUGHT_STORAGE_KEY_V2)
    expect(raw).not.toBeNull()
    const parsed = JSON.parse(raw!)
    expect(parsed.version).toBe(2)
    expect(parsed.groups.pla[25].isShiny).toBe(true)
    expect(parsed.groups.national[1].isShiny).toBe(true)

    // Re-create Pinia to simulate fresh page load
    setActivePinia(createPinia())
    const store2 = useCaughtPokemonStore()
    expect(store2.isCaught('pla', 25)).toBe(true)
    expect(store2.isCaught('national', 1)).toBe(true)
    expect(store2.isCaught('sv', 25)).toBe(false)
  })

  it('migrates legacy v1 localStorage entries into the national group automatically', () => {
    localStorage.setItem(
      LEGACY_CAUGHT_STORAGE_KEY,
      JSON.stringify({
        '1': { isShiny: true, timestamp: 1700000000000 },
        '25': { name: 'pikachu', isShiny: true, timestamp: 1700000001000 }
      })
    )

    const caughtStore = useCaughtPokemonStore()
    expect(caughtStore.isCaught('national', 1)).toBe(true)
    expect(caughtStore.isCaught('national', 25)).toBe(true)
    expect(caughtStore.isCaught('sv', 25)).toBe(false)
    expect(localStorage.getItem(CAUGHT_STORAGE_KEY_V2)).not.toBeNull()
  })

  it('auto-syncs game dex catches to National Dex by default without uncatching National on removal', () => {
    const caughtStore = useCaughtPokemonStore()

    caughtStore.toggleCaught('sv', 25)

    expect(caughtStore.isCaught('sv', 25)).toBe(true)
    expect(caughtStore.isCaught('national', 25)).toBe(true)

    // Uncatching in SV keeps National Dex registered
    caughtStore.toggleCaught('sv', 25)
    expect(caughtStore.isCaught('sv', 25)).toBe(false)
    expect(caughtStore.isCaught('national', 25)).toBe(true)
  })

  it('excludes HOME-omitted entries from getDexProgress when homeStrictDex is enabled', () => {
    const pokeApiStore = usePokeApiDataStore()
    pokeApiStore.hydrateCatalog(sampleCatalog)
    const prefsStore = useUserPreferencesStore()
    const caughtStore = useCaughtPokemonStore()

    caughtStore.toggleCaught('sv', 1025) // Pecharunt (#243 in Blueberry, excluded in HOME strict)
    expect(caughtStore.getDexProgress('blueberry')).toEqual({ caught: 1, total: 3 })

    prefsStore.setHomeStrictDex(true)
    expect(caughtStore.getDexProgress('blueberry')).toEqual({ caught: 0, total: 2 })
    // National Dex is never trimmed by HOME strict game rules
    expect(caughtStore.getDexProgress('national')).toEqual({ caught: 1, total: 4 })
  })

  it('exports and imports JSON backups in merge and replace modes, and supports resets', () => {
    const caughtStore = useCaughtPokemonStore()
    const prefsStore = useUserPreferencesStore()
    const themeStore = useThemeStore()

    caughtStore.toggleCaught('sv', 25)
    caughtStore.toggleCaught('pla', 1)
    prefsStore.setSpriteStyle('home')

    const backup = caughtStore.createBackupPayload()
    expect(backup.app).toBe('shiny-dex-tracker')
    expect(backup.preferences?.themeMode).toBe('dark')
    expect(backup.caughtData.groups.sv[25]?.isShiny).toBe(true)

    caughtStore.resetGroup('sv')
    expect(caughtStore.isCaught('sv', 25)).toBe(false)
    expect(caughtStore.isCaught('pla', 1)).toBe(true)

    // Add a new entry then import backup in merge mode
    caughtStore.toggleCaught('swsh', 10103)
    // A backup's light mode is restored; an unknown mode (e.g. from an old build) is ignored
    const lightBackup = { ...backup, preferences: { ...backup.preferences, themeMode: 'light' as const } }
    const mergeResult = caughtStore.importBackupPayload(lightBackup, 'merge')
    expect(mergeResult.importedEntries).toBe(1)
    expect(themeStore.themeMode).toBe('light')
    caughtStore.importBackupPayload(
      { ...backup, preferences: { ...backup.preferences, themeMode: 'sepia' as never } },
      'merge'
    )
    expect(themeStore.themeMode).toBe('light')
    expect(caughtStore.isCaught('sv', 25)).toBe(true)
    expect(caughtStore.isCaught('swsh', 10103)).toBe(true)

    // Import backup in replace mode removes swsh entry not in backup
    const replaceResult = caughtStore.importBackupPayload(backup, 'replace')
    expect(replaceResult.importedEntries).toBe(4)
    expect(caughtStore.isCaught('swsh', 10103)).toBe(false)
    expect(caughtStore.isCaught('sv', 25)).toBe(true)
    expect(caughtStore.totalUniqueCaught).toBe(2)

    caughtStore.resetAllCaught()
    expect(caughtStore.totalUniqueCaught).toBe(0)

    expect(() => caughtStore.importBackupPayload({ invalid: true }, 'merge')).toThrow()
  })
})
