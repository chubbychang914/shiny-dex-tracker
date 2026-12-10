<template>
  <section
    class="advanced-filters"
    aria-label="Filters"
  >
    <div class="sheet-grabber" />
    <div class="sheet-head">
      <h2 class="sheet-head__title">Filters</h2>
      <button
        type="button"
        class="icon-btn"
        aria-label="Close filters"
        @click="handleCloseFilter"
      >
        <AppIcon
          name="close"
          :size="24"
        />
      </button>
    </div>

    <div class="sheet-body">
      <div class="filter-section">
        <div class="filter-section__title">Sort by</div>
        <div
          class="segmented"
          role="radiogroup"
          aria-label="Sort by"
        >
          <button
            v-for="option in sortOptions"
            :key="option.value"
            type="button"
            role="radio"
            class="segmented__option"
            :class="{ 'segmented__option--active': selectedSortOption === option.value }"
            :aria-checked="selectedSortOption === option.value"
            @click="handleChangeSortOption(option.value)"
          >
            {{ option.label }}
          </button>
        </div>
      </div>

      <div class="filter-section">
        <div class="filter-section__title">
          <span>Origin region</span>
          <button
            v-show="selectedRegions.length"
            type="button"
            class="text-btn"
            @click="handlePartialClear('regions')"
          >
            Clear
          </button>
        </div>
        <div class="chips">
          <button
            v-for="region in allRegions"
            :key="region.value"
            type="button"
            class="chip"
            :class="{ 'chip--selected': selectedRegions.includes(region.value) }"
            :aria-pressed="selectedRegions.includes(region.value)"
            @click="handleSelectRegion(region.value)"
          >
            <AppIcon
              v-if="selectedRegions.includes(region.value)"
              name="check"
              :size="16"
            />
            {{ region.label }}
          </button>
        </div>
      </div>

      <div class="filter-section">
        <div class="filter-section__title">
          <span>Type</span>
          <button
            v-show="selectedTypes.length"
            type="button"
            class="text-btn"
            @click="handlePartialClear('types')"
          >
            Clear
          </button>
        </div>
        <div class="type-grid">
          <button
            v-for="type in allTypes"
            :key="type"
            type="button"
            class="type-option"
            :class="{ 'type-option--selected': selectedTypes.includes(type) }"
            :aria-pressed="selectedTypes.includes(type)"
            :aria-label="capitalizeFirstLetter(type)"
            @click="handleSelectType(type)"
          >
            <img
              :src="getTypeIcon(type)"
              alt=""
            />
            <AppIcon
              v-if="selectedTypes.includes(type)"
              class="type-option__check"
              name="check"
              :size="14"
            />
          </button>
        </div>
      </div>
    </div>

    <div class="sheet-foot">
      <BaseButton @click="handleResetAllFilter">Reset</BaseButton>
      <BaseButton
        variant="primary"
        @click="handleApplyFilter"
      >
        Apply filters
      </BaseButton>
    </div>
  </section>
</template>

<script setup lang="ts">
import BaseButton from '@/components/atoms/BaseButton.vue'
import AppIcon from '@/components/atoms/AppIcon.vue'
import { computed, ref, nextTick, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useBottomDrawerStore } from '@/stores/bottomDrawer'
import { useFilterQueriesStore } from '@/stores/filterQueries'
import { capitalizeFirstLetter } from '@/utils/helpers'
import { REFERENCE_DATA } from '@/constants/referenceData'
import {
  DEFAULT_DEX_FILTERS,
  getSingleDexFilter,
  clearSingleDexFilter,
  saveDexFiltersToStorage
} from '@/utils/localStorageDB/dexFilters'
import type { SortOption } from '@/types'

const route = useRoute()
const bottomDrawerStore = useBottomDrawerStore()
const filterQueriesStore = useFilterQueriesStore()

// ******************************
// STATE
// ******************************
const allTypes = REFERENCE_DATA.types
const selectedSortOption = ref<SortOption>('number-asc')
const selectedRegions = ref<string[]>([])
const selectedTypes = ref<string[]>([])

const dexName = computed(() => (route.params.pokedexName as string) || 'national')

const sortOptions: { value: SortOption; label: string }[] = [
  { value: 'number-asc', label: '# 1–9' },
  { value: 'number-desc', label: '# 9–1' },
  { value: 'name-asc', label: 'A-Z' },
  { value: 'name-desc', label: 'Z-A' }
]

const allRegions = REFERENCE_DATA.regions.map((region) => ({
  value: region,
  label: capitalizeFirstLetter(region)
}))

const typeIcons: Record<string, string> = import.meta.glob('/src/assets/images/typeIcons/*.png', {
  eager: true,
  import: 'default'
})

// ******************************
// METHODS
// ******************************
// Change sort option
const handleChangeSortOption = (option: SortOption) => {
  selectedSortOption.value = option
}

// Select region
const handleSelectRegion = (region: string) => {
  const index = selectedRegions.value.indexOf(region)
  if (index > -1) {
    selectedRegions.value.splice(index, 1)
  } else {
    selectedRegions.value.push(region)
  }
}

const getTypeIcon = (type: string) => {
  const iconPath = `/src/assets/images/typeIcons/${type}.png`
  return typeIcons[iconPath] || ''
}

const handleSelectType = (type: string) => {
  const index = selectedTypes.value.indexOf(type)
  if (index > -1) {
    selectedTypes.value.splice(index, 1)
  } else {
    selectedTypes.value.push(type)
  }
}

const loadSavedDexFilter = () => {
  const savedFilter = getSingleDexFilter(dexName.value) ?? DEFAULT_DEX_FILTERS
  selectedSortOption.value = savedFilter.sortBy
  selectedRegions.value = [...savedFilter.regions]
  selectedTypes.value = [...savedFilter.types]
}

const handlePartialClear = (block: string) => {
  switch (block) {
    case 'regions':
      selectedRegions.value = []
      break
    case 'types':
      selectedTypes.value = []
      break
    default:
      break
  }
}

const handleCloseFilter = () => {
  bottomDrawerStore.closeDrawer()
}

const handleResetAllFilter = () => {
  selectedSortOption.value = DEFAULT_DEX_FILTERS.sortBy
  selectedRegions.value = []
  selectedTypes.value = []
  filterQueriesStore.applyFilters(DEFAULT_DEX_FILTERS)
  clearSingleDexFilter(dexName.value)
  nextTick(() => {
    bottomDrawerStore.closeDrawer()
  })
}

const handleApplyFilter = () => {
  const filters = {
    sortBy: selectedSortOption.value,
    regions: selectedRegions.value,
    types: selectedTypes.value
  }
  filterQueriesStore.applyFilters(filters)
  saveDexFiltersToStorage(dexName.value, filters)
  nextTick(() => {
    bottomDrawerStore.closeDrawer()
  })
}
// ******************************
// WATCHERS
// ******************************
watch(
  () => bottomDrawerStore.isOpen,
  (newVal) => {
    if (newVal) loadSavedDexFilter()
  },
  { immediate: true }
)
</script>

<style lang="scss" scoped>
.advanced-filters {
  width: 100%;
  height: 100%;
  overflow: hidden;
  display: grid;
  grid-template-rows: auto auto minmax(0, 1fr) auto;
  background-color: $Surface2;
  color: $Ink;
}

.sheet-grabber {
  width: 36px;
  height: 5px;
  margin: $Space2 auto 0;
  border-radius: $RadiusPill;
  background-color: $BorderStrong;
}

.sheet-head {
  display: flex;
  align-items: center;
  padding: $Space2 $Space2 $Space2 $Space4;

  &__title {
    flex: 1;
    @include text-title;
  }
}

.icon-btn {
  display: grid;
  place-items: center;
  width: $SizeTap;
  height: $SizeTap;
  border-radius: $RadiusPill;
  color: $Ink;
  @include focus-ring;
}

.sheet-body {
  overflow-y: auto;
  padding: 0 $Space4 $Space4;
  display: grid;
  gap: $Space5;
  align-content: start;
}

.filter-section {
  display: grid;
  gap: $Space2;

  &__title {
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: 28px;
    @include text-overline;
  }
}

.text-btn {
  @include text-label;
  color: $AccentInk;
  text-transform: none;
  letter-spacing: 0;
  padding: $Space1 $Space2;
  border-radius: $RadiusSm;
  @include focus-ring;
}

.segmented {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 2px;
  padding: 3px;
  border-radius: $RadiusPill;
  background-color: $Surface1;

  &__option {
    min-height: 34px;
    border-radius: $RadiusPill;
    @include text-label;
    color: $InkMuted;
    transition:
      background-color $DurFast $EaseOut,
      color $DurFast $EaseOut;
    @include focus-ring;

    &--active {
      background-color: $Accent;
      color: $OnAccent;
      box-shadow: $ShadowRaised;
    }
  }
}

.chips {
  display: flex;
  flex-wrap: wrap;
  gap: $Space2;
}

.chip {
  display: inline-flex;
  align-items: center;
  gap: $Space1;
  min-height: 36px;
  padding: 0 $Space3;
  border-radius: $RadiusSm;
  border: 1px solid $BorderStrong;
  color: $Ink;
  @include text-label;
  @include focus-ring;

  &--selected {
    background-color: $AccentSoft;
    border-color: $AccentInk;
    color: $AccentInk;
  }
}

.type-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: $Space2;
}

.type-option {
  position: relative;
  display: grid;
  place-items: center;
  padding: $Space2;
  border-radius: $RadiusMd;
  border: 1px solid transparent;
  @include pressable;
  @include focus-ring;

  img {
    width: 100%;
    height: auto;
    object-fit: contain;
  }

  &--selected {
    background-color: $AccentSoft;
    border-color: $AccentInk;
  }

  &__check {
    position: absolute;
    top: 2px;
    right: 2px;
    padding: 2px;
    box-sizing: content-box;
    border-radius: $RadiusPill;
    background-color: $Accent;
    color: $OnAccent;
  }
}

.sheet-foot {
  display: grid;
  grid-template-columns: 1fr 2fr;
  gap: $Space2;
  padding: $Space3 $Space4 calc(#{$Space3} + env(safe-area-inset-bottom));
  border-top: 1px solid $Border;
}
</style>
