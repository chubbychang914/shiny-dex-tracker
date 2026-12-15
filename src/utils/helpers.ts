import type { CaughtByGroup, PokemonEntry, SpriteType, StructuredPokemonData } from '@/types'

const SPECIAL_DISPLAY_NAMES: Record<string, string> = {
  'nidoran-f': 'Nidoran♀',
  'nidoran-m': 'Nidoran♂',
  farfetchd: "Farfetch'd",
  'mr-mime': 'Mr. Mime',
  'ho-oh': 'Ho-Oh',
  'mime-jr': 'Mime Jr.',
  'porygon-z': 'Porygon-Z',
  flabebe: 'Flabébé',
  'type-null': 'Type: Null',
  'jangmo-o': 'Jangmo-o',
  'hakamo-o': 'Hakamo-o',
  'kommo-o': 'Kommo-o',
  sirfetchd: "Sirfetch'd",
  'mr-rime': 'Mr. Rime',
  'wo-chien': 'Wo-Chien',
  'chien-pao': 'Chien-Pao',
  'ting-lu': 'Ting-Lu',
  'chi-yu': 'Chi-Yu'
}

const SPRITE_BASE_URL = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon'

/** Capitalize first letter */
export const capitalizeFirstLetter = (value: string): string => {
  if (!value) return ''
  return value.charAt(0).toUpperCase() + value.slice(1)
}

/** Format a legacy PokeAPI slug into a human-friendly display name */
export const formatLegacyPokemonName = (
  raw: Pick<StructuredPokemonData, 'name' | 'variants' | 'isRegionVariant'>
): string => {
  const lower = raw.name.toLowerCase()
  const special = SPECIAL_DISPLAY_NAMES[lower]
  if (special) return special

  if (!raw.name.includes('-')) {
    return capitalizeFirstLetter(raw.name)
  }

  if (raw.isRegionVariant) {
    return raw.name.split('-').map(capitalizeFirstLetter).join('-')
  }

  const formattedName = raw.name
    .split('-')
    .filter((part) => part.length > 0)
    .map(capitalizeFirstLetter)
    .join(' ')

  // Base species with multiple forms in PokeAPI often carry a form suffix (e.g., deoxys-normal -> Deoxys)
  if (raw.variants.length > 1) {
    const firstSpaceIndex = formattedName.indexOf(' ')
    return firstSpaceIndex !== -1 ? formattedName.slice(0, firstSpaceIndex) : formattedName
  }

  return formattedName
}

/** Resolve shiny sprite URL for a given sprite type */
export const getPokemonSpriteUrl = (id: number, spriteType: SpriteType): string => {
  switch (spriteType) {
    case 'showdown':
      return `${SPRITE_BASE_URL}/other/showdown/shiny/${id}.gif`
    case 'artwork':
      return `${SPRITE_BASE_URL}/other/official-artwork/shiny/${id}.png`
    case 'home':
      return `${SPRITE_BASE_URL}/other/home/shiny/${id}.png`
    case 'default':
    default:
      return `${SPRITE_BASE_URL}/shiny/${id}.png`
  }
}

/** A Pokémon's number in the given dex (falls back to its National species number) */
export const getEntryDexNumber = (pokemon: PokemonEntry, pokedexName: string): number => {
  return pokemon.dexMap[pokedexName] ?? pokemon.speciesId
}

/** Dex number as shown in the UI: always 4 digits, e.g. 0025 */
export const formatDexNumber = (pokemon: PokemonEntry, pokedexName: string): string => {
  return String(getEntryDexNumber(pokemon, pokedexName)).padStart(4, '0')
}

/** Normalize a raw or already-normalized Pokémon object into a frozen PokemonEntry */
export const normalizePokemonEntry = (raw: StructuredPokemonData | PokemonEntry): PokemonEntry => {
  if ('speciesId' in raw && 'displayName' in raw) {
    return Object.freeze({
      ...raw,
      types: Object.freeze([...raw.types]),
      dexMap: Object.freeze({ ...raw.dexMap })
    })
  }

  return Object.freeze({
    id: raw.id,
    speciesId: raw.id,
    slug: raw.name,
    displayName: formatLegacyPokemonName(raw),
    types: Object.freeze([...raw.types]),
    originRegion: raw.generationIntroduced,
    isRegionalVariant: Boolean(raw.isRegionVariant),
    dexMap: Object.freeze({ ...raw.dexMap })
  })
}

/** Whole-number completion percent, capped at 100 (0 when there is nothing to complete) */
export const toPercent = (caught: number, total: number): number => {
  return total > 0 ? Math.min(100, Math.round((caught / total) * 100)) : 0
}

/** Whether the user asked the OS to reduce motion (false outside the browser) */
export const prefersReducedMotion = (): boolean => {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true
}

/** Lightweight typed debounce utility (replaces lodash/debounce) */
export const debounce = <T extends (...args: never[]) => void>(fn: T, delay: number) => {
  let timeoutId: ReturnType<typeof setTimeout> | null = null

  const debounced = (...args: Parameters<T>) => {
    if (timeoutId !== null) {
      clearTimeout(timeoutId)
    }
    timeoutId = setTimeout(() => {
      timeoutId = null
      fn(...args)
    }, delay)
  }

  debounced.cancel = () => {
    if (timeoutId !== null) {
      clearTimeout(timeoutId)
      timeoutId = null
    }
  }

  return debounced
}

/** The most recently caught Pokémon across every group, each once, newest first */
export const getRecentCaughtIds = (caughtByGroup: Partial<CaughtByGroup>, limit: number): number[] => {
  const latest = new Map<number, number>()
  Object.values(caughtByGroup).forEach((group) => {
    Object.entries(group ?? {}).forEach(([id, entry]) => {
      const pokemonId = Number(id)
      latest.set(pokemonId, Math.max(latest.get(pokemonId) ?? 0, entry.timestamp))
    })
  })
  return [...latest.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([id]) => id)
}
