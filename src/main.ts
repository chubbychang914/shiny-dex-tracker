import { createApp } from 'vue'
import { createPinia } from 'pinia'

import './styles/tokens.scss'
import './styles/reset.scss'

import App from './App.vue'
import router from './router'
import { usePokeApiDataStore } from './stores/pokeApiData'
import { useThemeStore } from './stores/userPreferences/theme'
import { purgeOpaqueSpriteCache } from './utils/spritePreload'

void purgeOpaqueSpriteCache()

const app = createApp(App)

app.use(createPinia())

// Initialize theme immediately on load
useThemeStore()

// Load Pokémon catalog asynchronously without blocking initial mount
const pokeApiDataStore = usePokeApiDataStore()
void pokeApiDataStore.initData()

app.use(router)
app.mount('#app')
