import { describe, it, expect, beforeEach } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { usePokeApiDataStore } from '@/stores/pokeApiData'
import { formatLegacyPokemonName, getPokemonSpriteUrl } from '@/utils/helpers'
import type { PokemonEntry, StructuredPokemonData } from '@/types'

describe('usePokeApiDataStore & helpers', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('normalizes legacy StructuredPokemonData and builds pre-sorted dex buckets', () => {
    const store = usePokeApiDataStore()
    const legacy: StructuredPokemonData[] = [
      {
        id: 250,
        name: 'ho-oh',
        types: ['fire', 'flying'],
        generationIntroduced: 'johto',
        generation: 'generation-ii',
        isLegendary: true,
        isMythical: false,
        variants: [{ name: 'ho-oh', id: 250 }],
        dexMap: { national: 250 },
        isRegionVariant: false
      },
      {
        id: 386,
        name: 'deoxys-normal',
        types: ['psychic'],
        generationIntroduced: 'hoenn',
        generation: 'generation-iii',
        isLegendary: false,
        isMythical: true,
        variants: [
          { name: 'deoxys-normal', id: 386 },
          { name: 'deoxys-attack', id: 10001 }
        ],
        dexMap: { national: 386 },
        isRegionVariant: false
      }
    ]

    store.hydrateCatalog(legacy)

    expect(store.isLoaded).toBe(true)
    expect(store.pokeApiData.map((p) => p.displayName)).toEqual(['Ho-Oh', 'Deoxys'])
    expect(Object.isFrozen(store.pokeApiData)).toBe(true)
  })

  it('accepts Phase 1 pre-normalized PokemonEntry objects directly', () => {
    const store = usePokeApiDataStore()
    const entry: PokemonEntry = {
      id: 10229,
      speciesId: 58,
      slug: 'growlithe-hisui',
      displayName: 'Hisuian Growlithe',
      types: ['fire', 'rock'],
      originRegion: 'hisui',
      isRegionalVariant: true,
      spriteType: 'artwork',
      dexMap: { national: 58, hisui: 150 }
    }

    store.hydrateCatalog([entry])
    expect(store.getPokemonListByDex('hisui').map((p) => p.displayName)).toEqual(['Hisuian Growlithe'])
  })

  it('formats tricky legacy PokeAPI names accurately', () => {
    expect(formatLegacyPokemonName({ name: 'mr-mime', variants: [], isRegionVariant: false })).toBe('Mr. Mime')
    expect(formatLegacyPokemonName({ name: 'type-null', variants: [], isRegionVariant: false })).toBe('Type: Null')
    expect(formatLegacyPokemonName({ name: 'porygon-z', variants: [], isRegionVariant: false })).toBe('Porygon-Z')
    expect(
      formatLegacyPokemonName({
        name: 'iron-valiant',
        variants: [{ name: 'iron-valiant', id: 1006 }],
        isRegionVariant: false
      })
    ).toBe('Iron Valiant')
  })

  it('builds deterministic shiny sprite URLs per SpriteType', () => {
    expect(getPokemonSpriteUrl(25, 'showdown')).toContain('/other/showdown/shiny/25.gif')
    expect(getPokemonSpriteUrl(1025, 'artwork')).toContain('/other/official-artwork/shiny/1025.png')
    expect(getPokemonSpriteUrl(1025, 'home')).toContain('/other/home/shiny/1025.png')
    expect(getPokemonSpriteUrl(25, 'default')).toContain('/shiny/25.png')
  })
})
