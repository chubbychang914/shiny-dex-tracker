import { describe, it, expect, beforeEach } from 'vitest'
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

const createTestRouter = async () => {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/game-dex', name: 'GameDexList', component: _GameDexView },
      { path: '/game-dex/:pokedexName', name: 'GameDexDetail', component: DummyView },
      { path: '/settings', name: 'Settings', component: DummyView }
    ]
  })
  await router.push('/game-dex')
  await router.isReady()
  return router
}

describe('_GameDexView', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
  })

  it('renders all visible Switch game pills and defaults to Legends: Z-A with fallback when WebGL is unavailable', async () => {
    const pokeApiStore = usePokeApiDataStore()
    pokeApiStore.hydrateCatalog(sampleCatalog)
    const router = await createTestRouter()

    const wrapper = mount(_GameDexView, {
      global: { plugins: [router] }
    })

    const jumpTabs = wrapper.findAll('[role="tab"]')
    expect(jumpTabs).toHaveLength(GAME_GROUP_LIST.length)
    expect(jumpTabs.map((t) => t.text())).toEqual(['Z-A', 'SV', 'PLA', 'SwSh', 'BDSP', 'LGPE'])

    expect(wrapper.find('.game-dock__title').text()).toBe('Legends: Z-A')
    expect(wrapper.findAll('.dex-row').map((r) => r.text())).toEqual(
      expect.arrayContaining([expect.stringContaining('Lumiose City'), expect.stringContaining('Hyperspace')])
    )
  })

  it('switches active Switch game via jump pills and navigates to selected Base/DLC dex', async () => {
    const pokeApiStore = usePokeApiDataStore()
    pokeApiStore.hydrateCatalog(sampleCatalog)
    const router = await createTestRouter()

    const wrapper = mount(_GameDexView, {
      global: { plugins: [router] }
    })

    const svPill = wrapper.findAll('[role="tab"]').find((el) => el.text() === 'SV')!
    await svPill.trigger('click')

    expect(wrapper.find('.game-dock__title').text()).toBe('Scarlet / Violet')
    const dexRows = wrapper.findAll('.dex-row')
    expect(dexRows).toHaveLength(3)
    expect(dexRows[0]!.text()).toContain('Paldea')
    expect(dexRows[1]!.text()).toContain('Kitakami')
    expect(dexRows[2]!.text()).toContain('Blueberry')

    await dexRows[2]!.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.fullPath).toBe('/game-dex/blueberry')
  })

  it('updates live HOME-group and HOME-strict counts when caught state or preference changes', async () => {
    const pokeApiStore = usePokeApiDataStore()
    pokeApiStore.hydrateCatalog(sampleCatalog)
    const caughtStore = useCaughtPokemonStore()
    const prefsStore = useUserPreferencesStore()
    const router = await createTestRouter()

    const wrapper = mount(_GameDexView, {
      global: { plugins: [router] }
    })

    // Switch to Scarlet / Violet
    await wrapper.findAll('[role="tab"]')[1]!.trigger('click')

    // Catch Pikachu (appears in both Paldea and Kitakami, counted once in HOME group total)
    caughtStore.toggleCaught('sv', 25)
    await flushPromises()

    expect(wrapper.find('.game-dock__telemetry').text()).toContain('1 / 2')
    expect(wrapper.findAll('.dex-row')[2]!.text()).toContain('0 / 1')

    // Enable HOME strict: Pecharunt (1025) is excluded from Blueberry
    prefsStore.setHomeStrictDex(true)
    await flushPromises()

    expect(wrapper.find('.game-dock__telemetry').text()).toContain('1 / 1')
    expect(wrapper.findAll('.dex-row')[2]!.text()).toContain('0 / 0')
  })

  it('mirrors the selected game to ?game= and restores it on remount (Back from a dex)', async () => {
    const pokeApiStore = usePokeApiDataStore()
    pokeApiStore.hydrateCatalog(sampleCatalog)
    const router = await createTestRouter()

    const wrapper = mount(_GameDexView, {
      global: { plugins: [router] }
    })
    await wrapper
      .findAll('[role="tab"]')
      .find((el) => el.text() === 'SwSh')!
      .trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.fullPath).toBe('/game-dex?game=swsh')

    // Fresh instance, as after Back from a dex (keep the first app mounted: vue-router resets on last app unmount)
    const restored = mount(_GameDexView, {
      global: { plugins: [router] }
    })
    expect(restored.find('.game-dock__title').text()).toBe('Sword / Shield')
    restored.unmount()
    wrapper.unmount()
  })

  it('falls back to the first visible game for an unknown ?game= value', async () => {
    const router = await createTestRouter()
    await router.replace('/game-dex?game=not-a-game')

    const wrapper = mount(_GameDexView, {
      global: { plugins: [router] }
    })
    expect(wrapper.find('.game-dock__title').text()).toBe('Legends: Z-A')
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

    expect(wrapper.find('.game-dock__title').text()).toBe('Scarlet / Violet')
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
