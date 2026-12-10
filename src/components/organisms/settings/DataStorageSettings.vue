<template>
  <SettingsSection title="Data & storage">
    <SettingsRow
      title="Collection backup"
      description="Export or restore caught shinies & preferences (.json)"
      stacked
    >
      <div class="backup-controls">
        <div class="backup-mode">
          <span class="backup-mode__label">Import mode</span>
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
            Export backup
          </button>
          <button
            type="button"
            class="action-btn action-btn--secondary"
            @click="fileInputRef?.click()"
          >
            Import backup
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
      title="Reset saved filters"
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
      title="Offline sprite cache"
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
      <div class="danger-zone__title">Danger zone</div>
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
          Reset dex
        </button>
      </div>
      <button
        type="button"
        class="danger-zone__reset-all-btn"
        @click="resetAllCaught"
      >
        Reset all caught data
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
  gap: $Space3;
}

.backup-mode {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: $Space3;

  &__label {
    @include text-caption;
    color: $InkMuted;
  }
}

.backup-actions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: $Space2;
}

%button {
  min-height: $SizeTap;
  padding: 0 $Space4;
  border-radius: $RadiusMd;
  @include text-label;
  @include pressable;
  @include focus-ring;
}

.action-btn {
  @extend %button;

  &--primary {
    background-color: $Accent;
    color: $OnAccent;
  }

  &--secondary {
    background-color: $Surface2;
    box-shadow: inset 0 0 0 1px $BorderStrong;
    color: $Ink;
  }
}

.compact-btn {
  @extend %button;
  min-height: 36px;
  background-color: $Surface2;
  box-shadow: inset 0 0 0 1px $BorderStrong;
  color: $Ink;
}

.danger-zone {
  padding: $Space4;
  background-color: $DangerSoft;
  display: flex;
  flex-direction: column;
  gap: $Space3;

  &__title {
    @include text-overline;
    color: $Danger;
  }

  &__single {
    display: flex;
    align-items: center;
    gap: $Space2;
  }

  &__select {
    flex: 1;
    min-width: 0;
    min-height: $SizeTap;
    padding: 0 $Space3;
    border-radius: $RadiusMd;
    background-color: $Surface1;
    border: 1px solid $BorderStrong;
    color: $Ink;
    @include text-body;
    @include focus-ring;
  }

  &__outline-btn {
    @extend %button;
    flex-shrink: 0;
    background-color: $Surface1;
    box-shadow: inset 0 0 0 1px $Danger;
    color: $Danger;
  }

  &__reset-all-btn {
    @extend %button;
    width: 100%;
    background-color: $DangerFill;
    color: $OnDanger;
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
