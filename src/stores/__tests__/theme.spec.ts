import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { nextTick } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { useThemeStore, THEME_MODE_STORAGE_KEY } from '@/stores/userPreferences/theme'
import { THEME_MODES } from '@/constants/referenceData'

// Minimal stand-in for the generated tokens so the theme-color sync has a surface-0 to read.
const TOKEN_STYLE = `
  :root, [data-theme='dark'] { --surface-0: #0d1a16; }
  [data-theme='light'] { --surface-0: #e3f2e8; }
`

const themeColor = () => document.querySelector('meta[name="theme-color"]')?.getAttribute('content')

describe('useThemeStore', () => {
  beforeEach(() => {
    localStorage.clear()
    document.documentElement.removeAttribute('data-theme')
    document.documentElement.removeAttribute('data-game')
    document.head.innerHTML = `<meta name="theme-color" content="initial"><style>${TOKEN_STYLE}</style>`
    setActivePinia(createPinia())
  })

  afterEach(() => {
    document.head.innerHTML = ''
  })

  it('offers dark and light modes, dark first', () => {
    expect(THEME_MODES.map((mode) => mode.id)).toEqual(['dark', 'light'])
  })

  it('defaults to dark mode and applies it to <html>, storage and the theme-color meta', () => {
    const store = useThemeStore()
    expect(store.themeMode).toBe('dark')
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
    expect(localStorage.getItem(THEME_MODE_STORAGE_KEY)).toBe('dark')
    expect(themeColor()).toBe('#0d1a16')
  })

  it('restores a saved light mode and migrates unknown values to dark', () => {
    localStorage.setItem(THEME_MODE_STORAGE_KEY, 'light')
    expect(useThemeStore().themeMode).toBe('light')

    for (const stored of ['system', 'sepia']) {
      localStorage.setItem(THEME_MODE_STORAGE_KEY, stored)
      setActivePinia(createPinia())
      const store = useThemeStore()
      expect(store.themeMode).toBe('dark')
      expect(localStorage.getItem(THEME_MODE_STORAGE_KEY)).toBe('dark')
    }
  })

  it('switches to light, updating <html> and the theme-color meta, and ignores invalid modes', async () => {
    const store = useThemeStore()
    store.setThemeMode('light')
    await nextTick()
    expect(document.documentElement.getAttribute('data-theme')).toBe('light')
    expect(themeColor()).toBe('#e3f2e8')

    // @ts-expect-error 'sepia' is not a ThemeMode
    store.setThemeMode('sepia')
    await nextTick()
    expect(store.themeMode).toBe('light')
    expect(document.documentElement.hasAttribute('data-ball')).toBe(false)
  })

  it('sets data-game for a game group and clears it for national or null', async () => {
    const store = useThemeStore()
    expect(document.documentElement.hasAttribute('data-game')).toBe(false)

    store.setGameAccent('sv')
    await nextTick()
    expect(document.documentElement.getAttribute('data-game')).toBe('sv')

    store.setGameAccent('national')
    await nextTick()
    expect(document.documentElement.hasAttribute('data-game')).toBe(false)

    store.setGameAccent('pla')
    await nextTick()
    store.setGameAccent(null)
    await nextTick()
    expect(document.documentElement.hasAttribute('data-game')).toBe(false)
  })
})
