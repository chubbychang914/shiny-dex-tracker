import { describe, it, expect, beforeEach } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import {
  useUserPreferencesStore,
  USER_PREFERENCES_STORAGE_KEY,
  DEFAULT_USER_PREFERENCES
} from '@/stores/userPreferences/settings'
import { useLayoutStore, GRID_LAYOUT_STORAGE_KEY } from '@/stores/userPreferences/layout'

describe('useUserPreferencesStore', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
  })

  it('initializes with default preferences and persists changes across reloads', () => {
    const store1 = useUserPreferencesStore()
    expect(store1.spriteStyle).toBe(DEFAULT_USER_PREFERENCES.spriteStyle)
    expect(store1.showShinySprites).toBe(true)
    expect(store1.uncaughtCardStyle).toBe('dimmed')
    expect(store1.homeStrictDex).toBe(false)

    store1.setSpriteStyle('home')
    store1.setShowShinySprites(false)
    store1.setUncaughtCardStyle('default')
    store1.setShowCardLabels(false)
    store1.setHomeStrictDex(true)
    store1.setConfirmBeforeUncatch(true)
    store1.setTrainerName('Red')
    store1.setTrainerAvatar('charmander')

    expect(localStorage.getItem(USER_PREFERENCES_STORAGE_KEY)).not.toBeNull()

    // Simulate reload
    setActivePinia(createPinia())
    const store2 = useUserPreferencesStore()
    expect(store2.spriteStyle).toBe('home')
    expect(store2.showShinySprites).toBe(false)
    expect(store2.uncaughtCardStyle).toBe('default')
    expect(store2.showCardLabels).toBe(false)
    expect(store2.homeStrictDex).toBe(true)
    expect(store2.confirmBeforeUncatch).toBe(true)
    expect(store2.trainerName).toBe('Red')
    expect(store2.trainerAvatar).toBe('charmander')
  })

  it('recovers gracefully from corrupt, legacy, or invalid localStorage values', () => {
    localStorage.setItem(
      USER_PREFERENCES_STORAGE_KEY,
      JSON.stringify({
        spriteStyle: 'showdown',
        showShinySprites: 'normal',
        uncaughtCardStyle: 'unknown',
        autoSyncToNational: false,
        trainerAvatar: 'mewtwo',
        trainerName: '   ',
        hiddenGameGroups: ['national', 'sv', 'not-a-group', 'sv']
      })
    )

    const store = useUserPreferencesStore()
    expect(store.spriteStyle).toBe('default')
    expect(store.showShinySprites).toBe(true)
    expect(store.uncaughtCardStyle).toBe('dimmed')
    expect('autoSyncToNational' in store.preferences).toBe(false)
    expect(store.trainerAvatar).toBe('pikachu')
    expect(store.trainerName).toBe('Trainer')
    expect(store.preferences.hiddenGameGroups).toEqual(['sv'])
    expect(store.isGameGroupHidden('national')).toBe(false)
    expect(store.isGameGroupHidden('sv')).toBe(true)
  })

  it('toggles Switch game visibility while never hiding the National Dex', () => {
    const store = useUserPreferencesStore()

    store.toggleGameGroupVisibility('lgpe')
    expect(store.isGameGroupHidden('lgpe')).toBe(true)

    store.toggleGameGroupVisibility('national')
    expect(store.isGameGroupHidden('national')).toBe(false)

    store.toggleGameGroupVisibility('lgpe')
    expect(store.isGameGroupHidden('lgpe')).toBe(false)
  })
})

describe('useLayoutStore persistence', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
  })

  it('persists grid layout changes across reloads', async () => {
    const layout1 = useLayoutStore()
    expect(layout1.gridLayoutType).toBe('default')

    layout1.setGridLayoutType('mini')
    await Promise.resolve()
    expect(localStorage.getItem(GRID_LAYOUT_STORAGE_KEY)).toBe('mini')

    setActivePinia(createPinia())
    const layout2 = useLayoutStore()
    expect(layout2.gridLayoutType).toBe('mini')

    layout2.toggleGridLayoutType()
    await Promise.resolve()
    expect(layout2.gridLayoutType).toBe('default')
    expect(localStorage.getItem(GRID_LAYOUT_STORAGE_KEY)).toBe('default')
  })
})
