import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import gsap from 'gsap'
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

const flushGsapTransition = async () => {
  gsap.globalTimeline.getChildren(false, true, false).forEach((tween) => tween.progress(1))
  await flushPromises()
  gsap.globalTimeline.getChildren(false, true, false).forEach((tween) => tween.progress(1))
  await flushPromises()
}

describe('DexLayout', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    vi.useFakeTimers()
  })

  afterEach(() => {
    gsap.killTweensOf('*')
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('renders 16 Pokémon per box in 4×4 mode and runs staggered GSAP transition via pager and keyboard', async () => {
    const list = makePokemonList(35)
    const wrapper = mount(DexLayout, {
      props: {
        pokemonList: list,
        pokedexName: 'national'
      }
    })

    const prevButton = () => wrapper.find('.box-pager__step:first-child')
    const nextButton = () => wrapper.find('.box-pager__step:last-child')

    // Box 1: 1..16, prev disabled
    expect(wrapper.findAll('.pokemon-tile')).toHaveLength(16)
    expect(wrapper.find('.diorama-caption').text()).toBe('#0001–#0016 · 0 / 16')
    expect(wrapper.find('.box-pager__label').text()).toBe('Box 1 / 3')
    expect(prevButton().attributes('disabled')).toBeDefined()
    expect(nextButton().attributes('aria-label')).toBe('Next box, Box 2')

    // Click pager next -> staggered GSAP exit + swap + bounce entrance
    await nextButton().trigger('click')
    await flushGsapTransition()

    expect(wrapper.find('.diorama-caption').text()).toBe('#0017–#0032 · 0 / 16')
    expect(wrapper.find('.box-pager__label').text()).toBe('Box 2 / 3')
    expect(prevButton().attributes('aria-label')).toBe('Previous box, Box 1')
    expect(nextButton().attributes('aria-label')).toBe('Next box, Box 3')

    // Keyboard ArrowRight -> Box 3 (remaining 3 Pokémon)
    await wrapper.find('.dex-layout').trigger('keydown.right')
    await flushGsapTransition()

    expect(wrapper.find('.diorama-caption').text()).toBe('#0033–#0035 · 0 / 3')
    expect(wrapper.findAll('.pokemon-tile')).toHaveLength(3)
    expect(nextButton().attributes('disabled')).toBeDefined()

    // Keyboard ArrowLeft -> Box 2
    await wrapper.find('.dex-layout').trigger('keydown.left')
    await flushGsapTransition()
    expect(wrapper.find('.diorama-caption').text()).toBe('#0017–#0032 · 0 / 16')

    // Keyboard ArrowDown / ArrowUp still step boxes as well
    await wrapper.find('.dex-layout').trigger('keydown.down')
    await flushGsapTransition()
    expect(wrapper.find('.box-pager__label').text()).toBe('Box 3 / 3')

    await wrapper.find('.dex-layout').trigger('keydown.up')
    await flushGsapTransition()
    expect(wrapper.find('.box-pager__label').text()).toBe('Box 2 / 3')
  })

  it('switches boxes on horizontal drag, ignores vertical drag, and lands mid-transition swipes', async () => {
    const wrapper = mount(DexLayout, {
      props: {
        pokemonList: makePokemonList(60),
        pokedexName: 'national'
      }
    })
    const label = () => wrapper.find('.box-pager__label').text()

    // Two quick steps without waiting for the first animation: both count
    await wrapper.find('.dex-layout').trigger('keydown.right')
    await wrapper.find('.dex-layout').trigger('keydown.right')
    await flushGsapTransition()
    expect(label()).toBe('Box 3 / 4')

    // A horizontal drag mid-transition is not ignored: the running step lands, the drag goes on from there
    await wrapper.find('.dex-layout').trigger('keydown.left')
    const stage = wrapper.find('.meadow-box-stage').element
    const fire = (type: string, clientX: number, clientY = 50) =>
      stage.dispatchEvent(Object.assign(new MouseEvent(type, { clientX, clientY, bubbles: true }), { pointerId: 1 }))
    fire('pointerdown', 300)
    fire('pointermove', 200)
    await flushPromises()
    expect(useDexBoxStore().getBoxIndex('national')).toBe(1)
    expect(label()).toBe('Release for Box 3')
    fire('pointerup', 200)
    await flushGsapTransition()
    expect(label()).toBe('Box 3 / 4')

    // Horizontal drag right returns to Box 2
    fire('pointerdown', 100)
    fire('pointermove', 200)
    await flushPromises()
    expect(label()).toBe('Release for Box 2')
    fire('pointerup', 200)
    await flushGsapTransition()
    expect(label()).toBe('Box 2 / 4')

    // Vertical-only drag does not switch boxes
    fire('pointerdown', 150, 300)
    fire('pointermove', 150, 100)
    await flushPromises()
    expect(label()).toBe('Box 2 / 4')
    fire('pointerup', 150, 100)
    await flushGsapTransition()
    expect(label()).toBe('Box 2 / 4')
  })

  it('switches 1 box on horizontal or vertical wheel detent with cooldown, ignores light nudges, and handles BoxJumpDrawer', async () => {
    const layoutStore = useLayoutStore()
    const bottomDrawerStore = useBottomDrawerStore()
    const dexBoxStore = useDexBoxStore()
    layoutStore.setGridLayoutType('mini')

    const list = makePokemonList(95)
    const wrapper = mount(DexLayout, {
      props: {
        pokemonList: list,
        pokedexName: 'national'
      }
    })

    expect(wrapper.find('.pokemon-cards-container').classes()).toContain('box-layout-mini')
    expect(wrapper.findAll('.pokemon-tile')).toHaveLength(30)

    const stage = wrapper.find('.meadow-box-stage')

    // Light horizontal wheel nudge below commit threshold stays on Box 1 and bounces back
    await stage.trigger('wheel', { deltaX: 40, deltaY: 0 })
    vi.advanceTimersByTime(200)
    await flushGsapTransition()
    expect(dexBoxStore.getBoxIndex('national')).toBe(0)

    // Strong horizontal wheel scroll crosses threshold -> moves strictly 1 box despite extra inertia ticks
    await stage.trigger('wheel', { deltaX: 130, deltaY: 0 })
    await stage.trigger('wheel', { deltaX: 150, deltaY: 0 })
    await flushGsapTransition()
    expect(dexBoxStore.getBoxIndex('national')).toBe(1)

    // Vertical wheel down advances right (Box 3) and vertical wheel up returns left (Box 2) after cooldown
    vi.advanceTimersByTime(400)
    await stage.trigger('wheel', { deltaX: 0, deltaY: 130 })
    await flushGsapTransition()
    expect(dexBoxStore.getBoxIndex('national')).toBe(2)

    vi.advanceTimersByTime(400)
    await stage.trigger('wheel', { deltaX: 0, deltaY: -130 })
    await flushGsapTransition()
    expect(dexBoxStore.getBoxIndex('national')).toBe(1)

    // Open BoxJumpDrawer from diorama header & jump to Box 4
    await wrapper.find('.diorama-trigger').trigger('click')
    expect(bottomDrawerStore.isOpen).toBe(true)
    expect(bottomDrawerStore.currentComponent).toBe('box-jump')
    expect(dexBoxStore.jumpBoxes).toHaveLength(4)
    expect(dexBoxStore.jumpBoxes[0]!.rangeText).toBe('#0001–#0030')

    dexBoxStore.requestBoxJump('national', 3, 4)
    await flushPromises()
    await flushGsapTransition()
    expect(dexBoxStore.getBoxIndex('national')).toBe(3)
    expect(wrapper.find('.diorama-caption').text()).toBe('#0091–#0095 · 0 / 5')
    expect(wrapper.find('.box-pager__label').text()).toBe('Box 4 / 4')

    // Pager label also opens the jump drawer
    bottomDrawerStore.closeDrawer()
    await wrapper.find('.box-pager__label').trigger('click')
    expect(bottomDrawerStore.currentComponent).toBe('box-jump')
  })

  it('hides the pager when filtered to 1 box and resets to Box 1 on search change', async () => {
    const filterStore = useFilterQueriesStore()
    const dexBoxStore = useDexBoxStore()
    const list = makePokemonList(35)
    const wrapper = mount(DexLayout, {
      props: {
        pokemonList: list,
        pokedexName: 'national'
      }
    })

    dexBoxStore.setBoxIndex('national', 1, 3)
    await wrapper.setProps({ pokemonList: list.slice(0, 5) })
    filterStore.setSearchQuery('Mon')
    await wrapper.vm.$nextTick()

    expect(dexBoxStore.getBoxIndex('national')).toBe(0)
    expect(wrapper.find('.diorama-caption').text()).toBe('Search · 5 found')
    expect(wrapper.find('.box-pager').exists()).toBe(false)
  })
})
