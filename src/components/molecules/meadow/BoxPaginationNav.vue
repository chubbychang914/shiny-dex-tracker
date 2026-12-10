<template>
  <div
    v-if="totalBoxes > 1"
    class="box-pagination"
  >
    <button
      type="button"
      class="box-pagination__arrow"
      :disabled="currentBox <= 0"
      aria-label="Previous box"
      @click="emit('prev')"
    >
      ‹
    </button>

    <div
      class="box-pagination__dots"
      role="tablist"
      aria-label="PC Box pages"
    >
      <button
        v-for="dotIndex in visibleDotIndices"
        :key="dotIndex"
        type="button"
        role="tab"
        class="box-pagination__dot"
        :class="{
          'box-pagination__dot--active': dotIndex === currentBox,
          'box-pagination__dot--edge': isEdgeDot(dotIndex)
        }"
        :aria-selected="dotIndex === currentBox"
        :aria-label="`Box ${dotIndex + 1}`"
        @click="emit('selectBox', dotIndex)"
      />
    </div>

    <button
      type="button"
      class="box-pagination__arrow"
      :disabled="currentBox >= totalBoxes - 1"
      aria-label="Next box"
      @click="emit('next')"
    >
      ›
    </button>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const MAX_DOTS = 5

const props = withDefaults(
  defineProps<{
    currentBox?: number
    totalBoxes?: number
  }>(),
  {
    currentBox: 0,
    totalBoxes: 1
  }
)

const emit = defineEmits<{
  prev: []
  next: []
  selectBox: [index: number]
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
.box-pagination {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: $Space2;
  padding: 2px 0;
  flex-shrink: 0;

  &__arrow {
    width: 28px;
    height: 24px;
    border-radius: $RadiusPill;
    display: grid;
    place-items: center;
    font-size: 18px;
    font-weight: 700;
    line-height: 1;
    color: $Ink;
    text-shadow: var(--meadow-text-halo);
    @include pressable;
    @include focus-ring;

    &:disabled {
      opacity: 0.3;
      cursor: not-allowed;
      transform: none;
    }
  }

  &__dots {
    display: flex;
    align-items: center;
    gap: 7px;
  }

  &__dot {
    width: 7px;
    height: 7px;
    border-radius: $RadiusPill;
    background-color: $InkMuted;
    opacity: 0.38;
    transition:
      width $DurFast $EaseOut,
      background-color $DurFast $EaseOut,
      opacity $DurFast $EaseOut,
      transform $DurFast $EaseOut;
    @include focus-ring;

    &--edge {
      transform: scale(0.75);
      opacity: 0.28;
    }

    &--active {
      width: 14px;
      background-color: $Ink;
      opacity: 0.92;
      transform: none;
    }
  }
}
</style>
