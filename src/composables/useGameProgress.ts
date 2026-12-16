import { computed, toRaw } from 'vue'
import { ALL_POKEDEX_GROUPS, GAME_CARD_VISUALS, GAME_GROUP_LIST } from '@/constants/referenceData'
import { useCaughtPokemonStore } from '@/stores/caughtPokemon'
import { usePokeApiDataStore } from '@/stores/pokeApiData'
import { useUserPreferencesStore } from '@/stores/userPreferences/settings'
import type { AllPokedexGroupsItem, GameCardVisualMeta, GameGroupMeta, GameProgressSnapshot } from '@/types'
import { toPercent } from '@/utils/helpers'

export type DexProgress = { caught: number; total: number }

export type GameChapterEntry = {
  game: GameGroupMeta
  visual: GameCardVisualMeta
  dexList: readonly AllPokedexGroupsItem[]
  groupProgress: GameProgressSnapshot
  dexProgressMap: Readonly<Record<string, DexProgress>>
}

const SORTED_GAME_GROUPS: readonly GameGroupMeta[] = [...GAME_GROUP_LIST].sort((a, b) => a.order - b.order)

const DEXES_BY_GROUP = new Map<string, readonly AllPokedexGroupsItem[]>(
  SORTED_GAME_GROUPS.map((game) => [
    game.group,
    ALL_POKEDEX_GROUPS.filter((dex) => dex.group === game.group).sort((a, b) => a.order - b.order)
  ])
)

/**
 * Visible game groups in display order with their shiny progress. Shared by the Games tab and Home.
 * A group's total counts each Pokémon once across its Base + DLC dexes (HOME-style). Before the catalog
 * loads, totals come from the dex configs so the cards never show 0 / 0.
 */
export const useGameProgress = () => {
  const caughtPokemonStore = useCaughtPokemonStore()
  const pokeApiDataStore = usePokeApiDataStore()
  const userPreferencesStore = useUserPreferencesStore()

  const visibleGameChapters = computed<GameChapterEntry[]>(() => {
    const isLoaded = pokeApiDataStore.isLoaded
    const useStrictHome = userPreferencesStore.homeStrictDex

    return SORTED_GAME_GROUPS.filter((game) => !userPreferencesStore.isGameGroupHidden(game.group)).map((game) => {
      const dexList = DEXES_BY_GROUP.get(game.group) ?? []

      const dexProgressMap: Record<string, DexProgress> = {}
      const uniqueIds = new Set<number>()
      // Track a single reactive version per game group instead of thousands of Proxy entry reads
      void caughtPokemonStore.getGroupVersion(game.group)
      const groupMap = toRaw(caughtPokemonStore.caughtByGroup[game.group]) ?? {}
      let uniqueCaught = 0
      let fallbackTotal = 0

      for (const dex of dexList) {
        if (isLoaded) {
          const entries = pokeApiDataStore.getCountedDexEntries(dex.pokedexName)
          let dexCaught = 0
          for (const entry of entries) {
            const isEntryCaught = Boolean(groupMap[entry.id])
            if (isEntryCaught) dexCaught += 1
            if (!uniqueIds.has(entry.id)) {
              uniqueIds.add(entry.id)
              if (isEntryCaught) uniqueCaught += 1
            }
          }
          dexProgressMap[dex.pokedexName] = { caught: dexCaught, total: entries.length }
        } else {
          const excludedCount = useStrictHome ? (dex.homeExcludedIds?.length ?? 0) : 0
          const total = Math.max(0, dex.pokemonEntries - excludedCount)
          dexProgressMap[dex.pokedexName] = { caught: 0, total }
          fallbackTotal += total
        }
      }

      const total = isLoaded ? uniqueIds.size : fallbackTotal
      const caught = isLoaded ? uniqueCaught : Math.min(total, caughtPokemonStore.getGroupCaughtCount(game.group))

      return {
        game,
        visual: GAME_CARD_VISUALS[game.group],
        dexList,
        groupProgress: { caught, total, percent: toPercent(caught, total) },
        dexProgressMap
      }
    })
  })

  return { visibleGameChapters }
}
