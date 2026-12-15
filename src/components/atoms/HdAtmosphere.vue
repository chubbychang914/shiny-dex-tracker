<template>
  <!-- HD-2D atmosphere over the meadow ground and under all content (README: HD-2D). Decorative only. -->
  <div
    class="hd-atmosphere"
    aria-hidden="true"
  >
    <div class="hd-atmosphere__lens hd-atmosphere__lens--top" />
    <div class="hd-atmosphere__lens hd-atmosphere__lens--bottom" />
    <div class="hd-atmosphere__shafts" />
    <div class="hd-atmosphere__vignette" />
  </div>
</template>

<style lang="scss" scoped>
.hd-atmosphere {
  position: absolute;
  inset: 0;
  z-index: -1;
  overflow: hidden;
  pointer-events: none;

  // Tilt-shift: the ground at the top and bottom of the screen goes soft, like a lens on a diorama
  &__lens {
    position: absolute;
    left: 0;
    right: 0;
    backdrop-filter: blur(0.8px);
    -webkit-backdrop-filter: blur(0.8px);

    &--top {
      top: 0;
      height: 22%;
      mask-image: linear-gradient(to bottom, #000 20%, transparent);
      -webkit-mask-image: linear-gradient(to bottom, #000 20%, transparent);
    }

    &--bottom {
      bottom: 0;
      height: 30%;
      mask-image: linear-gradient(to top, #000 25%, transparent);
      -webkit-mask-image: linear-gradient(to top, #000 25%, transparent);
    }
  }

  // Two soft shafts of key light from the top-left, fading as they reach the ground
  &__shafts {
    position: absolute;
    inset: -10% -20% 0;
    background-image: linear-gradient(
      112deg,
      transparent 14%,
      $HdLight 21%,
      transparent 30%,
      transparent 48%,
      $HdLight 54%,
      transparent 61%
    );
    mask-image: linear-gradient(to bottom, #000 10%, transparent 78%);
    -webkit-mask-image: linear-gradient(to bottom, #000 10%, transparent 78%);
  }

  &__vignette {
    position: absolute;
    inset: 0;
    background: radial-gradient(ellipse 85% 75% at 50% 42%, transparent 52%, $HdVignette 100%);
  }
}
</style>
