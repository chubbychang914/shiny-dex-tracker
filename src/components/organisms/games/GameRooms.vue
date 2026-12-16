<template>
  <section
    class="game-rooms"
    :class="{ 'game-rooms--stats-open': statsOpen }"
    aria-label="Games"
  >
    <div class="game-rooms__viewport">
      <div
        ref="containerRef"
        class="game-rooms__stage"
        role="group"
        tabindex="0"
        aria-roledescription="carousel"
        :aria-label="stageLabel"
        @pointerdown="handlePointerDown"
        @pointermove="handlePointerMove"
        @pointerup="handlePointerUp"
        @pointercancel="handlePointerUp"
        @keydown.left.prevent="goBy(-1)"
        @keydown.right.prevent="goBy(1)"
        @keydown.enter.prevent="emit('open', activeIndex)"
      />
      <button
        type="button"
        class="room-arrow room-arrow--prev"
        :class="{ 'room-arrow--hidden': chapters.length < 2 }"
        :disabled="chapters.length < 2"
        aria-label="Previous game"
        @click="goBy(-1)"
      >
        <AppIcon
          name="chevron"
          :size="22"
        />
      </button>
      <button
        type="button"
        class="room-arrow room-arrow--next"
        :class="{ 'room-arrow--hidden': chapters.length < 2 }"
        :disabled="chapters.length < 2"
        aria-label="Next game"
        @click="goBy(1)"
      >
        <AppIcon
          name="chevron"
          :size="22"
        />
      </button>
    </div>
    <p
      class="game-rooms__live"
      aria-live="polite"
    >
      {{ activeChapter?.game.displayName }}
    </p>

    <div
      v-if="activeChapter"
      class="room-info"
      :data-game-scope="activeChapter.game.group"
    >
      <span class="room-info__dexes">
        <span
          v-for="dex in activeChapter.dexList"
          :key="dex.pokedexName"
          class="room-info__dex"
          :title="dex.displayName"
          :aria-label="`${dex.dexTag ?? 'Base'} ${dex.displayName}, ${dexPercent(activeChapter, dex.pokedexName)}%`"
        >
          <span class="room-info__dex-tag">{{ dex.dexTag ?? 'Base' }}</span>
          <span class="room-info__dex-pct">{{ dexPercent(activeChapter, dex.pokedexName) }}%</span>
        </span>
      </span>

      <span
        class="room-info__bar"
        aria-hidden="true"
      >
        <span
          class="room-info__bar-fill"
          :style="{ width: `${activeChapter.groupProgress.percent}%` }"
        />
      </span>

      <span class="room-info__footer">
        <span class="room-info__count">
          {{ activeChapter.groupProgress.caught }} / {{ activeChapter.groupProgress.total }} shinies ·
          {{ activeChapter.groupProgress.percent }}%
        </span>
        <button
          type="button"
          class="room-info__cta"
          @click="emit('open', activeIndex)"
        >
          Stats
          <AppIcon
            name="chevron"
            :size="14"
          />
        </button>
      </span>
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
import { computed, ref, toRef, watch } from 'vue'
import type { GameChapterEntry } from '@/composables/useGameProgress'
import { useGameRoomScene, type RoomFace } from '@/composables/useGameRoomScene'
import { toPercent } from '@/utils/helpers'
import AppIcon from '@/components/atoms/AppIcon.vue'
import type { SpriteType, ThemeMode } from '@/types'

const props = defineProps<{
  chapters: readonly GameChapterEntry[]
  activeIndex: number
  /** False to pause rendering when the stage is inactive */
  active: boolean
  /** True while the rising stats sheet is open: reframes the front room into the top header band */
  statsOpen: boolean
  spriteStyle: SpriteType
  isShiny: boolean
  mode: ThemeMode
}>()

const emit = defineEmits<{
  'update:activeIndex': [index: number]
  open: [index: number]
  /** WebGL is unavailable or was lost: show the 2D deck instead */
  fallback: []
}>()

// ******************************
// STATE
// ******************************
const containerRef = ref<HTMLElement | null>(null)

const faces = computed<RoomFace[]>(() =>
  props.chapters.map((chapter) => ({
    group: chapter.game.group,
    label: chapter.game.displayName,
    mascotIds: chapter.visual.mascotIds
  }))
)

const activeChapter = computed(() => props.chapters[props.activeIndex])

const stageLabel = computed(() => {
  const chapter = activeChapter.value
  if (!chapter) return 'Games'
  const { caught, total } = chapter.groupProgress
  return `${chapter.game.displayName} room, ${caught} / ${total} shinies. Left and right arrows switch games, Enter opens stats`
})

// ******************************
// SCENE
// ******************************
const { handlePointerDown, handlePointerMove, handlePointerUp, goTo, goBy, setActive, setStatsOpen } = useGameRoomScene(
  {
    containerRef,
    faces,
    initialIndex: props.activeIndex,
    initialOpen: props.statsOpen,
    spriteStyle: props.spriteStyle,
    isShiny: props.isShiny,
    mode: props.mode,
    onSelect: (index) => emit('update:activeIndex', index),
    onOpen: () => emit('open', props.activeIndex),
    onContextLost: () => emit('fallback')
  }
)

// ******************************
// METHODS
// ******************************
const dexPercent = (chapter: GameChapterEntry, pokedexName: string) => {
  const progress = chapter.dexProgressMap[pokedexName]
  return progress ? toPercent(progress.caught, progress.total) : 0
}

const selectIndex = (idx: number) => {
  if (idx === props.activeIndex) return
  emit('update:activeIndex', idx)
}

// ******************************
// WATCHERS
// ******************************
// Jump pills (and ?game=) slide the row; a settled slide already matches, so this is a no-op then
watch(
  () => props.activeIndex,
  (idx) => goTo(idx)
)

watch(
  () => props.statsOpen,
  (open) => setStatsOpen(open)
)

watch(toRef(props, 'active'), (active) => setActive(active), { immediate: true })
</script>

<style lang="scss" scoped>
.game-rooms {
  position: relative;
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  gap: $Space3;
  padding-bottom: calc(#{$Space3} + var(--dock-clearance, 0px));

  &__viewport {
    position: relative;
    flex: 1;
    min-height: 0;
  }

  &__stage {
    position: absolute;
    inset: 0;
    // Sideways drags slide the row
    touch-action: pan-y;
    cursor: grab;
    outline: none;
    border-radius: $RadiusCard;
    @include focus-ring;

    &:active {
      cursor: grabbing;
    }

    :deep(canvas) {
      position: absolute;
      inset: 0;
      display: block;
      width: 100%;
      height: 100%;
    }
  }

  &__live {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
}

.room-arrow {
  position: absolute;
  top: 50%;
  z-index: 1;
  display: grid;
  place-items: center;
  width: $SizeTap;
  height: $SizeTap;
  border-radius: $RadiusPill;
  color: $Ink;
  translate: 0 -50%;
  @include meadow-card;
  @include pressable;
  @include focus-ring;
  transition:
    transform $DurBase $EaseBounce,
    opacity $DurBase $EaseOut;

  &--prev {
    left: $Space2;

    :deep(svg) {
      transform: scaleX(-1);
    }
  }

  &--next {
    right: $Space2;
  }

  &--hidden {
    opacity: 0;
    pointer-events: none;
  }
}

// The selected game's progress, in its colour (data-game-scope remaps the accent tokens)
.room-info {
  margin: 0 $Space4;
  padding: $Space3 $Space4;
  display: flex;
  flex-direction: column;
  gap: $Space2;
  color: $Ink;
  border-radius: $RadiusCard;
  @include meadow-card;
  transition:
    opacity $DurBase $EaseOut 80ms,
    transform $DurBase $EaseOut 80ms;

  // One line of dex chips (tag + percent) whatever the game's dex count: the card keeps one height for every
  // game, so the stage above it never resizes (a resize refits the camera, which reads as a stutter)
  &__dexes {
    display: flex;
    gap: $Space2;
  }

  &__dex {
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: $Space1;
    padding: 2px $Space1 2px $Space2;
    border-radius: $RadiusPill;
    background-color: $AccentSoft;
    white-space: nowrap;
    @include text-caption;
  }

  &__dex-tag {
    color: $AccentInk;
    font-weight: 700;
  }

  &__dex-pct {
    padding: 0 $Space1;
    font-variant-numeric: tabular-nums;
    color: $Ink;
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
    position: relative;
    display: inline-flex;
    align-items: center;
    gap: 2px;
    min-height: 28px;
    padding: 0 $Space2 0 $Space3;
    border-radius: $RadiusPill;
    background-color: $Accent;
    color: $OnAccent;
    @include text-caption;
    font-weight: 700;
    @include pressable;
    @include focus-ring;

    // Preserve a 44px ($SizeTap) vertical tap target while keeping the visible pill compact
    &::after {
      content: '';
      position: absolute;
      inset: -8px -4px;
    }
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
  transition:
    opacity $DurBase $EaseOut 80ms,
    transform $DurBase $EaseOut 80ms;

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

.game-rooms--stats-open {
  .room-arrow {
    opacity: 0;
    transform: scale(0.88);
    pointer-events: none;
    transition-duration: $DurFast;
    transition-delay: 0ms;
  }

  .room-info,
  .jump-pills {
    opacity: 0;
    transform: translateY(16px);
    pointer-events: none;
    transition-duration: 180ms;
    transition-delay: 0ms;
  }
}
</style>
