// Generates the app's static Pokémon data from the PokeAPI GraphQL API (a handful of requests):
//   public/raw-pokemon-data.json   catalog: 1,025 species + collectible regional forms (PokemonEntry[])
//   public/data/moves.json         { [moveId]: { name, type } }
//   public/data/evolutions.json    { chains: { [rootId]: Node }, byPokemon: { [pokemonId]: rootId } }
//   public/data/details/<group>.json  { [pokemonId]: { moves: [[level, moveId]], entries: [{ version, text }] } }
// Nothing is written unless every validation passes. Run with `npm run gen:pokemon-data`.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { EXPECTED_FORM_COUNT, GAME_DEXES, GAME_GROUPS, TOTAL_SPECIES } from './lib/config.js'
import { gql } from './lib/gql.js'
import { buildCatalog, summarizeFormPlacement, validateCatalog } from './lib/buildCatalog.js'
import { buildEvolutions, buildGameDetails, buildLearnsets, buildMoveIndex } from './lib/buildDetails.js'

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const CATALOG_PATH = path.join(repoRoot, 'public', 'raw-pokemon-data.json')
const DATA_DIR = path.join(repoRoot, 'public', 'data')

const EN = '(where: { language: { name: { _eq: "en" } } })'
const list = (values) => JSON.stringify(values)
const allVersions = Object.values(GAME_GROUPS).flatMap((g) => g.versions)

// ******************************
// QUERIES
// ******************************
const fetchSpecies = async () =>
  (
    await gql(
      `{
        pokemonspecies(where: { id: { _lte: ${TOTAL_SPECIES} } }, order_by: { id: asc }) {
          id
          name
          pokemonspeciesnames${EN} { name }
          pokemondexnumbers(where: { pokedex: { name: { _in: ${list(GAME_DEXES)} } } }) { pokedex_number pokedex { name } }
          pokemons(where: { is_default: { _eq: true } }) { pokemontypes(order_by: { slot: asc }) { type { name } } }
        }
      }`,
      'species'
    )
  ).pokemonspecies

// Postgres regex for the GraphQL `_regex` filter; mirrors REGIONAL_FORM_PATTERN in lib/config.js
const REGIONAL_FORM_NAME_REGEX = '-(alola|galar|hisui|paldea)(-|$)'

const fetchRegionalForms = async () =>
  (
    await gql(
      `{
        pokemon(where: { id: { _gt: 10000 }, name: { _regex: "${REGIONAL_FORM_NAME_REGEX}" } }, order_by: { id: asc }) {
          id
          name
          pokemon_species_id
          pokemontypes(order_by: { slot: asc }) { type { name } }
          pokemonforms { pokemonformnames${EN} { pokemon_name } }
          pokemonmoves_aggregate(distinct_on: version_group_id) { nodes { versiongroup { name } } }
        }
      }`,
      'regional forms'
    )
  ).pokemon

// Which games each species that has a regional form appears in (any learn method), for dropReplacedSpecies.
const fetchFormSpeciesVersionGroups = async () => {
  const data = await gql(
    `{
      pokemon(where: { is_default: { _eq: true }, pokemonspecy: { pokemons: { name: { _regex: "${REGIONAL_FORM_NAME_REGEX}" } } } }) {
        pokemon_species_id
        pokemonmoves_aggregate(distinct_on: version_group_id) { nodes { versiongroup { name } } }
      }
    }`,
    'regional form species'
  )
  return new Map(
    data.pokemon.map((p) => [p.pokemon_species_id, p.pokemonmoves_aggregate.nodes.map((n) => n.versiongroup.name)])
  )
}

const fetchLearnsetRows = async () => {
  const rows = []
  for (const [group, { versionGroups }] of Object.entries(GAME_GROUPS)) {
    const data = await gql(
      `{
        pokemonmove(where: { movelearnmethod: { name: { _eq: "level-up" } }, versiongroup: { name: { _in: ${list(versionGroups)} } } }) {
          pokemon_id level move_id order versiongroup { name }
        }
      }`,
      `learnsets ${group}`
    )
    rows.push(...data.pokemonmove)
  }
  return rows
}

const fetchFlavorTexts = async () => {
  const where = `where: { language: { name: { _eq: "en" } }, version: { name: { _in: ${list(allVersions)} } } }`
  const data = await gql(
    `{
      species: pokemonspeciesflavortext(${where}, order_by: { id: asc }) { pokemon_species_id flavor_text version { name } }
      forms: pokemonformflavortext(${where}, order_by: { id: asc }) { flavor_text version { name } pokemonform { pokemon_id } }
    }`,
    'flavor texts'
  )
  const group = (rows, keyOf) => {
    const map = new Map()
    for (const row of rows) {
      const key = keyOf(row)
      if (!map.has(key)) map.set(key, [])
      map.get(key).push({ version: row.version.name, text: row.flavor_text })
    }
    return map
  }
  return {
    speciesTexts: group(data.species, (r) => r.pokemon_species_id),
    formTexts: group(data.forms, (r) => r.pokemonform.pokemon_id)
  }
}

const fetchEvolutionRows = async () => {
  const names = (rel) => `${rel}${EN} { name }`
  const form = `{ name pokemon_id is_default pokemonformnames${EN} { name } }`
  return (
    await gql(
      `{
        pokemonevolution(order_by: { id: asc }) {
          is_default evolved_species_id min_level min_happiness min_affection min_beauty time_of_day gender_id
          relative_physical_stats needs_overworld_rain turn_upside_down min_move_count min_steps min_damage_taken
          needs_multiplayer near_special_rock
          pokemonspecy { evolves_from_species_id }
          evolutiontrigger { name }
          item { ${names('itemnames')} }
          helditem: ItemByHeldItemId { ${names('itemnames')} }
          move { ${names('movenames')} }
          usedmove { ${names('movenames')} }
          type { name ${names('typenames')} }
          location { name ${names('locationnames')} }
          party: PokemonspecyByPartySpeciesId { name ${names('pokemonspeciesnames')} }
          partytype: TypeByPartyTypeId { name ${names('typenames')} }
          trade: PokemonspecyByTradeSpeciesId { name ${names('pokemonspeciesnames')} }
          versiongroup { id }
          evolved_pokemon_form ${form}
          required_pokemon_form ${form}
        }
      }`,
      'evolutions'
    )
  ).pokemonevolution
}

const fetchMoves = async () =>
  (await gql(`{ move(order_by: { id: asc }) { id name type { name } movenames${EN} { name } } }`, 'moves')).move

// ******************************
// MAIN
// ******************************
const fail = (title, problems) => {
  console.error(`\n[gen] ${title}:`)
  problems.forEach((p) => console.error(`  - ${p}`))
  process.exit(1)
}

const writeJson = (file, data, pretty = false) => {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, JSON.stringify(data, null, pretty ? 2 : 0) + '\n')
  return fs.statSync(file).size
}

const kb = (bytes) => `${(bytes / 1024).toFixed(1)} KB`

const main = async () => {
  const started = Date.now()
  console.log('[gen] Fetching from PokeAPI GraphQL…')
  const [speciesRows, formRows, speciesVersionGroups, learnsetRows, texts, evolutionRows, moveRows] = await Promise.all(
    [
      fetchSpecies(),
      fetchRegionalForms(),
      fetchFormSpeciesVersionGroups(),
      fetchLearnsetRows(),
      fetchFlavorTexts(),
      fetchEvolutionRows(),
      fetchMoves()
    ]
  )
  console.log(`[gen] Fetched in ${((Date.now() - started) / 1000).toFixed(1)} s`)

  // Catalog
  const { catalog, dropped } = buildCatalog(speciesRows, formRows, { speciesVersionGroups })
  const catalogProblems = validateCatalog(catalog)
  if (catalogProblems.length) fail('Catalog validation failed', catalogProblems)

  // Per-game details
  const warnings = []
  const detailsByGroup = {}
  const referencedMoves = new Set()
  for (const [group, { versionGroups }] of Object.entries(GAME_GROUPS)) {
    const learnsets = buildLearnsets(learnsetRows, versionGroups)
    const { details, warnings: groupWarnings } = buildGameDetails(
      group,
      catalog,
      learnsets,
      texts.speciesTexts,
      texts.formTexts
    )
    Object.values(details).forEach((d) => d.moves.forEach(([, moveId]) => referencedMoves.add(moveId)))
    detailsByGroup[group] = details
    warnings.push(...groupWarnings)
  }

  const moves = buildMoveIndex(moveRows, referencedMoves)
  const missingMoves = [...referencedMoves].filter((id) => !moves[id]).map((id) => `Move ${id} has no name/type`)
  if (missingMoves.length) fail('Move validation failed', missingMoves)

  const evolutions = buildEvolutions(evolutionRows, catalog)
  if (evolutions.problems.length) fail('Evolution validation failed', evolutions.problems)

  // Write
  const sizes = {}
  sizes['raw-pokemon-data.json'] = writeJson(CATALOG_PATH, catalog, true)
  sizes['data/moves.json'] = writeJson(path.join(DATA_DIR, 'moves.json'), moves)
  sizes['data/evolutions.json'] = writeJson(path.join(DATA_DIR, 'evolutions.json'), {
    chains: evolutions.chains,
    byPokemon: evolutions.byPokemon
  })
  for (const [group, details] of Object.entries(detailsByGroup)) {
    sizes[`data/details/${group}.json`] = writeJson(path.join(DATA_DIR, 'details', `${group}.json`), details)
  }

  // Report
  const forms = catalog.filter((e) => e.isRegionalVariant)
  console.log(
    `\n[gen] Catalog: ${catalog.length} entries (${TOTAL_SPECIES} species + ${forms.length}/${EXPECTED_FORM_COUNT} forms)`
  )
  console.log('[gen] Regional forms per game dex:')
  for (const [dex, names] of Object.entries(summarizeFormPlacement(catalog))) {
    console.log(`  ${dex.padEnd(16)} ${String(names.length).padStart(3)}  ${names.join(', ')}`)
  }
  console.log('[gen] Species replaced by their regional form (dropped from that dex):')
  for (const [dex, names] of Object.entries(dropped)) {
    if (names.length) console.log(`  ${dex.padEnd(16)} ${String(names.length).padStart(3)}  ${names.join(', ')}`)
  }
  console.log('[gen] Details per game group:')
  for (const [group, details] of Object.entries(detailsByGroup)) {
    const rows = Object.values(details)
    const withMoves = rows.filter((d) => d.moves.length).length
    const withEntries = rows.filter((d) => d.entries.length).length
    console.log(`  ${group.padEnd(5)} ${rows.length} Pokémon, ${withMoves} with moves, ${withEntries} with entries`)
  }
  console.log(`[gen] Moves: ${Object.keys(moves).length}; evolution chains: ${Object.keys(evolutions.chains).length}`)
  console.log('[gen] Files:')
  for (const [file, size] of Object.entries(sizes)) console.log(`  ${file.padEnd(28)} ${kb(size)}`)
  if (warnings.length) {
    console.log(`[gen] ${warnings.length} warnings (missing PokeAPI data, not fatal):`)
    warnings.forEach((w) => console.log(`  - ${w}`))
  }
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
