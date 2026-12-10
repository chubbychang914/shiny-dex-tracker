// Static configuration for scripts/generate-pokemon-data.js.
// Everything game-specific lives here so adding a game is a config change, not a code change.

export const GRAPHQL_ENDPOINT = 'https://graphql.pokeapi.co/v1beta2'

export const TOTAL_SPECIES = 1025

// Size of each game dex = number of distinct dex numbers (matches `pokemonEntries` in src/constants/referenceData.ts).
// A slot can hold a species, its regional form, or both. The generator fails if PokeAPI disagrees.
export const EXPECTED_DEX_SIZE = {
  'letsgo-kanto': 153,
  'original-sinnoh': 151,
  galar: 400,
  'isle-of-armor': 211,
  'crown-tundra': 210,
  hisui: 242,
  paldea: 400,
  kitakami: 200,
  blueberry: 243,
  'lumiose-city': 232,
  hyperspace: 132
}

export const GAME_DEXES = Object.keys(EXPECTED_DEX_SIZE)

// One entry per tracked game group (keys match DexGroup in src/types/index.ts).
// versionGroups: PokeAPI version groups whose learnsets belong to the game (base game first, then DLC).
// versions: PokeAPI versions whose Pokédex entries belong to the game, in display order.
export const GAME_GROUPS = {
  lgpe: {
    versionGroups: ['lets-go-pikachu-lets-go-eevee'],
    versions: ['lets-go-pikachu', 'lets-go-eevee'],
    dexes: ['letsgo-kanto']
  },
  bdsp: {
    versionGroups: ['brilliant-diamond-shining-pearl'],
    versions: ['brilliant-diamond', 'shining-pearl'],
    dexes: ['original-sinnoh']
  },
  swsh: {
    versionGroups: ['sword-shield', 'the-isle-of-armor', 'the-crown-tundra'],
    versions: ['sword', 'shield'],
    dexes: ['galar', 'isle-of-armor', 'crown-tundra']
  },
  pla: {
    versionGroups: ['legends-arceus'],
    versions: ['legends-arceus'],
    dexes: ['hisui']
  },
  sv: {
    versionGroups: ['scarlet-violet', 'the-teal-mask', 'the-indigo-disk'],
    versions: ['scarlet', 'violet'],
    dexes: ['paldea', 'kitakami', 'blueberry']
  },
  plza: {
    versionGroups: ['legends-za', 'mega-dimension'],
    versions: ['legends-za'],
    dexes: ['lumiose-city', 'hyperspace']
  }
}

export const DEX_TO_GROUP = Object.fromEntries(
  Object.entries(GAME_GROUPS).flatMap(([group, cfg]) => cfg.dexes.map((dex) => [dex, group]))
)

export const VERSION_LABELS = {
  'lets-go-pikachu': "Let's Go Pikachu",
  'lets-go-eevee': "Let's Go Eevee",
  'brilliant-diamond': 'Brilliant Diamond',
  'shining-pearl': 'Shining Pearl',
  sword: 'Sword',
  shield: 'Shield',
  'legends-arceus': 'Legends: Arceus',
  scarlet: 'Scarlet',
  violet: 'Violet',
  'legends-za': 'Legends: Z-A'
}

// ******************************
// REGIONAL FORMS
// ******************************
export const REGIONAL_FORM_PATTERN = /-(alola|galar|hisui|paldea)(?:-|$)/

// Regional-form rows that are not collectible entries.
export const EXCLUDED_FORMS = [
  'raticate-totem-alola', // Totem: not catchable
  'pikachu-alola-cap', // Cap Pikachu: no shiny, not a regional form
  'darmanitan-galar-zen' // Battle-only mode
]

// 18 Alolan + 19 Galarian + 16 Hisuian + 4 Paldean (each Tauros breed counts).
export const EXPECTED_FORM_COUNT = 57

// Display-name fixes for PokeAPI's English form names.
export const NAME_OVERRIDES = {
  'darmanitan-galar-standard': 'Galarian Darmanitan'
}

// Hard placement rules applied after the learnset signal: which form regions a game group can hold.
// Groups not listed allow any region the learnset data supports.
export const GROUP_ALLOWED_FORM_REGIONS = {
  bdsp: [],
  lgpe: ['alola'],
  pla: ['hisui']
}

// Manual corrections after reviewing the generator's per-dex report: { 'form-name': { add: [dex], remove: [dex] } }.
// `add` only works for dexes the base species is in (the form reuses the species' dex number).
export const FORM_DEX_OVERRIDES = {}
