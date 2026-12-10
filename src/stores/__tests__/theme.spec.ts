import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { nextTick } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { useThemeStore, THEME_MODE_STORAGE_KEY } from '@/stores/userPreferences/theme'

// Minimal stand-in for the generated tokens so the theme-color sync has a surface-0 to read.
const TOKEN_STYLE = `
  :root, [data-theme='light'] { --surface-0: #a0bff2; }
  [data-theme='dark'] { --surface-0: #172036; }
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

  it('defaults to light mode and applies it to <html> and storage', () => {
    const store = useThemeStore()
    expect(store.themeMode).toBe('light')
    expect(document.documentElement.getAttribute('data-theme')).toBe('light')
    expect(localStorage.getItem(THEME_MODE_STORAGE_KEY)).toBe('light')
  })

  it('restores a stored dark mode', () => {
    localStorage.setItem(THEME_MODE_STORAGE_KEY, 'dark')
    const store = useThemeStore()
    expect(store.themeMode).toBe('dark')
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
  })

  it('falls back to light for the removed system mode and invalid values', () => {
    for (const stored of ['system', 'sepia']) {
      localStorage.setItem(THEME_MODE_STORAGE_KEY, stored)
      setActivePinia(createPinia())
      const store = useThemeStore()
      expect(store.themeMode).toBe('light')
      expect(localStorage.getItem(THEME_MODE_STORAGE_KEY)).toBe('light')
    }
  })

  it('persists mode changes, ignores invalid ones, and never sets data-ball', async () => {
    const store1 = useThemeStore()
    store1.setThemeMode('dark')
    // @ts-expect-error 'system' is no longer a ThemeMode
    store1.setThemeMode('system')
    await nextTick()
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
    expect(document.documentElement.hasAttribute('data-ball')).toBe(false)

    setActivePinia(createPinia())
    const store2 = useThemeStore()
    expect(store2.themeMode).toBe('dark')
  })

  it('keeps the theme-color meta in sync with the mode surface colour', async () => {
    const store = useThemeStore()
    expect(themeColor()).toBe('#a0bff2')

    store.setThemeMode('dark')
    await nextTick()
    expect(themeColor()).toBe('#172036')
  })
})
