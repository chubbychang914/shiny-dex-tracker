<template>
  <div class="app-layout">
    <HdAtmosphere />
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
    <!-- LONG-PRESS 3D INSPECT (three.js loads on the first long-press) -->
    <PokemonInspect v-if="inspectStore.isOpen" />
    <ConfirmDialog />
  </div>
</template>

<script setup lang="ts">
import { defineAsyncComponent, watch } from 'vue'
import { RouterView, useRoute } from 'vue-router'
import { useBottomDrawerStore } from './stores/bottomDrawer.ts'
import { useThemeStore } from '@/stores/userPreferences/theme'
import { usePokemonInspectStore } from '@/stores/pokemonInspect'
import { getDexGroupByPokedexName } from '@/constants/referenceData'
import NavbarLayout from '@/components/organisms/layouts/NavbarLayout.vue'
import FooterLayout from '@/components/organisms/layouts/FooterLayout.vue'
import ConfirmDialog from '@/components/organisms/modals/ConfirmDialog.vue'
import HdAtmosphere from '@/components/atoms/HdAtmosphere.vue'

const bottomDrawerStore = useBottomDrawerStore()
const themeStore = useThemeStore()
const inspectStore = usePokemonInspectStore()
const PokemonInspect = defineAsyncComponent(() => import('@/components/organisms/inspect/PokemonInspect.vue'))
const route = useRoute()

// Game colour (data-game on <html>): a game's Pokédex pages take its colour. The Games tab sets its own
// from the selected game card, so it is left alone here; every other page is Poké Ball red.
watch(
  () => [route.name, route.params.pokedexName] as const,
  ([name, pokedexName]) => {
    if (name === 'GameDexList') return
    themeStore.setGameAccent(
      name === 'GameDexDetail' && typeof pokedexName === 'string' ? getDexGroupByPokedexName(pokedexName) : null
    )
  },
  { immediate: true }
)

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
  // Own stacking context: HdAtmosphere (z-index -1) paints over the meadow ground and under every view
  isolation: isolate;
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
  // HD-2D depth: whatever sits behind a sheet drops out of focus
  backdrop-filter: blur(1.5px);
  -webkit-backdrop-filter: blur(1.5px);
}

:deep(.el-drawer) {
  z-index: 10000 !important;
  background-color: $Surface2;
  border-radius: $RadiusSheet $RadiusSheet 0 0;
  border-top: 1px solid $MeadowBorder;
  // The second shadow fills in below the sheet while its spring overshoots upward
  box-shadow:
    $ShadowOverlay,
    0 64px 0 0 $Surface2;
  overflow: hidden;
}

// Springy sheets (README: Motion): the sheet overshoots a touch as it lands
:global(.el-drawer-fade-enter-active .el-drawer.btt),
:global(.el-drawer-fade-leave-active .el-drawer.btt) {
  transition-duration: $DurSheet;
}

:global(.el-drawer-fade-enter-active .el-drawer.btt) {
  transition-timing-function: $EaseSpring;
}

:deep(.el-drawer__body) {
  padding: 0px;
  background-color: $Surface2;
  color: $Ink;
}
</style>
