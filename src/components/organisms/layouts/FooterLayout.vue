<template>
  <nav
    class="tabbar-wrap"
    aria-label="Main"
  >
    <div
      class="tabbar"
      :style="{ '--active-index': activeIndex }"
    >
      <span
        class="tabbar__droplet"
        aria-hidden="true"
      />
      <button
        v-for="item in MENU_ITEMS"
        :key="item.name"
        type="button"
        class="tabbar__item"
        :class="{ 'tabbar__item--active': selectedTab === item.name }"
        :aria-current="selectedTab === item.name ? 'page' : undefined"
        @click="router.replace(item.path)"
      >
        <span class="tabbar__icon">
          <AppIcon
            :name="item.icon"
            :size="20"
          />
        </span>
        <span>{{ item.name }}</span>
      </button>
    </div>
  </nav>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import AppIcon from '@/components/atoms/AppIcon.vue'
import type { AppIconName } from '@/constants/icons'

const MENU_ITEMS: { name: string; icon: AppIconName; path: string }[] = [
  {
    name: 'Home',
    icon: 'home',
    path: '/'
  },
  {
    name: 'National',
    icon: 'dex',
    path: '/national-dex'
  },
  {
    name: 'Games',
    icon: 'games',
    path: '/game-dex'
  },
  {
    name: 'Settings',
    icon: 'settings',
    path: '/settings'
  }
]

const route = useRoute()
const router = useRouter()

const getTabFromPath = (currentPath: string) => {
  if (currentPath === '/') return 'Home'
  if (currentPath.startsWith('/national-dex')) return 'National'
  if (currentPath.startsWith('/game-dex')) return 'Games'
  if (currentPath.startsWith('/settings')) return 'Settings'
  return 'Home'
}

const selectedTab = computed(() => getTabFromPath(route.path))
const activeIndex = computed(() => MENU_ITEMS.findIndex((item) => item.name === selectedTab.value))
</script>

<style lang="scss" scoped>
// Meadow glass: a floating frosted pill over the content, with a sliding red-tinted droplet on the active tab
.tabbar-wrap {
  position: absolute;
  inset-inline: 0;
  bottom: 0;
  z-index: 10;
  padding: 0 $Space3 calc(#{$Space2} + env(safe-area-inset-bottom));
  pointer-events: none;
}

.tabbar {
  --tabbar-pad: #{$Space1};

  position: relative;
  isolation: isolate;
  max-width: 480px;
  height: $SizeTabbar;
  margin: 0 auto;
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  padding: var(--tabbar-pad);
  border-radius: $RadiusPill;
  background-color: $MeadowDock;
  backdrop-filter: blur(18px) saturate(130%);
  -webkit-backdrop-filter: blur(18px) saturate(130%);
  border: 1px solid $MeadowBorder;
  box-shadow:
    inset 0 1px 0 $GlassHighlight,
    0 10px 30px $MeadowShadow;
  pointer-events: auto;

  @supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
    background-color: $MeadowPanel;
  }

  &__droplet {
    position: absolute;
    z-index: 0;
    top: var(--tabbar-pad);
    bottom: var(--tabbar-pad);
    left: var(--tabbar-pad);
    width: calc((100% - var(--tabbar-pad) * 2) / 4);
    border-radius: $RadiusPill;
    background-color: $AccentSoft;
    border: 1px solid $MeadowBorder;
    box-shadow: inset 0 1px 0 $GlassHighlight;
    transform: translateX(calc(var(--active-index, 0) * 100%));
    transition: transform $DurBase $EaseOut;
    pointer-events: none;
  }

  &__item {
    position: relative;
    z-index: 1;
    display: grid;
    justify-items: center;
    align-content: center;
    gap: 2px;
    border-radius: $RadiusPill;
    color: $InkMuted;
    font: 600 11px/14px $FontSans;
    -webkit-tap-highlight-color: transparent;
    transition: color $DurFast $EaseOut;
    @include focus-ring;

    &--active {
      color: $AccentInk;
    }
  }

  &__icon {
    display: grid;
    place-items: center;
    height: 24px;
  }
}
</style>
