import { describe, it, expect, beforeEach, vi } from 'vitest'
import { nextTick } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { useThemeStore, BALL_THEME_STORAGE_KEY, THEME_MODE_STORAGE_KEY } from '@/stores/userPreferences/theme'

const mockColorScheme = (prefersLight: boolean) => {
  const listeners: ((event: { matches: boolean }) => void)[] = []
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({
      matches: prefersLight,
      addEventListener: (_: string, cb: (event: { matches: boolean }) => void) => listeners.push(cb)
    }))
  )
  return (matches: boolean) => listeners.forEach((cb) => cb({ matches }))
}

describe('useThemeStore', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.unstubAllGlobals()
    document.documentElement.removeAttribute('data-theme')
    document.documentElement.removeAttribute('data-ball')
    setActivePinia(createPinia())
  })

  it('defaults to the Poké Ball in light (day meadow) mode and applies both attributes', () => {
    mockColorScheme(false)
    const store = useThemeStore()
    expect(store.currentTheme).toBe('pokeball')
    expect(store.themeMode).toBe('light')
    expect(document.documentElement.getAttribute('data-ball')).toBe('pokeball')
    expect(document.documentElement.getAttribute('data-theme')).toBe('light')
  })

  it('keeps the legacy `theme` key as the ball so existing installs migrate', () => {
    mockColorScheme(false)
    localStorage.setItem(BALL_THEME_STORAGE_KEY, 'masterball')
    const store = useThemeStore()
    expect(store.currentTheme).toBe('masterball')
    expect(document.documentElement.getAttribute('data-ball')).toBe('masterball')
  })

  it('ignores invalid stored values', () => {
    mockColorScheme(false)
    localStorage.setItem(BALL_THEME_STORAGE_KEY, 'premierball')
    localStorage.setItem(THEME_MODE_STORAGE_KEY, 'sepia')
    const store = useThemeStore()
    expect(store.currentTheme).toBe('pokeball')
    expect(store.themeMode).toBe('light')
  })

  it('persists ball and mode independently across reloads', async () => {
    mockColorScheme(false)
    const store1 = useThemeStore()
    store1.setTheme('greatball')
    store1.setThemeMode('light')
    await nextTick()
    expect(document.documentElement.getAttribute('data-theme')).toBe('light')
    expect(document.documentElement.getAttribute('data-ball')).toBe('greatball')

    setActivePinia(createPinia())
    const store2 = useThemeStore()
    expect(store2.currentTheme).toBe('greatball')
    expect(store2.themeMode).toBe('light')
  })

  it('follows the device colour scheme in system mode', async () => {
    const emitChange = mockColorScheme(true)
    const store = useThemeStore()
    store.setThemeMode('system')
    await nextTick()
    expect(store.resolvedMode).toBe('light')
    expect(document.documentElement.getAttribute('data-theme')).toBe('light')

    emitChange(false)
    await nextTick()
    expect(store.resolvedMode).toBe('dark')
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
  })
})
