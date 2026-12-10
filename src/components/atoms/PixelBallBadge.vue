<template>
  <svg
    class="pixel-ball-badge"
    :width="size"
    :height="size"
    viewBox="0 0 8 8"
    shape-rendering="crispEdges"
    aria-hidden="true"
  >
    <rect
      x="2"
      y="0"
      width="4"
      height="1"
      class="pixel-ball-badge__seam"
    />
    <rect
      x="1"
      y="1"
      width="6"
      height="2"
      class="pixel-ball-badge__top"
    />
    <rect
      x="0"
      y="2"
      width="1"
      height="4"
      class="pixel-ball-badge__seam"
    />
    <rect
      x="7"
      y="2"
      width="1"
      height="4"
      class="pixel-ball-badge__seam"
    />
    <rect
      x="1"
      y="3"
      width="6"
      height="2"
      class="pixel-ball-badge__seam"
    />
    <rect
      x="1"
      y="5"
      width="6"
      height="2"
      class="pixel-ball-badge__bottom"
    />
    <rect
      x="2"
      y="7"
      width="4"
      height="1"
      class="pixel-ball-badge__seam"
    />
    <rect
      x="3"
      y="3"
      width="2"
      height="2"
      class="pixel-ball-badge__bottom"
    />
  </svg>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    size?: number
  }>(),
  { size: 14 }
)
</script>

<style lang="scss" scoped>
.pixel-ball-badge {
  display: block;
  flex-shrink: 0;

  &__seam {
    fill: $Seam;
  }

  &__top {
    fill: $Accent;
  }

  &__bottom {
    fill: $BallBand;
  }
}
</style>
