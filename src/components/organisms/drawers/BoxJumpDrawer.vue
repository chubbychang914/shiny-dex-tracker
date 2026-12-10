<template>
  <section
    class="box-jump-drawer"
    aria-label="Jump to PC Box"
  >
    <div class="sheet-grabber" />
    <div class="sheet-head">
      <h2 class="sheet-head__title">Jump to PC Box</h2>
      <button
        type="button"
        class="icon-btn"
        aria-label="Close box jump"
        @click="bottomDrawerStore.closeDrawer()"
      >
        <AppIcon
          name="close"
          :size="24"
        />
      </button>
    </div>

    <div class="sheet-body">
      <div class="box-grid">
        <button
          v-for="box in dexBoxStore.jumpBoxes"
          :key="box.index"
          type="button"
          class="box-item"
          :class="{
            'box-item--active': box.index === activeBoxIndex,
            'box-item--complete': box.isComplete
          }"
          :aria-pressed="box.index === activeBoxIndex"
          @click="handleSelectBox(box.index)"
        >
          <div class="box-item__top">
            <span class="box-item__label">{{ box.label }}</span>
            <span class="box-item__count">
              <PixelSparkle
                v-if="box.isComplete"
                :size="12"
              />
              <span>{{ box.caught }} / {{ box.total }}</span>
            </span>
          </div>
          <div class="box-item__range">{{ box.rangeText }}</div>
          <div class="box-item__bar">
            <div
              class="box-item__fill"
              :style="{ width: `${box.total ? Math.round((box.caught / box.total) * 100) : 0}%` }"
            />
          </div>
        </button>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useBottomDrawerStore } from '@/stores/bottomDrawer'
import { useDexBoxStore } from '@/stores/dexBox'
import AppIcon from '@/components/atoms/AppIcon.vue'
import PixelSparkle from '@/components/atoms/PixelSparkle.vue'

const bottomDrawerStore = useBottomDrawerStore()
const dexBoxStore = useDexBoxStore()

const activeBoxIndex = computed(() => dexBoxStore.getBoxIndex(dexBoxStore.jumpDexName))

const handleSelectBox = (index: number) => {
  dexBoxStore.setBoxIndex(dexBoxStore.jumpDexName, index, dexBoxStore.jumpBoxes.length)
  bottomDrawerStore.closeDrawer()
}
</script>

<style lang="scss" scoped>
.box-jump-drawer {
  width: 100%;
  height: 100%;
  overflow: hidden;
  display: grid;
  grid-template-rows: auto auto minmax(0, 1fr);
  background-color: $Surface2;
  color: $Ink;
}

.sheet-grabber {
  width: 36px;
  height: 5px;
  margin: $Space2 auto 0;
  border-radius: $RadiusPill;
  background-color: $BorderStrong;
}

.sheet-head {
  display: flex;
  align-items: center;
  padding: $Space2 $Space2 $Space2 $Space4;

  &__title {
    flex: 1;
    @include text-title;
  }
}

.icon-btn {
  display: grid;
  place-items: center;
  width: $SizeTap;
  height: $SizeTap;
  border-radius: $RadiusPill;
  color: $Ink;
  @include focus-ring;
}

.sheet-body {
  overflow-y: auto;
  padding: $Space1 $Space4 calc(#{$Space5} + env(safe-area-inset-bottom));
}

.box-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: $Space2;

  @media (min-width: 480px) {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

.box-item {
  display: flex;
  flex-direction: column;
  gap: $Space1;
  padding: $Space3;
  border-radius: $RadiusMd;
  background-color: $Surface1;
  border: 1px solid $Border;
  color: $Ink;
  text-align: left;
  @include pressable;
  @include focus-ring;

  &--active {
    background-color: $AccentSoft;
    border-color: $AccentInk;
    box-shadow: inset 0 0 0 1px $AccentInk;
  }

  &__top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: $Space1;
  }

  &__label {
    @include text-label;
  }

  &__count {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    @include text-caption;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    color: $AccentInk;
  }

  &__range {
    @include text-dex-number;
    color: $InkMuted;
  }

  &__bar {
    height: 6px;
    border-radius: $RadiusPill;
    background-color: $Surface2;
    overflow: hidden;
  }

  &__fill {
    height: 100%;
    border-radius: inherit;
    background-color: $Accent;
    transition: width $DurBase $EaseOut;
  }

  &--complete {
    .box-item__count {
      color: $ShinyInk;
    }

    .box-item__fill {
      background-color: $Shiny;
    }
  }
}
</style>
