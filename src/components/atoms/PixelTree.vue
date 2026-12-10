<template>
  <svg
    class="pixel-tree"
    :width="width"
    :height="height"
    viewBox="0 0 14 16"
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
// Decorative pixel-art meadow tree (14×16 art pixels), scaled by width/height
withDefaults(
  defineProps<{
    width?: number
    height?: number
  }>(),
  { width: 42, height: 48 }
)

const TREE_PIXELS = [
  { x: 4, y: 1, w: 6, h: 2, tone: 'light' },
  { x: 2, y: 3, w: 10, h: 3, tone: 'light' },
  { x: 1, y: 5, w: 12, h: 3, tone: 'mid' },
  { x: 3, y: 4, w: 3, h: 2, tone: 'light' },
  { x: 1, y: 8, w: 12, h: 3, tone: 'dark' },
  { x: 3, y: 7, w: 8, h: 2, tone: 'mid' },
  { x: 5, y: 11, w: 4, h: 4, tone: 'trunk' },
  { x: 4, y: 14, w: 6, h: 2, tone: 'shadow' }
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
