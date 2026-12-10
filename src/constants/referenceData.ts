import type { AllPokedexGroupsItem, DexGroup, GameCaseVisualMeta, GameGroupMeta, ThemeMode } from '@/types'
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
import switchLogo from '@/assets/images/switchLogo.svg'
import switchLogoMark from '@/assets/images/switchLogoMark.svg'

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

/** Full red Nintendo Switch badge (mark + wordmark) and the bare white Joy-Con mark */
export const SWITCH_LOGO = switchLogo
export const SWITCH_LOGO_MARK = switchLogoMark

// Official box art, keyed like GAME_ICONS (e.g. `gameCovers/scarlet.jpg`).
// Covers are optional: a game case only uses them when every version's cover exists, otherwise it is drawn in code.
const gameCoverModules = import.meta.glob<string>('/src/assets/images/gameCovers/*.{jpg,png,webp}', {
  eager: true,
  import: 'default'
})

export const GAME_COVERS: Readonly<Record<string, string>> = Object.fromEntries(
  Object.entries(gameCoverModules).map(([path, url]) => [path.replace(/^.*\/|\.\w+$/g, ''), url])
)

/** Cover URLs for every version of a game group, or `null` when any cover is missing */
export const getGameCoverUrls = (game: GameGroupMeta, covers: Readonly<Record<string, string>> = GAME_COVERS) => {
  const urls = game.gameIconList.map((key) => covers[key])
  return urls.length > 0 && urls.every((url): url is string => Boolean(url)) ? urls : null
}

// ******************************
// APPEARANCE (design system: light / dark mode)
// ******************************
export const THEME_MODES: readonly { id: ThemeMode; name: string }[] = [
  { id: 'light', name: 'Light' },
  { id: 'dark', name: 'Dark' }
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

export const GAME_CASE_VISUALS: Readonly<Record<Exclude<DexGroup, 'national'>, GameCaseVisualMeta>> = {
  plza: {
    subtitle: 'Kalos · Lumiose City',
    spineTitle: 'POKÉMON LEGENDS Z-A',
    regionWatermark: 'KALOS',
    accentColor: '#34d399',
    gradientStart: '#0d3a2f',
    gradientMid: '#114c45',
    gradientEnd: '#0f1b24',
    glowColor: 'rgba(52, 211, 153, 0.34)',
    mascotIds: [718]
  },
  sv: {
    subtitle: 'Paldea · Area Zero',
    spineTitle: 'SCARLET / VIOLET',
    regionWatermark: 'PALDEA',
    accentColor: '#fb7185',
    gradientStart: '#521429',
    gradientMid: '#34194a',
    gradientEnd: '#151424',
    glowColor: 'rgba(251, 113, 133, 0.32)',
    mascotIds: [1007, 1008]
  },
  pla: {
    subtitle: 'Ancient Hisui Region',
    spineTitle: 'LEGENDS: ARCEUS',
    regionWatermark: 'HISUI',
    accentColor: '#f5c451',
    gradientStart: '#3c2d12',
    gradientMid: '#2d261a',
    gradientEnd: '#141418',
    glowColor: 'rgba(245, 196, 81, 0.36)',
    mascotIds: [493]
  },
  swsh: {
    subtitle: 'Galar · Crown & Armor',
    spineTitle: 'SWORD / SHIELD',
    regionWatermark: 'GALAR',
    accentColor: '#38bdf8',
    gradientStart: '#0d3652',
    gradientMid: '#3a1839',
    gradientEnd: '#131823',
    glowColor: 'rgba(56, 189, 248, 0.32)',
    mascotIds: [888, 889]
  },
  bdsp: {
    subtitle: 'Sinnoh Underground',
    spineTitle: 'BRILLIANT DIAMOND / PEARL',
    regionWatermark: 'SINNOH',
    accentColor: '#60a5fa',
    gradientStart: '#17305c',
    gradientMid: '#382147',
    gradientEnd: '#151722',
    glowColor: 'rgba(96, 165, 250, 0.32)',
    mascotIds: [483, 484]
  },
  lgpe: {
    subtitle: 'Kanto · Catch Combo',
    spineTitle: "LET'S GO PIKACHU / EEVEE",
    regionWatermark: 'KANTO',
    accentColor: '#fbbf24',
    gradientStart: '#4b380f',
    gradientMid: '#3e2514',
    gradientEnd: '#1b1713',
    glowColor: 'rgba(251, 191, 36, 0.32)',
    mascotIds: [25, 133]
  }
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
