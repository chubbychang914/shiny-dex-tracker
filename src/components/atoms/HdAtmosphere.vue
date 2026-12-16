<template>
  <!-- HD-2D atmosphere over the meadow ground and under all content (README: HD-2D). Decorative only. -->
  <div
    class="hd-atmosphere"
    aria-hidden="true"
  >
    <div class="hd-atmosphere__lens" />
    <div class="hd-atmosphere__shafts" />
    <div class="hd-atmosphere__vignette" />
  </div>
</template>

<style lang="scss" scoped>
.hd-atmosphere {
  position: absolute;
  inset: 0;
  z-index: -1;
  contain: strict;
  overflow: hidden;
  pointer-events: none;

  // Tilt-shift: the ground at the top and bottom of the screen goes soft, like a lens on a diorama.
  // Rasterizes the static meadow ground once with CSS filter instead of running live backdrop-filter passes.
  &__lens {
    position: absolute;
    inset: 0;
    @include meadow-ground;
    filter: blur(0.8px);
    mask-image: linear-gradient(to bottom, #000 0%, #000 4.4%, transparent 22%, transparent 70%, #000 92.5%, #000 100%);
    -webkit-mask-image: linear-gradient(
      to bottom,
      #000 0%,
      #000 4.4%,
      transparent 22%,
      transparent 70%,
      #000 92.5%,
      #000 100%
    );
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
