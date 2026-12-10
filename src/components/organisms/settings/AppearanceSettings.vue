<template>
  <SettingsSection title="Appearance">
    <AppearancePreviewCard />

    <SettingsRow
      title="Poké Ball Theme"
      badge="3 themes"
      stacked
    >
      <div class="theme-grid">
        <button
          v-for="theme in themeOptions"
          :key="theme.value"
          type="button"
          class="theme-swatch"
          :class="{ 'theme-swatch--active': themeStore.currentTheme === theme.value }"
          :aria-pressed="themeStore.currentTheme === theme.value"
          @click="themeStore.setTheme(theme.value)"
        >
          <svg
            viewBox="0 0 40 40"
            class="theme-swatch__ball"
            aria-hidden="true"
          >
            <circle
              cx="20"
              cy="20"
              r="18"
              fill="#E6E6E6"
              stroke="#111111"
              stroke-width="2"
            />
            <path
              d="M2 20 A18 18 0 0 1 38 20 Z"
              :fill="theme.color"
              stroke="#111111"
              stroke-width="2"
            />
            <template v-if="theme.value === 'greatball'">
              <path
                d="M9 11 L15 16"
                stroke="#E53935"
                stroke-width="3"
                stroke-linecap="round"
              />
              <path
                d="M31 11 L25 16"
                stroke="#E53935"
                stroke-width="3"
                stroke-linecap="round"
              />
            </template>
            <template v-if="theme.value === 'masterball'">
              <circle
                cx="12"
                cy="14"
                r="3.5"
                fill="#E969A9"
              />
              <circle
                cx="28"
                cy="14"
                r="3.5"
                fill="#E969A9"
              />
            </template>
            <rect
              x="2"
              y="18"
              width="36"
              height="4"
              fill="#1A1A1A"
            />
            <circle
              cx="20"
              cy="20"
              r="6"
              fill="#1A1A1A"
            />
            <circle
              cx="20"
              cy="20"
              r="3.5"
              fill="#F5F5F5"
            />
          </svg>
          <span class="theme-swatch__name">{{ theme.name }}</span>
        </button>
      </div>
    </SettingsRow>

    <SettingsRow
      title="Sprite Style"
      description="Choose how shiny sprites render on Dex cards"
      stacked
    >
      <div class="sprite-grid">
        <button
          v-for="sprite in spriteStyleOptions"
          :key="sprite.value"
          type="button"
          class="option-card"
          :class="{ 'option-card--active': userPreferencesStore.spriteStyle === sprite.value }"
          :aria-pressed="userPreferencesStore.spriteStyle === sprite.value"
          @click="userPreferencesStore.setSpriteStyle(sprite.value)"
        >
          <span class="option-card__title">{{ sprite.label }}</span>
          <span class="option-card__desc">{{ sprite.description }}</span>
        </button>
      </div>
    </SettingsRow>

    <SettingsRow
      title="Default Grid"
      description="Saved across reloads"
    >
      <SettingsSegmentedControl
        :model-value="layoutStore.gridLayoutType"
        :options="gridLayoutOptions"
        @update:model-value="layoutStore.setGridLayoutType"
      />
    </SettingsRow>

    <SettingsRow
      title="Dim Uncaught Pokémon"
      description="Muted HOME-style look for unregistered entries"
    >
      <SettingsToggle
        :model-value="userPreferencesStore.uncaughtCardStyle === 'dimmed'"
        label="Toggle Dim Uncaught Pokémon"
        @update:model-value="handleToggleDimUncaught"
      />
    </SettingsRow>

    <SettingsRow
      title="Show Card Labels"
      description="Display Dex # and name on 3-column cards"
    >
      <SettingsToggle
        :model-value="userPreferencesStore.showCardLabels"
        label="Toggle Show Card Labels"
        @update:model-value="userPreferencesStore.setShowCardLabels"
      />
    </SettingsRow>
  </SettingsSection>
</template>

<script setup lang="ts">
import { useThemeStore } from '@/stores/userPreferences/theme'
import { useLayoutStore } from '@/stores/userPreferences/layout'
import { useUserPreferencesStore } from '@/stores/userPreferences/settings'
import SettingsSection from '@/components/molecules/settings/SettingsSection.vue'
import SettingsRow from '@/components/molecules/settings/SettingsRow.vue'
import SettingsToggle from '@/components/molecules/settings/SettingsToggle.vue'
import SettingsSegmentedControl from '@/components/molecules/settings/SettingsSegmentedControl.vue'
import AppearancePreviewCard from '@/components/molecules/settings/AppearancePreviewCard.vue'
import type { GridLayoutType, SpriteType, Theme } from '@/types'

const themeStore = useThemeStore()
const layoutStore = useLayoutStore()
const userPreferencesStore = useUserPreferencesStore()

// ******************************
// STATIC OPTIONS
// ******************************
const themeOptions: { name: string; value: Theme; color: string }[] = [
  { name: 'Pokéball', value: 'pokeball', color: '#FF0000' },
  { name: 'Greatball', value: 'greatball', color: '#0063C5' },
  { name: 'Masterball', value: 'masterball', color: '#7E308E' }
]

const spriteStyleOptions: { value: SpriteType; label: string; description: string }[] = [
  { value: 'home', label: 'HOME 3D', description: 'Clean 3D render' },
  { value: 'showdown', label: 'Animated', description: 'Moving sprite' },
  { value: 'artwork', label: 'Artwork', description: 'Official art' },
  { value: 'default', label: 'Pixel', description: 'Classic sprite' }
]

const gridLayoutOptions: { value: GridLayoutType; label: string }[] = [
  { value: 'default', label: '3-Col' },
  { value: 'mini', label: '6-Col Mini' }
]

// ******************************
// METHODS
// ******************************
const handleToggleDimUncaught = (dimmed: boolean) => {
  userPreferencesStore.setUncaughtCardStyle(dimmed ? 'dimmed' : 'default')
}
</script>

<style lang="scss" scoped>
.theme-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}

.theme-swatch {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 12px 8px;
  border-radius: 12px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  background-color: rgba(0, 0, 0, 0.25);
  color: $TextMuted;
  transition:
    background-color 0.2s ease,
    border-color 0.2s ease,
    color 0.2s ease,
    transform 0.1s ease;

  &:active {
    transform: scale(0.96);
  }

  &--active {
    background-color: $AccentSoft;
    border-color: $NavbarBg;
    color: #ffffff;
  }

  &__ball {
    width: 34px;
    height: 34px;
  }

  &__name {
    font-size: 0.8rem;
    font-weight: 600;
  }
}

.sprite-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.option-card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  padding: 10px 12px;
  border-radius: 12px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  background-color: rgba(0, 0, 0, 0.25);
  color: $TextPrimary;
  text-align: left;
  transition:
    background-color 0.2s ease,
    border-color 0.2s ease,
    transform 0.1s ease;

  &:active {
    transform: scale(0.97);
  }

  &--active {
    background-color: $AccentSoft;
    border-color: $NavbarBg;
    color: #ffffff;
  }

  &__title {
    font-size: 0.82rem;
    font-weight: 700;
  }

  &__desc {
    font-size: 0.72rem;
    color: $TextMuted;

    .option-card--active & {
      color: rgba(255, 255, 255, 0.82);
    }
  }
}
</style>
