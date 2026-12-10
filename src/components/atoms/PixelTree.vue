<template>
  <svg
    class="pixel-tree"
    :width="width"
    :height="height"
    viewBox="0 0 18 20"
    shape-rendering="crispEdges"
    aria-hidden="true"
  >
    <rect
      v-for="(pixel, index) in TREE_PIXELS"
      :key="index"
      :x="pixel.x"
      :y="pixel.y"
      :width="pixel.w"
      :height="pixel.h"
      :class="`pixel-tree__${pixel.tone}`"
    />
  </svg>
</template>

<script setup lang="ts">
// Decorative pixel-art rounded meadow tree (18×20 art pixels), scaled by width/height
withDefaults(
  defineProps<{
    width?: number
    height?: number
  }>(),
  { width: 46, height: 52 }
)

const TREE_PIXELS = [
  { x: 5, y: 18, w: 8, h: 2, tone: 'shadow' },
  { x: 3, y: 17, w: 12, h: 2, tone: 'shadow' },
  { x: 7, y: 14, w: 4, h: 5, tone: 'trunk' },
  { x: 8, y: 14, w: 2, h: 4, tone: 'trunk' },
  // Outer rounded canopy dark base
  { x: 5, y: 1, w: 8, h: 2, tone: 'mid' },
  { x: 3, y: 3, w: 12, h: 4, tone: 'mid' },
  { x: 2, y: 6, w: 14, h: 5, tone: 'dark' },
  { x: 1, y: 9, w: 16, h: 4, tone: 'dark' },
  { x: 3, y: 13, w: 12, h: 2, tone: 'dark' },
  // Layered mid foliage clusters
  { x: 4, y: 3, w: 10, h: 3, tone: 'mid' },
  { x: 3, y: 6, w: 12, h: 4, tone: 'mid' },
  { x: 2, y: 9, w: 5, h: 3, tone: 'mid' },
  { x: 11, y: 9, w: 5, h: 3, tone: 'mid' },
  { x: 6, y: 10, w: 6, h: 3, tone: 'mid' },
  // Leafy sun-lit highlights
  { x: 6, y: 1, w: 6, h: 2, tone: 'light' },
  { x: 5, y: 2, w: 8, h: 2, tone: 'light' },
  { x: 4, y: 4, w: 5, h: 2, tone: 'light' },
  { x: 10, y: 4, w: 4, h: 2, tone: 'light' },
  { x: 3, y: 7, w: 4, h: 2, tone: 'light' },
  { x: 7, y: 6, w: 4, h: 2, tone: 'light' },
  { x: 11, y: 7, w: 4, h: 2, tone: 'light' }
] as const
</script>

<style lang="scss" scoped>
.pixel-tree {
  flex-shrink: 0;

  &__light {
    fill: $MeadowTreeLight;
  }
  &__mid {
    fill: $MeadowTreeMid;
  }
  &__dark {
    fill: $MeadowTreeDark;
  }
  &__trunk {
    fill: $MeadowTrunk;
  }
  &__shadow {
    fill: rgba(16, 24, 42, 0.2);
  }
}
</style>
