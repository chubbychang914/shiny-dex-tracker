<template>
  <nav
    class="tabbar-wrap"
    aria-label="Main"
  >
    <div class="tabbar">
      <button
        v-for="item in menuItems"
        :key="item.name"
        type="button"
        class="tabbar__item"
        :class="{ 'tabbar__item--active': selectedTab === item.name }"
        :aria-current="selectedTab === item.name ? 'page' : undefined"
        @click="handleClick(item.name)"
      >
        <span class="tabbar__pill">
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
import { ref, watch, onMounted } from 'vue'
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
const selectedTab = ref<string>('') // 'Home', 'National', 'Games', 'Settings'
const menuItems = MENU_ITEMS

// ******************************
// METHODS
// ******************************
const getTabFromPath = (currentPath: string) => {
  if (currentPath === '/') return 'Home'
  if (currentPath.startsWith('/national-dex')) return 'National'
  if (currentPath.startsWith('/game-dex')) return 'Games'
  if (currentPath.startsWith('/settings')) return 'Settings'
  return 'Home'
}

const handleClick = (itemName: string) => {
  switch (itemName) {
    case 'Home':
      router.replace('/')
      break
    case 'National':
      router.replace('/national-dex')
      break
    case 'Games':
      router.replace('/game-dex')
      break
    case 'Settings':
      router.replace('/settings')
      break
    default:
      break
  }
}

// ******************************
// WATCHERS
// ******************************
watch(
  () => route.path,
  (newPath) => {
    selectedTab.value = getTabFromPath(newPath)
  }
)

// ******************************
// LIFECYCLE HOOKS
// ******************************
onMounted(() => {
  selectedTab.value = getTabFromPath(route.path)
})
</script>

<style lang="scss" scoped>
.tabbar-wrap {
  padding: $Space1 $Space3 calc(#{$Space2} + env(safe-area-inset-bottom));
  background-color: transparent;
}

.tabbar {
  max-width: 480px;
  margin: 0 auto;
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  padding: $Space1 $Space2;
  border-radius: 26px;
  background-color: $MeadowDock;
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border: 1px solid $MeadowBorder;
  box-shadow: 0 8px 24px $MeadowShadow;

  &__item {
    display: grid;
    justify-items: center;
    align-content: center;
    gap: 2px;
    padding: 3px 0;
    border-radius: 20px;
    color: $InkMuted;
    font: 600 11px/14px $FontSans;
    -webkit-tap-highlight-color: transparent;
    transition:
      color $DurFast $EaseOut,
      background-color $DurFast $EaseOut;
    @include focus-ring;

    &--active {
      color: $AccentInk;

      .tabbar__pill {
        background-color: $AccentSoft;
      }
    }
  }

  &__pill {
    display: grid;
    place-items: center;
    width: 48px;
    height: 26px;
    border-radius: $RadiusPill;
    transition: background-color $DurFast $EaseOut;
  }
}
</style>
