<template>
  <section
    class="box-jump-drawer"
    aria-label="Jump to PC Box"
  >
    <DrawerHeader
      title="Jump to PC Box"
      close-label="Close box jump"
      @close="bottomDrawerStore.closeDrawer()"
    />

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
              :style="{ width: `${toPercent(box.caught, box.total)}%` }"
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
import { toPercent } from '@/utils/helpers'
import PixelSparkle from '@/components/atoms/PixelSparkle.vue'
import DrawerHeader from '@/components/molecules/drawers/DrawerHeader.vue'

const bottomDrawerStore = useBottomDrawerStore()
const dexBoxStore = useDexBoxStore()

const activeBoxIndex = computed(() => dexBoxStore.getBoxIndex(dexBoxStore.jumpDexName))

const handleSelectBox = (index: number) => {
  dexBoxStore.requestBoxJump(dexBoxStore.jumpDexName, index, dexBoxStore.jumpBoxes.length)
  bottomDrawerStore.closeDrawer()
}
</script>

<style lang="scss" scoped>
.box-jump-drawer {
  width: 100%;
  height: 100%;
  overflow: hidden;
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  background-color: $Surface2;
  color: $Ink;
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
  border-radius: $RadiusCard;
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
