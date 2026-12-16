import { describe, it, expect, beforeEach } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { usePokeApiDataStore } from '@/stores/pokeApiData'
import { useUserPreferencesStore } from '@/stores/userPreferences/settings'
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
      dexMap: { national: 58, hisui: 150 }
    }

    store.hydrateCatalog([entry])
    expect(store.getPokemonListByDex('hisui').map((p) => p.displayName)).toEqual(['Hisuian Growlithe'])
  })

  it('places a regional form right after its species, sharing its dex number', () => {
    const store = usePokeApiDataStore()
    const entry = (overrides: Partial<PokemonEntry>): PokemonEntry => ({
      id: 37,
      speciesId: 37,
      slug: 'vulpix',
      displayName: 'Vulpix',
      types: ['fire'],
      originRegion: 'kanto',
      isRegionalVariant: false,
      dexMap: { national: 37, galar: 68 },
      ...overrides
    })
    const alolanVulpix = entry({
      id: 10103,
      slug: 'vulpix-alola',
      displayName: 'Alolan Vulpix',
      types: ['ice'],
      originRegion: 'alola',
      isRegionalVariant: true,
      dexMap: { national: 37, galar: 68 }
    })
    const ninetales = entry({
      id: 38,
      speciesId: 38,
      slug: 'ninetales',
      displayName: 'Ninetales',
      dexMap: { national: 38 }
    })

    store.hydrateCatalog([alolanVulpix, ninetales, entry({})])

    expect(store.pokeApiData.map((p) => p.id)).toEqual([37, 10103, 38])
    expect(store.getPokemonListByDex('galar').map((p) => p.displayName)).toEqual(['Vulpix', 'Alolan Vulpix'])
    expect(store.getPokemonListByDex('national')).toHaveLength(3)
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

  it('builds deterministic shiny and normal sprite URLs per SpriteType', () => {
    expect(getPokemonSpriteUrl(1025, 'artwork')).toContain('/other/official-artwork/shiny/1025.png')
    expect(getPokemonSpriteUrl(1025, 'home')).toContain('/other/home/shiny/1025.png')
    expect(getPokemonSpriteUrl(25, 'default')).toContain('/shiny/25.png')

    expect(getPokemonSpriteUrl(1025, 'artwork', false)).toMatch(/\/other\/official-artwork\/1025\.png$/)
    expect(getPokemonSpriteUrl(1025, 'home', false)).toMatch(/\/other\/home\/1025\.png$/)
    expect(getPokemonSpriteUrl(25, 'default', false)).toMatch(/\/pokemon\/25\.png$/)
  })

  it('indexes entries by ID and memoizes getCountedDexEntries across homeStrictDex toggles', () => {
    const store = usePokeApiDataStore()
    const prefs = useUserPreferencesStore()
    const entries: PokemonEntry[] = [
      {
        id: 25,
        speciesId: 25,
        slug: 'pikachu',
        displayName: 'Pikachu',
        types: ['electric'],
        originRegion: 'kanto',
        isRegionalVariant: false,
        dexMap: { national: 25, 'letsgo-kanto': 25 }
      },
      {
        id: 151,
        speciesId: 151,
        slug: 'mew',
        displayName: 'Mew',
        types: ['psychic'],
        originRegion: 'kanto',
        isRegionalVariant: false,
        dexMap: { national: 151, 'letsgo-kanto': 151 }
      }
    ]
    store.hydrateCatalog(entries)

    expect(store.getPokemonById(25)?.displayName).toBe('Pikachu')
    expect(store.getPokemonById(99999)).toBeUndefined()

    const firstNormal = store.getCountedDexEntries('letsgo-kanto')
    const secondNormal = store.getCountedDexEntries('letsgo-kanto')
    expect(firstNormal).toBe(secondNormal)
    expect(firstNormal.map((p) => p.id)).toEqual([25, 151])

    prefs.setHomeStrictDex(true)
    const firstStrict = store.getCountedDexEntries('letsgo-kanto')
    const secondStrict = store.getCountedDexEntries('letsgo-kanto')
    expect(firstStrict).toBe(secondStrict)
    expect(firstStrict.map((p) => p.id)).toEqual([25])
    expect(Object.isFrozen(firstStrict)).toBe(true)
  })
})
