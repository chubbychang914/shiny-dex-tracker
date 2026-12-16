<template>
  <div
    ref="rootRef"
    class="ball-cover"
    :class="{ 'is-shut': isShut }"
    aria-hidden="true"
  >
    <div
      class="ball-cover__half ball-cover__half--top"
      @transitionend.self="handleTransitionEnd"
    >
      <span class="ball-cover__button" />
    </div>
    <div class="ball-cover__half ball-cover__half--bottom" />
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { prefersReducedMotion } from '@/utils/helpers'

const props = defineProps<{
  shut: boolean
}>()

const emit = defineEmits<{
  shut: []
  opened: []
}>()

const SLIDE_FALLBACK_MS = 900

const rootRef = ref<HTMLElement | null>(null)
const isShut = ref(false)
const isReducedMotion = prefersReducedMotion()
let fallbackTimer: ReturnType<typeof setTimeout> | null = null

const clearFallback = () => {
  if (fallbackTimer !== null) clearTimeout(fallbackTimer)
  fallbackTimer = null
}

const announce = () => {
  clearFallback()
  if (isShut.value) emit('shut')
  else emit('opened')
}

const settle = (next: boolean) => {
  if (next === isShut.value) return
  isShut.value = next
  clearFallback()
  if (isReducedMotion) announce()
  else fallbackTimer = setTimeout(announce, SLIDE_FALLBACK_MS)
}

const handleTransitionEnd = (event: TransitionEvent) => {
  if (event.propertyName === 'transform' && fallbackTimer !== null) announce()
}

watch(() => props.shut, settle)
onBeforeUnmount(clearFallback)

onMounted(() => {
  void rootRef.value?.offsetHeight
  settle(props.shut)
})
</script>

<style lang="scss" scoped>
.ball-cover {
  --button-size: clamp(72px, 22vw, 112px);
  --seam-width: calc(#{$SizeSeam} * 3);
  --shut-dur: calc(#{$DurSheet} * 1.6);
  --open-dur: calc(#{$DurSheet} * 1.9);

  position: absolute;
  inset: 0;
  z-index: 3;
  pointer-events: none;
  overflow: hidden;

  &__half {
    position: absolute;
    left: 0;
    right: 0;
    height: 50%;
    transition: transform var(--open-dur) $EaseOut;

    .is-shut & {
      transform: none;
      transition: transform var(--shut-dur) $EaseOut;
      will-change: transform;
    }

    &--top {
      top: 0;
      z-index: 1;
      background-color: $BallTrim;
      border-bottom: var(--seam-width) solid $Seam;
      transform: translateY(calc(-100% - var(--button-size)));
    }

    &--bottom {
      bottom: 0;
      background-color: $BallBand;
      transform: translateY(calc(100% + var(--button-size)));
    }
  }

  &__button {
    position: absolute;
    left: 50%;
    bottom: calc(var(--seam-width) / -2);
    width: var(--button-size);
    height: var(--button-size);
    border-radius: $RadiusPill;
    background-color: $BallBand;
    border: var(--seam-width) solid $Seam;
    transform: translate(-50%, 50%);

    &::after {
      content: '';
      position: absolute;
      inset: 22%;
      border-radius: $RadiusPill;
      background-color: $BallBand;
      box-shadow: 0 0 0 $SizeSeam $Seam;
    }
  }
}

@media (prefers-reduced-motion: reduce) {
  .ball-cover .ball-cover__half {
    transition: none;
  }
}
</style>
