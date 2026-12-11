<template>
  <div class="app-layout">
    <NavbarLayout />
    <main
      class="main-content"
      :class="{ 'main-content--full-bleed': route.meta.fullBleed }"
    >
      <RouterView v-slot="{ Component }">
        <keep-alive :include="['NationalDexView', 'GameDexDetailView']">
          <component :is="Component" />
        </keep-alive>
      </RouterView>
    </main>
    <FooterLayout />
    <!-- GLOBAL DRAWER -->
    <el-drawer
      v-model="bottomDrawerStore.isOpen"
      direction="btt"
      :size="bottomDrawerStore.drawerSize"
      :destroy-on-close="true"
      :with-header="false"
      @closed="bottomDrawerStore.closeDrawer()"
    >
      <component
        v-if="bottomDrawerStore.currentComponent"
        :is="drawerComponents[bottomDrawerStore.currentComponent]"
      />
    </el-drawer>
    <!-- GLOBAL CONFIRM DIALOG -->
    <ConfirmDialog />
  </div>
</template>

<script setup lang="ts">
import { defineAsyncComponent } from 'vue'
import { RouterView, useRoute } from 'vue-router'
import { useBottomDrawerStore } from './stores/bottomDrawer.ts'
import NavbarLayout from '@/components/organisms/layouts/NavbarLayout.vue'
import FooterLayout from '@/components/organisms/layouts/FooterLayout.vue'
import ConfirmDialog from '@/components/organisms/modals/ConfirmDialog.vue'

const bottomDrawerStore = useBottomDrawerStore()
const route = useRoute()

// 當有新的 drawer 樣式，需要在此處新增
const drawerComponents = {
  'advanced-filters': defineAsyncComponent(() => import('@/components/organisms/drawers/AdvancedFilters.vue')),
  'box-jump': defineAsyncComponent(() => import('@/components/organisms/drawers/BoxJumpDrawer.vue'))
}
</script>

<style lang="scss" scoped>
.app-layout {
  // Space the floating glass dock takes at the bottom: its height plus the gap below it
  --dock-clearance: calc(#{$SizeTabbar} + #{$Space2} * 2 + env(safe-area-inset-bottom));

  position: relative;
  display: grid;
  grid-template-rows: auto 1fr;
  height: 100vh;
  height: 100dvh;
  @include meadow-ground;
  overflow: hidden;
}

.main-content {
  width: 100%;
  min-height: 0;
  padding-bottom: var(--dock-clearance);
  background-color: transparent;
  overflow-y: auto;
  overflow-x: hidden;

  &--full-bleed {
    padding-bottom: 0;
  }
}

:deep(.el-overlay) {
  z-index: 9999 !important;
  background-color: $Scrim;
}

:deep(.el-drawer) {
  z-index: 10000 !important;
  background-color: $Surface2;
  border-radius: $RadiusSheet $RadiusSheet 0 0;
  border-top: 1px solid $MeadowBorder;
  box-shadow: $ShadowOverlay;
  overflow: hidden;
}

:deep(.el-drawer__body) {
  padding: 0px;
  background-color: $Surface2;
  color: $Ink;
}
</style>
