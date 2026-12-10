<template>
  <div class="no-data-wrap">
    <div class="no-data-layout">
      <BallMark :size="56" />
      <p class="no-data-layout__title">No Pokémon match</p>
      <p class="no-data-layout__text">Try another name or dex number, or clear your filters.</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import BallMark from '@/components/atoms/BallMark.vue'
</script>

<style lang="scss" scoped>
.no-data-wrap {
  width: 100%;
  padding: $Space6 $Space4;
  display: flex;
  justify-content: center;
}

.no-data-layout {
  width: 100%;
  max-width: 340px;
  display: grid;
  justify-items: center;
  gap: $Space3;
  padding: $Space6 $Space4;
  border-radius: $RadiusLg;
  @include meadow-card;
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
