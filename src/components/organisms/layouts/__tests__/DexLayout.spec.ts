import { describe, it, expect, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import DexLayout from '@/components/organisms/layouts/DexLayout.vue'
import { useLayoutStore } from '@/stores/userPreferences/layout'
import { useFilterQueriesStore } from '@/stores/filterQueries'
import { useBottomDrawerStore } from '@/stores/bottomDrawer'
import { useDexBoxStore } from '@/stores/dexBox'
import type { PokemonEntry } from '@/types'

const makePokemonList = (count: number): PokemonEntry[] =>
  Array.from({ length: count }, (_, idx) => {
    const id = idx + 1
    return {
      id,
      speciesId: id,
      slug: `pokemon-${id}`,
      displayName: `Mon${id}`,
      types: ['normal'],
      originRegion: 'kanto',
      isRegionalVariant: false,
      dexMap: { national: id }
    }
  })

describe('DexLayout', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
  })

  it('paginates 16 Pokémon per box in default 4×4 mode and navigates boxes via pagination buttons and keyboard', async () => {
    const list = makePokemonList(35)
    const wrapper = mount(DexLayout, {
      props: {
        pokemonList: list,
        pokedexName: 'national'
      }
    })

    // Box 1: 1..16
    expect(wrapper.findAll('.pokemon-tile')).toHaveLength(16)
    expect(wrapper.find('.diorama-caption').text()).toBe('Box 1 · #0001–#0016 (0/16)')
    expect(wrapper.findAll('.box-pagination__dot')).toHaveLength(3)

    await wrapper.find('button[aria-label="Next box"]').trigger('click')
    expect(wrapper.find('.diorama-caption').text()).toBe('Box 2 · #0017–#0032 (0/16)')

    await wrapper.find('.dex-layout').trigger('keydown.right')
    expect(wrapper.find('.diorama-caption').text()).toBe('Box 3 · #0033–#0035 (0/3)')
    expect(wrapper.findAll('.pokemon-tile')).toHaveLength(3)
  })

  it('switches to 30 Pokémon per box in mini layout and opens Quick Box Jump drawer from diorama', async () => {
    const layoutStore = useLayoutStore()
    const bottomDrawerStore = useBottomDrawerStore()
    const dexBoxStore = useDexBoxStore()
    layoutStore.setGridLayoutType('mini')

    const list = makePokemonList(35)
    const wrapper = mount(DexLayout, {
      props: {
        pokemonList: list,
        pokedexName: 'national'
      }
    })

    expect(wrapper.findAll('.pokemon-tile')).toHaveLength(30)
    expect(wrapper.findAll('.box-pagination__dot')).toHaveLength(2)

    await wrapper.find('.diorama-trigger').trigger('click')
    expect(bottomDrawerStore.isOpen).toBe(true)
    expect(bottomDrawerStore.currentComponent).toBe('box-jump')
    expect(dexBoxStore.jumpBoxes).toHaveLength(2)
    expect(dexBoxStore.jumpBoxes[0]!.rangeText).toBe('#0001–#0030')
    expect(dexBoxStore.jumpBoxes[1]!.rangeText).toBe('#0031–#0035')
  })

  it('hides pagination when filtered down to 1 box and resets to Box 1 on search change', async () => {
    const filterStore = useFilterQueriesStore()
    const dexBoxStore = useDexBoxStore()
    const list = makePokemonList(20)
    const wrapper = mount(DexLayout, {
      props: {
        pokemonList: list,
        pokedexName: 'national'
      }
    })

    dexBoxStore.setBoxIndex('national', 1, 2)
    await wrapper.setProps({ pokemonList: list.slice(0, 5) })
    filterStore.setSearchQuery('Mon')
    await wrapper.vm.$nextTick()

    expect(dexBoxStore.getBoxIndex('national')).toBe(0)
    expect(wrapper.find('.diorama-caption').text()).toBe('Search · 5 found')
    expect(wrapper.find('button[aria-label="Next box"]').exists()).toBe(false)
    expect(wrapper.find('.box-pagination__dots').exists()).toBe(false)
  })
})
