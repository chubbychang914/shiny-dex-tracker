import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  clearInspectDataCache,
  getDexEntries,
  getEvolutionStages,
  getInspectGroups,
  getLevelUpMoves,
  loadMoves,
  type EvolutionData,
  type GroupDetails,
  type MoveData
} from '@/utils/inspectData'
import type { PokemonEntry } from '@/types'

const evolutions: EvolutionData = {
  chains: {
    '172': {
      id: 172,
      steps: [
        {
          condition: 'Level up, high friendship',
          to: {
            id: 25,
            steps: [
              { condition: 'Thunder Stone', to: { id: 26, steps: [] } },
              { condition: 'Thunder Stone', to: { id: 10100, steps: [] } }
            ]
          }
        }
      ]
    }
  },
  byPokemon: { '172': 172, '25': 172, '26': 172, '10100': 172 }
}

const moves: MoveData = {
  '84': { name: 'Thunder Shock', type: 'electric' },
  '86': { name: 'Thunder Wave', type: 'electric' },
  '85': { name: 'Thunderbolt', type: 'electric' }
}

const details: GroupDetails = {
  '25': {
    moves: [
      [36, 85],
      [0, 84],
      [4, 86]
    ],
    entries: [{ version: 'Scarlet', text: 'It stores electricity in its cheeks.' }]
  }
}

const entry = (dexMap: Record<string, number>): PokemonEntry => ({
  id: 25,
  speciesId: 25,
  slug: 'pikachu',
  displayName: 'Pikachu',
  types: ['electric'],
  originRegion: 'kanto',
  isRegionalVariant: false,
  dexMap
})

describe('inspectData', () => {
  afterEach(() => {
    clearInspectDataCache()
    vi.unstubAllGlobals()
  })

  it('flattens an evolution family with branches, base form first', () => {
    expect(getEvolutionStages(evolutions, 26)).toEqual([
      { id: 172, depth: 0, condition: null },
      { id: 25, depth: 1, condition: 'Level up, high friendship' },
      { id: 26, depth: 2, condition: 'Thunder Stone' },
      { id: 10100, depth: 2, condition: 'Thunder Stone' }
    ])
  })

  it('returns just the Pokémon when it has no evolution family', () => {
    expect(getEvolutionStages(evolutions, 132)).toEqual([{ id: 132, depth: 0, condition: null }])
  })

  it('lists level-up moves in learn order with evolution moves first', () => {
    expect(getLevelUpMoves(details, moves, 25)).toEqual([
      { level: 0, label: 'Evolve', name: 'Thunder Shock', type: 'electric' },
      { level: 4, label: 'Lv. 4', name: 'Thunder Wave', type: 'electric' },
      { level: 36, label: 'Lv. 36', name: 'Thunderbolt', type: 'electric' }
    ])
    expect(getLevelUpMoves(details, moves, 1)).toEqual([])
  })

  it('reads Pokédex entries and is empty when the game has no data', () => {
    expect(getDexEntries(details, 25)).toHaveLength(1)
    expect(getDexEntries(details, 1)).toEqual([])
  })

  it('lists the game groups whose dexes include the Pokémon, newest first', () => {
    expect(getInspectGroups(entry({ national: 25, 'letsgo-kanto': 25, paldea: 74, galar: 194 }))).toEqual([
      'sv',
      'swsh',
      'lgpe'
    ])
    expect(getInspectGroups(entry({ national: 25 }))).toEqual([])
  })

  it('fetches each file once and retries after a failure', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 503 })
      .mockResolvedValue({ ok: true, json: () => Promise.resolve(moves) })
    vi.stubGlobal('fetch', fetchMock)

    await expect(loadMoves()).rejects.toThrow('503')
    await expect(loadMoves()).resolves.toEqual(moves)
    await loadMoves()
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(fetchMock.mock.calls[1]![0]).toBe('/data/moves.json')
  })
})
