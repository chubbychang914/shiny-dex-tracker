<template>
  <span
    class="ball-mark"
    :style="{ '--ball-size': `${size}px` }"
    :role="label ? 'img' : undefined"
    :aria-label="label"
    :aria-hidden="label ? undefined : 'true'"
  >
    <span class="ball-mark__trim ball-mark__trim--l" />
    <span class="ball-mark__trim ball-mark__trim--r" />
  </span>
</template>

<script setup lang="ts">
// The app's identity glyph: a Poké Ball drawn from accent / ball-band / ball-trim / seam.
withDefaults(
  defineProps<{
    size?: number
    label?: string
  }>(),
  { size: 32 }
)
</script>

<style lang="scss" scoped>
.ball-mark {
  position: relative;
  display: inline-block;
  flex-shrink: 0;
  width: var(--ball-size);
  height: var(--ball-size);
  border-radius: $RadiusPill;
  overflow: hidden;
  background-color: $BallBand;
  box-shadow: inset 0 0 0 calc(var(--ball-size) * 0.06) $Seam;

  &::before {
    content: '';
    position: absolute;
    inset: 0 0 50% 0;
    margin-bottom: calc(var(--ball-size) * -0.035);
    background-color: $BallTrim; // a Poké Ball stays red on game screens
    border-bottom: calc(var(--ball-size) * 0.07) solid $Seam;
  }

  &::after {
    content: '';
    position: absolute;
    left: 50%;
    top: 50%;
    width: 30%;
    height: 30%;
    transform: translate(-50%, -50%);
    border-radius: $RadiusPill;
    background-color: $BallBand;
    box-shadow: 0 0 0 calc(var(--ball-size) * 0.06) $Seam;
  }

  &__trim {
    position: absolute;
    top: 18%;
    width: 18%;
    height: 18%;
    border-radius: $RadiusPill;
    background-color: $BallTrim;

    &--l {
      left: 20%;
    }

    &--r {
      right: 20%;
    }
  }
}
</style>
