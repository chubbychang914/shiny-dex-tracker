import { describe, it, expect } from 'vitest'
import {
  buildEntries,
  buildEvolutions,
  buildGameDetails,
  buildLearnsets,
  buildMoveIndex,
  cleanFlavorText,
  describeEvolution
} from '../buildDetails.js'

const names = (name) => [{ name }]

describe('buildDetails: Pokédex entries', () => {
  it('cleans line breaks, form feeds and soft hyphens', () => {
    expect(cleanFlavorText('It has six\ngorgeous tails.\fWhen it grows, sev­\neral tails sprout.')).toBe(
      'It has six gorgeous tails. When it grows, several tails sprout.'
    )
  })

  it('keeps both versions of a pair, labelled, in version order', () => {
    const entries = buildEntries(
      [
        { version: 'shield', text: 'Shield text.' },
        { version: 'sword', text: 'Sword text.' },
        { version: 'x', text: 'Other game.' }
      ],
      ['sword', 'shield']
    )
    expect(entries).toEqual([
      { version: 'Sword', text: 'Sword text.' },
      { version: 'Shield', text: 'Shield text.' }
    ])
  })

  it('collapses identical texts into one entry labelled with both versions', () => {
    const entries = buildEntries(
      [
        { version: 'scarlet', text: 'Same\ntext.' },
        { version: 'violet', text: 'Same text.' }
      ],
      ['scarlet', 'violet']
    )
    expect(entries).toEqual([{ version: 'Scarlet / Violet', text: 'Same text.' }])
  })
})

describe('buildDetails: level-up moves', () => {
  const row = (pokemonId, level, moveId, vg, order = null) => ({
    pokemon_id: pokemonId,
    level,
    move_id: moveId,
    order,
    versiongroup: { name: vg }
  })

  it('sorts by level, dedupes, and prefers the base game over DLC rows', () => {
    const learnsets = buildLearnsets(
      [
        row(4, 12, 225, 'scarlet-violet'),
        row(4, 1, 45, 'scarlet-violet', 2),
        row(4, 1, 10, 'scarlet-violet', 1),
        row(4, 1, 10, 'scarlet-violet', 1),
        row(4, 99, 999, 'the-teal-mask'),
        row(1011, 1, 1, 'the-teal-mask'),
        row(4, 5, 5, 'sword-shield')
      ],
      ['scarlet-violet', 'the-teal-mask', 'the-indigo-disk']
    )
    expect(learnsets.get(4)).toEqual([
      [1, 10],
      [1, 45],
      [12, 225]
    ])
    expect(learnsets.get(1011)).toEqual([[1, 1]])
  })

  it('indexes only referenced moves with English names and types', () => {
    const index = buildMoveIndex(
      [
        { id: 225, name: 'dragon-breath', type: { name: 'dragon' }, movenames: names('Dragon Breath') },
        { id: 1, name: 'pound', type: { name: 'normal' }, movenames: names('Pound') }
      ],
      new Set([225])
    )
    expect(index).toEqual({ 225: { name: 'Dragon Breath', type: 'dragon' } })
  })

  it('builds a game file for catalog entries in the group, with species entries copied to forms', () => {
    const catalog = [
      { id: 37, speciesId: 37, displayName: 'Vulpix', isRegionalVariant: false, dexMap: { national: 37, galar: 68 } },
      {
        id: 10103,
        speciesId: 37,
        displayName: 'Alolan Vulpix',
        isRegionalVariant: true,
        dexMap: { national: 37, galar: 68 }
      },
      { id: 1, speciesId: 1, displayName: 'Bulbasaur', isRegionalVariant: false, dexMap: { national: 1 } }
    ]
    const learnsets = new Map([
      [37, [[1, 52]]],
      [10103, [[1, 181]]]
    ])
    const speciesTexts = new Map([[37, [{ version: 'sword', text: 'Six tails.' }]]])
    const { details, warnings } = buildGameDetails('swsh', catalog, learnsets, speciesTexts, new Map())
    expect(Object.keys(details)).toEqual(['37', '10103'])
    expect(details[10103]).toEqual({ moves: [[1, 181]], entries: [{ version: 'Sword', text: 'Six tails.' }] })
    expect(warnings).toEqual([])
  })

  it('warns about catalog entries with no moves or entries', () => {
    const catalog = [
      { id: 58, speciesId: 58, displayName: 'Growlithe', isRegionalVariant: false, dexMap: { hisui: 1 } }
    ]
    const { warnings } = buildGameDetails('pla', catalog, new Map(), new Map(), new Map())
    expect(warnings).toEqual(['pla: no level-up moves for Growlithe (58)', 'pla: no Pokédex entry for Growlithe (58)'])
  })
})

describe('buildDetails: describeEvolution', () => {
  const evo = (trigger, extra = {}) => ({ evolutiontrigger: { name: trigger }, time_of_day: '', ...extra })

  it('describes level, item, friendship + time and trade conditions', () => {
    expect(describeEvolution(evo('level-up', { min_level: 16 }))).toBe('Level 16')
    expect(describeEvolution(evo('use-item', { item: { itemnames: names('Ice Stone') } }))).toBe('Ice Stone')
    expect(describeEvolution(evo('level-up', { min_happiness: 160, time_of_day: 'day' }))).toBe(
      'Level up, high friendship, during the day'
    )
    expect(describeEvolution(evo('trade', { helditem: { itemnames: names('King’s Rock') } }))).toBe(
      'Trade holding King’s Rock'
    )
    expect(describeEvolution(evo('trade', { trade: { name: 'shelmet', pokemonspeciesnames: names('Shelmet') } }))).toBe(
      'Trade for Shelmet'
    )
  })

  it('describes held items, known moves, gender and special triggers', () => {
    expect(
      describeEvolution(evo('level-up', { helditem: { itemnames: names('Razor Claw') }, time_of_day: 'day' }))
    ).toBe('Level up, holding Razor Claw, during the day')
    expect(describeEvolution(evo('level-up', { move: { movenames: names('Mimic') } }))).toBe('Level up, knowing Mimic')
    expect(describeEvolution(evo('level-up', { min_level: 20, gender_id: 1 }))).toBe('Level 20 (female)')
    expect(
      describeEvolution(evo('use-move', { usedmove: { movenames: names('Rage Fist') }, min_move_count: 20 }))
    ).toBe('Use Rage Fist 20 times')
    expect(describeEvolution(evo('three-critical-hits'))).toBe('Land 3 critical hits in one battle')
  })
})

describe('buildDetails: buildEvolutions', () => {
  const catalog = [4, 5, 6, 25, 26, 172, 37, 38, 10100, 10103, 10104, 744, 745].map((id) => ({ id }))
  const row = (fromSpecies, toSpecies, extra = {}) => ({
    is_default: true,
    evolved_species_id: toSpecies,
    pokemonspecy: { evolves_from_species_id: fromSpecies },
    evolutiontrigger: { name: 'level-up' },
    time_of_day: '',
    versiongroup: { id: 1 },
    evolved_pokemon_form: null,
    required_pokemon_form: null,
    ...extra
  })
  const form = (name, pokemonId, isDefault = false, label = null) => ({
    name,
    pokemon_id: pokemonId,
    is_default: isDefault,
    pokemonformnames: label ? names(label) : []
  })

  it('builds a linear chain keyed by its root', () => {
    const { chains, byPokemon } = buildEvolutions([row(4, 5, { min_level: 16 }), row(5, 6, { min_level: 36 })], catalog)
    expect(byPokemon).toEqual({ 4: 4, 5: 4, 6: 4 })
    expect(chains[4]).toEqual({
      id: 4,
      steps: [{ condition: 'Level 16', to: { id: 5, steps: [{ condition: 'Level 36', to: { id: 6, steps: [] } }] } }]
    })
  })

  it('links regional forms through required/evolved forms', () => {
    const { chains, byPokemon } = buildEvolutions(
      [
        row(172, 25, { min_happiness: 160 }),
        row(25, 26, { evolutiontrigger: { name: 'use-item' }, item: { itemnames: names('Thunder Stone') } }),
        row(25, 26, {
          evolutiontrigger: { name: 'use-item' },
          item: { itemnames: names('Thunder Stone') },
          evolved_pokemon_form: form('raichu-alola', 10100)
        }),
        row(37, 38, { evolutiontrigger: { name: 'use-item' }, item: { itemnames: names('Fire Stone') } }),
        row(37, 38, {
          evolutiontrigger: { name: 'use-item' },
          item: { itemnames: names('Ice Stone') },
          required_pokemon_form: form('vulpix-alola', 10103),
          evolved_pokemon_form: form('ninetales-alola', 10104)
        })
      ],
      catalog
    )
    expect(chains[172].steps[0].to.steps.map((s) => s.to.id)).toEqual([26, 10100])
    expect(byPokemon[10103]).toBe(10103)
    expect(chains[10103]).toEqual({
      id: 10103,
      steps: [{ condition: 'Ice Stone', to: { id: 10104, steps: [] } }]
    })
    expect(chains[37].steps.map((s) => s.to.id)).toEqual([38])
  })

  it('collapses non-catalog forms into their species and names the form', () => {
    const { chains } = buildEvolutions(
      [
        row(744, 745, { min_level: 25, time_of_day: 'day' }),
        row(744, 745, {
          min_level: 25,
          time_of_day: 'night',
          evolved_pokemon_form: form('lycanroc-midnight', 10126, false, 'Midnight Form')
        })
      ],
      catalog
    )
    expect(chains[744].steps).toEqual([
      {
        to: { id: 745, steps: [] },
        condition: 'Level 25, during the day or Level 25, at night (Midnight Form)'
      }
    ])
  })

  it('prefers default rows, else the newest game, and skips Pokémon outside the catalog', () => {
    const { chains } = buildEvolutions(
      [
        row(4, 5, { is_default: false, min_level: 10, versiongroup: { id: 1 } }),
        row(4, 5, { is_default: false, min_level: 16, versiongroup: { id: 9 } }),
        row(5, 9999, { min_level: 36 })
      ],
      catalog
    )
    expect(chains[4]).toEqual({ id: 4, steps: [{ condition: 'Level 16', to: { id: 5, steps: [] } }] })
  })

  it('reports a Pokémon with two pre-evolutions', () => {
    const { problems } = buildEvolutions([row(4, 6), row(5, 6)], catalog)
    expect(problems).toEqual(['Pokémon 6 has more than one pre-evolution'])
  })
})
