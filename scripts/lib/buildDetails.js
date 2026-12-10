// Pure builders for the detail files in public/data/: moves.json, evolutions.json and one
// details/<group>.json per game group. No I/O here, so it is unit-testable.
import { GAME_GROUPS, VERSION_LABELS } from './config.js'

const en = (names, fallback = '') => names?.[0]?.name ?? fallback

// ******************************
// POKÉDEX ENTRIES
// ******************************

/** Flavor text from the games carries hard line breaks, form feeds and soft hyphens. */
export const cleanFlavorText = (text) =>
  text
    .replace(/­\s*/g, '')
    .replace(/-\s*[\n\f]\s*/g, '-')
    .replace(/[\s\f]+/g, ' ')
    .trim()

/**
 * rows: [{ version, text }] for one Pokémon. Returns entries in the group's version order;
 * versions with identical text collapse into one entry labelled "Sword / Shield".
 */
export const buildEntries = (rows, versions) => {
  const textByVersion = new Map()
  for (const { version, text } of rows) {
    if (versions.includes(version) && !textByVersion.has(version)) textByVersion.set(version, cleanFlavorText(text))
  }

  const merged = []
  for (const version of versions) {
    const text = textByVersion.get(version)
    if (!text) continue
    const label = VERSION_LABELS[version] ?? version
    const same = merged.find((entry) => entry.text === text)
    if (same) same.version = `${same.version} / ${label}`
    else merged.push({ version: label, text })
  }
  return merged
}

// ******************************
// LEVEL-UP MOVES
// ******************************

/**
 * rows: [{ pokemon_id, level, move_id, order, versiongroup: { name } }] (level-up only).
 * Returns Map<pokemonId, [[level, moveId], …]>. A group's version groups are base game first, then DLC;
 * each Pokémon uses the first version group that has rows for it, so DLC never duplicates base-game moves.
 */
export const buildLearnsets = (rows, versionGroups) => {
  const byPokemon = new Map()
  for (const row of rows) {
    const vgIndex = versionGroups.indexOf(row.versiongroup.name)
    if (vgIndex === -1) continue
    let perGroup = byPokemon.get(row.pokemon_id)
    if (!perGroup) byPokemon.set(row.pokemon_id, (perGroup = new Map()))
    if (!perGroup.has(vgIndex)) perGroup.set(vgIndex, [])
    perGroup.get(vgIndex).push(row)
  }

  const learnsets = new Map()
  for (const [pokemonId, perGroup] of byPokemon) {
    const firstGroup = Math.min(...perGroup.keys())
    const seen = new Set()
    const moves = perGroup
      .get(firstGroup)
      .sort((a, b) => a.level - b.level || (a.order ?? 0) - (b.order ?? 0) || a.move_id - b.move_id)
      .filter((row) => {
        const key = `${row.level}:${row.move_id}`
        if (seen.has(key)) return false
        seen.add(key)
        return true
      })
      .map((row) => [row.level, row.move_id])
    learnsets.set(pokemonId, moves)
  }
  return learnsets
}

/** moveRows: [{ id, name, type: { name }, movenames: [{ name }] }]; keeps only referenced moves. */
export const buildMoveIndex = (moveRows, referencedIds) => {
  const index = {}
  for (const row of [...moveRows].sort((a, b) => a.id - b.id)) {
    if (!referencedIds.has(row.id)) continue
    index[row.id] = { name: en(row.movenames, row.name), type: row.type?.name ?? 'unknown' }
  }
  return index
}

/**
 * One details file per game group: every catalog entry in the group's dexes gets its level-up moves
 * and Pokédex entries. Forms use their own learnset; entries come from the form when PokeAPI has
 * form-specific text, else from the species.
 */
export const buildGameDetails = (group, catalog, learnsets, speciesTexts, formTexts) => {
  const { dexes, versions } = GAME_GROUPS[group]
  const details = {}
  const warnings = []

  for (const entry of catalog) {
    if (!dexes.some((dex) => entry.dexMap[dex] !== undefined)) continue
    const moves = learnsets.get(entry.id) ?? []
    const formEntries = entry.isRegionalVariant ? buildEntries(formTexts.get(entry.id) ?? [], versions) : []
    const entries = formEntries.length ? formEntries : buildEntries(speciesTexts.get(entry.speciesId) ?? [], versions)
    if (!moves.length) warnings.push(`${group}: no level-up moves for ${entry.displayName} (${entry.id})`)
    if (!entries.length) warnings.push(`${group}: no Pokédex entry for ${entry.displayName} (${entry.id})`)
    details[entry.id] = { moves, entries }
  }
  return { details, warnings }
}

// ******************************
// EVOLUTIONS
// ******************************

const TIME_OF_DAY = { day: 'during the day', night: 'at night', dusk: 'at dusk', 'full-moon': 'during a full moon' }
const GENDER = { 1: 'female', 2: 'male' }
const RELATIVE_STATS = { 1: 'Attack > Defense', 0: 'Attack = Defense', '-1': 'Attack < Defense' }

/**
 * Plain-English, sentence-case condition for one pokemonevolution row (names already resolved to English
 * through the nested *names relations in the query).
 */
export const describeEvolution = (row) => {
  const item = en(row.item?.itemnames)
  const heldItem = en(row.helditem?.itemnames)
  const move = en(row.move?.movenames)
  const usedMove = en(row.usedmove?.movenames)
  const qualifiers = []

  if (row.min_happiness) qualifiers.push('high friendship')
  if (row.min_affection) qualifiers.push('high affection')
  if (row.min_beauty) qualifiers.push('high beauty')
  if (move) qualifiers.push(`knowing ${move}`)
  if (row.type) qualifiers.push(`knowing a ${en(row.type.typenames, row.type.name)}-type move`)
  if (heldItem && row.evolutiontrigger?.name !== 'trade' && row.evolutiontrigger?.name !== 'spin') {
    qualifiers.push(`holding ${heldItem}`)
  }
  if (TIME_OF_DAY[row.time_of_day]) qualifiers.push(TIME_OF_DAY[row.time_of_day])
  if (row.location) qualifiers.push(`at ${en(row.location.locationnames, row.location.name)}`)
  if (row.near_special_rock) qualifiers.push('near a special rock')
  if (row.needs_overworld_rain) qualifiers.push('while it is raining')
  if (row.turn_upside_down) qualifiers.push('with the console upside down')
  if (row.party) qualifiers.push(`with ${en(row.party.pokemonspeciesnames, row.party.name)} in the party`)
  if (row.partytype) qualifiers.push(`with a ${en(row.partytype.typenames, row.partytype.name)}-type in the party`)
  if (row.relative_physical_stats !== null && row.relative_physical_stats !== undefined) {
    qualifiers.push(RELATIVE_STATS[row.relative_physical_stats])
  }
  if (row.min_steps) qualifiers.push(`after walking ${row.min_steps.toLocaleString('en-US')} steps together`)
  if (row.needs_multiplayer) qualifiers.push('in a Union Circle')
  if (GENDER[row.gender_id]) qualifiers.push(`(${GENDER[row.gender_id]})`)

  const withQualifiers = (base) => [base, ...qualifiers].filter(Boolean).join(', ').replace(/, \(/g, ' (')
  const trigger = row.evolutiontrigger?.name

  switch (trigger) {
    case 'level-up':
      return withQualifiers(row.min_level ? `Level ${row.min_level}` : 'Level up')
    case 'use-item':
      return withQualifiers(item || 'Use an item')
    case 'trade': {
      const holding = heldItem ? ` holding ${heldItem}` : ''
      const forSpecies = row.trade ? ` for ${en(row.trade.pokemonspeciesnames, row.trade.name)}` : ''
      return withQualifiers(`Trade${holding}${forSpecies}`)
    }
    case 'shed':
      return 'Level 20 with an empty party slot and a spare Poké Ball'
    case 'spin':
      return 'Spin around while holding a Sweet'
    case 'tower-of-darkness':
      return 'Train in the Tower of Darkness'
    case 'tower-of-waters':
      return 'Train in the Tower of Waters'
    case 'three-critical-hits':
      return 'Land 3 critical hits in one battle'
    case 'take-damage':
      return `Take ${row.min_damage_taken ?? 49}+ damage, then walk under the stone arch`
    case 'recoil-damage':
      return withQualifiers(`Take ${row.min_damage_taken ?? 294}+ recoil damage`)
    case 'agile-style-move':
      return `Use ${usedMove} in agile style ${row.min_move_count ?? 20} times`
    case 'strong-style-move':
      return `Use ${usedMove} in strong style ${row.min_move_count ?? 20} times`
    case 'use-move':
      return withQualifiers(`Use ${usedMove} ${row.min_move_count ?? 20} times`)
    case 'in-battle-level-up':
      return withQualifiers(row.min_level ? `Level ${row.min_level} in battle` : 'Level up in battle')
    case 'three-defeated-bisharp':
      return 'Defeat 3 Bisharp that lead Pawniard, then level up'
    case 'gimmighoul-coins':
      return 'Collect 999 Gimmighoul Coins, then level up'
    case 'meltan-candies':
      return 'Feed it 400 Meltan Candy in Pokémon GO'
    default:
      return withQualifiers(trigger ? trigger.replace(/-/g, ' ') : 'Special condition')
  }
}

/**
 * Resolve one side of an evolution to a catalog Pokémon id. A form that is a catalog entry (a regional
 * form) is its own node; any other form collapses to its species' default entry and is described by name.
 */
const resolveNode = (form, speciesId, catalogIds) => {
  if (form && catalogIds.has(form.pokemon_id)) return { id: form.pokemon_id, formLabel: null }
  const formLabel = form && !form.is_default ? en(form.pokemonformnames) : null
  return { id: speciesId, formLabel: formLabel || null }
}

/**
 * rows: every pokemonevolution row. Returns { chains, byPokemon } where chains are keyed by their root
 * Pokémon id and each node is { id, steps: [{ to: node, condition }] }.
 * When an edge has several rows (one per game), the rows PokeAPI marks as default win; otherwise the
 * newest game's rows. Distinct descriptions are joined with " or ".
 */
export const buildEvolutions = (rows, catalog) => {
  const catalogIds = new Set(catalog.map((e) => e.id))
  const edges = new Map()

  for (const row of rows) {
    const fromSpecies = row.pokemonspecy.evolves_from_species_id
    if (!fromSpecies) continue
    const from = resolveNode(row.required_pokemon_form, fromSpecies, catalogIds)
    const to = resolveNode(row.evolved_pokemon_form, row.evolved_species_id, catalogIds)
    if (!catalogIds.has(from.id) || !catalogIds.has(to.id)) continue

    let condition = describeEvolution(row)
    if (from.formLabel) condition = `${from.formLabel}: ${condition}`
    if (to.formLabel) condition = `${condition} (${to.formLabel})`

    const key = `${from.id}>${to.id}`
    if (!edges.has(key)) edges.set(key, { from: from.id, to: to.id, rows: [] })
    edges.get(key).rows.push({ condition, isDefault: Boolean(row.is_default), vg: row.versiongroup?.id ?? 0 })
  }

  const children = new Map()
  const parents = new Map()
  const problems = []
  for (const edge of edges.values()) {
    const defaults = edge.rows.filter((r) => r.isDefault)
    const latestVg = Math.max(...edge.rows.map((r) => r.vg))
    const chosen = defaults.length ? defaults : edge.rows.filter((r) => r.vg === latestVg)
    const condition = [...new Set(chosen.map((r) => r.condition))].join(' or ')

    if (!children.has(edge.from)) children.set(edge.from, [])
    children.get(edge.from).push({ to: edge.to, condition })
    if (parents.has(edge.to)) problems.push(`Pokémon ${edge.to} has more than one pre-evolution`)
    parents.set(edge.to, edge.from)
  }

  const buildNode = (id, path = new Set()) => {
    if (path.has(id)) throw new Error(`Evolution cycle at Pokémon ${id}`)
    const nextPath = new Set(path).add(id)
    const steps = (children.get(id) ?? [])
      .sort((a, b) => a.to - b.to)
      .map((step) => ({ to: buildNode(step.to, nextPath), condition: step.condition }))
    return { id, steps }
  }

  const chains = {}
  const byPokemon = {}
  const roots = [...children.keys()].filter((id) => !parents.has(id)).sort((a, b) => a - b)
  for (const root of roots) {
    const chain = buildNode(root)
    chains[root] = chain
    const visit = (node) => {
      byPokemon[node.id] = root
      node.steps.forEach((step) => visit(step.to))
    }
    visit(chain)
  }

  return { chains, byPokemon, problems }
}
