import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { defineComponent } from 'vue'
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

describe('_GameDexView', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('renders the full-page carousel with jump pills and keeps stats hidden initially', async () => {
    const pokeApiStore = usePokeApiDataStore()
    pokeApiStore.hydrateCatalog(sampleCatalog)
    const router = await createTestRouter()

    const wrapper = mount(_GameDexView, {
      global: { plugins: [router] }
    })

    const jumpTabs = wrapper.findAll('[role="tab"]')
    expect(jumpTabs).toHaveLength(GAME_GROUP_LIST.length)
    expect(jumpTabs.map((t) => t.text())).toEqual(['Z-A', 'SV', 'PLA', 'SwSh', 'BDSP', 'LGPE'])
    expect(wrapper.find('.switch-stage__caption-title').text()).toBe('Legends: Z-A')
    expect(wrapper.find('.game-dex-stats').exists()).toBe(false)
  })

  it('morphs continuously from turning case to full-view stats with ?view=stats', async () => {
    vi.useFakeTimers()
    const pokeApiStore = usePokeApiDataStore()
    pokeApiStore.hydrateCatalog(sampleCatalog)
    const router = await createTestRouter()

    const wrapper = mount(_GameDexView, {
      global: { plugins: [router] }
    })
    await flushPromises()

    await wrapper.find('.fallback-case').trigger('click')
    await flushPromises()

    const statsLayer = wrapper.find('.game-dex-stats-layer')
    expect(statsLayer.exists()).toBe(true)
    expect((statsLayer.element as HTMLElement).style.visibility).toBe('hidden')

    // First half (< 50% progress): stats remains hidden while 3D case turns to 90deg
    vi.advanceTimersByTime(200)
    await flushPromises()
    expect((statsLayer.element as HTMLElement).style.visibility).toBe('hidden')

    // Second half (>= 50% progress): stats layer takes over mid-turn and expands
    vi.advanceTimersByTime(180)
    await flushPromises()
    expect((statsLayer.element as HTMLElement).style.visibility).toBe('visible')
    expect((statsLayer.element as HTMLElement).style.transform).toContain('rotateY(')
    expect(wrapper.find('.game-dex-morph-rim').exists()).toBe(true)

    // Settles at 100%: inline morph styles cleared, rim unmounted, route updated
    vi.advanceTimersByTime(220)
    await flushPromises()
    expect((statsLayer.element as HTMLElement).style.visibility).toBe('')
    expect(wrapper.find('.game-dex-morph-rim').exists()).toBe(false)
    expect(wrapper.find('.game-stats__title').text()).toBe('Legends: Z-A')
    expect(router.currentRoute.value.fullPath).toBe('/game-dex?game=plza&view=stats')
  })

  it('switches active Switch game via jump pills, opens SV stats, and navigates to selected Base/DLC dex', async () => {
    vi.useFakeTimers()
    const pokeApiStore = usePokeApiDataStore()
    pokeApiStore.hydrateCatalog(sampleCatalog)
    const router = await createTestRouter()

    const wrapper = mount(_GameDexView, {
      global: { plugins: [router] }
    })

    const svPill = wrapper.findAll('[role="tab"]').find((el) => el.text() === 'SV')!
    await svPill.trigger('click')
    expect(wrapper.find('.switch-stage__caption-title').text()).toBe('Scarlet / Violet')

    await wrapper.find('.switch-stage__caption').trigger('click')
    vi.advanceTimersByTime(600)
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

    const wrapper = mount(_GameDexView, {
      global: { plugins: [router] }
    })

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

  it('opens directly to stats from ?game=swsh&view=stats and reverse-morphs back to the carousel on All games', async () => {
    vi.useFakeTimers()
    const pokeApiStore = usePokeApiDataStore()
    pokeApiStore.hydrateCatalog(sampleCatalog)
    const router = await createTestRouter('/game-dex?game=swsh&view=stats')

    const wrapper = mount(_GameDexView, {
      global: { plugins: [router] }
    })

    expect(wrapper.find('.game-stats__title').text()).toBe('Sword / Shield')

    await wrapper.find('.game-stats__back-btn').trigger('click')
    await flushPromises()

    expect(wrapper.find('.game-dex-morph-rim').exists()).toBe(true)
    vi.advanceTimersByTime(520)
    await flushPromises()

    expect(wrapper.find('.game-dex-stats').exists()).toBe(false)
    expect(wrapper.find('.game-dex-morph-rim').exists()).toBe(false)
    expect(router.currentRoute.value.fullPath).toBe('/game-dex?game=swsh')
    expect(wrapper.find('.switch-stage__caption-title').text()).toBe('Sword / Shield')
  })

  it('falls back to the first visible game for an unknown ?game= value', async () => {
    const router = await createTestRouter('/game-dex?game=not-a-game')

    const wrapper = mount(_GameDexView, {
      global: { plugins: [router] }
    })
    expect(wrapper.find('.switch-stage__caption-title').text()).toBe('Legends: Z-A')
  })

  it('keeps the selected game when another game group is hidden', async () => {
    const pokeApiStore = usePokeApiDataStore()
    pokeApiStore.hydrateCatalog(sampleCatalog)
    const prefsStore = useUserPreferencesStore()
    const router = await createTestRouter()

    const wrapper = mount(_GameDexView, {
      global: { plugins: [router] }
    })

    await wrapper
      .findAll('[role="tab"]')
      .find((el) => el.text() === 'SV')!
      .trigger('click')
    prefsStore.toggleGameGroupVisibility('plza')
    await flushPromises()

    expect(wrapper.find('.switch-stage__caption-title').text()).toBe('Scarlet / Violet')
    expect(wrapper.find('[role="tab"][aria-selected="true"]').text()).toBe('SV')
  })

  it('filters hidden game groups and shows empty state linking to Settings when all games are hidden', async () => {
    const prefsStore = useUserPreferencesStore()
    const router = await createTestRouter()

    const wrapper = mount(_GameDexView, {
      global: { plugins: [router] }
    })

    for (const game of GAME_GROUP_LIST) {
      prefsStore.toggleGameGroupVisibility(game.group)
    }
    await flushPromises()

    expect(wrapper.find('.empty-games').exists()).toBe(true)
    await wrapper.find('.empty-games__btn').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.fullPath).toBe('/settings')
  })
})
