import { describe, it, expect } from 'vitest'
import {
  buildCatalog,
  buildFormEntry,
  buildSpeciesEntry,
  dropReplacedSpecies,
  getRegionBySpeciesId,
  isCollectibleRegionalForm,
  normalizeEnglishName,
  resolveFormDexes,
  sortCatalog,
  validateCatalog
} from '../buildCatalog.js'

const speciesRow = (id, name, englishName, types, dexNumbers = []) => ({
  id,
  name,
  pokemonspeciesnames: [{ name: englishName }],
  pokemondexnumbers: dexNumbers.map(([dex, number]) => ({ pokedex_number: number, pokedex: { name: dex } })),
  pokemons: [{ pokemontypes: types.map((t) => ({ type: { name: t } })) }]
})

const formRow = (id, name, speciesId, englishName, types, versionGroups) => ({
  id,
  name,
  pokemon_species_id: speciesId,
  pokemontypes: types.map((t) => ({ type: { name: t } })),
  pokemonforms: [{ pokemonformnames: englishName ? [{ pokemon_name: englishName }] : [] }],
  pokemonmoves_aggregate: { nodes: versionGroups.map((vg) => ({ versiongroup: { name: vg } })) }
})

const vulpix = speciesRow(
  37,
  'vulpix',
  'Vulpix',
  ['fire'],
  [
    ['letsgo-kanto', 37],
    ['original-sinnoh', 0],
    ['galar', 68],
    ['paldea', 46]
  ]
)

describe('buildCatalog: species entries', () => {
  it('builds a pre-normalized PokemonEntry with only tracked dexes', () => {
    const row = speciesRow(
      83,
      'farfetchd',
      'Farfetch’d',
      ['normal', 'flying'],
      [
        ['galar', 107],
        ['kanto', 83]
      ]
    )
    expect(buildSpeciesEntry(row)).toEqual({
      id: 83,
      speciesId: 83,
      slug: 'farfetchd',
      displayName: "Farfetch'd",
      types: ['normal', 'flying'],
      originRegion: 'kanto',
      isRegionalVariant: false,
      dexMap: { national: 83, galar: 107 }
    })
  })

  it('maps National Dex numbers to origin regions, with 899–905 as Hisui', () => {
    expect(getRegionBySpeciesId(151)).toBe('kanto')
    expect(getRegionBySpeciesId(898)).toBe('galar')
    expect(getRegionBySpeciesId(899)).toBe('hisui')
    expect(getRegionBySpeciesId(906)).toBe('paldea')
  })

  it('normalizes typographic apostrophes', () => {
    expect(normalizeEnglishName('Sirfetch’d')).toBe("Sirfetch'd")
  })
})

describe('buildCatalog: regional forms', () => {
  it('excludes totem, cap and battle-only forms', () => {
    expect(isCollectibleRegionalForm('vulpix-alola')).toBe(true)
    expect(isCollectibleRegionalForm('tauros-paldea-aqua-breed')).toBe(true)
    expect(isCollectibleRegionalForm('raticate-totem-alola')).toBe(false)
    expect(isCollectibleRegionalForm('pikachu-alola-cap')).toBe(false)
    expect(isCollectibleRegionalForm('darmanitan-galar-zen')).toBe(false)
    expect(isCollectibleRegionalForm('deoxys-attack')).toBe(false)
  })

  it('places a form where its species is AND it has learnset data', () => {
    const dexMap = { national: 37, 'letsgo-kanto': 37, galar: 68, paldea: 46 }
    expect(resolveFormDexes('vulpix-alola', dexMap, ['sword-shield', 'lets-go-pikachu-lets-go-eevee'], {})).toEqual([
      'letsgo-kanto',
      'galar'
    ])
  })

  it('applies the hard region rules (BDSP none, LGPE Alolan only, PLA Hisuian only)', () => {
    const dexMap = { national: 58, 'letsgo-kanto': 58, 'original-sinnoh': 1, hisui: 150 }
    const groups = ['lets-go-pikachu-lets-go-eevee', 'brilliant-diamond-shining-pearl', 'legends-arceus']
    expect(resolveFormDexes('growlithe-hisui', dexMap, groups, {})).toEqual(['hisui'])
    expect(resolveFormDexes('growlithe-alola', dexMap, groups, {})).toEqual(['letsgo-kanto'])
  })

  it('applies FORM_DEX_OVERRIDES and rejects adds outside the species dexes', () => {
    const dexMap = { national: 37, galar: 68, paldea: 46 }
    const overrides = { 'vulpix-alola': { add: ['paldea'], remove: ['galar'] } }
    expect(resolveFormDexes('vulpix-alola', dexMap, ['sword-shield'], overrides)).toEqual(['paldea'])
    expect(() => resolveFormDexes('vulpix-alola', dexMap, [], { 'vulpix-alola': { add: ['hisui'] } })).toThrow(
      /not in that dex/
    )
  })

  it('builds a form entry with the species dex numbers, its own region and English name', () => {
    const species = buildSpeciesEntry(vulpix)
    const form = buildFormEntry(
      formRow(10103, 'vulpix-alola', 37, 'Alolan Vulpix', ['ice'], ['sword-shield', 'sun-moon']),
      species,
      {}
    )
    expect(form).toEqual({
      id: 10103,
      speciesId: 37,
      slug: 'vulpix-alola',
      displayName: 'Alolan Vulpix',
      types: ['ice'],
      originRegion: 'alola',
      isRegionalVariant: true,
      dexMap: { national: 37, galar: 68 }
    })
  })

  it('uses NAME_OVERRIDES for Galarian Darmanitan', () => {
    const species = buildSpeciesEntry(speciesRow(555, 'darmanitan', 'Darmanitan', ['fire'], [['galar', 219]]))
    const form = buildFormEntry(
      formRow(10177, 'darmanitan-galar-standard', 555, 'Standard Galarian Darmanitan', ['ice'], ['sword-shield']),
      species,
      {}
    )
    expect(form.displayName).toBe('Galarian Darmanitan')
  })
})

describe('buildCatalog: catalog and validation', () => {
  it('sorts forms right after their species and drops excluded forms', () => {
    const { catalog } = buildCatalog(
      [speciesRow(38, 'ninetales', 'Ninetales', ['fire']), vulpix],
      [
        formRow(10104, 'ninetales-alola', 38, 'Alolan Ninetales', ['ice', 'fairy'], []),
        formRow(10103, 'vulpix-alola', 37, 'Alolan Vulpix', ['ice'], []),
        formRow(10093, 'raticate-totem-alola', 20, 'Raticate', ['dark'], [])
      ],
      { overrides: {} }
    )
    expect(catalog.map((e) => e.id)).toEqual([37, 10103, 38, 10104])
  })

  it('drops a species from a dex where only its regional form exists', () => {
    const growlithe = speciesRow(
      58,
      'growlithe',
      'Growlithe',
      ['fire'],
      [
        ['hisui', 150],
        ['paldea', 37]
      ]
    )
    const { catalog, dropped } = buildCatalog(
      [growlithe],
      [
        formRow(
          10229,
          'growlithe-hisui',
          58,
          'Hisuian Growlithe',
          ['fire', 'rock'],
          ['legends-arceus', 'scarlet-violet']
        )
      ],
      { overrides: {}, speciesVersionGroups: new Map([[58, ['scarlet-violet', 'sword-shield']]]) }
    )
    expect(catalog[0].dexMap).toEqual({ national: 58, paldea: 37 })
    expect(catalog[1].dexMap).toEqual({ national: 58, hisui: 150, paldea: 37 })
    expect(dropped.hisui).toEqual(['Growlithe'])
    expect(dropped.paldea).toEqual([])
  })

  it('never drops a species without version-group data, and keeps species that exist alongside the form', () => {
    const sneasel = { id: 215, speciesId: 215, displayName: 'Sneasel', isRegionalVariant: false, dexMap: { hisui: 1 } }
    const hisuianSneasel = { ...sneasel, id: 10235, isRegionalVariant: true }
    expect(dropReplacedSpecies([sneasel, hisuianSneasel], new Map()).entries[0]).toBe(sneasel)
    expect(
      dropReplacedSpecies([sneasel, hisuianSneasel], new Map([[215, ['legends-arceus']]])).entries[0].dexMap
    ).toEqual({ hisui: 1 })
  })

  it('sortCatalog never mutates its input', () => {
    const input = [
      { speciesId: 2, isRegionalVariant: false, id: 2 },
      { speciesId: 1, isRegionalVariant: false, id: 1 }
    ]
    sortCatalog(input)
    expect(input[0].id).toBe(2)
  })

  it('reports wrong counts, duplicates and missing types', () => {
    const problems = validateCatalog([
      { id: 1, speciesId: 1, displayName: 'Bulbasaur', types: [], isRegionalVariant: false, dexMap: { national: 1 } },
      { id: 1, speciesId: 1, displayName: 'Bulbasaur', types: ['grass'], isRegionalVariant: false, dexMap: {} }
    ])
    expect(problems).toEqual(
      expect.arrayContaining([
        'Expected 1025 species, got 2',
        'Expected 57 forms, got 0',
        'Duplicate id 1',
        'Entry 1 (undefined) has no types',
        'Dex galar: expected 400 dex numbers, got 0'
      ])
    )
  })
})
