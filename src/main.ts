import { createApp } from 'vue'
import { createPinia } from 'pinia'

import './styles/reset.scss'
import { ElDrawer, ElIcon, ElInput } from 'element-plus'
import 'element-plus/es/components/drawer/style/css'
import 'element-plus/es/components/icon/style/css'
import 'element-plus/es/components/input/style/css'
import { Check, CircleCloseFilled, Filter, Grid, Menu } from '@element-plus/icons-vue'

import App from './App.vue'
import router from './router'
import { usePokeApiDataStore } from './stores/pokeApiData'
import { useThemeStore } from './stores/userPreferences/theme'

const app = createApp(App)

// Register only the Element Plus components and icons actually used
app.use(ElDrawer)
app.use(ElIcon)
app.use(ElInput)

const usedIcons = { Check, CircleCloseFilled, Filter, Grid, Menu }
for (const [key, component] of Object.entries(usedIcons)) {
  app.component(key, component)
}

app.use(createPinia())

// Initialize theme immediately on load
useThemeStore()

// Load Pokémon catalog asynchronously without blocking initial mount
const pokeApiDataStore = usePokeApiDataStore()
void pokeApiDataStore.initData()

app.use(router)
app.mount('#app')
