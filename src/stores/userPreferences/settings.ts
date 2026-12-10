import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import type { DexGroup, SpriteType, TrainerAvatarId, UncaughtCardStyle, UserPreferences } from '@/types'
import { DEX_GROUPS } from '@/constants/referenceData'

export const USER_PREFERENCES_STORAGE_KEY = 'pokedex/user-preferences-v1'

const VALID_SPRITE_STYLES: readonly SpriteType[] = ['showdown', 'home', 'artwork', 'default']
const VALID_UNCAUGHT_STYLES: readonly UncaughtCardStyle[] = ['default', 'dimmed']
const VALID_AVATARS: readonly TrainerAvatarId[] = ['pikachu', 'bulbasaur', 'charmander', 'squirtle']
const HIDEABLE_GAME_GROUPS: readonly DexGroup[] = DEX_GROUPS.filter((g) => g !== 'national')

export const DEFAULT_USER_PREFERENCES: UserPreferences = {
  spriteStyle: 'showdown',
  uncaughtCardStyle: 'default',
  showCardLabels: true,
  autoSyncToNational: false,
  homeStrictDex: false,
  confirmBeforeUncatch: false,
  hiddenGameGroups: [],
  trainerName: 'Trainer',
  trainerAvatar: 'pikachu'
}

const sanitizePreferences = (raw: unknown): UserPreferences => {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_USER_PREFERENCES, hiddenGameGroups: [] }
  }

  const input = raw as Partial<UserPreferences>

  const spriteStyle = VALID_SPRITE_STYLES.includes(input.spriteStyle as SpriteType)
    ? (input.spriteStyle as SpriteType)
    : DEFAULT_USER_PREFERENCES.spriteStyle

  const uncaughtCardStyle = VALID_UNCAUGHT_STYLES.includes(input.uncaughtCardStyle as UncaughtCardStyle)
    ? (input.uncaughtCardStyle as UncaughtCardStyle)
    : DEFAULT_USER_PREFERENCES.uncaughtCardStyle

  const trainerAvatar = VALID_AVATARS.includes(input.trainerAvatar as TrainerAvatarId)
    ? (input.trainerAvatar as TrainerAvatarId)
    : DEFAULT_USER_PREFERENCES.trainerAvatar

  const trainerName =
    typeof input.trainerName === 'string' && input.trainerName.trim().length > 0
      ? input.trainerName.trim().slice(0, 20)
      : DEFAULT_USER_PREFERENCES.trainerName

  const hiddenGameGroups = Array.isArray(input.hiddenGameGroups)
    ? Array.from(
        new Set(
          input.hiddenGameGroups.filter(
            (group): group is DexGroup => typeof group === 'string' && HIDEABLE_GAME_GROUPS.includes(group as DexGroup)
          )
        )
      )
    : []

  return {
    spriteStyle,
    uncaughtCardStyle,
    showCardLabels:
      typeof input.showCardLabels === 'boolean' ? input.showCardLabels : DEFAULT_USER_PREFERENCES.showCardLabels,
    autoSyncToNational:
      typeof input.autoSyncToNational === 'boolean'
        ? input.autoSyncToNational
        : DEFAULT_USER_PREFERENCES.autoSyncToNational,
    homeStrictDex:
      typeof input.homeStrictDex === 'boolean' ? input.homeStrictDex : DEFAULT_USER_PREFERENCES.homeStrictDex,
    confirmBeforeUncatch:
      typeof input.confirmBeforeUncatch === 'boolean'
        ? input.confirmBeforeUncatch
        : DEFAULT_USER_PREFERENCES.confirmBeforeUncatch,
    hiddenGameGroups,
    trainerName,
    trainerAvatar
  }
}

const loadPreferencesFromStorage = (): UserPreferences => {
  try {
    const raw = localStorage.getItem(USER_PREFERENCES_STORAGE_KEY)
    if (!raw) return { ...DEFAULT_USER_PREFERENCES, hiddenGameGroups: [] }
    return sanitizePreferences(JSON.parse(raw))
  } catch (err) {
    console.error('[userPreferencesStore] Failed to load preferences:', err)
    return { ...DEFAULT_USER_PREFERENCES, hiddenGameGroups: [] }
  }
}

const persistPreferences = (prefs: UserPreferences) => {
  try {
    localStorage.setItem(USER_PREFERENCES_STORAGE_KEY, JSON.stringify(prefs))
  } catch (err) {
    console.error('[userPreferencesStore] Failed to persist preferences:', err)
  }
}

export const useUserPreferencesStore = defineStore('userPreferences', () => {
  // ******************************
  // STATE
  // ******************************
  const preferences = ref<UserPreferences>(loadPreferencesFromStorage())

  // ******************************
  // GETTERS
  // ******************************
  const spriteStyle = computed(() => preferences.value.spriteStyle)
  const uncaughtCardStyle = computed(() => preferences.value.uncaughtCardStyle)
  const showCardLabels = computed(() => preferences.value.showCardLabels)
  const autoSyncToNational = computed(() => preferences.value.autoSyncToNational)
  const homeStrictDex = computed(() => preferences.value.homeStrictDex)
  const confirmBeforeUncatch = computed(() => preferences.value.confirmBeforeUncatch)
  const hiddenGameGroups = computed(() => preferences.value.hiddenGameGroups)
  const trainerName = computed(() => preferences.value.trainerName)
  const trainerAvatar = computed(() => preferences.value.trainerAvatar)

  const isGameGroupHidden = (group: DexGroup): boolean => {
    if (group === 'national') return false
    return preferences.value.hiddenGameGroups.includes(group)
  }

  // ******************************
  // ACTIONS
  // ******************************
  const updatePreferences = (patch: Partial<UserPreferences>) => {
    preferences.value = sanitizePreferences({
      ...preferences.value,
      ...patch
    })
    persistPreferences(preferences.value)
  }

  const setSpriteStyle = (style: SpriteType) => {
    updatePreferences({ spriteStyle: style })
  }

  const setUncaughtCardStyle = (style: UncaughtCardStyle) => {
    updatePreferences({ uncaughtCardStyle: style })
  }

  const setShowCardLabels = (value: boolean) => {
    updatePreferences({ showCardLabels: value })
  }

  const setAutoSyncToNational = (value: boolean) => {
    updatePreferences({ autoSyncToNational: value })
  }

  const setHomeStrictDex = (value: boolean) => {
    updatePreferences({ homeStrictDex: value })
  }

  const setConfirmBeforeUncatch = (value: boolean) => {
    updatePreferences({ confirmBeforeUncatch: value })
  }

  const setTrainerName = (name: string) => {
    updatePreferences({ trainerName: name })
  }

  const setTrainerAvatar = (avatar: TrainerAvatarId) => {
    updatePreferences({ trainerAvatar: avatar })
  }

  const toggleGameGroupVisibility = (group: DexGroup) => {
    if (group === 'national') return
    const current = preferences.value.hiddenGameGroups
    const next = current.includes(group) ? current.filter((g) => g !== group) : [...current, group]
    updatePreferences({ hiddenGameGroups: next })
  }

  const resetPreferences = () => {
    preferences.value = { ...DEFAULT_USER_PREFERENCES, hiddenGameGroups: [] }
    persistPreferences(preferences.value)
  }

  return {
    preferences,
    spriteStyle,
    uncaughtCardStyle,
    showCardLabels,
    autoSyncToNational,
    homeStrictDex,
    confirmBeforeUncatch,
    hiddenGameGroups,
    trainerName,
    trainerAvatar,
    isGameGroupHidden,
    updatePreferences,
    setSpriteStyle,
    setUncaughtCardStyle,
    setShowCardLabels,
    setAutoSyncToNational,
    setHomeStrictDex,
    setConfirmBeforeUncatch,
    setTrainerName,
    setTrainerAvatar,
    toggleGameGroupVisibility,
    resetPreferences
  }
})
