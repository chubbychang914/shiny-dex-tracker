import { defineStore } from 'pinia'
import { ref, watch } from 'vue'
import { isThemeMode } from '@/constants/referenceData'
import type { DexGroup, ThemeMode } from '@/types'

export const THEME_MODE_STORAGE_KEY = 'theme-mode'
export const DEFAULT_THEME_MODE: ThemeMode = 'dark'

const readStoredMode = (): ThemeMode => {
  const stored = localStorage.getItem(THEME_MODE_STORAGE_KEY)
  return isThemeMode(stored) ? stored : DEFAULT_THEME_MODE
}

// Keeps the browser / PWA status bar in step with the page background (the mode's surface-0 token).
const syncThemeColorMeta = () => {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
  if (!meta) return
  const surface = getComputedStyle(document.documentElement).getPropertyValue('--surface-0').trim()
  if (surface) meta.setAttribute('content', surface)
}

export const useThemeStore = defineStore('theme', () => {
  // ******************************
  // STATE
  // ******************************
  const themeMode = ref<ThemeMode>(readStoredMode())
  // Game whose colour replaces the accent (data-game on <html>); null = Poké Ball red. Not persisted.
  const gameAccent = ref<Exclude<DexGroup, 'national'> | null>(null)

  // ******************************
  // ACTIONS
  // ******************************
  const setThemeMode = (mode: ThemeMode) => {
    if (isThemeMode(mode)) themeMode.value = mode
  }

  const setGameAccent = (group: DexGroup | null) => {
    gameAccent.value = group && group !== 'national' ? group : null
  }

  // ******************************
  // WATCH
  // ******************************
  let isInitialThemeSync = true
  watch(
    themeMode,
    (mode) => {
      const root = document.documentElement
      const alreadySynced =
        isInitialThemeSync &&
        root.getAttribute('data-theme') === mode &&
        Boolean(document.querySelector('meta[name="theme-color"]')?.getAttribute('content'))
      isInitialThemeSync = false
      localStorage.setItem(THEME_MODE_STORAGE_KEY, mode)
      root.setAttribute('data-theme', mode)
      if (!alreadySynced) syncThemeColorMeta()
    },
    { immediate: true }
  )

  watch(
    gameAccent,
    (group) => {
      if (group) document.documentElement.setAttribute('data-game', group)
      else document.documentElement.removeAttribute('data-game')
    },
    { immediate: true }
  )

  return {
    themeMode,
    gameAccent,
    setThemeMode,
    setGameAccent
  }
})
