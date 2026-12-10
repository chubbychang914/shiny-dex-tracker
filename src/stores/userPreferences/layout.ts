import { defineStore } from 'pinia'
import { ref, watch } from 'vue'
import type { GridLayoutType } from '@/types'

export const GRID_LAYOUT_STORAGE_KEY = 'pokedex/grid-layout'

const loadSavedGridLayout = (): GridLayoutType => {
  try {
    const saved = localStorage.getItem(GRID_LAYOUT_STORAGE_KEY)
    return saved === 'mini' ? 'mini' : 'default'
  } catch {
    return 'default'
  }
}

export const useLayoutStore = defineStore('layout', () => {
  // ******************************
  // STATE
  // ******************************
  const gridLayoutType = ref<GridLayoutType>(loadSavedGridLayout())

  // ******************************
  // ACTIONS
  // ******************************
  const setGridLayoutType = (type: GridLayoutType) => {
    gridLayoutType.value = type
  }

  const toggleGridLayoutType = () => {
    gridLayoutType.value = gridLayoutType.value === 'default' ? 'mini' : 'default'
  }

  // ******************************
  // WATCH
  // ******************************
  watch(gridLayoutType, (newLayout) => {
    try {
      localStorage.setItem(GRID_LAYOUT_STORAGE_KEY, newLayout)
    } catch (err) {
      console.error('[layoutStore] Failed to persist grid layout:', err)
    }
  })

  return {
    gridLayoutType,
    setGridLayoutType,
    toggleGridLayoutType
  }
})
