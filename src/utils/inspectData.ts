import { GAME_GROUP_LIST, getDexGroupByPokedexName } from '@/constants/referenceData'
import { preloadSpriteImage, preloadSpriteImages } from '@/utils/spritePreload'
import type { DexGroup, PokemonEntry, SpriteType } from '@/types'

// ******************************
// GENERATED DATA SHAPES (public/data, see docs/data-and-storage.md)
// ******************************
export type EvolutionNode = {
  id: number
  steps: readonly { to: EvolutionNode; condition: string | null }[]
}

export type EvolutionData = {
  chains: Readonly<Record<string, EvolutionNode>>
  byPokemon: Readonly<Record<string, number>>
}

export type MoveData = Readonly<Record<string, { name: string; type: string }>>

export type PokemonDetail = {
  /** [level, moveId]; level 0 means learned on evolution */
  moves: readonly (readonly [number, number])[]
  entries: readonly { version: string; text: string }[]
}

export type GroupDetails = Readonly<Record<string, PokemonDetail>>

export type GameGroup = Exclude<DexGroup, 'national'>

// ******************************
// VIEW SHAPES
// ******************************
export type EvolutionStage = {
  id: number
  /** 0 for the base form, 1 for its evolutions, … */
  depth: number
  /** How it evolves from the stage before; null for the base form */
  condition: string | null
}

export type LevelUpMove = {
  level: number
  /** "Evolve" for moves learned on evolution, else "Lv. 12" */
  label: string
  name: string
  type: string
}

// ******************************
// LAZY LOADING (all files are precached by the service worker)
// ******************************
const cache = new Map<string, Promise<unknown>>()

const loadJson = <T>(path: string): Promise<T> => {
  let pending = cache.get(path) as Promise<T> | undefined
  if (!pending) {
    pending = fetch(`${import.meta.env.BASE_URL}${path}`).then((response) => {
      if (!response.ok) throw new Error(`Failed to load ${path} (${response.status})`)
      return response.json() as Promise<T>
    })
    // A failed request may be retried next time
    pending.catch(() => cache.delete(path))
    cache.set(path, pending)
  }
  return pending
}

export const loadEvolutions = () => loadJson<EvolutionData>('data/evolutions.json')
export const loadMoves = () => loadJson<MoveData>('data/moves.json')
export const loadGroupDetails = (group: GameGroup) => loadJson<GroupDetails>(`data/details/${group}.json`)

export const warmInspect = (id: number, style: SpriteType, isShiny: boolean) => {
  void import('@/components/organisms/inspect/PokemonInspect.vue').catch(() => undefined)
  void preloadSpriteImage(id, style, isShiny)
  loadEvolutions()
    .then((data) =>
      preloadSpriteImages(
        getEvolutionStages(data, id).map((stage) => stage.id),
        style,
        isShiny
      )
    )
    .catch(() => undefined)
}

/** Test hook: forget every loaded file */
export const clearInspectDataCache = () => cache.clear()

// ******************************
// PURE HELPERS
// ******************************
/**
 * Every member of a Pokémon's evolution family, base form first, branches in data order (Eevee's eight
 * evolutions all sit at depth 1). A Pokémon with no family returns just itself.
 */
export const getEvolutionStages = (data: EvolutionData, id: number): EvolutionStage[] => {
  const rootId = data.byPokemon[String(id)]
  const root = rootId === undefined ? undefined : data.chains[String(rootId)]
  if (!root) return [{ id, depth: 0, condition: null }]

  const stages: EvolutionStage[] = []
  const walk = (node: EvolutionNode, depth: number, condition: string | null) => {
    stages.push({ id: node.id, depth, condition })
    node.steps.forEach((step) => walk(step.to, depth + 1, step.condition))
  }
  walk(root, 0, null)
  return stages
}

/** Level-up moves in learn order: evolution moves first, then by level */
export const getLevelUpMoves = (details: GroupDetails, moves: MoveData, id: number): LevelUpMove[] => {
  const detail = details[String(id)]
  if (!detail) return []
  return [...detail.moves]
    .sort((a, b) => a[0] - b[0])
    .map(([level, moveId]) => {
      const move = moves[String(moveId)]
      return {
        level,
        label: level === 0 ? 'Evolve' : `Lv. ${level}`,
        name: move?.name ?? 'Unknown move',
        type: move?.type ?? 'normal'
      }
    })
}

export const getDexEntries = (details: GroupDetails, id: number): PokemonDetail['entries'] => {
  return details[String(id)]?.entries ?? []
}

/** The game groups whose Pokédexes list this Pokémon, newest game first */
export const getInspectGroups = (entry: PokemonEntry): GameGroup[] => {
  const groups = new Set<DexGroup>(Object.keys(entry.dexMap).map(getDexGroupByPokedexName))
  return GAME_GROUP_LIST.map((game) => game.group).filter((group) => groups.has(group))
}
