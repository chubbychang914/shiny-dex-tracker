<template>
  <SettingsSection title="Pokémon HOME rules">
    <SettingsRow
      title="Auto-sync to National Dex"
      description="Catching in any game also registers National Dex"
    >
      <SettingsToggle
        :model-value="userPreferencesStore.autoSyncToNational"
        label="Toggle Auto-Sync to National Dex"
        @update:model-value="userPreferencesStore.setAutoSyncToNational"
      />
    </SettingsRow>

    <SettingsRow
      title="HOME strict dex count"
      :description="homeStrictDescription"
    >
      <SettingsToggle
        :model-value="userPreferencesStore.homeStrictDex"
        label="Toggle HOME Strict Dex Count"
        @update:model-value="userPreferencesStore.setHomeStrictDex"
      />
    </SettingsRow>

    <SettingsRow
      title="Confirm before un-catching"
      description="Prevents accidental taps while scrolling"
    >
      <SettingsToggle
        :model-value="userPreferencesStore.confirmBeforeUncatch"
        label="Toggle Confirm Before Uncatching"
        @update:model-value="userPreferencesStore.setConfirmBeforeUncatch"
      />
    </SettingsRow>

    <SettingsRow
      title="Visible games"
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
          <AppIcon
            v-if="!userPreferencesStore.isGameGroupHidden(game.group)"
            class="game-chip__check"
            name="check"
            :size="16"
          />
        </button>
      </div>
    </SettingsRow>
  </SettingsSection>
</template>

<script setup lang="ts">
import AppIcon from '@/components/atoms/AppIcon.vue'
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
  gap: $Space2;
}

.game-chip {
  display: flex;
  align-items: center;
  gap: $Space2;
  min-height: $SizeTap;
  padding: 0 $Space3;
  border-radius: $RadiusSm;
  border: 1px solid $AccentInk;
  background-color: $AccentSoft;
  color: $AccentInk;
  text-align: left;
  @include pressable;
  @include focus-ring;

  &--hidden {
    background-color: transparent;
    border-color: $BorderStrong;
    color: $InkMuted;

    .game-chip__icons {
      opacity: 0.5;
      filter: grayscale(1);
    }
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
    @include text-label;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
}
</style>
