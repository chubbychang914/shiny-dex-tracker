<template>
  <div class="game-dex-view">
    <div
      v-if="visibleGameChapters.length && activeChapter"
      class="game-dex-shell"
    >
      <SwitchCaseStage
        v-model:active-index="activeIndex"
        :items="stageItems"
      />

      <GameDexDock
        :game="activeChapter.game"
        :dex-list="activeChapter.dexList"
        :group-progress="activeChapter.groupProgress"
        :dex-progress-map="activeChapter.dexProgressMap"
        @select-dex="navigateToGameDex"
      />
    </div>

    <div
      v-else
      class="empty-games"
    >
      <BallMark :size="56" />
      <p class="empty-games__title">All game Pokédexes are hidden</p>
      <p class="empty-games__desc">Turn games back on in Settings under Visible games.</p>
      <button
        type="button"
        class="empty-games__btn"
        @click="router.replace('/settings')"
      >
        Open settings
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import BallMark from '@/components/atoms/BallMark.vue'
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  ALL_POKEDEX_GROUPS,
  GAME_CASE_VISUALS,
  GAME_GROUP_LIST,
  isExcludedByHomeStrict
} from '@/constants/referenceData'
import { useCaughtPokemonStore } from '@/stores/caughtPokemon'
import { usePokeApiDataStore } from '@/stores/pokeApiData'
import { useUserPreferencesStore } from '@/stores/userPreferences/settings'
import type { AllPokedexGroupsItem, GameCaseVisualMeta, GameGroupMeta } from '@/types'
import type { CaseProgressSnapshot } from '@/utils/switchCaseTexture'
import type { SwitchCaseItem } from '@/composables/useSwitchCaseCarousel'
import SwitchCaseStage from '@/components/organisms/games/SwitchCaseStage.vue'
import GameDexDock from '@/components/molecules/cards/GameDexDock.vue'

type GameChapterEntry = {
  game: GameGroupMeta
  visual: GameCaseVisualMeta
  dexList: readonly AllPokedexGroupsItem[]
  groupProgress: CaseProgressSnapshot
  dexProgressMap: Readonly<Record<string, { caught: number; total: number }>>
}

const route = useRoute()
const router = useRouter()
const caughtPokemonStore = useCaughtPokemonStore()
const pokeApiDataStore = usePokeApiDataStore()
const userPreferencesStore = useUserPreferencesStore()

// ******************************
// STATE
// ******************************
// Keyed by group (not index) so hiding/showing other games in Settings keeps the same game selected.
// Mirrored to `?game=` so Back from a dex detail page restores the selection (this view is not keep-alive).
// Read once on setup: reacting to the global route would reset the selection while navigating away.
const activeGroup = ref<string | null>(typeof route.query.game === 'string' ? route.query.game : null)

// ******************************
// COMPUTED
// ******************************
const visibleGameChapters = computed<GameChapterEntry[]>(() => {
  const isLoaded = pokeApiDataStore.isLoaded
  const useStrictHome = userPreferencesStore.homeStrictDex

  return [...GAME_GROUP_LIST]
    .filter((game) => !userPreferencesStore.isGameGroupHidden(game.group))
    .sort((a, b) => a.order - b.order)
    .map((game) => {
      const visual = GAME_CASE_VISUALS[game.group]
      const dexList = ALL_POKEDEX_GROUPS.filter((dex) => dex.group === game.group).sort((a, b) => a.order - b.order)

      const dexProgressMap: Record<string, { caught: number; total: number }> = {}
      const uniqueIds = new Set<number>()
      let uniqueCaught = 0
      let fallbackTotal = 0

      for (const dex of dexList) {
        if (isLoaded) {
          dexProgressMap[dex.pokedexName] = caughtPokemonStore.getDexProgress(dex.pokedexName)
          const entries = pokeApiDataStore.getPokemonListByDex(dex.pokedexName)
          for (const entry of entries) {
            if (useStrictHome && isExcludedByHomeStrict(dex.pokedexName, entry.id)) {
              continue
            }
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
      const percent = total > 0 ? Math.min(100, Math.round((caught / total) * 100)) : 0

      return {
        game,
        visual,
        dexList,
        groupProgress: {
          caught,
          total,
          percent,
          dexCount: dexList.length
        },
        dexProgressMap
      }
    })
})

const stageItems = computed<SwitchCaseItem[]>(() => {
  return visibleGameChapters.value.map((chapter) => ({
    game: chapter.game,
    visual: chapter.visual,
    progress: chapter.groupProgress
  }))
})

const activeIndex = computed({
  get: () =>
    Math.max(
      0,
      visibleGameChapters.value.findIndex((chapter) => chapter.game.group === activeGroup.value)
    ),
  set: (index: number) => {
    const group = visibleGameChapters.value[index]?.game.group
    if (!group || group === activeGroup.value) return
    activeGroup.value = group
    router.replace({ query: { ...route.query, game: group } })
  }
})

const activeChapter = computed(() => visibleGameChapters.value[activeIndex.value])

// ******************************
// METHODS
// ******************************
const navigateToGameDex = (pokedexName: string) => {
  router.push(`/game-dex/${pokedexName}`)
}
</script>

<style lang="scss" scoped>
.game-dex-view {
  width: 100%;
  height: 100%;
  overflow-y: auto;
  padding: $Space3 $Space4 $Space5;
}

.game-dex-shell {
  width: 100%;
  max-width: 640px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: $Space3;
}

.empty-games {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  text-align: center;
  gap: $Space3;
  padding: $Space6 $Space4;

  &__title {
    @include text-title;
    color: $Ink;
  }

  &__desc {
    @include text-body;
    color: $InkMuted;
    max-width: 280px;
  }

  &__btn {
    min-height: $SizeTap;
    padding: 0 $Space4;
    border-radius: $RadiusMd;
    background-color: $Surface1;
    box-shadow: inset 0 0 0 1px $BorderStrong;
    color: $Ink;
    @include text-label;
    @include pressable;
    @include focus-ring;
  }
}
</style>
