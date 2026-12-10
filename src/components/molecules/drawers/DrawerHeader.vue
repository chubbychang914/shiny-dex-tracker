<template>
  <header class="drawer-header">
    <div class="drawer-header__grabber" />
    <div class="drawer-header__row">
      <h2 class="drawer-header__title">{{ title }}</h2>
      <button
        type="button"
        class="drawer-header__close"
        :aria-label="closeLabel"
        @click="emit('close')"
      >
        <AppIcon
          name="close"
          :size="24"
        />
      </button>
    </div>
  </header>
</template>

<script setup lang="ts">
// Design system BottomSheet header: grab handle, title, and close button
import AppIcon from '@/components/atoms/AppIcon.vue'

defineProps<{
  title: string
  closeLabel: string
}>()

const emit = defineEmits<{
  close: []
}>()
</script>

<style lang="scss" scoped>
.drawer-header {
  &__grabber {
    width: 36px;
    height: 5px;
    margin: $Space2 auto 0;
    border-radius: $RadiusPill;
    background-color: $BorderStrong;
  }

  &__row {
    display: flex;
    align-items: center;
    padding: $Space2 $Space2 $Space2 $Space4;
  }

  &__title {
    flex: 1;
    @include text-title;
  }

  &__close {
    display: grid;
    place-items: center;
    width: $SizeTap;
    height: $SizeTap;
    border-radius: $RadiusPill;
    color: $Ink;
    @include focus-ring;
  }
}
</style>
