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
          <BaseButton
            variant="primary"
            @click="exportBackup"
          >
            Export backup
          </BaseButton>
          <BaseButton @click="fileInputRef?.click()">Import backup</BaseButton>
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
        <div class="danger-zone__select-wrap">
          <label
            for="reset-dex-group"
            class="sr-only"
          >
            Select Pokédex group to reset
          </label>
          <select
            id="reset-dex-group"
            v-model="selectedResetGroup"
            name="reset-dex-group"
            class="danger-zone__select"
          >
            <option
              v-for="group in resetGroupOptions"
              :key="group.value"
              :value="group.value"
            >
              {{ group.label }} ({{ caughtPokemonStore.getGroupCaughtCount(group.value) }})
            </option>
          </select>
          <AppIcon
            name="chevron"
            :size="16"
            class="danger-zone__select-icon"
          />
        </div>
        <button
          type="button"
          class="danger-zone__outline-btn"
          @click="handleResetSingleGroup"
        >
          Reset dex
        </button>
      </div>
      <BaseButton
        variant="danger"
        block
        @click="resetAllCaught"
      >
        Reset all caught data
      </BaseButton>
    </div>
  </SettingsSection>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { GAME_GROUP_LIST } from '@/constants/referenceData'
import { useCaughtPokemonStore, type ImportBackupMode } from '@/stores/caughtPokemon'
import { useSettingsActions, type SettingsStatusType } from '@/composables/useSettingsActions'
import AppIcon from '@/components/atoms/AppIcon.vue'
import BaseButton from '@/components/atoms/BaseButton.vue'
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

  &__select-wrap {
    position: relative;
    flex: 1;
    min-width: 0;
  }

  &__select {
    width: 100%;
    max-width: 100%;
    min-width: 0;
    min-height: $SizeTap;
    padding: 0 38px 0 $Space4;
    border-radius: $RadiusMd;
    background-color: $Surface1;
    border: 1px solid $BorderStrong;
    color: $Ink;
    appearance: none;
    -webkit-appearance: none;
    cursor: pointer;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    @include text-body;
    @include focus-ring;

    option {
      background-color: $Surface2;
      color: $Ink;
    }

    @supports (appearance: base-select) {
      &,
      &::picker(select) {
        appearance: base-select;
      }

      align-items: center;
      padding: 0 38px 0 $Space4;

      &::picker-icon {
        display: none;
      }

      &:open + .danger-zone__select-icon {
        transform: translateY(-50%) rotate(-90deg);
      }

      &::picker(select) {
        margin-block: $Space1;
        padding: $Space1;
        border: 1px solid $BorderStrong;
        border-radius: $RadiusCard;
        background-color: $Surface2;
        color: $Ink;
        box-shadow: $ShadowOverlay;
        @include text-body;
      }

      option {
        min-height: 40px;
        padding: $Space2 $Space3;
        border-radius: calc(#{$RadiusCard} - 4px);
        background-color: transparent;
        color: $Ink;
        cursor: pointer;

        &:hover,
        &:focus-visible {
          background-color: $Surface1;
        }

        &:checked {
          background-color: $AccentSoft;
          color: $AccentInk;
          font-weight: 700;
        }

        &::checkmark {
          color: $AccentInk;
        }
      }
    }
  }

  &__select-icon {
    position: absolute;
    top: 50%;
    right: 14px;
    transform: translateY(-50%) rotate(90deg);
    color: $InkMuted;
    pointer-events: none;
    transition: transform $DurFast $EaseOut;
  }

  &__outline-btn {
    @extend %button;
    flex-shrink: 0;
    background-color: $Surface1;
    box-shadow: inset 0 0 0 1px $Danger;
    color: $Danger;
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
