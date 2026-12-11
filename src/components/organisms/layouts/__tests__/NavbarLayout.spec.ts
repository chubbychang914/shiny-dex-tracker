import { describe, it, expect, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { defineComponent } from 'vue'
import NavbarLayout from '@/components/organisms/layouts/NavbarLayout.vue'
import { useFilterQueriesStore } from '@/stores/filterQueries'
import { DEFAULT_DEX_FILTERS } from '@/utils/localStorageDB/dexFilters'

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

  it('fills the search button while a search query is in use', async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/national-dex', name: 'NationalDex', component: DummyView, meta: { title: 'National Dex' } }]
    })

    await router.push('/national-dex')
    await router.isReady()

    const wrapper = mount(NavbarLayout, {
      global: {
        plugins: [router],
        stubs: { 'el-input': true }
      }
    })

    const searchButton = () => wrapper.get('button[aria-label="Search Pokémon"]')
    const searchInput = wrapper.findComponent({ name: 'el-input' })

    expect(searchButton().classes()).not.toContain('pill-icon-btn--on')

    searchInput.vm.$emit('update:modelValue', 'pika')
    await flushPromises()
    expect(searchButton().classes()).toContain('pill-icon-btn--on')

    searchInput.vm.$emit('update:modelValue', '   ')
    await flushPromises()
    expect(searchButton().classes()).not.toContain('pill-icon-btn--on')
  })

  it('marks the filter button when a dex filter is applied and clears it on reset', async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/national-dex', name: 'NationalDex', component: DummyView, meta: { title: 'National Dex' } }]
    })

    await router.push('/national-dex')
    await router.isReady()

    const wrapper = mount(NavbarLayout, {
      global: {
        plugins: [router],
        stubs: { 'el-input': true }
      }
    })

    const filterButton = () => wrapper.find('button[aria-label="Filters"], button[aria-label="Filters, active"]')

    expect(filterButton().classes()).not.toContain('pill-icon-btn--on')

    const filterStore = useFilterQueriesStore()
    filterStore.applyFilters({ sortBy: 'number-asc', regions: ['kanto'], types: [] })
    await flushPromises()

    expect(filterButton().classes()).toContain('pill-icon-btn--on')
    expect(filterButton().attributes('aria-label')).toBe('Filters, active')
    expect(wrapper.get('button[aria-label="Search Pokémon"]').classes()).not.toContain('pill-icon-btn--on')

    filterStore.applyFilters(DEFAULT_DEX_FILTERS)
    await flushPromises()

    expect(filterButton().classes()).not.toContain('pill-icon-btn--on')
    expect(filterButton().attributes('aria-label')).toBe('Filters')
  })
})
