<template>
  <div class="settings-view">
    <div class="settings-container">
      <!-- Feedback Banner -->
      <div
        v-if="statusBanner"
        class="status-banner"
        :class="`status-banner--${statusBanner.type}`"
        role="status"
      >
        <span>{{ statusBanner.message }}</span>
        <button
          type="button"
          class="status-banner__close"
          aria-label="Dismiss notification"
          @click="statusBanner = null"
        >
          ✕
        </button>
      </div>

      <!-- 1. TRAINER PROFILE -->
      <TrainerProfileCard />

      <!-- 2. APPEARANCE -->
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
              @click="handleSetTheme(theme.value)"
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
          <div class="segmented-control">
            <button
              type="button"
              class="segmented-control__btn"
              :class="{ 'segmented-control__btn--active': layoutStore.gridLayoutType === 'default' }"
              @click="layoutStore.setGridLayoutType('default')"
            >
              3-Col
            </button>
            <button
              type="button"
              class="segmented-control__btn"
              :class="{ 'segmented-control__btn--active': layoutStore.gridLayoutType === 'mini' }"
              @click="layoutStore.setGridLayoutType('mini')"
            >
              6-Col Mini
            </button>
          </div>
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

      <!-- 3. POKÉMON HOME RULES -->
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

      <!-- 4. DATA & STORAGE -->
      <SettingsSection title="Data & Storage">
        <SettingsRow
          title="Collection Backup"
          description="Export or restore caught shinies & preferences (.json)"
          stacked
        >
          <div class="backup-controls">
            <div class="backup-mode">
              <span class="backup-mode__label">Import Mode</span>
              <div class="segmented-control">
                <button
                  type="button"
                  class="segmented-control__btn"
                  :class="{ 'segmented-control__btn--active': importMode === 'merge' }"
                  @click="importMode = 'merge'"
                >
                  Merge
                </button>
                <button
                  type="button"
                  class="segmented-control__btn"
                  :class="{ 'segmented-control__btn--active': importMode === 'replace' }"
                  @click="importMode = 'replace'"
                >
                  Replace
                </button>
              </div>
            </div>
            <div class="backup-actions">
              <button
                type="button"
                class="action-btn action-btn--primary"
                @click="handleExportBackup"
              >
                ↓ Export JSON
              </button>
              <button
                type="button"
                class="action-btn action-btn--secondary"
                @click="triggerImportPicker"
              >
                ↑ Import JSON
              </button>
              <input
                ref="fileInputRef"
                type="file"
                accept="application/json,.json"
                class="sr-only"
                @change="handleImportFile"
              />
            </div>
          </div>
        </SettingsRow>

        <SettingsRow
          title="Reset Saved Filters"
          description="Clear sort, type, and region filters on all dexes"
        >
          <button
            type="button"
            class="compact-btn"
            @click="handleClearFilters"
          >
            Clear
          </button>
        </SettingsRow>

        <SettingsRow
          title="Offline Sprite Cache"
          description="Remove cached PWA Pokémon sprites"
        >
          <button
            type="button"
            class="compact-btn"
            @click="handleClearSpriteCache"
          >
            Clear
          </button>
        </SettingsRow>

        <div class="danger-zone">
          <div class="danger-zone__title">Danger Zone</div>
          <div class="danger-zone__single">
            <select
              v-model="selectedResetGroup"
              class="danger-zone__select"
              aria-label="Select Pokédex group to reset"
            >
              <option
                v-for="group in resetGroupOptions"
                :key="group.value"
                :value="group.value"
              >
                {{ group.label }} ({{ caughtPokemonStore.getGroupCaughtCount(group.value) }})
              </option>
            </select>
            <button
              type="button"
              class="danger-zone__outline-btn"
              @click="handleResetSingleGroup"
            >
              Reset Dex
            </button>
          </div>
          <button
            type="button"
            class="danger-zone__reset-all-btn"
            @click="handleResetAllCaught"
          >
            Reset All Caught Data
          </button>
        </div>
      </SettingsSection>

      <!-- 5. ABOUT -->
      <SettingsSection title="About">
        <div class="about-row">
          <span class="about-row__label">App Version</span>
          <span class="about-row__value about-row__value--mono">v{{ APP_VERSION }} ({{ BUILD_DATE }})</span>
        </div>
        <div class="about-row">
          <span class="about-row__label">Storage Mode</span>
          <span class="about-row__value">Local PWA (Offline-Ready)</span>
        </div>
        <div class="about-row">
          <span class="about-row__label">Data &amp; Sprites</span>
          <span class="about-row__value">PokéAPI</span>
        </div>
      </SettingsSection>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { APP_VERSION, BUILD_DATE } from '@/config/version'
import { GAME_GROUP_LIST, GAME_ICONS } from '@/constants/referenceData'
import { useThemeStore } from '@/stores/userPreferences/theme'
import { useLayoutStore } from '@/stores/userPreferences/layout'
import { useUserPreferencesStore } from '@/stores/userPreferences/settings'
import { useCaughtPokemonStore, type ImportBackupMode } from '@/stores/caughtPokemon'
import { useFilterQueriesStore } from '@/stores/filterQueries'
import { useConfirmDialogStore } from '@/stores/confirmDialog'
import { clearAllDexFilters, DEFAULT_DEX_FILTERS } from '@/utils/localStorageDB/dexFilters'
import SettingsSection from '@/components/molecules/settings/SettingsSection.vue'
import SettingsRow from '@/components/molecules/settings/SettingsRow.vue'
import SettingsToggle from '@/components/molecules/settings/SettingsToggle.vue'
import TrainerProfileCard from '@/components/molecules/settings/TrainerProfileCard.vue'
import AppearancePreviewCard from '@/components/molecules/settings/AppearancePreviewCard.vue'
import type { DexGroup, SpriteType, Theme } from '@/types'

const themeStore = useThemeStore()
const layoutStore = useLayoutStore()
const userPreferencesStore = useUserPreferencesStore()
const caughtPokemonStore = useCaughtPokemonStore()
const filterQueriesStore = useFilterQueriesStore()
const confirmDialogStore = useConfirmDialogStore()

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

const resetGroupOptions: { value: DexGroup; label: string }[] = [
  { value: 'national', label: 'National Dex' },
  ...GAME_GROUP_LIST.map((game) => ({ value: game.group, label: game.displayName }))
]

// ******************************
// STATE
// ******************************
const importMode = ref<ImportBackupMode>('merge')
const selectedResetGroup = ref<DexGroup>('national')
const fileInputRef = ref<HTMLInputElement | null>(null)
const statusBanner = ref<{ type: 'success' | 'error'; message: string } | null>(null)
let bannerTimer: ReturnType<typeof setTimeout> | null = null

const visibleGamesCount = computed(() => {
  return GAME_GROUP_LIST.filter((game) => !userPreferencesStore.isGameGroupHidden(game.group)).length
})

const homeStrictDescription = computed(() => {
  return userPreferencesStore.homeStrictDex
    ? 'HOME strict totals active (Kanto 150 · Blueberry 240)'
    : 'Full in-game totals (Kanto 153 · Blueberry 243)'
})

// ******************************
// METHODS
// ******************************
const showStatusBanner = (type: 'success' | 'error', message: string) => {
  statusBanner.value = { type, message }
  if (bannerTimer !== null) {
    clearTimeout(bannerTimer)
  }
  bannerTimer = setTimeout(() => {
    statusBanner.value = null
    bannerTimer = null
  }, 4000)
}

const handleSetTheme = (theme: Theme) => {
  themeStore.setTheme(theme)
}

const handleToggleDimUncaught = (dimmed: boolean) => {
  userPreferencesStore.setUncaughtCardStyle(dimmed ? 'dimmed' : 'default')
}

const handleExportBackup = () => {
  try {
    const payload = caughtPokemonStore.createBackupPayload()
    const json = JSON.stringify(payload, null, 2)
    const blob = new Blob([json], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const dateStamp = new Date().toISOString().slice(0, 10)
    const filename = `shiny-dex-backup-${dateStamp}.json`

    const link = document.createElement('a')
    link.href = url
    link.download = filename
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)

    showStatusBanner('success', `Exported ${filename}`)
  } catch (err) {
    console.error('[SettingsView] Export failed:', err)
    showStatusBanner('error', 'Failed to export backup file.')
  }
}

const triggerImportPicker = () => {
  fileInputRef.value?.click()
}

const handleImportFile = async (event: Event) => {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return

  try {
    const text = await file.text()
    const parsed: unknown = JSON.parse(text)

    if (importMode.value === 'replace') {
      const confirmed = await confirmDialogStore.confirm({
        title: 'Replace Current Collection?',
        message: `Importing "${file.name}" in Replace mode will overwrite all existing caught data across every Pokédex group.`,
        confirmText: 'Replace Data',
        cancelText: 'Cancel',
        variant: 'danger'
      })
      if (!confirmed) return
    }

    const result = caughtPokemonStore.importBackupPayload(parsed, importMode.value)
    const modeLabel = importMode.value === 'merge' ? 'Merged' : 'Restored'
    showStatusBanner('success', `${modeLabel} ${result.importedEntries} entries from ${file.name}`)
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Could not read backup JSON.'
    showStatusBanner('error', message)
  } finally {
    input.value = ''
  }
}

const handleClearFilters = async () => {
  const confirmed = await confirmDialogStore.confirm({
    title: 'Reset Saved Filters?',
    message: 'This clears saved sort, region, and type filters for National and all Game Pokédexes.',
    confirmText: 'Clear Filters',
    cancelText: 'Cancel',
    variant: 'primary'
  })
  if (!confirmed) return

  clearAllDexFilters()
  filterQueriesStore.applyFilters(DEFAULT_DEX_FILTERS)
  showStatusBanner('success', 'Cleared all saved Pokédex filters.')
}

const handleClearSpriteCache = async () => {
  const confirmed = await confirmDialogStore.confirm({
    title: 'Clear Offline Sprite Cache?',
    message: 'Cached Pokémon sprite images will be removed and downloaded fresh when viewed online.',
    confirmText: 'Clear Cache',
    cancelText: 'Cancel',
    variant: 'primary'
  })
  if (!confirmed) return

  try {
    if ('caches' in window) {
      const deleted = await window.caches.delete('pokemon-sprites')
      showStatusBanner('success', deleted ? 'Cleared cached Pokémon sprites.' : 'Sprite cache is already empty.')
    } else {
      showStatusBanner('error', 'Cache storage is not available in this browser.')
    }
  } catch (err) {
    console.error('[SettingsView] Failed to clear sprite cache:', err)
    showStatusBanner('error', 'Could not clear offline sprite cache.')
  }
}

const handleResetSingleGroup = async () => {
  const groupLabel =
    resetGroupOptions.find((g) => g.value === selectedResetGroup.value)?.label ?? selectedResetGroup.value
  const count = caughtPokemonStore.getGroupCaughtCount(selectedResetGroup.value)

  const confirmed = await confirmDialogStore.confirm({
    title: `Reset ${groupLabel}?`,
    message: `This permanently removes ${count} tracked shinies in ${groupLabel}. Other game groups will remain untouched.`,
    confirmText: 'Reset Dex',
    cancelText: 'Cancel',
    variant: 'danger'
  })
  if (!confirmed) return

  caughtPokemonStore.resetGroup(selectedResetGroup.value)
  showStatusBanner('success', `Cleared caught data for ${groupLabel}.`)
}

const handleResetAllCaught = async () => {
  const confirmed = await confirmDialogStore.confirm({
    title: 'Reset All Caught Data?',
    message:
      'This permanently deletes all tracked shinies across National and every Switch Game Pokédex. Export a JSON backup first if you want a copy.',
    confirmText: 'Reset Everything',
    cancelText: 'Cancel',
    variant: 'danger'
  })
  if (!confirmed) return

  caughtPokemonStore.resetAllCaught()
  showStatusBanner('success', 'All caught Pokémon data has been reset.')
}

onBeforeUnmount(() => {
  if (bannerTimer !== null) {
    clearTimeout(bannerTimer)
  }
})
</script>

<style lang="scss" scoped>
.settings-view {
  width: 100%;
  padding: 16px 14px 36px;
}

.settings-container {
  width: 100%;
  max-width: 640px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.status-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 14px;
  border-radius: 12px;
  font-size: 0.82rem;
  font-weight: 600;

  &--success {
    background-color: $SuccessSoft;
    border: 1px solid rgba(48, 164, 108, 0.55);
    color: #8ce9b5;
  }

  &--error {
    background-color: $DangerSoft;
    border: 1px solid $DangerBorder;
    color: #ff9b9f;
  }

  &__close {
    color: inherit;
    opacity: 0.8;
    font-size: 0.85rem;
    padding: 2px 4px;
  }
}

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

.segmented-control {
  display: inline-flex;
  padding: 3px;
  border-radius: 11px;
  background-color: rgba(0, 0, 0, 0.32);
  border: 1px solid rgba(255, 255, 255, 0.1);
  gap: 2px;

  &__btn {
    padding: 6px 10px;
    border-radius: 8px;
    font-size: 0.76rem;
    font-weight: 600;
    color: $TextMuted;
    transition:
      background-color 0.2s ease,
      color 0.2s ease;

    &--active {
      background-color: $NavbarBg;
      color: #ffffff;
    }
  }
}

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

.backup-controls {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.backup-mode {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;

  &__label {
    font-size: 0.78rem;
    color: $TextMuted;
  }
}

.backup-actions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.action-btn {
  padding: 10px 12px;
  border-radius: 12px;
  font-size: 0.82rem;
  font-weight: 700;
  transition:
    opacity 0.15s ease,
    transform 0.1s ease;

  &:active {
    transform: scale(0.97);
  }

  &--primary {
    background-color: $NavbarBg;
    color: #ffffff;
  }

  &--secondary {
    background-color: rgba(255, 255, 255, 0.1);
    border: 1px solid rgba(255, 255, 255, 0.12);
    color: $TextPrimary;
  }
}

.compact-btn {
  padding: 7px 14px;
  border-radius: 10px;
  background-color: rgba(255, 255, 255, 0.1);
  color: $TextPrimary;
  font-size: 0.78rem;
  font-weight: 600;
  transition:
    background-color 0.15s ease,
    transform 0.1s ease;

  &:hover {
    background-color: rgba(255, 255, 255, 0.16);
  }

  &:active {
    transform: scale(0.96);
  }
}

.danger-zone {
  padding: 16px;
  background-color: $DangerSoft;
  display: flex;
  flex-direction: column;
  gap: 12px;

  &__title {
    font-size: 0.72rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: #ff8a8e;
  }

  &__single {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  &__select {
    flex: 1;
    min-width: 0;
    padding: 9px 10px;
    border-radius: 10px;
    background-color: rgba(0, 0, 0, 0.35);
    border: 1px solid rgba(255, 255, 255, 0.14);
    color: $TextPrimary;
    font-size: 0.8rem;
  }

  &__outline-btn {
    padding: 9px 12px;
    border-radius: 10px;
    border: 1px solid $DangerBorder;
    color: #ff9b9f;
    font-size: 0.78rem;
    font-weight: 700;
    flex-shrink: 0;
    transition: transform 0.1s ease;

    &:active {
      transform: scale(0.96);
    }
  }

  &__reset-all-btn {
    width: 100%;
    padding: 10px 14px;
    border-radius: 12px;
    background-color: rgba(229, 72, 77, 0.22);
    border: 1px solid $DangerBorder;
    color: #ff9b9f;
    font-size: 0.82rem;
    font-weight: 700;
    transition: transform 0.1s ease;

    &:active {
      transform: scale(0.98);
    }
  }
}

.about-row {
  padding: 12px 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  font-size: 0.82rem;

  &__label {
    color: $TextMuted;
  }

  &__value {
    color: $TextPrimary;
    font-weight: 600;

    &--mono {
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 0.78rem;
    }
  }
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
</style>
