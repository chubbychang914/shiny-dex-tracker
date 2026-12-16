import { describe, it, expect, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { defineComponent } from 'vue'
import App from '@/App.vue'
import NationalDexView from '@/views/_NationalDexView.vue'
import GameDexDetailView from '@/views/GameDexDetailView.vue'
import { usePokeApiDataStore } from '@/stores/pokeApiData'
import { useFilterQueriesStore } from '@/stores/filterQueries'
import type { PokemonEntry } from '@/types'

const DummyView = defineComponent({ template: '<div />' })

const sampleCatalog: PokemonEntry[] = [
  ...Array.from({ length: 16 }, (_, idx) => {
    const num = idx + 1
    return {
      id: 900 + num,
      speciesId: 900 + num,
      slug: `paldea-${num}`,
      displayName: num === 1 ? 'Sprigatito' : `Paldea${num}`,
      types: ['grass'],
      originRegion: 'paldea',
      isRegionalVariant: false,
      dexMap: { national: 900 + num, paldea: num }
    }
  }),
  {
    id: 25,
    speciesId: 25,
    slug: 'pikachu',
    displayName: 'Pikachu',
    types: ['electric'],
    originRegion: 'kanto',
    isRegionalVariant: false,
    dexMap: { national: 25, paldea: 74 }
  }
]

const createTestRouter = async (initialPath = '/game-dex/paldea') => {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'Home', component: DummyView },
      { path: '/national-dex', name: 'NationalDex', component: NationalDexView },
      { path: '/game-dex', name: 'GameDexList', component: DummyView },
      { path: '/game-dex/:pokedexName', name: 'GameDexDetail', component: GameDexDetailView },
      { path: '/settings', name: 'Settings', component: DummyView }
    ]
  })
  await router.push(initialPath)
  await router.isReady()
  return router
}

const getTileLabels = (wrapper: ReturnType<typeof mount>) =>
  wrapper.findAll('.pokemon-tile').map((el) => el.attributes('aria-label'))

describe('GameDexDetailView keep-alive ordering', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
  })

  it('preserves exact slot order in DOM after searching pikachu, switching tabs, and returning to Paldea', async () => {
    const pokeApiStore = usePokeApiDataStore()
    pokeApiStore.hydrateCatalog(sampleCatalog)
    const filterStore = useFilterQueriesStore()
    const router = await createTestRouter('/game-dex/paldea')

    const wrapper = mount(App, { global: { plugins: [router] } })
    await flushPromises()

    const expectedInitial = sampleCatalog
      .slice(0, 16)
      .map((p) => `${p.displayName}, #${String(p.dexMap.paldea).padStart(4, '0')}`)
    expect(getTileLabels(wrapper)).toEqual(expectedInitial)

    // Search "pikachu" -> collapses to 1 card
    filterStore.setSearchQuery('pikachu')
    await flushPromises()
    expect(getTileLabels(wrapper)).toEqual(['Pikachu, #0074'])

    // Switch to National Dex (NavbarLayout clears searchQuery on route change) -> GameDex -> Paldea
    await router.replace('/national-dex')
    await flushPromises()
    expect(getTileLabels(wrapper)).toHaveLength(16)
    expect(getTileLabels(wrapper)[0]).toBe('Pikachu, #0025')

    await router.replace('/game-dex')
    await flushPromises()
    await router.push('/game-dex/paldea')
    await flushPromises()

    expect(getTileLabels(wrapper)).toEqual(expectedInitial)

    // Also test searching "sprigatito" (surviving card is #0001)
    filterStore.setSearchQuery('sprigatito')
    await flushPromises()
    expect(getTileLabels(wrapper)).toEqual(['Sprigatito, #0001'])

    await router.replace('/national-dex')
    await flushPromises()
    await router.push('/game-dex/paldea')
    await flushPromises()

    expect(getTileLabels(wrapper)).toEqual(expectedInitial)
    wrapper.unmount()
  })
})
