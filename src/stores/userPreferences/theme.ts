import { defineStore } from 'pinia'
import { ref, watch } from 'vue'
import { isThemeMode } from '@/constants/referenceData'
import type { ThemeMode } from '@/types'

export const THEME_MODE_STORAGE_KEY = 'theme-mode'
export const DEFAULT_THEME_MODE: ThemeMode = 'light'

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

  // ******************************
  // ACTIONS
  // ******************************
  const setThemeMode = (mode: ThemeMode) => {
    if (isThemeMode(mode)) themeMode.value = mode
  }

  // ******************************
  // WATCH
  // ******************************
  watch(
    themeMode,
    (mode) => {
      localStorage.setItem(THEME_MODE_STORAGE_KEY, mode)
      document.documentElement.setAttribute('data-theme', mode)
      syncThemeColorMeta()
    },
    { immediate: true }
  )

  return {
    themeMode,
    setThemeMode
  }
})
