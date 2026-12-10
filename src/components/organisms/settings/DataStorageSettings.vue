<template>
  <SettingsSection title="Data & Storage">
    <SettingsRow
      title="Collection Backup"
      description="Export or restore caught shinies & preferences (.json)"
      stacked
    >
      <div class="backup-controls">
        <div class="backup-mode">
          <span class="backup-mode__label">Import Mode</span>
          <SettingsSegmentedControl
            v-model="importMode"
            :options="importModeOptions"
          />
        </div>
        <div class="backup-actions">
          <button
            type="button"
            class="action-btn action-btn--primary"
            @click="exportBackup"
          >
            ↓ Export JSON
          </button>
          <button
            type="button"
            class="action-btn action-btn--secondary"
            @click="fileInputRef?.click()"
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
        @click="clearFilters"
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
        @click="clearSpriteCache"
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
        @click="resetAllCaught"
      >
        Reset All Caught Data
      </button>
    </div>
  </SettingsSection>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { GAME_GROUP_LIST } from '@/constants/referenceData'
import { useCaughtPokemonStore, type ImportBackupMode } from '@/stores/caughtPokemon'
import { useSettingsActions, type SettingsStatusType } from '@/composables/useSettingsActions'
import SettingsSection from '@/components/molecules/settings/SettingsSection.vue'
import SettingsRow from '@/components/molecules/settings/SettingsRow.vue'
import SettingsSegmentedControl from '@/components/molecules/settings/SettingsSegmentedControl.vue'
import type { DexGroup } from '@/types'

const emit = defineEmits<{
  status: [type: SettingsStatusType, message: string]
}>()

const caughtPokemonStore = useCaughtPokemonStore()
const { exportBackup, importBackupFile, clearFilters, clearSpriteCache, resetGroup, resetAllCaught } =
  useSettingsActions((type, message) => emit('status', type, message))

// ******************************
// STATIC OPTIONS
// ******************************
const importModeOptions: { value: ImportBackupMode; label: string }[] = [
  { value: 'merge', label: 'Merge' },
  { value: 'replace', label: 'Replace' }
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

// ******************************
// METHODS
// ******************************
const handleImportFile = async (event: Event) => {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return

  try {
    await importBackupFile(file, importMode.value)
  } finally {
    input.value = ''
  }
}

const handleResetSingleGroup = () => {
  const groupLabel =
    resetGroupOptions.find((g) => g.value === selectedResetGroup.value)?.label ?? selectedResetGroup.value
  return resetGroup(selectedResetGroup.value, groupLabel)
}
</script>

<style lang="scss" scoped>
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
