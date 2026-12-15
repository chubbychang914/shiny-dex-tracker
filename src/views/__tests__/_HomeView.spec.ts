import { describe, it, expect, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { defineComponent } from 'vue'
import _HomeView from '@/views/_HomeView.vue'
import { useCaughtPokemonStore } from '@/stores/caughtPokemon'
import { useUserPreferencesStore } from '@/stores/userPreferences/settings'
import { GAME_GROUP_LIST } from '@/constants/referenceData'
import { getRandomCaughtIds } from '@/utils/helpers'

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

  it('shows the National Dex shiny count and one game row per visible game, in its colour', async () => {
    const router = await createTestRouter()
    useCaughtPokemonStore().toggleCaught('national', 25)
    const wrapper = mount(_HomeView, { global: { plugins: [router] } })
    await flushPromises()

    expect(wrapper.find('.home-hero__count strong').text()).toBe('1')
    expect(wrapper.find('.home-hero__count span').text()).toBe('/ 1025')
    const rows = wrapper.findAll('.game-row')
    expect(rows).toHaveLength(GAME_GROUP_LIST.length)
    expect(rows.map((row) => row.attributes('data-game-scope'))).toEqual(['plza', 'sv', 'pla', 'swsh', 'bdsp', 'lgpe'])
    expect(rows[1]!.attributes('href')).toBe('/game-dex?game=sv')
  })

  it('hides game rows for hidden games', async () => {
    const router = await createTestRouter()
    useUserPreferencesStore().toggleGameGroupVisibility('pla')
    const wrapper = mount(_HomeView, { global: { plugins: [router] } })
    await flushPromises()

    expect(wrapper.findAll('.game-row').map((row) => row.attributes('data-game-scope'))).not.toContain('pla')
  })

  it('picks a random set of catches across games for the garden, each Pokémon once, up to the limit', () => {
    const entry = (timestamp: number) => ({ isShiny: true as const, timestamp })
    const groups = { national: { 1: entry(1000), 7: entry(500) }, sv: { 4: entry(2000) }, swsh: { 1: entry(3000) } }

    // random() = 0 always takes the next one in place; 0.99 always swaps in the last
    expect(getRandomCaughtIds(groups, 2, () => 0)).toEqual([1, 7])
    expect(getRandomCaughtIds(groups, 2, () => 0.99)).toEqual([4, 1])
    expect(getRandomCaughtIds(groups, 10).sort()).toEqual([1, 4, 7])
    expect(getRandomCaughtIds({}, 10)).toEqual([])
  })
})
