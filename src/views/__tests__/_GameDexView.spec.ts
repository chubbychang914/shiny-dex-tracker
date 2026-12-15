import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { defineComponent } from 'vue'
import gsap from 'gsap'
import _GameDexView from '@/views/_GameDexView.vue'
import { usePokeApiDataStore } from '@/stores/pokeApiData'
import { useCaughtPokemonStore } from '@/stores/caughtPokemon'
import { useUserPreferencesStore } from '@/stores/userPreferences/settings'
import { GAME_GROUP_LIST } from '@/constants/referenceData'
import type { PokemonEntry } from '@/types'

const DummyView = defineComponent({ template: '<div />' })

const sampleCatalog: PokemonEntry[] = [
  {
    id: 718,
    speciesId: 718,
    slug: 'zygarde-50',
    displayName: 'Zygarde',
    types: ['dragon', 'ground'],
    originRegion: 'kalos',
    isRegionalVariant: false,
    dexMap: { national: 718, 'lumiose-city': 1 }
  },
  {
    id: 25,
    speciesId: 25,
    slug: 'pikachu',
    displayName: 'Pikachu',
    types: ['electric'],
    originRegion: 'kanto',
    isRegionalVariant: false,
    dexMap: { national: 25, paldea: 74, kitakami: 21, 'letsgo-kanto': 25 }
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

const createTestRouter = async (initialPath = '/game-dex') => {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/game-dex', name: 'GameDexList', component: _GameDexView },
      { path: '/game-dex/:pokedexName', name: 'GameDexDetail', component: DummyView },
      { path: '/settings', name: 'Settings', component: DummyView }
    ]
  })
  await router.push(initialPath)
  await router.isReady()
  return router
}

// Finish every running GSAP tween/timeline (the card flip) at once
const finishFlip = async () => {
  gsap.globalTimeline.getChildren(true, true, true).forEach((anim) => anim.progress(1))
  await flushPromises()
}

const setReducedMotion = (reduce: boolean) => {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: reduce && query.includes('reduce'),
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn()
  })) as unknown as typeof window.matchMedia
}

const activeCardTitle = (wrapper: ReturnType<typeof mount>) =>
  wrapper.find('.game-card.is-active .game-card__title').text()

describe('_GameDexView', () => {
  beforeEach(() => {
    localStorage.clear()
    document.documentElement.removeAttribute('data-game')
    setActivePinia(createPinia())
    setReducedMotion(false)
  })

  afterEach(() => {
    gsap.globalTimeline.clear()
  })

  it('renders one trading card per game with jump pills, game colours, and stats hidden initially', async () => {
    const pokeApiStore = usePokeApiDataStore()
    pokeApiStore.hydrateCatalog(sampleCatalog)
    const router = await createTestRouter()

    const wrapper = mount(_GameDexView, { global: { plugins: [router] } })

    const jumpTabs = wrapper.findAll('[role="tab"]')
    expect(jumpTabs.map((t) => t.text())).toEqual(['Z-A', 'SV', 'PLA', 'SwSh', 'BDSP', 'LGPE'])
    const cards = wrapper.findAll('.game-card')
    expect(cards).toHaveLength(GAME_GROUP_LIST.length)
    expect(cards.map((c) => c.attributes('data-game-scope'))).toEqual(['plza', 'sv', 'pla', 'swsh', 'bdsp', 'lgpe'])
    expect(activeCardTitle(wrapper)).toBe('Legends: Z-A')
    expect(cards[0]!.text()).toContain('0 / 1 shinies')
    expect(document.documentElement.getAttribute('data-game')).toBe('plza')
    expect(wrapper.find('.game-dex-stats').exists()).toBe(false)
  })

  it('flips the active card into full-view stats with ?view=stats', async () => {
    const pokeApiStore = usePokeApiDataStore()
    pokeApiStore.hydrateCatalog(sampleCatalog)
    const router = await createTestRouter()
    const wrapper = mount(_GameDexView, { global: { plugins: [router] }, attachTo: document.body })
    await flushPromises()

    await wrapper.find('.game-card.is-active').trigger('click')
    await flushPromises()
    expect(wrapper.find('.game-dex-stats-layer').exists()).toBe(true)
    expect(router.currentRoute.value.query.view).toBeUndefined()

    await finishFlip()
    expect(wrapper.find('.game-stats__title').text()).toBe('Legends: Z-A')
    expect(router.currentRoute.value.fullPath).toBe('/game-dex?game=plza&view=stats')
    wrapper.unmount()
  })

  it('selects a game by pill or by tapping its card, opens SV stats, and navigates to a Base/DLC dex', async () => {
    setReducedMotion(true)
    const pokeApiStore = usePokeApiDataStore()
    pokeApiStore.hydrateCatalog(sampleCatalog)
    const router = await createTestRouter()
    const wrapper = mount(_GameDexView, { global: { plugins: [router] } })

    // Tapping a card that isn't selected selects it instead of opening it
    await wrapper.findAll('.game-card')[2]!.trigger('click')
    await flushPromises()
    expect(activeCardTitle(wrapper)).toBe('Legends: Arceus')
    expect(document.documentElement.getAttribute('data-game')).toBe('pla')

    const svPill = wrapper.findAll('[role="tab"]').find((el) => el.text() === 'SV')!
    await svPill.trigger('click')
    await flushPromises()
    expect(activeCardTitle(wrapper)).toBe('Scarlet / Violet')
    expect(router.currentRoute.value.query.game).toBe('sv')

    await wrapper.find('.game-card.is-active').trigger('click')
    await flushPromises()

    expect(wrapper.find('.game-stats__title').text()).toBe('Scarlet / Violet')
    const dexRows = wrapper.findAll('.dex-row')
    expect(dexRows).toHaveLength(3)
    expect(dexRows[0]!.text()).toContain('Paldea')
    expect(dexRows[1]!.text()).toContain('Kitakami')
    expect(dexRows[2]!.text()).toContain('Blueberry')

    await dexRows[2]!.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.fullPath).toBe('/game-dex/blueberry')
  })

  it('updates live Caught, Remaining, Total, and HOME-strict counts inside GameDexStats', async () => {
    const pokeApiStore = usePokeApiDataStore()
    pokeApiStore.hydrateCatalog(sampleCatalog)
    const caughtStore = useCaughtPokemonStore()
    const prefsStore = useUserPreferencesStore()
    const router = await createTestRouter('/game-dex?game=sv&view=stats')

    const wrapper = mount(_GameDexView, { global: { plugins: [router] } })

    // Catch Pikachu (appears in both Paldea and Kitakami, counted once in HOME group total)
    caughtStore.toggleCaught('sv', 25)
    await flushPromises()

    const tileValues = wrapper.findAll('.stat-tile__value').map((el) => el.text())
    expect(tileValues).toEqual(['1', '1', '2'])
    expect(wrapper.findAll('.dex-row')[2]!.text()).toContain('0 / 1')

    // Enable HOME strict: Pecharunt (1025) is excluded from Blueberry
    prefsStore.setHomeStrictDex(true)
    await flushPromises()

    const strictValues = wrapper.findAll('.stat-tile__value').map((el) => el.text())
    expect(strictValues).toEqual(['1', '0', '1'])
    expect(wrapper.findAll('.dex-row')[2]!.text()).toContain('0 / 0')
  })

  it('opens directly to stats from ?game=swsh&view=stats and flips back to the cards on Escape', async () => {
    const pokeApiStore = usePokeApiDataStore()
    pokeApiStore.hydrateCatalog(sampleCatalog)
    const router = await createTestRouter('/game-dex?game=swsh&view=stats')
    const wrapper = mount(_GameDexView, { global: { plugins: [router] }, attachTo: document.body })
    await flushPromises()

    expect(wrapper.find('.game-stats__title').text()).toBe('Sword / Shield')
    expect(document.documentElement.getAttribute('data-game')).toBe('swsh')

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await flushPromises()
    expect(router.currentRoute.value.fullPath).toBe('/game-dex?game=swsh')

    await finishFlip()
    expect(wrapper.find('.game-dex-stats').exists()).toBe(false)
    expect(activeCardTitle(wrapper)).toBe('Sword / Shield')
    wrapper.unmount()
  })

  it('falls back to the first visible game for an unknown ?game= value', async () => {
    const router = await createTestRouter('/game-dex?game=not-a-game')
    const wrapper = mount(_GameDexView, { global: { plugins: [router] } })
    expect(activeCardTitle(wrapper)).toBe('Legends: Z-A')
  })

  it('keeps the selected game when another game group is hidden', async () => {
    const pokeApiStore = usePokeApiDataStore()
    pokeApiStore.hydrateCatalog(sampleCatalog)
    const prefsStore = useUserPreferencesStore()
    const router = await createTestRouter()
    const wrapper = mount(_GameDexView, { global: { plugins: [router] } })

    await wrapper
      .findAll('[role="tab"]')
      .find((el) => el.text() === 'SV')!
      .trigger('click')
    prefsStore.toggleGameGroupVisibility('plza')
    await flushPromises()

    expect(activeCardTitle(wrapper)).toBe('Scarlet / Violet')
    expect(wrapper.find('[role="tab"][aria-selected="true"]').text()).toBe('SV')
  })

  it('filters hidden game groups and shows empty state linking to Settings when all games are hidden', async () => {
    const prefsStore = useUserPreferencesStore()
    const router = await createTestRouter()
    const wrapper = mount(_GameDexView, { global: { plugins: [router] } })

    for (const game of GAME_GROUP_LIST) {
      prefsStore.toggleGameGroupVisibility(game.group)
    }
    await flushPromises()

    expect(wrapper.find('.empty-games').exists()).toBe(true)
    expect(document.documentElement.hasAttribute('data-game')).toBe(false)
    await wrapper.find('.empty-games__btn').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.fullPath).toBe('/settings')
  })
})
