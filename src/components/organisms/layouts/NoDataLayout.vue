<template>
  <div class="no-data-layout">
    <BallMark :size="56" />
    <p class="no-data-layout__title">No Pokémon match</p>
    <p class="no-data-layout__text">Try another name or dex number, or clear your filters.</p>
  </div>
</template>

<script setup lang="ts">
import BallMark from '@/components/atoms/BallMark.vue'
</script>

<style lang="scss" scoped>
.no-data-layout {
  width: 100%;
  display: grid;
  justify-items: center;
  gap: $Space3;
  padding: $Space6 $Space4;
  text-align: center;

  &__title {
    @include text-title;
    color: $Ink;
  }

  &__text {
    max-width: 280px;
    @include text-body;
    color: $InkMuted;
  }
}
</style>
