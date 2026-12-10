<template>
  <div
    class="fence-nav"
    :class="{ 'fence-nav--decorative': decorative }"
  >
    <div
      class="fence-nav__rail fence-nav__rail--left"
      aria-hidden="true"
    />

    <div
      v-if="decorative"
      class="fence-nav__emblem"
      aria-hidden="true"
    >
      <BallMark :size="24" />
    </div>

    <div
      v-else
      class="fence-nav__controls"
    >
      <template v-if="totalBoxes > 1">
        <button
          type="button"
          class="fence-nav__arrow"
          :disabled="currentBox <= 0"
          aria-label="Previous box"
          @click="emit('prev')"
        >
          ‹
        </button>

        <div
          class="fence-nav__dots"
          role="tablist"
          aria-label="PC Box pages"
        >
          <button
            v-for="dotIndex in visibleDotIndices"
            :key="dotIndex"
            type="button"
            role="tab"
            class="fence-nav__dot"
            :class="{
              'fence-nav__dot--active': dotIndex === currentBox,
              'fence-nav__dot--edge': isEdgeDot(dotIndex)
            }"
            :aria-selected="dotIndex === currentBox"
            :aria-label="`Box ${dotIndex + 1}`"
            @click="emit('selectBox', dotIndex)"
          />
        </div>

        <button
          type="button"
          class="fence-nav__arrow"
          :disabled="currentBox >= totalBoxes - 1"
          aria-label="Next box"
          @click="emit('next')"
        >
          ›
        </button>
      </template>

      <button
        type="button"
        class="fence-nav__jump"
        aria-label="Open quick box jump"
        @click="emit('openJump')"
      >
        Box {{ currentBox + 1 }}/{{ Math.max(1, totalBoxes) }}
      </button>
    </div>

    <div
      class="fence-nav__rail fence-nav__rail--right"
      aria-hidden="true"
    />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import BallMark from '@/components/atoms/BallMark.vue'

const MAX_DOTS = 5

const props = withDefaults(
  defineProps<{
    decorative?: boolean
    currentBox?: number
    totalBoxes?: number
  }>(),
  {
    decorative: false,
    currentBox: 0,
    totalBoxes: 1
  }
)

const emit = defineEmits<{
  prev: []
  next: []
  selectBox: [index: number]
  openJump: []
}>()

const visibleDotIndices = computed<number[]>(() => {
  const total = Math.max(1, props.totalBoxes)
  if (total <= MAX_DOTS) {
    return Array.from({ length: total }, (_, idx) => idx)
  }
  const half = Math.floor(MAX_DOTS / 2)
  let start = Math.max(0, props.currentBox - half)
  let end = start + MAX_DOTS - 1
  if (end >= total) {
    end = total - 1
    start = Math.max(0, end - MAX_DOTS + 1)
  }
  return Array.from({ length: end - start + 1 }, (_, i) => start + i)
})

const isEdgeDot = (dotIndex: number): boolean => {
  if (props.totalBoxes <= MAX_DOTS) return false
  const list = visibleDotIndices.value
  return (
    (dotIndex === list[0] && dotIndex > 0) || (dotIndex === list[list.length - 1] && dotIndex < props.totalBoxes - 1)
  )
}
</script>

<style lang="scss" scoped>
.fence-nav {
  width: 100%;
  display: flex;
  align-items: center;
  gap: $Space2;
  flex-shrink: 0;

  &__rail {
    flex: 1;
    min-width: 12px;
    height: 22px;
    background-image: var(--pixel-fence-image);
    background-repeat: repeat-x;
    background-size: 16px 22px;
    @include pixel-art;

    &--left {
      border-radius: 2px 0 0 2px;
    }

    &--right {
      border-radius: 0 2px 2px 0;
    }
  }

  &__emblem {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  &__controls {
    @include meadow-card;
    border-radius: $RadiusPill;
    padding: 3px $Space2;
    display: flex;
    align-items: center;
    gap: $Space1;
    flex-shrink: 0;
  }

  &__arrow {
    width: 26px;
    height: 26px;
    border-radius: $RadiusPill;
    display: grid;
    place-items: center;
    font-size: 16px;
    font-weight: 700;
    line-height: 1;
    color: $Ink;
    @include focus-ring;

    &:active:not(:disabled) {
      background-color: $AccentSoft;
      color: $AccentInk;
    }

    &:disabled {
      opacity: 0.35;
      cursor: not-allowed;
    }
  }

  &__dots {
    display: flex;
    align-items: center;
    gap: 5px;
    padding: 0 2px;
  }

  &__dot {
    width: 7px;
    height: 7px;
    border-radius: $RadiusPill;
    background-color: $BorderStrong;
    transition:
      width $DurFast $EaseOut,
      background-color $DurFast $EaseOut,
      transform $DurFast $EaseOut;
    @include focus-ring;

    &--edge {
      transform: scale(0.76);
      opacity: 0.7;
    }

    &--active {
      width: 16px;
      background-color: $Accent;
      opacity: 1;
      transform: none;
    }
  }

  &__jump {
    padding: 3px $Space2;
    border-radius: $RadiusPill;
    background-color: $AccentSoft;
    color: $AccentInk;
    font-size: 11px;
    line-height: 14px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    @include pressable;
    @include focus-ring;
  }
}
</style>
