import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import PokemonCard from '@/components/molecules/cards/PokemonCard.vue'
import { useCaughtPokemonStore } from '@/stores/caughtPokemon'
import { useUserPreferencesStore } from '@/stores/userPreferences/settings'
import { useConfirmDialogStore } from '@/stores/confirmDialog'
import { usePokemonInspectStore } from '@/stores/pokemonInspect'
import type { PokemonEntry } from '@/types'

const pikachu: PokemonEntry = {
  id: 25,
  speciesId: 25,
  slug: 'pikachu',
  displayName: 'Pikachu',
  types: ['electric'],
  originRegion: 'kanto',
  isRegionalVariant: false,
  dexMap: { national: 25 }
}

// jsdom has no PointerEvent; a MouseEvent with the pointer type name carries clientX/Y to the handler
const pointer = (el: Element, type: string, clientX: number, clientY: number) => {
  el.dispatchEvent(new MouseEvent(type, { clientX, clientY, bubbles: true }))
}

describe('PokemonCard', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('renders frameless meadow tile with pixel sprite, dimmed uncaught state, and name-only label', () => {
    const wrapper = mount(PokemonCard, {
      props: {
        singlePokemonData: pikachu,
        layoutType: 'default',
        pokedexName: 'national',
        dexGroup: 'national'
      }
    })

    const tile = wrapper.find('.pokemon-tile')
    expect(tile.classes()).toContain('is-dimmed-uncaught')
    expect(tile.classes()).not.toContain('is-caught')
    expect(tile.attributes('aria-label')).toBe('Pikachu, #0025')
    expect(wrapper.find('.pokemon-tile__sprite').classes()).toContain('is-pixel-sprite')
    expect(wrapper.find('.pokemon-tile__name').text()).toBe('Pikachu')
    expect(wrapper.find('.pokemon-tile__dex').exists()).toBe(false)
    expect(wrapper.find('.pokemon-tile__shadow').exists()).toBe(false)
    expect(wrapper.find('.pixel-sparkle').exists()).toBe(false)
    expect(wrapper.find('.pixel-ball-badge').exists()).toBe(false)
  })

  it('toggles caught state on tap, showing pixel sparkle, and hides labels in mini 30-box mode', async () => {
    const caughtStore = useCaughtPokemonStore()
    const wrapper = mount(PokemonCard, {
      props: {
        singlePokemonData: pikachu,
        layoutType: 'default',
        pokedexName: 'national',
        dexGroup: 'national'
      }
    })

    await wrapper.find('.pokemon-tile').trigger('click')
    expect(caughtStore.isCaught('national', 25)).toBe(true)
    expect(wrapper.find('.pokemon-tile').classes()).toContain('is-caught')
    expect(wrapper.find('.pixel-sparkle').exists()).toBe(true)
    expect(wrapper.find('.pixel-ball-badge').exists()).toBe(false)

    await wrapper.setProps({ layoutType: 'mini' })
    expect(wrapper.find('.pokemon-tile__labels').exists()).toBe(false)
  })

  it('asks for confirmation before uncatching when confirmBeforeUncatch is enabled', async () => {
    const caughtStore = useCaughtPokemonStore()
    const prefsStore = useUserPreferencesStore()
    const confirmStore = useConfirmDialogStore()
    caughtStore.toggleCaught('national', 25)
    prefsStore.setConfirmBeforeUncatch(true)

    const wrapper = mount(PokemonCard, {
      props: {
        singlePokemonData: pikachu,
        layoutType: 'default',
        pokedexName: 'national',
        dexGroup: 'national'
      }
    })

    await wrapper.find('.pokemon-tile').trigger('click')
    expect(confirmStore.isOpen).toBe(true)
    confirmStore.resolveDialog(false)
    await flushPromises()
    expect(caughtStore.isCaught('national', 25)).toBe(true)
  })

  it('renders Poké Ball loading placeholder until sprite loads and handles double error state', async () => {
    const wrapper = mount(PokemonCard, {
      props: {
        singlePokemonData: pikachu,
        layoutType: 'default',
        pokedexName: 'national',
        dexGroup: 'national'
      }
    })

    expect(wrapper.find('.pokemon-tile__placeholder').exists()).toBe(true)
    expect(wrapper.find('.pokemon-tile__sprite').classes()).toContain('is-loading')

    await wrapper.find('.pokemon-tile__sprite').trigger('error')
    expect(wrapper.find('.pokemon-tile__placeholder').exists()).toBe(true)
    expect(wrapper.find('.pokemon-tile__placeholder').classes()).not.toContain('is-error')

    await wrapper.find('.pokemon-tile__sprite').trigger('error')
    expect(wrapper.find('.pokemon-tile__placeholder').classes()).toContain('is-error')

    await wrapper.find('.pokemon-tile__sprite').trigger('load')
    expect(wrapper.find('.pokemon-tile__placeholder').exists()).toBe(false)
    expect(wrapper.find('.pokemon-tile__sprite').classes()).not.toContain('is-loading')
  })

  it('opens inspect on a 450ms long-press without toggling caught, and on the I key', async () => {
    vi.useFakeTimers()
    const caughtStore = useCaughtPokemonStore()
    const inspectStore = usePokemonInspectStore()
    const wrapper = mount(PokemonCard, {
      props: { singlePokemonData: pikachu, layoutType: 'default', pokedexName: 'paldea', dexGroup: 'sv' }
    })
    const tile = wrapper.find('.pokemon-tile')

    pointer(tile.element, 'pointerdown', 10, 10)
    await wrapper.vm.$nextTick()
    expect(tile.classes()).toContain('is-holding')
    // The hold ring fills over exactly the hold time
    const ring = wrapper.find('.pokemon-tile__hold-ring')
    expect(ring.exists()).toBe(true)
    expect(ring.attributes('style')).toContain('--hold-ms: 450ms')
    vi.advanceTimersByTime(449)
    expect(inspectStore.isOpen).toBe(false)
    vi.advanceTimersByTime(1)
    expect(inspectStore.target?.entry.id).toBe(25)
    expect(inspectStore.target?.dexGroup).toBe('sv')

    await tile.trigger('pointerup')
    await tile.trigger('click')
    expect(caughtStore.isCaught('sv', 25)).toBe(false)

    inspectStore.close()
    await tile.trigger('keydown', { key: 'i' })
    expect(inspectStore.isOpen).toBe(true)
  })

  it('cancels the long-press when the pointer moves (a box swipe), so a later tap still catches', async () => {
    vi.useFakeTimers()
    const caughtStore = useCaughtPokemonStore()
    const inspectStore = usePokemonInspectStore()
    const wrapper = mount(PokemonCard, {
      props: { singlePokemonData: pikachu, layoutType: 'default', pokedexName: 'national', dexGroup: 'national' }
    })
    const tile = wrapper.find('.pokemon-tile')

    pointer(tile.element, 'pointerdown', 10, 10)
    pointer(tile.element, 'pointermove', 10, 22)
    vi.advanceTimersByTime(600)
    await wrapper.vm.$nextTick()
    expect(inspectStore.isOpen).toBe(false)
    expect(tile.classes()).not.toContain('is-holding')
    expect(wrapper.find('.pokemon-tile__hold-ring').exists()).toBe(false)

    await tile.trigger('click')
    await flushPromises()
    expect(caughtStore.isCaught('national', 25)).toBe(true)
  })

  it('switches between shiny and normal sprite URLs and resets artwork fallback when showShinySprites changes', async () => {
    const prefsStore = useUserPreferencesStore()
    const wrapper = mount(PokemonCard, {
      props: { singlePokemonData: pikachu, layoutType: 'default', pokedexName: 'national', dexGroup: 'national' }
    })

    const sprite = wrapper.find('.pokemon-tile__sprite')
    expect(sprite.attributes('src')).toContain('/shiny/25.png')

    // Trigger fallback to shiny official artwork
    await sprite.trigger('error')
    expect(sprite.attributes('src')).toContain('/other/official-artwork/shiny/25.png')

    // Switching to normal sprites resets fallback back to the active spriteStyle (default)
    prefsStore.setShowShinySprites(false)
    await flushPromises()
    expect(sprite.attributes('src')).toMatch(/\/pokemon\/25\.png$/)

    prefsStore.setShowShinySprites(true)
    await flushPromises()
    expect(sprite.attributes('src')).toContain('/shiny/25.png')
  })
})
