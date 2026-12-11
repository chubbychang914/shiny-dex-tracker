import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { nextTick } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { useThemeStore, THEME_MODE_STORAGE_KEY } from '@/stores/userPreferences/theme'
import { THEME_MODES } from '@/constants/referenceData'

// Minimal stand-in for the generated tokens so the theme-color sync has a surface-0 to read.
const TOKEN_STYLE = `
  :root, [data-theme='dark'] { --surface-0: #122922; }
`

const themeColor = () => document.querySelector('meta[name="theme-color"]')?.getAttribute('content')

describe('useThemeStore', () => {
  beforeEach(() => {
    localStorage.clear()
    document.documentElement.removeAttribute('data-theme')
    document.head.innerHTML = `<meta name="theme-color" content="initial"><style>${TOKEN_STYLE}</style>`
    setActivePinia(createPinia())
  })

  afterEach(() => {
    document.head.innerHTML = ''
  })

  it('offers dark as the only mode', () => {
    expect(THEME_MODES.map((mode) => mode.id)).toEqual(['dark'])
  })

  it('defaults to dark mode and applies it to <html>, storage and the theme-color meta', () => {
    const store = useThemeStore()
    expect(store.themeMode).toBe('dark')
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
    expect(localStorage.getItem(THEME_MODE_STORAGE_KEY)).toBe('dark')
    expect(themeColor()).toBe('#122922')
  })

  it('migrates the removed light and system modes and invalid values to dark', () => {
    for (const stored of ['light', 'system', 'sepia']) {
      localStorage.setItem(THEME_MODE_STORAGE_KEY, stored)
      setActivePinia(createPinia())
      const store = useThemeStore()
      expect(store.themeMode).toBe('dark')
      expect(localStorage.getItem(THEME_MODE_STORAGE_KEY)).toBe('dark')
    }
  })

  it('ignores invalid mode changes and never sets data-ball', async () => {
    const store = useThemeStore()
    // @ts-expect-error 'light' is no longer a ThemeMode
    store.setThemeMode('light')
    await nextTick()
    expect(store.themeMode).toBe('dark')
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
    expect(document.documentElement.hasAttribute('data-ball')).toBe(false)
  })
})
