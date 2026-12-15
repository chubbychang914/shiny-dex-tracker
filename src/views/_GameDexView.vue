<template>
  <div
    ref="rootRef"
    class="game-dex-view"
  >
    <div
      v-if="visibleGameChapters.length && activeChapter"
      class="game-dex-shell"
    >
      <GameCardDeck
        ref="deckRef"
        v-model:active-index="activeIndex"
        :chapters="visibleGameChapters"
        :inert="flipState !== 'front'"
        :aria-hidden="flipState === 'back'"
        @open="handleOpenCard"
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
          @back="leaveStats"
          @select-dex="navigateToGameDex"
        />
      </div>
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
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import gsap from 'gsap'
import { useThemeStore } from '@/stores/userPreferences/theme'
import { useGameProgress } from '@/composables/useGameProgress'
import { prefersReducedMotion } from '@/utils/helpers'
import BallMark from '@/components/atoms/BallMark.vue'
import GameCardDeck from '@/components/organisms/games/GameCardDeck.vue'
import GameDexStats from '@/components/organisms/games/GameDexStats.vue'

// front: the card deck · opening / closing: the card flips into (or out of) the stats view · back: stats
type StatsFlipState = 'front' | 'opening' | 'back' | 'closing'

const CARD_PERSPECTIVE = 1400
const PAGE_PERSPECTIVE = 1400

const route = useRoute()
const router = useRouter()
const themeStore = useThemeStore()
const { visibleGameChapters } = useGameProgress()

// ******************************
// STATE
// ******************************
// Keyed by group (not index) so hiding/showing other games in Settings keeps the same game selected.
// Mirrored to `?game=` so Back from a dex detail page restores the selection (this view is not keep-alive).
// Read once on setup: reacting to the global route would reset the selection while navigating away.
const activeGroup = ref<string | null>(typeof route.query.game === 'string' ? route.query.game : null)
const flipState = ref<StatsFlipState>(route.query.view === 'stats' ? 'back' : 'front')
const rootRef = ref<HTMLElement | null>(null)
const deckRef = ref<InstanceType<typeof GameCardDeck> | null>(null)
const statsLayerRef = ref<HTMLElement | null>(null)
let flipTimeline: gsap.core.Timeline | null = null

// ******************************
// COMPUTED
// ******************************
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
// FLIP (README: Motion — cards spring as they arrive)
// ******************************
const activeCard = () => deckRef.value?.getCardElement(activeIndex.value) ?? null

// The active card's box inside this view, as a clip-path inset
const cardInset = (card: HTMLElement): string => {
  const root = rootRef.value?.getBoundingClientRect()
  const box = card.getBoundingClientRect()
  if (!root) return 'inset(0px round 16px)'
  const top = box.top - root.top
  const left = box.left - root.left
  const right = root.right - box.right
  const bottom = root.bottom - box.bottom
  return `inset(${top}px ${right}px ${bottom}px ${left}px round 16px)`
}

const killFlip = () => {
  flipTimeline?.kill()
  flipTimeline = null
  const card = activeCard()
  if (card) gsap.set(card, { clearProps: 'transform' })
  if (statsLayerRef.value) gsap.set(statsLayerRef.value, { clearProps: 'all' })
}

const enterStatsView = () => {
  if (!activeChapter.value) return
  killFlip()
  flipState.value = 'back'
  router.push({ query: { ...route.query, game: activeChapter.value.game.group, view: 'stats' } })
}

const handleOpenCard = async () => {
  if (flipState.value !== 'front' || !activeChapter.value) return
  if (prefersReducedMotion()) {
    enterStatsView()
    return
  }

  flipState.value = 'opening'
  await nextTick()
  const card = activeCard()
  const layer = statsLayerRef.value
  if (!card || !layer) {
    enterStatsView()
    return
  }

  // The card turns edge-on, then the stats page turns in from its spot and springs out to fill the screen.
  // Perspective is set up front: tweening it from 0 would balloon the card mid-turn.
  gsap.set(card, { transformPerspective: CARD_PERSPECTIVE })
  flipTimeline = gsap
    .timeline({ onComplete: enterStatsView })
    .to(card, { rotateY: 90, duration: 0.16, ease: 'power2.in' })
    .fromTo(
      layer,
      { clipPath: cardInset(card), rotateY: -70, transformPerspective: PAGE_PERSPECTIVE, autoAlpha: 1 },
      { clipPath: 'inset(0px 0px 0px 0px round 0px)', rotateY: 0, duration: 0.46, ease: 'back.out(1.25)' }
    )
}

const startCloseFlip = async () => {
  if (prefersReducedMotion()) {
    killFlip()
    flipState.value = 'front'
    return
  }

  flipState.value = 'closing'
  await nextTick()
  const card = activeCard()
  const layer = statsLayerRef.value
  if (!card || !layer) {
    flipState.value = 'front'
    return
  }
  gsap.set(layer, { transformPerspective: PAGE_PERSPECTIVE })

  gsap.set(card, { rotateY: 90, transformPerspective: CARD_PERSPECTIVE })
  flipTimeline = gsap
    .timeline({
      onComplete: () => {
        killFlip()
        flipState.value = 'front'
      }
    })
    .to(layer, { clipPath: cardInset(card), rotateY: -70, duration: 0.24, ease: 'power2.in' })
    .set(layer, { autoAlpha: 0 })
    .to(card, { rotateY: 0, duration: 0.32, ease: 'back.out(1.6)' })
}

// Back / Escape: return to the deck through history when the stats entry was pushed from it
const leaveStats = () => {
  if (flipState.value !== 'back') return
  const back = router.options.history.state?.back
  if (typeof back === 'string' && back.startsWith('/game-dex') && !back.includes('view=stats')) {
    router.back()
  } else {
    router.replace({ query: activeChapter.value ? { game: activeChapter.value.game.group } : {} })
  }
}

const navigateToGameDex = (pokedexName: string) => {
  router.push(`/game-dex/${pokedexName}`)
}

// ******************************
// WATCHERS
// ******************************
// The route owns the stats view: leaving ?view=stats (Back, the navbar, Escape) flips back to the deck
watch(
  () => route.query.view,
  (view) => {
    if (route.name !== 'GameDexList') return
    if (view !== 'stats' && flipState.value === 'back') {
      startCloseFlip()
    } else if (view === 'stats' && flipState.value === 'front' && activeChapter.value) {
      flipState.value = 'back'
    }
  }
)

watch(
  () => visibleGameChapters.value.length,
  (count) => {
    if (count === 0) {
      killFlip()
      flipState.value = 'front'
    }
  }
)

// The selected game's colour becomes the accent (README: Game colours)
watch(
  () => activeChapter.value?.game.group ?? null,
  (group) => {
    if (route.name === 'GameDexList') themeStore.setGameAccent(group)
  },
  { immediate: true }
)

onBeforeUnmount(() => {
  flipTimeline?.kill()
})
</script>

<style lang="scss" scoped>
.game-dex-view {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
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
  will-change: transform, clip-path;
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
    @include meadow-card;
    color: $Ink;
    @include text-label;
    @include pressable;
    @include focus-ring;
  }
}
</style>
