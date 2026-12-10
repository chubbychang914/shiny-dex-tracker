// Pure builders for the catalog (public/raw-pokemon-data.json): one pre-normalized PokemonEntry
// per species plus one per collectible regional form. No I/O here, so it is unit-testable.
import {
  DEX_TO_GROUP,
  EXCLUDED_FORMS,
  EXPECTED_FORM_COUNT,
  EXPECTED_DEX_SIZE,
  FORM_DEX_OVERRIDES,
  GAME_DEXES,
  GAME_GROUPS,
  GROUP_ALLOWED_FORM_REGIONS,
  NAME_OVERRIDES,
  REGIONAL_FORM_PATTERN,
  TOTAL_SPECIES
} from './config.js'

/** Origin region by National Dex number (Gen VIII's 899–905 are Hisui, as in the original data). */
export const getRegionBySpeciesId = (id) => {
  if (id >= 1 && id <= 151) return 'kanto'
  if (id <= 251) return 'johto'
  if (id <= 386) return 'hoenn'
  if (id <= 493) return 'sinnoh'
  if (id <= 649) return 'unova'
  if (id <= 721) return 'kalos'
  if (id <= 809) return 'alola'
  if (id <= 898) return 'galar'
  if (id <= 905) return 'hisui'
  if (id <= 1025) return 'paldea'
  return 'unknown'
}

/** PokeAPI uses a typographic apostrophe (Farfetch’d); the app has always used a straight one. */
export const normalizeEnglishName = (name) => name.replace(/’/g, "'")

export const getFormRegion = (formName) => REGIONAL_FORM_PATTERN.exec(formName)?.[1] ?? null

export const isCollectibleRegionalForm = (formName) =>
  getFormRegion(formName) !== null && !EXCLUDED_FORMS.includes(formName)

const typesOf = (pokemonRow) => pokemonRow.pokemontypes.map((t) => t.type.name)

/** species row: { id, name, pokemonspeciesnames: [{ name }], pokemondexnumbers: [...], pokemons: [default pokemon] } */
export const buildSpeciesEntry = (row) => {
  const defaultPokemon = row.pokemons[0]
  if (!defaultPokemon) throw new Error(`Species ${row.name} has no default Pokémon`)

  const dexMap = { national: row.id }
  for (const { pokedex_number: number, pokedex } of row.pokemondexnumbers) {
    if (GAME_DEXES.includes(pokedex.name)) dexMap[pokedex.name] = number
  }

  return {
    id: row.id,
    speciesId: row.id,
    slug: row.name,
    displayName: normalizeEnglishName(row.pokemonspeciesnames[0]?.name ?? row.name),
    types: typesOf(defaultPokemon),
    originRegion: getRegionBySpeciesId(row.id),
    isRegionalVariant: false,
    dexMap
  }
}

/**
 * Which game dexes a regional form belongs to. PokeAPI dex numbers are per species, so a form is placed
 * in a dex when its species is there AND the form has learnset data in that game, then the hard
 * region rules and manual overrides are applied.
 */
export const resolveFormDexes = (formName, speciesDexMap, formVersionGroups, overrides = FORM_DEX_OVERRIDES) => {
  const region = getFormRegion(formName)
  const learnsetGroups = new Set(formVersionGroups)
  const dexes = new Set()

  for (const dex of GAME_DEXES) {
    if (speciesDexMap[dex] === undefined) continue
    const group = DEX_TO_GROUP[dex]
    const allowedRegions = GROUP_ALLOWED_FORM_REGIONS[group]
    if (allowedRegions && !allowedRegions.includes(region)) continue
    if (GAME_GROUPS[group].versionGroups.some((vg) => learnsetGroups.has(vg))) dexes.add(dex)
  }

  const override = overrides[formName]
  for (const dex of override?.remove ?? []) dexes.delete(dex)
  for (const dex of override?.add ?? []) {
    if (speciesDexMap[dex] === undefined) {
      throw new Error(`FORM_DEX_OVERRIDES: ${formName} cannot be added to ${dex}; its species is not in that dex`)
    }
    dexes.add(dex)
  }

  return GAME_DEXES.filter((dex) => dexes.has(dex))
}

/** form row: { id, name, pokemon_species_id, pokemontypes, pokemonforms: [{ pokemonformnames }], pokemonmoves_aggregate } */
export const buildFormEntry = (row, speciesEntry, overrides = FORM_DEX_OVERRIDES) => {
  const versionGroups = row.pokemonmoves_aggregate.nodes.map((n) => n.versiongroup.name)
  const dexes = resolveFormDexes(row.name, speciesEntry.dexMap, versionGroups, overrides)
  const apiName = row.pokemonforms[0]?.pokemonformnames[0]?.pokemon_name

  const dexMap = { national: speciesEntry.speciesId }
  for (const dex of dexes) dexMap[dex] = speciesEntry.dexMap[dex]

  return {
    id: row.id,
    speciesId: speciesEntry.speciesId,
    slug: row.name,
    displayName: NAME_OVERRIDES[row.name] ?? normalizeEnglishName(apiName ?? row.name),
    types: typesOf(row),
    originRegion: getFormRegion(row.name),
    isRegionalVariant: true,
    dexMap
  }
}

export const sortCatalog = (entries) =>
  [...entries].sort(
    (a, b) => a.speciesId - b.speciesId || Number(a.isRegionalVariant) - Number(b.isRegionalVariant) || a.id - b.id
  )

/**
 * A regional form can replace its species in a game: Hisuian Growlithe is in Legends: Arceus, Kantonian
 * Growlithe is not. When a form is placed in a dex and PokeAPI has no learnset data at all for the species'
 * default Pokémon in that game, the species leaves that dex (the form keeps the slot).
 * speciesVersionGroups: Map<speciesId, versionGroupName[]> for species that have regional forms; a species
 * missing from the map is never dropped. Returns new entries plus a { dex: [species names] } report.
 */
export const dropReplacedSpecies = (entries, speciesVersionGroups) => {
  const toDrop = new Map()
  for (const form of entries) {
    if (!form.isRegionalVariant) continue
    const versionGroups = speciesVersionGroups.get(form.speciesId)
    if (!versionGroups) continue
    for (const dex of GAME_DEXES) {
      if (form.dexMap[dex] === undefined) continue
      const inGame = GAME_GROUPS[DEX_TO_GROUP[dex]].versionGroups.some((vg) => versionGroups.includes(vg))
      if (inGame) continue
      if (!toDrop.has(form.speciesId)) toDrop.set(form.speciesId, new Set())
      toDrop.get(form.speciesId).add(dex)
    }
  }

  const dropped = Object.fromEntries(GAME_DEXES.map((dex) => [dex, []]))
  const result = entries.map((entry) => {
    const dexes = !entry.isRegionalVariant && toDrop.get(entry.id)
    if (!dexes) return entry
    const dexMap = { ...entry.dexMap }
    for (const dex of dexes) {
      if (dexMap[dex] === undefined) continue
      delete dexMap[dex]
      dropped[dex].push(entry.displayName)
    }
    return { ...entry, dexMap }
  })
  return { entries: result, dropped }
}

export const buildCatalog = (
  speciesRows,
  formRows,
  { overrides = FORM_DEX_OVERRIDES, speciesVersionGroups = new Map() } = {}
) => {
  const species = speciesRows.map(buildSpeciesEntry)
  const speciesById = new Map(species.map((s) => [s.id, s]))
  const forms = formRows
    .filter((row) => isCollectibleRegionalForm(row.name))
    .map((row) => {
      const speciesEntry = speciesById.get(row.pokemon_species_id)
      if (!speciesEntry) throw new Error(`Form ${row.name} points at unknown species ${row.pokemon_species_id}`)
      return buildFormEntry(row, speciesEntry, overrides)
    })
  const { entries, dropped } = dropReplacedSpecies([...species, ...forms], speciesVersionGroups)
  return { catalog: sortCatalog(entries), dropped }
}

/** Returns a list of problems; an empty list means the catalog is safe to write. */
export const validateCatalog = (catalog) => {
  const problems = []
  const species = catalog.filter((e) => !e.isRegionalVariant)
  const forms = catalog.filter((e) => e.isRegionalVariant)

  if (species.length !== TOTAL_SPECIES) problems.push(`Expected ${TOTAL_SPECIES} species, got ${species.length}`)
  if (forms.length !== EXPECTED_FORM_COUNT) problems.push(`Expected ${EXPECTED_FORM_COUNT} forms, got ${forms.length}`)

  const seen = new Set()
  for (const entry of catalog) {
    if (seen.has(entry.id)) problems.push(`Duplicate id ${entry.id}`)
    seen.add(entry.id)
    if (!entry.displayName) problems.push(`Entry ${entry.id} has no display name`)
    if (!entry.types.length) problems.push(`Entry ${entry.id} (${entry.slug}) has no types`)
  }

  for (const [dex, expected] of Object.entries(EXPECTED_DEX_SIZE)) {
    const slots = new Set(catalog.filter((e) => e.dexMap[dex] !== undefined).map((e) => e.dexMap[dex])).size
    if (slots !== expected) problems.push(`Dex ${dex}: expected ${expected} dex numbers, got ${slots}`)
  }

  return problems
}

/** { dex: [form display names] } for the review report. */
export const summarizeFormPlacement = (catalog) => {
  const summary = Object.fromEntries(GAME_DEXES.map((dex) => [dex, []]))
  for (const entry of catalog) {
    if (!entry.isRegionalVariant) continue
    for (const dex of GAME_DEXES) if (entry.dexMap[dex] !== undefined) summary[dex].push(entry.displayName)
  }
  return summary
}
