import type { AllPokedexGroupsItem, DexGroup, GameCardVisualMeta, GameGroupMeta, ThemeMode } from '@/types'
import lgPikachu from '@/assets/images/gameIcons/lgPikachu.png'
import lgEevee from '@/assets/images/gameIcons/lgEevee.png'
import bDiamond from '@/assets/images/gameIcons/bDiamond.png'
import sPearl from '@/assets/images/gameIcons/sPearl.png'
import sword from '@/assets/images/gameIcons/sword.png'
import shield from '@/assets/images/gameIcons/shield.png'
import plArceus from '@/assets/images/gameIcons/plArceus.png'
import scarlet from '@/assets/images/gameIcons/scarlet.png'
import violet from '@/assets/images/gameIcons/violet.png'
import plZA from '@/assets/images/gameIcons/plZA.png'

export const GAME_ICONS: Record<string, string> = {
  lgPikachu: lgPikachu,
  lgEevee: lgEevee,
  bDiamond: bDiamond,
  sPearl: sPearl,
  sword: sword,
  shield: shield,
  plArceus: plArceus,
  scarlet: scarlet,
  violet: violet,
  plZA: plZA
}

// ******************************
// APPEARANCE (design system: light / dark mode)
// ******************************
export const THEME_MODES: readonly { id: ThemeMode; name: string }[] = [
  { id: 'dark', name: 'Dark' },
  { id: 'light', name: 'Light' }
]

export const isThemeMode = (value: unknown): value is ThemeMode => THEME_MODES.some((mode) => mode.id === value)

// ******************************************************************************************
// Fetch Regions => 'https://pokeapi.co/api/v2/region'
// ******************************************************************************************
export const REGIONS = ['kanto', 'johto', 'hoenn', 'sinnoh', 'unova', 'kalos', 'alola', 'galar', 'hisui', 'paldea']

// ******************************************************************************************
// Fetch Types => 'https://pokeapi.co/api/v2/type'
// ******************************************************************************************
export const TYPES = [
  'normal',
  'fighting',
  'flying',
  'poison',
  'ground',
  'rock',
  'bug',
  'ghost',
  'steel',
  'fire',
  'water',
  'grass',
  'electric',
  'psychic',
  'ice',
  'dragon',
  'dark',
  'fairy'
]

const typeIconModules = import.meta.glob<string>('/src/assets/images/typeIcons/*.png', {
  eager: true,
  import: 'default'
})

/** Icon URL for a Pokémon type (empty string when there is no icon) */
export const getTypeIconUrl = (type: string): string =>
  typeIconModules[`/src/assets/images/typeIcons/${type}.png`] ?? ''

// ******************************************************************************************
// Get all available pokedex => 'https://pokeapi.co/api/v2/pokedex?limit=100'
// `pokemonEntries` is the dex's size (number of dex numbers; a number can hold a species, its regional
// form, or both). It is only the pre-load fallback for totals (real totals come from the loaded catalog,
// forms included) and must match EXPECTED_DEX_SIZE in scripts/lib/config.js, which the generator checks.
// ******************************************************************************************
export const ALL_POKEDEX_GROUPS: AllPokedexGroupsItem[] = [
  {
    order: 1,
    pokedexName: 'national',
    displayName: 'National',
    group: 'national',
    gameIconList: [],
    pokemonEntries: 1025,
    url: 'https://pokeapi.co/api/v2/pokedex/1/'
  },
  {
    order: 12,
    pokedexName: 'letsgo-kanto',
    displayName: 'Kanto',
    group: 'lgpe',
    dexTag: 'Base',
    gameIconList: ['lgPikachu', 'lgEevee'],
    pokemonEntries: 153, // HOME 150
    homeExcludedIds: [151, 808, 809], // Mew, Meltan, Melmetal
    url: 'https://pokeapi.co/api/v2/pokedex/26/'
  },
  {
    order: 11,
    pokedexName: 'original-sinnoh',
    displayName: 'Sinnoh',
    group: 'bdsp',
    dexTag: 'Base',
    gameIconList: ['bDiamond', 'sPearl'],
    pokemonEntries: 151, // HOME 150
    homeExcludedIds: [490], // Manaphy
    url: 'https://pokeapi.co/api/v2/pokedex/5/'
  },
  {
    order: 8,
    pokedexName: 'galar',
    displayName: 'Galar',
    group: 'swsh',
    dexTag: 'Base',
    gameIconList: ['sword', 'shield'],
    pokemonEntries: 400,
    url: 'https://pokeapi.co/api/v2/pokedex/27/'
  },
  {
    order: 9,
    pokedexName: 'isle-of-armor',
    displayName: 'Isle of Armor',
    group: 'swsh',
    dexTag: 'DLC 1',
    gameIconList: ['sword', 'shield'],
    pokemonEntries: 211, // HOME 210
    homeExcludedIds: [893], // Zarude
    url: 'https://pokeapi.co/api/v2/pokedex/28/'
  },
  {
    order: 10,
    pokedexName: 'crown-tundra',
    displayName: 'Crown Tundra',
    group: 'swsh',
    dexTag: 'DLC 2',
    gameIconList: ['sword', 'shield'],
    pokemonEntries: 210,
    url: 'https://pokeapi.co/api/v2/pokedex/29/'
  },
  {
    order: 7,
    pokedexName: 'hisui',
    displayName: 'Hisui',
    group: 'pla',
    dexTag: 'Base',
    gameIconList: ['plArceus'],
    pokemonEntries: 242,
    url: 'https://pokeapi.co/api/v2/pokedex/30/'
  },
  {
    order: 4,
    pokedexName: 'paldea',
    displayName: 'Paldea',
    group: 'sv',
    dexTag: 'Base',
    gameIconList: ['scarlet', 'violet'],
    pokemonEntries: 400,
    url: 'https://pokeapi.co/api/v2/pokedex/31/'
  },
  {
    order: 5,
    pokedexName: 'kitakami',
    displayName: 'Kitakami',
    group: 'sv',
    dexTag: 'DLC 1',
    gameIconList: ['scarlet', 'violet'],
    pokemonEntries: 200,
    url: 'https://pokeapi.co/api/v2/pokedex/32/'
  },
  {
    order: 6,
    pokedexName: 'blueberry',
    displayName: 'Blueberry',
    group: 'sv',
    dexTag: 'DLC 2',
    gameIconList: ['scarlet', 'violet'],
    pokemonEntries: 243, // HOME 240
    homeExcludedIds: [1009, 1010, 1025], // Walking Wake, Iron Leaves, Pecharunt
    url: 'https://pokeapi.co/api/v2/pokedex/33/'
  },
  {
    order: 2,
    pokedexName: 'lumiose-city',
    displayName: 'Lumiose City',
    group: 'plza',
    dexTag: 'Base',
    gameIconList: ['plZA'],
    pokemonEntries: 232,
    url: 'https://pokeapi.co/api/v2/pokedex/34/'
  },
  {
    order: 3,
    pokedexName: 'hyperspace',
    displayName: 'Hyperspace',
    group: 'plza',
    dexTag: 'DLC',
    gameIconList: ['plZA'],
    pokemonEntries: 132,
    url: 'https://pokeapi.co/api/v2/pokedex/35/'
  }
]

export const DEX_GROUPS: readonly DexGroup[] = ['national', 'lgpe', 'bdsp', 'swsh', 'pla', 'sv', 'plza']

export const GAME_GROUP_LIST: readonly GameGroupMeta[] = [
  {
    group: 'plza',
    displayName: 'Legends: Z-A',
    shortName: 'Z-A',
    gameIconList: ['plZA'],
    order: 1
  },
  {
    group: 'sv',
    displayName: 'Scarlet / Violet',
    shortName: 'SV',
    gameIconList: ['scarlet', 'violet'],
    order: 2
  },
  {
    group: 'pla',
    displayName: 'Legends: Arceus',
    shortName: 'PLA',
    gameIconList: ['plArceus'],
    order: 3
  },
  {
    group: 'swsh',
    displayName: 'Sword / Shield',
    shortName: 'SwSh',
    gameIconList: ['sword', 'shield'],
    order: 4
  },
  {
    group: 'bdsp',
    displayName: 'BD / SP',
    shortName: 'BDSP',
    gameIconList: ['bDiamond', 'sPearl'],
    order: 5
  },
  {
    group: 'lgpe',
    displayName: "Let's Go",
    shortName: 'LGPE',
    gameIconList: ['lgPikachu', 'lgEevee'],
    order: 6
  }
]

/** Home's shiny garden shows at most this many of your latest catches (more would crowd the island) */
export const GARDEN_MAX_ROAMERS = 24

export const GAME_CARD_VISUALS: Readonly<Record<Exclude<DexGroup, 'national'>, GameCardVisualMeta>> = {
  plza: { subtitle: 'Kalos · Lumiose City', mascotIds: [718] },
  sv: { subtitle: 'Paldea · Area Zero', mascotIds: [1007, 1008] },
  pla: { subtitle: 'Ancient Hisui', mascotIds: [493] },
  swsh: { subtitle: 'Galar · Crown & Armor', mascotIds: [888, 889] },
  bdsp: { subtitle: 'Sinnoh Underground', mascotIds: [483, 484] },
  lgpe: { subtitle: 'Kanto · Catch Combo', mascotIds: [25, 133] }
}

const POKEDEX_BY_NAME: Readonly<Record<string, AllPokedexGroupsItem>> = Object.fromEntries(
  ALL_POKEDEX_GROUPS.map((item) => [item.pokedexName, item])
)

const HOME_EXCLUDED_SET_BY_DEX: Readonly<Record<string, ReadonlySet<number>>> = Object.fromEntries(
  ALL_POKEDEX_GROUPS.filter((item) => item.homeExcludedIds?.length).map((item) => [
    item.pokedexName,
    new Set(item.homeExcludedIds)
  ])
)

export const getPokedexGroupConfig = (pokedexName: string): AllPokedexGroupsItem | undefined => {
  return POKEDEX_BY_NAME[pokedexName]
}

export const getDexGroupByPokedexName = (pokedexName: string): DexGroup => {
  return getPokedexGroupConfig(pokedexName)?.group ?? 'national'
}

export const isExcludedByHomeStrict = (pokedexName: string, pokemonId: number): boolean => {
  return HOME_EXCLUDED_SET_BY_DEX[pokedexName]?.has(pokemonId) ?? false
}
