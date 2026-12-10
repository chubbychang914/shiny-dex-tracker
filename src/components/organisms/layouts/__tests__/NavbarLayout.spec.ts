import { describe, it, expect, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { defineComponent } from 'vue'
import NavbarLayout from '@/components/organisms/layouts/NavbarLayout.vue'

const DummyView = defineComponent({ template: '<div />' })

describe('NavbarLayout', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
  })

  it('navigates Back from a game Pokédex detail route directly to that game stats screen', async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/', name: 'Home', component: DummyView, meta: { title: 'Home' } },
        { path: '/game-dex', name: 'GameDexList', component: DummyView, meta: { title: 'Game Dex' } },
        { path: '/game-dex/:pokedexName', name: 'GameDexDetail', component: DummyView }
      ]
    })

    await router.push('/game-dex/paldea')
    await router.isReady()

    const wrapper = mount(NavbarLayout, {
      global: {
        plugins: [router],
        stubs: { 'el-input': true }
      }
    })

    expect(wrapper.find('.navbar__title').text()).toBe('Paldea')

    await wrapper.find('button[aria-label="Back to games"]').trigger('click')
    await flushPromises()

    expect(router.currentRoute.value.fullPath).toBe('/game-dex?game=sv&view=stats')
  })

  it('expands in-place search on Dex routes, closes cleanly, and collapses on route change', async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/', name: 'Home', component: DummyView, meta: { title: 'Home' } },
        { path: '/national-dex', name: 'NationalDex', component: DummyView, meta: { title: 'National Dex' } },
        { path: '/game-dex/:pokedexName', name: 'GameDexDetail', component: DummyView }
      ]
    })

    await router.push('/national-dex')
    await router.isReady()

    const wrapper = mount(NavbarLayout, {
      global: {
        plugins: [router],
        stubs: { 'el-input': true }
      }
    })

    expect(wrapper.find('.navbar__bar--search').exists()).toBe(false)
    expect(wrapper.get('.navbar__search').attributes('inert')).toBeDefined()

    await wrapper.find('button[aria-label="Search Pokémon"]').trigger('click')
    expect(wrapper.find('.navbar__bar--search').exists()).toBe(true)
    expect(wrapper.get('.navbar__search').attributes('inert')).toBeUndefined()

    await wrapper.find('button[aria-label="Close search"]').trigger('click')
    expect(wrapper.find('.navbar__bar--search').exists()).toBe(false)
    expect(wrapper.get('.navbar__search').attributes('inert')).toBeDefined()

    await wrapper.find('button[aria-label="Search Pokémon"]').trigger('click')
    expect(wrapper.find('.navbar__bar--search').exists()).toBe(true)

    await router.push('/')
    await flushPromises()
    expect(wrapper.find('.navbar__search').exists()).toBe(false)
  })
})
