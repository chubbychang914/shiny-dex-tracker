import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import PokemonCard from '@/components/molecules/cards/PokemonCard.vue'
import { useCaughtPokemonStore } from '@/stores/caughtPokemon'
import { useUserPreferencesStore } from '@/stores/userPreferences/settings'
import { useConfirmDialogStore } from '@/stores/confirmDialog'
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

  it('emits inspect after holding for 450ms and cancels if pointer moves beyond threshold', async () => {
    vi.useFakeTimers()
    const caughtStore = useCaughtPokemonStore()
    const wrapper = mount(PokemonCard, {
      props: {
        singlePokemonData: pikachu,
        layoutType: 'default',
        pokedexName: 'national',
        dexGroup: 'national'
      }
    })

    const tile = wrapper.find('.pokemon-tile')

    // Moving > 10px cancels hold
    tile.element.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, clientX: 10, clientY: 10, button: 0 }))
    tile.element.dispatchEvent(new MouseEvent('pointermove', { bubbles: true, clientX: 30, clientY: 10 }))
    vi.advanceTimersByTime(500)
    expect(wrapper.emitted('inspect')).toBeUndefined()

    // Holding stationary for 450ms emits inspect and does not toggle caught on click
    tile.element.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, clientX: 10, clientY: 10, button: 0 }))
    vi.advanceTimersByTime(460)
    expect(wrapper.emitted('inspect')).toHaveLength(1)
    expect(wrapper.emitted('inspect')![0]![0]).toEqual(pikachu)

    await tile.trigger('click')
    expect(caughtStore.isCaught('national', 25)).toBe(false)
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
})
