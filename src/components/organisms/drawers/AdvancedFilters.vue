<template>
  <section
    class="advanced-filters"
    aria-label="Filters"
  >
    <DrawerHeader
      title="Filters"
      close-label="Close filters"
      @close="bottomDrawerStore.closeDrawer()"
    />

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
            @click="selectedSortOption = option.value"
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
            @click="selectedRegions = []"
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
            @click="toggleSelection(selectedRegions, region.value)"
          >
            <AppIcon
              v-if="selectedRegions.includes(region.value)"
              class="chip__check"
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
            @click="selectedTypes = []"
          >
            Clear
          </button>
        </div>
        <div class="type-grid">
          <button
            v-for="type in TYPES"
            :key="type"
            type="button"
            class="type-option"
            :class="{ 'type-option--selected': selectedTypes.includes(type) }"
            :aria-pressed="selectedTypes.includes(type)"
            :aria-label="capitalizeFirstLetter(type)"
            @click="toggleSelection(selectedTypes, type)"
          >
            <img
              :src="getTypeIconUrl(type)"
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
import DrawerHeader from '@/components/molecules/drawers/DrawerHeader.vue'
import { computed, ref, nextTick, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useBottomDrawerStore } from '@/stores/bottomDrawer'
import { useFilterQueriesStore } from '@/stores/filterQueries'
import { capitalizeFirstLetter } from '@/utils/helpers'
import { REGIONS, TYPES } from '@/constants/referenceData'
import { getTypeIconUrl } from '@/constants/typeIcons'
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

const allRegions = REGIONS.map((region) => ({
  value: region,
  label: capitalizeFirstLetter(region)
}))

// ******************************
// METHODS
// ******************************
// Adds the value to the selection, or removes it when already selected
const toggleSelection = (selection: string[], value: string) => {
  const index = selection.indexOf(value)
  if (index > -1) {
    selection.splice(index, 1)
  } else {
    selection.push(value)
  }
}

const loadSavedDexFilter = () => {
  const savedFilter = getSingleDexFilter(dexName.value) ?? DEFAULT_DEX_FILTERS
  selectedSortOption.value = savedFilter.sortBy
  selectedRegions.value = [...savedFilter.regions]
  selectedTypes.value = [...savedFilter.types]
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
  grid-template-rows: auto minmax(0, 1fr) auto;
  background-color: $Surface2;
  color: $Ink;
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
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: $Space2;
}

.chip {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  min-height: $SizeTap;
  padding: 0 $Space2;
  border-radius: $RadiusSm;
  border: 1px solid $BorderStrong;
  color: $Ink;
  @include text-label;
  @include focus-ring;

  &__check {
    position: absolute;
    left: $Space2;
  }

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
  border-radius: $RadiusCard;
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
