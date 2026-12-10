<template>
  <div class="game-dex-view">
    <div
      v-if="visibleGameChapters.length && activeChapter"
      class="game-dex-shell"
    >
      <SwitchCaseStage
        ref="stageRef"
        v-model:active-index="activeIndex"
        :items="stageItems"
        :flip-state="flipState"
        :paused="flipState === 'back'"
        :on-flip-progress="applyMorphFrame"
        :inert="flipState === 'back'"
        :aria-hidden="flipState === 'back'"
        @open-active="handleOpenActiveCase"
        @flip-complete="handleFlipComplete"
      />

      <div
        v-if="flipState !== 'front'"
        ref="statsLayerRef"
        class="game-dex-stats-layer"
        :inert="flipState !== 'back'"
        :aria-hidden="flipState !== 'back'"
      >
        <GameDexStats
          :game="activeChapter.game"
          :visual="activeChapter.visual"
          :dex-list="activeChapter.dexList"
          :group-progress="activeChapter.groupProgress"
          :dex-progress-map="activeChapter.dexProgressMap"
          :active="flipState === 'back'"
          @back="handleCloseStats"
          @select-dex="navigateToGameDex"
        />
      </div>

      <div
        v-if="isMorphing"
        ref="morphRimRef"
        class="game-dex-morph-rim"
        aria-hidden="true"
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
import { computed, nextTick, ref, watch } from 'vue'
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
import {
  computeMorphFrame,
  type CaseFlipState,
  type CaseScreenRect,
  type SwitchCaseItem
} from '@/composables/useSwitchCaseCarousel'
import SwitchCaseStage from '@/components/organisms/games/SwitchCaseStage.vue'
import GameDexStats from '@/components/organisms/games/GameDexStats.vue'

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
const flipState = ref<CaseFlipState>(route.query.view === 'stats' ? 'back' : 'front')
const openedFromCarousel = ref(false)
const stageRef = ref<InstanceType<typeof SwitchCaseStage> | null>(null)
const statsLayerRef = ref<HTMLElement | null>(null)
const morphRimRef = ref<HTMLElement | null>(null)

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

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
const isMorphing = computed(() => flipState.value === 'flipping-to-back' || flipState.value === 'flipping-to-front')

const activeAccent = computed(() => {
  const chapter = activeChapter.value
  if (!chapter) return '#f5c451'
  return chapter.groupProgress.percent >= 100 ? '#f5c451' : chapter.visual.accentColor
})

const activeGlow = computed(() => {
  const chapter = activeChapter.value
  if (!chapter) return 'rgba(245, 196, 81, 0.3)'
  return chapter.groupProgress.percent >= 100 ? 'rgba(245, 196, 81, 0.36)' : chapter.visual.glowColor
})

// ******************************
// METHODS
// ******************************
const getFallbackRect = (): CaseScreenRect => {
  const stageWidth = statsLayerRef.value?.clientWidth || 390
  const stageHeight = statsLayerRef.value?.clientHeight || 724
  const width = Math.min(210, stageWidth * 0.65)
  const height = Math.min(340, stageHeight * 0.55)
  return {
    left: (stageWidth - width) / 2,
    top: (stageHeight - height) / 2,
    width,
    height,
    stageWidth,
    stageHeight
  }
}

const applyMorphFrame = (progress: number, rect: CaseScreenRect | null) => {
  const layer = statsLayerRef.value
  const rim = morphRimRef.value
  if (!layer) return

  const targetRect = rect ?? stageRef.value?.getActiveCaseRect() ?? getFallbackRect()
  const frame = computeMorphFrame(progress, targetRect)

  if (!frame.visible) {
    layer.style.visibility = 'hidden'
    layer.style.opacity = '0'
    layer.style.pointerEvents = 'none'
    if (rim) {
      rim.style.visibility = 'hidden'
      rim.style.opacity = '0'
    }
    return
  }

  layer.style.visibility = 'visible'
  layer.style.opacity = '1'
  layer.style.pointerEvents = 'none'
  layer.style.clipPath = `inset(${frame.top.toFixed(1)}px ${frame.right.toFixed(1)}px ${frame.bottom.toFixed(1)}px ${frame.left.toFixed(1)}px round ${frame.radius.toFixed(1)}px)`
  layer.style.transformOrigin = `${frame.pivotX.toFixed(1)}px ${frame.pivotY.toFixed(1)}px`
  layer.style.transform = `perspective(1100px) rotateY(${frame.rotateYDeg.toFixed(2)}deg)`
  layer.style.setProperty('--morph-content-opacity', frame.contentOpacity.toFixed(3))

  if (rim) {
    rim.style.visibility = 'visible'
    rim.style.top = `${frame.top.toFixed(1)}px`
    rim.style.right = `${frame.right.toFixed(1)}px`
    rim.style.bottom = `${frame.bottom.toFixed(1)}px`
    rim.style.left = `${frame.left.toFixed(1)}px`
    rim.style.borderRadius = `${frame.radius.toFixed(1)}px`
    rim.style.borderColor = activeAccent.value
    rim.style.boxShadow = `0 22px 48px rgba(0, 0, 0, 0.52), 0 0 24px ${activeGlow.value}`
    rim.style.opacity = frame.rimOpacity.toFixed(3)
    rim.style.transform = `perspective(1100px) rotateY(${frame.rotateYDeg.toFixed(2)}deg)`
  }
}

const clearMorphStyles = () => {
  const layer = statsLayerRef.value
  if (!layer) return
  layer.style.removeProperty('visibility')
  layer.style.removeProperty('opacity')
  layer.style.removeProperty('pointer-events')
  layer.style.removeProperty('clip-path')
  layer.style.removeProperty('transform-origin')
  layer.style.removeProperty('transform')
  layer.style.removeProperty('--morph-content-opacity')
}

const enterStatsView = () => {
  if (!activeChapter.value) return
  flipState.value = 'back'
  clearMorphStyles()
  openedFromCarousel.value = true
  router.push({
    query: { ...route.query, game: activeChapter.value.game.group, view: 'stats' }
  })
}

const handleOpenActiveCase = () => {
  if (flipState.value !== 'front' || !activeChapter.value) return
  if (prefersReducedMotion()) {
    enterStatsView()
    return
  }
  flipState.value = 'flipping-to-back'
  nextTick(() => {
    applyMorphFrame(0, stageRef.value?.getActiveCaseRect() ?? null)
  })
}

const handleFlipComplete = (side: 'front' | 'back') => {
  if (side === 'back' && flipState.value === 'flipping-to-back') {
    enterStatsView()
  } else if (side === 'front' && flipState.value === 'flipping-to-front') {
    flipState.value = 'front'
    clearMorphStyles()
    nextTick(() => {
      stageRef.value?.focusStage()
    })
  }
}

const handleCloseStats = () => {
  if (flipState.value !== 'back') return
  const reduced = prefersReducedMotion()
  flipState.value = reduced ? 'front' : 'flipping-to-front'

  if (openedFromCarousel.value) {
    openedFromCarousel.value = false
    router.back()
  } else {
    router.replace({ query: activeChapter.value ? { game: activeChapter.value.game.group } : {} })
  }

  if (reduced) {
    clearMorphStyles()
    nextTick(() => {
      stageRef.value?.focusStage()
    })
  } else {
    nextTick(() => {
      applyMorphFrame(1, stageRef.value?.getActiveCaseRect() ?? null)
    })
  }
}

const navigateToGameDex = (pokedexName: string) => {
  router.push(`/game-dex/${pokedexName}`)
}

// ******************************
// WATCHERS
// ******************************
watch(
  () => route.query.view,
  (view) => {
    if (route.name !== 'GameDexList') return
    if (view !== 'stats' && flipState.value === 'back') {
      openedFromCarousel.value = false
      const reduced = prefersReducedMotion()
      flipState.value = reduced ? 'front' : 'flipping-to-front'
      if (reduced) {
        clearMorphStyles()
        nextTick(() => {
          stageRef.value?.focusStage()
        })
      } else {
        nextTick(() => {
          applyMorphFrame(1, stageRef.value?.getActiveCaseRect() ?? null)
        })
      }
    } else if (view === 'stats' && flipState.value === 'front' && activeChapter.value) {
      flipState.value = 'back'
      nextTick(() => {
        clearMorphStyles()
      })
    }
  }
)

watch(
  () => visibleGameChapters.value.length,
  (count) => {
    if (count === 0) {
      flipState.value = 'front'
    }
  }
)
</script>

<style lang="scss" scoped>
.game-dex-view {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  padding: 0;
}

.game-dex-shell {
  position: relative;
  width: 100%;
  height: 100%;
}

.game-dex-stats-layer {
  position: absolute;
  inset: 0;
  z-index: 10;
  will-change: transform, clip-path, opacity;
}

.game-dex-morph-rim {
  position: absolute;
  z-index: 11;
  pointer-events: none;
  border-style: solid;
  border-width: 1.5px;
  will-change: transform, opacity;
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
