import type { DexFiltersType } from '@/types'

const STORAGE_KEY = 'pokedex/dex-filters'
const LEGACY_NATIONAL_KEY = 'national-dex'

export const DEFAULT_DEX_FILTERS: DexFiltersType = {
  sortBy: 'number-asc',
  regions: [],
  types: []
}

const loadDexFiltersFromStorage = (): Record<string, DexFiltersType> => {
  try {
    const savedData = localStorage.getItem(STORAGE_KEY)
    return savedData ? JSON.parse(savedData) : {}
  } catch (err) {
    console.error('[dexFilters] Failed to parse saved filters:', err)
    return {}
  }
}

const persistDexFilters = (allFilters: Record<string, DexFiltersType>, dexName: string) => {
  if (dexName === 'national') {
    delete allFilters[LEGACY_NATIONAL_KEY]
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(allFilters))
}

/** Get single dex filter from storage (with legacy 'national-dex' fallback) */
export const getSingleDexFilter = (dexName: string): DexFiltersType | undefined => {
  const allFilters = loadDexFiltersFromStorage()
  return allFilters[dexName] ?? (dexName === 'national' ? allFilters[LEGACY_NATIONAL_KEY] : undefined)
}

/** Clear single dex filter from storage */
export const clearSingleDexFilter = (dexName: string) => {
  const allFilters = loadDexFiltersFromStorage()
  delete allFilters[dexName]
  persistDexFilters(allFilters, dexName)
}

/** Clear all saved dex filters from storage */
export const clearAllDexFilters = () => {
  localStorage.removeItem(STORAGE_KEY)
}

/** Save dex filter to storage */
export const saveDexFiltersToStorage = (dexName: string, filters: DexFiltersType) => {
  const allFilters = loadDexFiltersFromStorage()
  allFilters[dexName] = filters
  persistDexFilters(allFilters, dexName)
}
