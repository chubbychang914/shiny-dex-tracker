<template>
  <div class="game-dex-view">
    <div
      v-if="gameDexMap.length"
      class="title-container"
    >
      <div
        class="title"
        v-for="game in gameDexMap"
        :key="game.pokedexName"
        @click="navigateToGameDex(game.pokedexName)"
      >
        <div class="title__icon-area">
          <div
            class="image-container"
            v-for="icon in game.gameIconList"
            :key="icon"
          >
            <img
              :src="GAME_ICONS[icon]"
              alt="game-dex-icon"
            />
          </div>
        </div>
        <div class="title__text-area">
          {{ `${game.displayName} Pokedex` }}
        </div>
      </div>
    </div>
    <div
      v-else
      class="empty-games"
    >
      <p class="empty-games__title">All Game Pokédexes are hidden</p>
      <p class="empty-games__desc">Re-enable Switch titles anytime in Settings → Visible Games.</p>
      <button
        type="button"
        class="empty-games__btn"
        @click="router.replace('/settings')"
      >
        Open Settings
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { REFERENCE_DATA, GAME_ICONS } from '@/constants/referenceData'
import { useUserPreferencesStore } from '@/stores/userPreferences/settings'

const router = useRouter()
const userPreferencesStore = useUserPreferencesStore()

const gameDexMap = computed(() => {
  return REFERENCE_DATA.gameDexMap
    .filter((game) => game.pokedexName !== 'national' && !userPreferencesStore.isGameGroupHidden(game.group))
    .sort((a, b) => a.order - b.order)
})

const navigateToGameDex = (pokedexName: string) => {
  router.push(`/game-dex/${pokedexName}`)
}
</script>

<style lang="scss" scoped>
$gameIconWidth: 30px;
.game-dex-view {
  width: 100%;
  height: 100%;
  padding: 20px 15px;
  overflow: hidden;
}
.title-container {
  width: 100%;
  max-height: 100%;
  overflow-y: auto;
}
.title {
  background-color: $NavbarBg;
  width: 100%;
  padding: 15px 15px 15px 12px;
  margin-bottom: 12px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  cursor: pointer;

  &__icon-area {
    display: flex;
    justify-content: space-between;
    align-items: center;
    width: calc($gameIconWidth * 2 + 5px);
    .image-container {
      width: $gameIconWidth;
      height: $gameIconWidth;
    }
  }

  &__text-area {
    color: $TextPrimary;
    font-size: 1.2rem;
    font-weight: bold;
    padding-left: 15px;
  }
}

.empty-games {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  text-align: center;
  gap: 10px;
  padding: 24px;

  &__title {
    font-size: 1.1rem;
    font-weight: 700;
    color: $TextPrimary;
  }

  &__desc {
    font-size: 0.9rem;
    color: $TextMuted;
    max-width: 280px;
  }

  &__btn {
    margin-top: 6px;
    padding: 10px 18px;
    border-radius: 10px;
    background-color: $NavbarBg;
    color: #ffffff;
    font-size: 0.9rem;
    font-weight: 600;
  }
}

img {
  width: 100%;
  height: 100%;
  object-fit: contain;
}
</style>
