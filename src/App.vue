<template>
  <div class="app-layout">
    <NavbarLayout />
    <main class="main-content">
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
    <!-- 3D POKÉMON CENTER INSPECT OVERLAY -->
    <PokemonCenterInspect
      v-if="dexBoxStore.inspectTarget"
      :target="dexBoxStore.inspectTarget"
    />
  </div>
</template>

<script setup lang="ts">
import { defineAsyncComponent } from 'vue'
import { RouterView } from 'vue-router'
import { useBottomDrawerStore } from './stores/bottomDrawer.ts'
import { useDexBoxStore } from './stores/dexBox.ts'
import NavbarLayout from '@/components/organisms/layouts/NavbarLayout.vue'
import FooterLayout from '@/components/organisms/layouts/FooterLayout.vue'
import ConfirmDialog from '@/components/organisms/modals/ConfirmDialog.vue'

const bottomDrawerStore = useBottomDrawerStore()
const dexBoxStore = useDexBoxStore()

const PokemonCenterInspect = defineAsyncComponent(
  () => import('@/components/organisms/meadow/PokemonCenterInspect.vue')
)

// 當有新的 drawer 樣式，需要在此處新增
const drawerComponents = {
  'advanced-filters': defineAsyncComponent(() => import('@/components/organisms/drawers/AdvancedFilters.vue')),
  'box-jump': defineAsyncComponent(() => import('@/components/organisms/drawers/BoxJumpDrawer.vue'))
}
</script>

<style lang="scss" scoped>
.app-layout {
  display: grid;
  grid-template-rows: auto 1fr auto;
  height: 100vh;
  height: 100dvh;
  @include meadow-ground;
  overflow: hidden;
}

.main-content {
  width: 100%;
  min-height: 0;
  background-color: transparent;
  overflow-y: auto;
  overflow-x: hidden;
}

:deep(.el-overlay) {
  z-index: 9999 !important;
}

:deep(.el-drawer) {
  z-index: 10000 !important;
}

:deep(.el-overlay) {
  background-color: $Scrim;
}

:deep(.el-drawer) {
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
