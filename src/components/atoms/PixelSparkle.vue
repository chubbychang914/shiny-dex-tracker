<template>
  <svg
    class="pixel-sparkle"
    :width="size"
    :height="size"
    viewBox="0 0 8 8"
    shape-rendering="crispEdges"
    aria-hidden="true"
  >
    <rect
      x="3"
      y="0"
      width="2"
      height="8"
      class="pixel-sparkle__gold"
    />
    <rect
      x="0"
      y="3"
      width="8"
      height="2"
      class="pixel-sparkle__gold"
    />
    <rect
      x="2"
      y="2"
      width="4"
      height="4"
      class="pixel-sparkle__core"
    />
    <rect
      x="6"
      y="0"
      width="1"
      height="1"
      class="pixel-sparkle__gold"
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
@keyframes sparkle-twinkle {
  0%,
  100% {
    opacity: 1;
    transform: scale(1);
  }
  50% {
    opacity: 0.72;
    transform: scale(0.88);
  }
}

.pixel-sparkle {
  display: block;
  flex-shrink: 0;
  animation: sparkle-twinkle 2.1s ease-in-out infinite;

  &__gold {
    fill: $Shiny;
  }

  &__core {
    fill: #fff7cc;
  }
}

@media (prefers-reduced-motion: reduce) {
  .pixel-sparkle {
    animation: none;
  }
}
</style>
