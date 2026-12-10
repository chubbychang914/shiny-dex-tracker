<template>
  <SettingsSection title="Pokémon HOME Rules">
    <SettingsRow
      title="Auto-Sync to National Dex"
      description="Catching in any game also registers National Dex"
    >
      <SettingsToggle
        :model-value="userPreferencesStore.autoSyncToNational"
        label="Toggle Auto-Sync to National Dex"
        @update:model-value="userPreferencesStore.setAutoSyncToNational"
      />
    </SettingsRow>

    <SettingsRow
      title="HOME Strict Dex Count"
      :description="homeStrictDescription"
    >
      <SettingsToggle
        :model-value="userPreferencesStore.homeStrictDex"
        label="Toggle HOME Strict Dex Count"
        @update:model-value="userPreferencesStore.setHomeStrictDex"
      />
    </SettingsRow>

    <SettingsRow
      title="Confirm Before Uncatching"
      description="Prevents accidental taps while scrolling"
    >
      <SettingsToggle
        :model-value="userPreferencesStore.confirmBeforeUncatch"
        label="Toggle Confirm Before Uncatching"
        @update:model-value="userPreferencesStore.setConfirmBeforeUncatch"
      />
    </SettingsRow>

    <SettingsRow
      title="Visible Games"
      description="Hide Switch titles you don't track"
      :badge="`${visibleGamesCount} / ${GAME_GROUP_LIST.length} shown`"
      stacked
    >
      <div class="games-grid">
        <button
          v-for="game in GAME_GROUP_LIST"
          :key="game.group"
          type="button"
          class="game-chip"
          :class="{ 'game-chip--hidden': userPreferencesStore.isGameGroupHidden(game.group) }"
          :aria-pressed="!userPreferencesStore.isGameGroupHidden(game.group)"
          @click="userPreferencesStore.toggleGameGroupVisibility(game.group)"
        >
          <span class="game-chip__icons">
            <img
              v-for="iconKey in game.gameIconList"
              :key="iconKey"
              :src="GAME_ICONS[iconKey]"
              :alt="game.displayName"
            />
          </span>
          <span class="game-chip__name">{{ game.displayName }}</span>
          <span
            class="game-chip__check"
            aria-hidden="true"
          >
            {{ userPreferencesStore.isGameGroupHidden(game.group) ? '' : '✓' }}
          </span>
        </button>
      </div>
    </SettingsRow>
  </SettingsSection>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { GAME_GROUP_LIST, GAME_ICONS } from '@/constants/referenceData'
import { useUserPreferencesStore } from '@/stores/userPreferences/settings'
import SettingsSection from '@/components/molecules/settings/SettingsSection.vue'
import SettingsRow from '@/components/molecules/settings/SettingsRow.vue'
import SettingsToggle from '@/components/molecules/settings/SettingsToggle.vue'

const userPreferencesStore = useUserPreferencesStore()

// ******************************
// COMPUTED
// ******************************
const visibleGamesCount = computed(() => {
  return GAME_GROUP_LIST.filter((game) => !userPreferencesStore.isGameGroupHidden(game.group)).length
})

const homeStrictDescription = computed(() => {
  return userPreferencesStore.homeStrictDex
    ? 'HOME strict totals active (Kanto 150 · Blueberry 240)'
    : 'Full in-game totals (Kanto 153 · Blueberry 243)'
})
</script>

<style lang="scss" scoped>
.games-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.game-chip {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 9px 10px;
  border-radius: 12px;
  border: 1px solid $NavbarBg;
  background-color: $AccentSoft;
  color: #ffffff;
  text-align: left;
  transition:
    opacity 0.2s ease,
    background-color 0.2s ease,
    border-color 0.2s ease,
    transform 0.1s ease;

  &:active {
    transform: scale(0.97);
  }

  &--hidden {
    background-color: rgba(0, 0, 0, 0.22);
    border-color: rgba(255, 255, 255, 0.1);
    color: $TextMuted;
    opacity: 0.55;
  }

  &__icons {
    display: flex;
    align-items: center;
    gap: 2px;
    flex-shrink: 0;

    img {
      width: 20px;
      height: 20px;
      object-fit: contain;
    }
  }

  &__name {
    flex: 1;
    min-width: 0;
    font-size: 0.78rem;
    font-weight: 600;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__check {
    font-size: 0.78rem;
    font-weight: 700;
    width: 14px;
    text-align: center;
    flex-shrink: 0;
  }
}
</style>
