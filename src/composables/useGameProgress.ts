import { computed } from 'vue'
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

    return [...GAME_GROUP_LIST]
      .filter((game) => !userPreferencesStore.isGameGroupHidden(game.group))
      .sort((a, b) => a.order - b.order)
      .map((game) => {
        const dexList = ALL_POKEDEX_GROUPS.filter((dex) => dex.group === game.group).sort((a, b) => a.order - b.order)

        const dexProgressMap: Record<string, DexProgress> = {}
        const uniqueIds = new Set<number>()
        let uniqueCaught = 0
        let fallbackTotal = 0

        for (const dex of dexList) {
          if (isLoaded) {
            dexProgressMap[dex.pokedexName] = caughtPokemonStore.getDexProgress(dex.pokedexName)
            for (const entry of pokeApiDataStore.getCountedDexEntries(dex.pokedexName)) {
              if (!uniqueIds.has(entry.id)) {
                uniqueIds.add(entry.id)
                if (caughtPokemonStore.isCaught(game.group, entry.id)) {
                  uniqueCaught += 1
                }
              }
            }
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
          groupProgress: { caught, total, percent: toPercent(caught, total), dexCount: dexList.length },
          dexProgressMap
        }
      })
  })

  return { visibleGameChapters }
}
