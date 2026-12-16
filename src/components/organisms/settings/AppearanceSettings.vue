<template>
  <SettingsSection title="Appearance">
    <SettingsRow
      v-if="modeOptions.length > 1"
      title="Mode"
      stacked
    >
      <SettingsSegmentedControl
        :model-value="themeStore.themeMode"
        :options="modeOptions"
        @update:model-value="themeStore.setThemeMode"
      />
    </SettingsRow>

    <SettingsRow
      title="Sprite style"
      description="Choose how Pokémon sprites render on Dex cards"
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
      title="Sprite colors"
      description="Show shiny or normal sprites"
    >
      <SettingsSegmentedControl
        :model-value="spriteColor"
        :options="spriteColorOptions"
        @update:model-value="handleSpriteColorChange"
      />
    </SettingsRow>

    <SettingsRow
      title="Default grid"
      description="Saved across reloads"
    >
      <SettingsSegmentedControl
        :model-value="layoutStore.gridLayoutType"
        :options="gridLayoutOptions"
        @update:model-value="layoutStore.setGridLayoutType"
      />
    </SettingsRow>

    <SettingsRow
      title="Dim uncaught Pokémon"
      description="Grey out Pokémon you haven't caught so your shinies stand out"
    >
      <SettingsToggle
        :model-value="userPreferencesStore.uncaughtCardStyle === 'dimmed'"
        label="Toggle Dim Uncaught Pokémon"
        @update:model-value="handleToggleDimUncaught"
      />
    </SettingsRow>

    <SettingsRow
      title="Show card labels"
      description="Display the name beneath 4×4 Pokémon"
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
import { computed } from 'vue'
import { useThemeStore } from '@/stores/userPreferences/theme'
import { useLayoutStore } from '@/stores/userPreferences/layout'
import { useUserPreferencesStore } from '@/stores/userPreferences/settings'
import SettingsSection from '@/components/molecules/settings/SettingsSection.vue'
import SettingsRow from '@/components/molecules/settings/SettingsRow.vue'
import SettingsToggle from '@/components/molecules/settings/SettingsToggle.vue'
import SettingsSegmentedControl from '@/components/molecules/settings/SettingsSegmentedControl.vue'
import { THEME_MODES } from '@/constants/referenceData'
import type { GridLayoutType, SpriteType, ThemeMode } from '@/types'

const themeStore = useThemeStore()
const layoutStore = useLayoutStore()
const userPreferencesStore = useUserPreferencesStore()

// ******************************
// STATIC OPTIONS
// ******************************
const modeOptions: { value: ThemeMode; label: string }[] = THEME_MODES.map((mode) => ({
  value: mode.id,
  label: mode.name
}))

type SpriteColorOption = 'shiny' | 'normal'

const spriteStyleOptions: { value: SpriteType; label: string; description: string }[] = [
  { value: 'home', label: 'HOME 3D', description: 'Clean 3D render' },
  { value: 'artwork', label: 'Artwork', description: 'Official art' },
  { value: 'default', label: 'Pixel', description: 'Classic sprite' }
]

const spriteColorOptions: { value: SpriteColorOption; label: string }[] = [
  { value: 'shiny', label: 'Shiny' },
  { value: 'normal', label: 'Normal' }
]

const spriteColor = computed<SpriteColorOption>(() => (userPreferencesStore.showShinySprites ? 'shiny' : 'normal'))

const gridLayoutOptions: { value: GridLayoutType; label: string }[] = [
  { value: 'default', label: '4×4' },
  { value: 'mini', label: '6×5' }
]

// ******************************
// METHODS
// ******************************
const handleSpriteColorChange = (value: SpriteColorOption) => {
  userPreferencesStore.setShowShinySprites(value === 'shiny')
}

const handleToggleDimUncaught = (dimmed: boolean) => {
  userPreferencesStore.setUncaughtCardStyle(dimmed ? 'dimmed' : 'default')
}
</script>

<style lang="scss" scoped>
.sprite-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: $Space2;
}

.option-card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  padding: $Space3;
  border-radius: $RadiusCard;
  border: 1px solid $Border;
  background-color: $Surface0;
  color: $Ink;
  text-align: left;
  @include pressable;
  @include focus-ring;

  &--active {
    border-color: $AccentInk;
    box-shadow: inset 0 0 0 1px $AccentInk;
    background-color: $AccentSoft;
  }

  &__title {
    @include text-label;
  }

  &__desc {
    @include text-caption;
    color: $InkMuted;
  }
}
</style>
