import { useCaughtPokemonStore, type ImportBackupMode } from '@/stores/caughtPokemon'
import { useFilterQueriesStore } from '@/stores/filterQueries'
import { useConfirmDialogStore } from '@/stores/confirmDialog'
import { clearAllDexFilters, DEFAULT_DEX_FILTERS } from '@/utils/localStorageDB/dexFilters'
import { SPRITE_CACHE_NAME } from '@/utils/spritePreload'
import type { DexGroup } from '@/types'

export type SettingsStatusType = 'success' | 'error'
export type SettingsNotify = (type: SettingsStatusType, message: string) => void

/**
 * Data & Storage actions for the Settings view (backup, cache, resets).
 * Every destructive action asks through the global confirm dialog first;
 * results are reported through `notify` so the caller owns the UI feedback.
 */
export const useSettingsActions = (notify: SettingsNotify) => {
  const caughtPokemonStore = useCaughtPokemonStore()
  const filterQueriesStore = useFilterQueriesStore()
  const confirmDialogStore = useConfirmDialogStore()

  const exportBackup = () => {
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

      notify('success', `Exported ${filename}`)
    } catch (err) {
      console.error('[SettingsView] Export failed:', err)
      notify('error', 'Failed to export backup file.')
    }
  }

  const importBackupFile = async (file: File, mode: ImportBackupMode) => {
    try {
      const text = await file.text()
      const parsed: unknown = JSON.parse(text)

      if (mode === 'replace') {
        const confirmed = await confirmDialogStore.confirm({
          title: 'Replace Current Collection?',
          message: `Importing "${file.name}" in Replace mode will overwrite all existing caught data across every Pokédex group.`,
          confirmText: 'Replace Data',
          variant: 'danger'
        })
        if (!confirmed) return
      }

      const result = caughtPokemonStore.importBackupPayload(parsed, mode)
      const modeLabel = mode === 'merge' ? 'Merged' : 'Restored'
      notify('success', `${modeLabel} ${result.importedEntries} entries from ${file.name}`)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not read backup JSON.'
      notify('error', message)
    }
  }

  const clearFilters = async () => {
    const confirmed = await confirmDialogStore.confirm({
      title: 'Reset Saved Filters?',
      message: 'This clears saved sort, region, and type filters for National and all Game Pokédexes.',
      confirmText: 'Clear Filters',
      variant: 'primary'
    })
    if (!confirmed) return

    clearAllDexFilters()
    filterQueriesStore.applyFilters(DEFAULT_DEX_FILTERS)
    notify('success', 'Cleared all saved Pokédex filters.')
  }

  const clearSpriteCache = async () => {
    const confirmed = await confirmDialogStore.confirm({
      title: 'Clear Offline Sprite Cache?',
      message: 'Cached Pokémon sprite images will be removed and downloaded fresh when viewed online.',
      confirmText: 'Clear Cache',
      variant: 'primary'
    })
    if (!confirmed) return

    try {
      if ('caches' in window) {
        const deleted = await window.caches.delete(SPRITE_CACHE_NAME)
        notify('success', deleted ? 'Cleared cached Pokémon sprites.' : 'Sprite cache is already empty.')
      } else {
        notify('error', 'Cache storage is not available in this browser.')
      }
    } catch (err) {
      console.error('[SettingsView] Failed to clear sprite cache:', err)
      notify('error', 'Could not clear offline sprite cache.')
    }
  }

  const resetGroup = async (group: DexGroup, groupLabel: string) => {
    const count = caughtPokemonStore.getGroupCaughtCount(group)

    const confirmed = await confirmDialogStore.confirm({
      title: `Reset ${groupLabel}?`,
      message:
        group === 'national'
          ? `This permanently removes ${count} tracked shinies in ${groupLabel}. Game groups will remain untouched.`
          : `This permanently removes ${count} tracked shinies in ${groupLabel}. Other game groups will remain untouched, and National drops the shinies it only had from this game.`,
      confirmText: 'Reset Dex',
      variant: 'danger'
    })
    if (!confirmed) return

    caughtPokemonStore.resetGroup(group)
    notify('success', `Cleared caught data for ${groupLabel}.`)
  }

  const resetAllCaught = async () => {
    const confirmed = await confirmDialogStore.confirm({
      title: 'Reset All Caught Data?',
      message:
        'This permanently deletes all tracked shinies across National and every Switch Game Pokédex. Export a JSON backup first if you want a copy.',
      confirmText: 'Reset Everything',
      variant: 'danger'
    })
    if (!confirmed) return

    caughtPokemonStore.resetAllCaught()
    notify('success', 'All caught Pokémon data has been reset.')
  }

  return { exportBackup, importBackupFile, clearFilters, clearSpriteCache, resetGroup, resetAllCaught }
}
