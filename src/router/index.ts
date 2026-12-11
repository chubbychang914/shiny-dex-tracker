import { createRouter, createWebHistory } from 'vue-router'
import HomeView from '@/views/_HomeView.vue'

declare module 'vue-router' {
  interface RouteMeta {
    title?: string
    // The view paints its own background under the floating dock and pads its bottom controls by --dock-clearance
    fullBleed?: boolean
  }
}

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'Home',
      component: HomeView,
      meta: {
        title: 'Home'
      }
    },
    {
      path: '/settings',
      name: 'Settings',
      component: () => import('@/views/_SettingsView.vue'),
      meta: {
        title: 'Settings'
      }
    },
    {
      path: '/national-dex',
      name: 'NationalDex',
      component: () => import('@/views/_NationalDexView.vue'),
      meta: {
        title: 'National Dex'
      }
    },
    {
      path: '/game-dex',
      name: 'GameDexList',
      component: () => import('@/views/_GameDexView.vue'),
      meta: {
        title: 'Game Dex',
        fullBleed: true
      }
    },
    {
      path: '/game-dex/:pokedexName',
      name: 'GameDexDetail',
      component: () => import('@/views/GameDexDetailView.vue')
    }
  ]
})

export default router
