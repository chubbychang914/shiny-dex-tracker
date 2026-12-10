import { describe, it, expect, beforeEach } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useDexBoxStore } from '@/stores/dexBox'
import type { PokemonEntry } from '@/types'

const samplePokemon: PokemonEntry = {
  id: 25,
  speciesId: 25,
  slug: 'pikachu',
  displayName: 'Pikachu',
  types: ['electric'],
  originRegion: 'kanto',
  isRegionalVariant: false,
  dexMap: { national: 25 }
}

describe('useDexBoxStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('tracks active box index per dex and clamps within bounds', () => {
    const store = useDexBoxStore()
    expect(store.getBoxIndex('national')).toBe(0)

    store.setBoxIndex('national', 4, 10)
    expect(store.getBoxIndex('national')).toBe(4)

    store.setBoxIndex('national', 25, 10)
    expect(store.getBoxIndex('national')).toBe(9)

    store.setBoxIndex('national', -3, 10)
    expect(store.getBoxIndex('national')).toBe(0)

    store.setBoxIndex('paldea', 2, 5)
    expect(store.getBoxIndex('paldea')).toBe(2)
    expect(store.getBoxIndex('national')).toBe(0)
  })

  it('stores jump drawer context and inspect target cleanly', () => {
    const store = useDexBoxStore()
    store.setJumpContext('paldea', [
      { index: 0, label: 'Box 1', rangeText: '#0001–#0016', caught: 2, total: 16, isComplete: false }
    ])
    expect(store.jumpDexName).toBe('paldea')
    expect(store.jumpBoxes).toHaveLength(1)

    store.openInspect({ pokemon: samplePokemon, pokedexName: 'national', dexGroup: 'national' })
    expect(store.inspectTarget?.pokemon.id).toBe(25)

    store.closeInspect()
    expect(store.inspectTarget).toBeNull()
  })

  it('stores pendingJump and increments jumpRequestId without prematurely changing activeBoxByDex', () => {
    const store = useDexBoxStore()
    expect(store.jumpRequestId).toBe(0)
    expect(store.pendingJump).toBeNull()

    store.requestBoxJump('paldea', 3, 5)
    expect(store.getBoxIndex('paldea')).toBe(0)
    expect(store.pendingJump).toEqual({ dexName: 'paldea', index: 3 })
    expect(store.jumpRequestId).toBe(1)

    store.requestBoxJump('paldea', 99, 5)
    expect(store.pendingJump).toEqual({ dexName: 'paldea', index: 4 })
    expect(store.jumpRequestId).toBe(2)

    store.clearPendingJump()
    expect(store.pendingJump).toBeNull()
  })
})
