import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import { isBallTheme, isThemeMode } from '@/constants/referenceData'
import type { BallTheme, ResolvedThemeMode, ThemeMode } from '@/types'

// Storage keys: `theme` keeps its original meaning (the ball) so existing installs migrate for free.
export const BALL_THEME_STORAGE_KEY = 'theme'
export const THEME_MODE_STORAGE_KEY = 'theme-mode'
export const DEFAULT_BALL_THEME: BallTheme = 'pokeball'
export const DEFAULT_THEME_MODE: ThemeMode = 'light'

const LIGHT_QUERY = '(prefers-color-scheme: light)'

const readStored = <T>(key: string, guard: (value: unknown) => value is T, fallback: T): T => {
  const stored = localStorage.getItem(key)
  return guard(stored) ? stored : fallback
}

export const useThemeStore = defineStore('theme', () => {
  // ******************************
  // STATE
  // ******************************
  const currentTheme = ref<BallTheme>(readStored(BALL_THEME_STORAGE_KEY, isBallTheme, DEFAULT_BALL_THEME))
  const themeMode = ref<ThemeMode>(readStored(THEME_MODE_STORAGE_KEY, isThemeMode, DEFAULT_THEME_MODE))

  const mediaQuery = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(LIGHT_QUERY) : null
  const systemPrefersLight = ref(mediaQuery?.matches ?? false)
  mediaQuery?.addEventListener?.('change', (event) => {
    systemPrefersLight.value = event.matches
  })

  // ******************************
  // GETTERS
  // ******************************
  const resolvedMode = computed<ResolvedThemeMode>(() => {
    if (themeMode.value === 'system') return systemPrefersLight.value ? 'light' : 'dark'
    return themeMode.value
  })

  // ******************************
  // ACTIONS
  // ******************************
  const setTheme = (theme: BallTheme) => {
    if (isBallTheme(theme)) currentTheme.value = theme
  }

  const setThemeMode = (mode: ThemeMode) => {
    if (isThemeMode(mode)) themeMode.value = mode
  }

  // ******************************
  // WATCH
  // ******************************
  watch(
    currentTheme,
    (ball) => {
      localStorage.setItem(BALL_THEME_STORAGE_KEY, ball)
      document.documentElement.setAttribute('data-ball', ball)
    },
    { immediate: true }
  )

  watch(
    themeMode,
    (mode) => {
      localStorage.setItem(THEME_MODE_STORAGE_KEY, mode)
    },
    { immediate: true }
  )

  watch(
    resolvedMode,
    (mode) => {
      document.documentElement.setAttribute('data-theme', mode)
    },
    { immediate: true }
  )

  return {
    currentTheme,
    themeMode,
    resolvedMode,
    setTheme,
    setThemeMode
  }
})
