<template>
  <section
    class="game-deck"
    aria-label="Games"
  >
    <div
      ref="trackRef"
      class="game-deck__track"
      @scroll.passive="handleScroll"
    >
      <button
        v-for="(chapter, idx) in chapters"
        :key="chapter.game.group"
        :ref="(el) => setCardRef(el as HTMLElement | null, idx)"
        type="button"
        class="game-card"
        :class="{ 'is-active': idx === activeIndex }"
        :data-game-scope="chapter.game.group"
        :aria-label="cardLabel(chapter, idx)"
        @click="handleCardClick(idx)"
      >
        <span class="game-card__top">
          <span class="game-card__icons">
            <img
              v-for="iconKey in chapter.game.gameIconList"
              :key="iconKey"
              :src="GAME_ICONS[iconKey]"
              alt=""
            />
          </span>
          <span class="game-card__percent">{{ chapter.groupProgress.percent }}%</span>
        </span>

        <span class="game-card__art">
          <img
            v-for="mascotId in chapter.visual.mascotIds"
            :key="mascotId"
            class="game-card__mascot"
            :class="{ 'is-pixel': isPixelSpriteStyle }"
            :src="getPokemonSpriteUrl(mascotId, spriteStyle, showShinySprites)"
            alt=""
            decoding="async"
            crossorigin="anonymous"
            draggable="false"
          />
        </span>

        <span class="game-card__titles">
          <strong class="game-card__title">{{ chapter.game.displayName }}</strong>
          <span class="game-card__subtitle">{{ chapter.visual.subtitle }}</span>
        </span>

        <span class="game-card__dexes">
          <span
            v-for="dex in chapter.dexList"
            :key="dex.pokedexName"
            class="game-card__dex"
          >
            <span class="game-card__dex-tag">{{ dex.dexTag ?? 'Base' }}</span>
            <span class="game-card__dex-name">{{ dex.displayName }}</span>
            <span class="game-card__dex-pct">{{ dexPercent(chapter, dex.pokedexName) }}%</span>
          </span>
        </span>

        <span
          class="game-card__bar"
          aria-hidden="true"
        >
          <span
            class="game-card__bar-fill"
            :style="{ width: `${chapter.groupProgress.percent}%` }"
          />
        </span>

        <span class="game-card__footer">
          <span class="game-card__count">
            {{ chapter.groupProgress.caught }} / {{ chapter.groupProgress.total }} shinies
          </span>
          <span
            class="game-card__cta"
            aria-hidden="true"
          >
            Stats
            <AppIcon
              name="chevron"
              :size="16"
            />
          </span>
        </span>
      </button>
    </div>

    <div
      class="jump-pills"
      role="tablist"
      aria-label="Select game"
    >
      <button
        v-for="(chapter, idx) in chapters"
        :key="chapter.game.group"
        type="button"
        role="tab"
        :aria-selected="idx === activeIndex"
        class="jump-pills__btn"
        :class="{ 'jump-pills__btn--active': idx === activeIndex }"
        @click="selectIndex(idx)"
      >
        {{ chapter.game.shortName }}
      </button>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { GAME_ICONS } from '@/constants/referenceData'
import { useUserPreferencesStore } from '@/stores/userPreferences/settings'
import type { GameChapterEntry } from '@/composables/useGameProgress'
import { debounce, getPokemonSpriteUrl, prefersReducedMotion, toPercent } from '@/utils/helpers'
import AppIcon from '@/components/atoms/AppIcon.vue'

const props = defineProps<{
  chapters: readonly GameChapterEntry[]
  activeIndex: number
}>()

const emit = defineEmits<{
  'update:activeIndex': [index: number]
  open: [index: number]
}>()

const userPreferencesStore = useUserPreferencesStore()

// ******************************
// STATE
// ******************************
const trackRef = ref<HTMLElement | null>(null)
const cardRefs: (HTMLElement | null)[] = []
// Set while the deck scrolls itself to a card, so that scroll doesn't re-select the cards it passes
let isProgrammaticScroll = false
let programmaticTimer: ReturnType<typeof setTimeout> | null = null

const spriteStyle = computed(() => userPreferencesStore.spriteStyle)
const showShinySprites = computed(() => userPreferencesStore.showShinySprites)
const isPixelSpriteStyle = computed(() => spriteStyle.value === 'default')

// ******************************
// METHODS
// ******************************
const setCardRef = (el: HTMLElement | null, idx: number) => {
  cardRefs[idx] = el
}

const dexPercent = (chapter: GameChapterEntry, pokedexName: string) => {
  const progress = chapter.dexProgressMap[pokedexName]
  return progress ? toPercent(progress.caught, progress.total) : 0
}

const cardLabel = (chapter: GameChapterEntry, idx: number) => {
  const { caught, total } = chapter.groupProgress
  const action = idx === props.activeIndex ? 'Open stats' : 'Select'
  return `${chapter.game.displayName}, ${caught} / ${total} shinies. ${action}`
}

// Scrolls so the card sits in the centre of the track (scroll-snap keeps it there)
const scrollToCard = (idx: number, smooth: boolean) => {
  const track = trackRef.value
  const card = cardRefs[idx]
  if (!track || !card) return
  const left = card.offsetLeft - (track.clientWidth - card.offsetWidth) / 2
  isProgrammaticScroll = true
  if (programmaticTimer !== null) clearTimeout(programmaticTimer)
  programmaticTimer = setTimeout(() => {
    isProgrammaticScroll = false
    programmaticTimer = null
  }, 450)
  track.scrollTo?.({ left, behavior: smooth && !prefersReducedMotion() ? 'smooth' : 'auto' })
}

const selectIndex = (idx: number) => {
  if (idx === props.activeIndex) return
  emit('update:activeIndex', idx)
}

const handleCardClick = (idx: number) => {
  if (idx === props.activeIndex) {
    emit('open', idx)
  } else {
    selectIndex(idx)
  }
}

// When a swipe settles, the card nearest the centre becomes the selected game
const settleScroll = debounce(() => {
  const track = trackRef.value
  if (!track || isProgrammaticScroll) return
  const centre = track.scrollLeft + track.clientWidth / 2
  let nearest = props.activeIndex
  let nearestDistance = Infinity
  cardRefs.forEach((card, idx) => {
    if (!card) return
    const distance = Math.abs(card.offsetLeft + card.offsetWidth / 2 - centre)
    if (distance < nearestDistance) {
      nearest = idx
      nearestDistance = distance
    }
  })
  selectIndex(nearest)
}, 90)

const handleScroll = () => {
  settleScroll()
}

/** The selected card's on-screen box, for the flip into stats */
const getCardElement = (idx: number): HTMLElement | null => cardRefs[idx] ?? null

defineExpose({ getCardElement })

// ******************************
// WATCHERS & LIFECYCLE
// ******************************
watch(
  () => props.activeIndex,
  (idx) => {
    nextTick(() => scrollToCard(idx, true))
  }
)

onMounted(() => {
  scrollToCard(props.activeIndex, false)
})

onBeforeUnmount(() => {
  settleScroll.cancel()
  if (programmaticTimer !== null) clearTimeout(programmaticTimer)
})
</script>

<style lang="scss" scoped>
.game-deck {
  --card-w: min(78vw, 320px);

  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  gap: $Space3;
  padding-bottom: calc(#{$Space3} + var(--dock-clearance, 0px));

  &__track {
    flex: 1;
    min-height: 0;
    display: flex;
    align-items: center;
    gap: $Space3;
    padding: $Space2 calc((100% - var(--card-w)) / 2);
    overflow-x: auto;
    overflow-y: hidden;
    scroll-snap-type: x mandatory;
    overscroll-behavior-x: contain;
    scrollbar-width: none;

    &::-webkit-scrollbar {
      display: none;
    }
  }
}

// A trading card in its game's colour (data-game-scope remaps the accent tokens)
.game-card {
  flex-shrink: 0;
  width: var(--card-w);
  height: 100%;
  max-height: 520px;
  padding: $Space4;
  display: flex;
  flex-direction: column;
  gap: $Space3;
  text-align: left;
  color: $Ink;
  scroll-snap-align: center;
  @include card-frame;
  background-image: $HdKeyLight, linear-gradient(165deg, $AccentSoft 0%, transparent 55%);
  opacity: 0.72;
  transform: scale(0.92);
  transition:
    transform $DurSheet $EaseSpring,
    opacity $DurBase $EaseOut;
  -webkit-tap-highlight-color: transparent;
  @include focus-ring;

  &.is-active {
    opacity: 1;
    transform: scale(1);
  }

  &.is-active:active {
    transform: scale(0.97);
    transition-duration: $DurFast;
  }

  &__top {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  &__icons {
    display: flex;
    gap: $Space1;

    img {
      width: 28px;
      height: 28px;
      border-radius: calc(#{$RadiusCard} / 2);
      object-fit: contain;
    }
  }

  &__percent {
    padding: 2px $Space3;
    border-radius: $RadiusPill;
    background-color: $Accent;
    color: $OnAccent;
    @include text-label;
    font-variant-numeric: tabular-nums;
  }

  &__art {
    flex: 1;
    min-height: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: $Space2;
    border-radius: $RadiusCard;
    background-color: $Surface0;
    background-image: var(--meadow-ground-image);
    background-size: 48px 48px;
    box-shadow: inset 0 0 0 1px $Border;
  }

  &__mascot {
    width: min(42%, 120px);
    aspect-ratio: 1;
    object-fit: contain;
    filter: drop-shadow(0 4px 6px $MeadowShadow);

    &.is-pixel {
      @include pixel-art;
    }
  }

  &__titles {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  &__title {
    @include text-title;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__subtitle {
    @include text-caption;
    color: $InkMuted;
  }

  &__dexes {
    display: flex;
    flex-direction: column;
    gap: $Space1;
  }

  &__dex {
    display: flex;
    align-items: center;
    gap: $Space2;
    @include text-caption;
  }

  &__dex-tag {
    flex-shrink: 0;
    padding: 0 $Space2;
    border-radius: $RadiusPill;
    background-color: $AccentSoft;
    color: $AccentInk;
    font-weight: 700;
  }

  &__dex-name {
    flex: 1;
    min-width: 0;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__dex-pct {
    font-variant-numeric: tabular-nums;
    color: $InkMuted;
  }

  &__bar {
    display: block;
    height: 8px;
    border-radius: $RadiusPill;
    background-color: $Surface2;
    overflow: hidden;
  }

  &__bar-fill {
    display: block;
    height: 100%;
    border-radius: inherit;
    background-color: $Accent;
    transition: width $DurBase $EaseOut;
  }

  &__footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: $Space2;
  }

  &__count {
    @include text-label;
    font-variant-numeric: tabular-nums;
  }

  &__cta {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    @include text-label;
    color: $AccentInk;
  }
}

.jump-pills {
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: minmax(48px, 60px);
  justify-content: center;
  justify-content: safe center;
  gap: $Space2;
  padding: 0 $Space4;
  overflow-x: auto;
  scrollbar-width: none;

  &__btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: $SizeTap;
    padding: 0 $Space1;
    border-radius: $RadiusPill;
    white-space: nowrap;
    @include text-label;
    color: $Ink;
    @include meadow-card;
    @include pressable;
    @include focus-ring;

    &--active {
      background-color: $Accent;
      border-color: $Accent;
      color: $OnAccent;
    }
  }
}
</style>
