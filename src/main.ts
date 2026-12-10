import { createApp } from 'vue'
import { createPinia } from 'pinia'

import './styles/tokens.scss'
import './styles/reset.scss'
import { ElDrawer, ElInput } from 'element-plus'
import 'element-plus/es/components/drawer/style/css'
import 'element-plus/es/components/input/style/css'

import App from './App.vue'
import router from './router'
import { usePokeApiDataStore } from './stores/pokeApiData'
import { useThemeStore } from './stores/userPreferences/theme'

const app = createApp(App)

// Register only the Element Plus components actually used (icons come from atoms/AppIcon.vue)
app.use(ElDrawer)
app.use(ElInput)

app.use(createPinia())

// Initialize theme immediately on load
useThemeStore()

// Load Pokémon catalog asynchronously without blocking initial mount
const pokeApiDataStore = usePokeApiDataStore()
void pokeApiDataStore.initData()

app.use(router)
app.mount('#app')
