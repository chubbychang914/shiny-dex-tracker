<template>
  <nav
    class="box-pager"
    aria-label="PC Box pages"
  >
    <button
      type="button"
      class="box-pager__step"
      :class="{
        'is-pulling': pullDirection === 'prev',
        'is-armed': armedDirection === 'prev'
      }"
      :disabled="!hasPrev"
      :aria-label="hasPrev ? `Previous box, Box ${boxIndex}` : 'No previous box'"
      @click="emit('prev')"
    >
      <AppIcon
        name="back"
        :size="20"
      />
    </button>

    <button
      type="button"
      class="box-pager__label"
      :aria-label="`Box ${boxIndex + 1} of ${totalBoxes}. Open box jump`"
      @click="emit('open')"
    >
      {{ label }}
    </button>

    <button
      type="button"
      class="box-pager__step"
      :class="{
        'is-pulling': pullDirection === 'next',
        'is-armed': armedDirection === 'next'
      }"
      :disabled="!hasNext"
      :aria-label="hasNext ? `Next box, Box ${boxIndex + 2}` : 'No next box'"
      @click="emit('next')"
    >
      <AppIcon
        name="chevron"
        :size="20"
      />
    </button>
  </nav>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import AppIcon from '@/components/atoms/AppIcon.vue'
import type { BoxTransitionDirection } from '@/utils/boxTransition'

const props = withDefaults(
  defineProps<{
    boxIndex: number
    totalBoxes: number
    pullDirection?: BoxTransitionDirection | null
    armedDirection?: BoxTransitionDirection | null
  }>(),
  {
    pullDirection: null,
    armedDirection: null
  }
)

const emit = defineEmits<{
  prev: []
  next: []
  open: []
}>()

const hasPrev = computed(() => props.boxIndex > 0)
const hasNext = computed(() => props.boxIndex < props.totalBoxes - 1)

const label = computed(() => {
  if (props.armedDirection === 'next') return `Release for Box ${props.boxIndex + 2}`
  if (props.armedDirection === 'prev') return `Release for Box ${props.boxIndex}`
  return `Box ${props.boxIndex + 1} / ${props.totalBoxes}`
})
</script>

<style lang="scss" scoped>
.box-pager {
  width: 100%;
  max-width: 280px;
  margin: 0 auto;
  flex-shrink: 0;
  display: grid;
  grid-template-columns: $SizeTap minmax(0, 1fr) $SizeTap;
  align-items: center;
  padding: 2px;
  border-radius: $RadiusPill;
  @include meadow-card;

  &__step,
  &__label {
    height: $SizeTap;
    border-radius: $RadiusPill;
    color: $Ink;
    @include pressable;
    @include focus-ring;
  }

  &__step {
    display: grid;
    place-items: center;
    transition:
      transform $DurFast $EaseOut,
      color $DurFast $EaseOut,
      background-color $DurFast $EaseOut;

    &:disabled {
      color: $InkMuted;
      opacity: 0.4;
      cursor: default;
    }

    &.is-pulling {
      background-color: $AccentSoft;
      color: $AccentInk;
    }

    &.is-armed {
      background-color: $Accent;
      color: $OnAccent;
      transform: scale(1.06);
    }
  }

  &__label {
    min-width: 0;
    padding: 0 $Space2;
    @include text-label;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
}
</style>
