import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { defineComponent } from 'vue'
import _HomeView from '@/views/_HomeView.vue'
import { useCaughtPokemonStore } from '@/stores/caughtPokemon'
import { usePokeApiDataStore } from '@/stores/pokeApiData'
import { usePokemonInspectStore } from '@/stores/pokemonInspect'
import { useUserPreferencesStore } from '@/stores/userPreferences/settings'
import { GAME_GROUP_LIST, GARDEN_MAX_ROAMERS } from '@/constants/referenceData'
import { getRandomCaughtIds } from '@/utils/helpers'
import type { PokemonEntry } from '@/types'

const createTestRouter = async () => {
  const Empty = defineComponent({ render: () => null })
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'Home', component: Empty },
      { path: '/game-dex', name: 'GameDexList', component: Empty }
    ]
  })
  await router.push('/')
  await router.isReady()
  return router
}

describe('_HomeView', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('shows the National Dex shiny count in the garden pill and one game row per visible game, in its colour', async () => {
    vi.useFakeTimers()
    try {
      const router = await createTestRouter()
      useCaughtPokemonStore().toggleCaught('national', 25)
      const wrapper = mount(_HomeView, { global: { plugins: [router] } })
      vi.runAllTimers()
      await vi.dynamicImportSettled()
      await flushPromises()

      expect(wrapper.find('.home-hero').exists()).toBe(false)
      expect(wrapper.find('.home-garden__counter').text()).toContain('1 / 1025')
      const rows = wrapper.findAll('.game-row')
      expect(rows).toHaveLength(GAME_GROUP_LIST.length)
      expect(rows.map((row) => row.attributes('data-game-scope'))).toEqual([
        'plza',
        'sv',
        'pla',
        'swsh',
        'bdsp',
        'lgpe'
      ])
      expect(rows[1]!.attributes('href')).toBe('/game-dex?game=sv')
    } finally {
      vi.useRealTimers()
    }
  })

  it('hides game rows for hidden games', async () => {
    const router = await createTestRouter()
    useUserPreferencesStore().toggleGameGroupVisibility('pla')
    const wrapper = mount(_HomeView, { global: { plugins: [router] } })
    await flushPromises()

    expect(wrapper.findAll('.game-row').map((row) => row.attributes('data-game-scope'))).not.toContain('pla')
  })

  it('picks a random set of catches across games for the garden, each Pokémon once, up to the 6-Pokémon limit', () => {
    expect(GARDEN_MAX_ROAMERS).toBe(6)
    const entry = (timestamp: number) => ({ isShiny: true as const, timestamp })
    const groups = { national: { 1: entry(1000), 7: entry(500) }, sv: { 4: entry(2000) }, swsh: { 1: entry(3000) } }
    const largeGroups = {
      national: Object.fromEntries([1, 4, 7, 25, 133, 150, 151, 249].map((id, i) => [id, entry(i + 1)]))
    }

    // random() = 0 always takes the next one in place; 0.99 always swaps in the last
    expect(getRandomCaughtIds(groups, 2, () => 0)).toEqual([1, 7])
    expect(getRandomCaughtIds(groups, 2, () => 0.99)).toEqual([4, 1])
    expect(getRandomCaughtIds(groups, GARDEN_MAX_ROAMERS).sort()).toEqual([1, 4, 7])
    expect(getRandomCaughtIds(largeGroups, GARDEN_MAX_ROAMERS)).toHaveLength(6)
    expect(getRandomCaughtIds({}, GARDEN_MAX_ROAMERS)).toEqual([])
  })

  it('opens inspect with the matching caught dexGroup when a garden shiny is selected', async () => {
    vi.useFakeTimers()
    try {
      const router = await createTestRouter()
      const pikachu: PokemonEntry = {
        id: 25,
        speciesId: 25,
        slug: 'pikachu',
        displayName: 'Pikachu',
        types: ['electric'],
        originRegion: 'kanto',
        isRegionalVariant: false,
        dexMap: { national: 25, paldea: 74 }
      }
      const charmander: PokemonEntry = {
        id: 4,
        speciesId: 4,
        slug: 'charmander',
        displayName: 'Charmander',
        types: ['fire'],
        originRegion: 'kanto',
        isRegionalVariant: false,
        dexMap: { national: 4, blueberry: 167 }
      }
      usePokeApiDataStore().hydrateCatalog([charmander, pikachu])
      const caughtStore = useCaughtPokemonStore()
      caughtStore.toggleCaught('national', 25)
      caughtStore.toggleCaught('sv', 4)
      // Simulate a game-only catch (unmarked from National after being caught in SV)
      caughtStore.toggleCaught('national', 4)

      const wrapper = mount(_HomeView, {
        global: {
          plugins: [router],
          stubs: {
            HomeGarden: defineComponent({
              name: 'HomeGarden',
              emits: ['select'],
              template: '<div class="home-garden-stub" />'
            })
          }
        }
      })

      vi.runAllTimers()
      await flushPromises()

      const garden = wrapper.findComponent({ name: 'HomeGarden' })
      expect(garden.exists()).toBe(true)

      const inspectStore = usePokemonInspectStore()
      const rect = { x: 40, y: 80, width: 60, height: 60 }

      garden.vm.$emit('select', { id: 25, originRect: rect })
      expect(inspectStore.target?.entry.id).toBe(25)
      expect(inspectStore.target?.dexGroup).toBe('national')
      expect(inspectStore.target?.originRect).toEqual(rect)

      garden.vm.$emit('select', { id: 4, originRect: rect })
      expect(inspectStore.target?.entry.id).toBe(4)
      expect(inspectStore.target?.dexGroup).toBe('sv')
    } finally {
      vi.useRealTimers()
    }
  })
})
