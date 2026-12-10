<template>
  <div
    class="dex-layout"
    tabindex="0"
    aria-label="Pokémon PC Box"
    @keydown.left.prevent="goToPreviousBox"
    @keydown.right.prevent="goToNextBox"
  >
    <PixelDioramaHeader
      variant="compact"
      :title="signboardTitle"
      :subtitle="signboardSubtitle"
      :badge-text="`${boxCaughtCount} / ${currentBoxPokemon.length}`"
      @select="openBoxJumpDrawer"
    />

    <div
      class="meadow-box-stage"
      @pointerdown="handleSwipeStart"
      @pointerup="handleSwipeEnd"
      @pointercancel="resetSwipe"
    >
      <div
        class="pokemon-cards-container"
        :class="{
          'box-layout-default': layoutType === 'default',
          'box-layout-mini': layoutType === 'mini'
        }"
      >
        <div
          v-for="pokemon in currentBoxPokemon"
          :key="pokemon.id"
          class="pokemon-cards-container__inner"
        >
          <PokemonCard
            :single-pokemon-data="pokemon"
            :layout-type="layoutType"
            :pokedex-name="pokedexName"
            :dex-group="dexGroup"
            @inspect="handleInspectPokemon"
          />
        </div>
      </div>
    </div>

    <PixelFenceNav
      :current-box="boxIndex"
      :total-boxes="totalBoxes"
      @prev="goToPreviousBox"
      @next="goToNextBox"
      @select-box="goToBox"
      @open-jump="openBoxJumpDrawer"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, watch } from 'vue'
import { useLayoutStore } from '@/stores/userPreferences/layout'
import { useCaughtPokemonStore } from '@/stores/caughtPokemon'
import { useFilterQueriesStore } from '@/stores/filterQueries'
import { useBottomDrawerStore } from '@/stores/bottomDrawer'
import { useDexBoxStore } from '@/stores/dexBox'
import { getDexGroupByPokedexName } from '@/constants/referenceData'
import { getEntryDexNumber } from '@/composables/useFilteredPokedex'
import type { BoxSummaryItem, PokemonEntry } from '@/types'
import PokemonCard from '@/components/molecules/cards/PokemonCard.vue'
import PixelDioramaHeader from '@/components/molecules/meadow/PixelDioramaHeader.vue'
import PixelFenceNav from '@/components/molecules/meadow/PixelFenceNav.vue'

const DEFAULT_BOX_SIZE = 16 // 4x4 grid
const MINI_BOX_SIZE = 30 // 5x6 / 6x5 PC box
const SWIPE_THRESHOLD_PX = 44

const layoutStore = useLayoutStore()
const caughtPokemonStore = useCaughtPokemonStore()
const filterQueriesStore = useFilterQueriesStore()
const bottomDrawerStore = useBottomDrawerStore()
const dexBoxStore = useDexBoxStore()

// ******************************
// PROPS
// ******************************
const props = withDefaults(
  defineProps<{
    pokemonList: readonly PokemonEntry[]
    pokedexName?: string
  }>(),
  {
    pokedexName: 'national'
  }
)

// ******************************
// COMPUTED
// ******************************
const layoutType = computed(() => layoutStore.gridLayoutType)
const boxSize = computed(() => (layoutType.value === 'mini' ? MINI_BOX_SIZE : DEFAULT_BOX_SIZE))
const dexGroup = computed(() => getDexGroupByPokedexName(props.pokedexName))

const totalBoxes = computed(() => {
  return Math.max(1, Math.ceil(props.pokemonList.length / boxSize.value))
})

const boxIndex = computed(() => {
  const stored = dexBoxStore.getBoxIndex(props.pokedexName)
  return Math.min(Math.max(0, stored), totalBoxes.value - 1)
})

const currentBoxPokemon = computed<readonly PokemonEntry[]>(() => {
  const start = boxIndex.value * boxSize.value
  return props.pokemonList.slice(start, start + boxSize.value)
})

const boxCaughtCount = computed(() => {
  return currentBoxPokemon.value.filter((entry) => caughtPokemonStore.isCaught(dexGroup.value, entry.id)).length
})

const isFiltered = computed(() => {
  return (
    Boolean(filterQueriesStore.searchQuery.trim()) ||
    filterQueriesStore.selectedRegions.length > 0 ||
    filterQueriesStore.selectedTypes.length > 0
  )
})

const formatDexNum = (entry: PokemonEntry) => {
  return `#${String(getEntryDexNumber(entry, props.pokedexName)).padStart(4, '0')}`
}

const getRangeLabel = (items: readonly PokemonEntry[]): string => {
  const first = items[0]
  const last = items[items.length - 1]
  if (!first || !last) return ''
  if (filterQueriesStore.selectedSortOption.startsWith('name')) {
    const startLetter = first.displayName.slice(0, 3)
    const endLetter = last.displayName.slice(0, 3)
    return `${startLetter}–${endLetter}`
  }
  return `${formatDexNum(first)}–${formatDexNum(last)}`
}

const signboardTitle = computed(() => {
  if (isFiltered.value) {
    return `Search · ${props.pokemonList.length} found`
  }
  const range = getRangeLabel(currentBoxPokemon.value)
  return range ? `Box ${boxIndex.value + 1} · ${range}` : `Box ${boxIndex.value + 1}`
})

const signboardSubtitle = computed(() => {
  if (isFiltered.value && totalBoxes.value > 1) {
    return `Box ${boxIndex.value + 1} of ${totalBoxes.value} · Hold Pokémon for 3D`
  }
  return 'Tap to jump box · Hold Pokémon for 3D'
})

// ******************************
// NAVIGATION & ACTIONS
// ******************************
const goToBox = (index: number) => {
  dexBoxStore.setBoxIndex(props.pokedexName, index, totalBoxes.value)
}

const goToPreviousBox = () => {
  if (boxIndex.value > 0) {
    goToBox(boxIndex.value - 1)
  }
}

const goToNextBox = () => {
  if (boxIndex.value < totalBoxes.value - 1) {
    goToBox(boxIndex.value + 1)
  }
}

const openBoxJumpDrawer = () => {
  const summaries: BoxSummaryItem[] = []
  const size = boxSize.value
  for (let i = 0; i < totalBoxes.value; i++) {
    const slice = props.pokemonList.slice(i * size, (i + 1) * size)
    const caught = slice.filter((entry) => caughtPokemonStore.isCaught(dexGroup.value, entry.id)).length
    summaries.push({
      index: i,
      label: `Box ${i + 1}`,
      rangeText: getRangeLabel(slice),
      caught,
      total: slice.length,
      isComplete: slice.length > 0 && caught >= slice.length
    })
  }
  dexBoxStore.setJumpContext(props.pokedexName, summaries)
  bottomDrawerStore.openDrawer('box-jump', '72%')
}

const handleInspectPokemon = (pokemon: PokemonEntry) => {
  dexBoxStore.openInspect({
    pokemon,
    pokedexName: props.pokedexName,
    dexGroup: dexGroup.value
  })
}

// ******************************
// SWIPE GESTURE
// ******************************
let swipeStartX = 0
let swipeStartY = 0
let isTrackingSwipe = false

const handleSwipeStart = (event: PointerEvent) => {
  if (event.button && event.button !== 0) return
  swipeStartX = event.clientX
  swipeStartY = event.clientY
  isTrackingSwipe = true
}

const handleSwipeEnd = (event: PointerEvent) => {
  if (!isTrackingSwipe) return
  isTrackingSwipe = false
  const dx = event.clientX - swipeStartX
  const dy = event.clientY - swipeStartY
  if (Math.abs(dx) >= SWIPE_THRESHOLD_PX && Math.abs(dx) > Math.abs(dy) * 1.2) {
    if (dx < 0) {
      goToNextBox()
    } else {
      goToPreviousBox()
    }
  }
}

const resetSwipe = () => {
  isTrackingSwipe = false
}

// ******************************
// WATCHERS
// ******************************
// Reset to Box 1 when active filters/search/sort change
watch(
  () =>
    [
      filterQueriesStore.searchQuery,
      filterQueriesStore.selectedSortOption,
      filterQueriesStore.selectedRegions.join(','),
      filterQueriesStore.selectedTypes.join(',')
    ] as const,
  () => {
    dexBoxStore.setBoxIndex(props.pokedexName, 0, totalBoxes.value)
  }
)

// Clamp active box index if list or box size shrinks
watch(
  () => [totalBoxes.value, props.pokedexName] as const,
  ([boxes, dex]) => {
    const current = dexBoxStore.getBoxIndex(dex)
    if (current >= boxes) {
      dexBoxStore.setBoxIndex(dex, Math.max(0, boxes - 1), boxes)
    }
  }
)
</script>

<style lang="scss" scoped>
.dex-layout {
  width: 100%;
  height: 100%;
  padding: $Space1 $Space3 $Space1;
  display: flex;
  flex-direction: column;
  gap: $Space2;
  overflow: hidden;
  outline: none;
}

.meadow-box-stage {
  flex: 1;
  min-height: 0;
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow-y: auto;
  overflow-x: hidden;
  touch-action: pan-y;
}

.pokemon-cards-container {
  width: 100%;
  margin: auto 0;
  display: grid;
  align-content: center;
  justify-items: stretch;

  &.box-layout-default {
    max-width: 540px;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: $Space2 $Space1;
  }

  &.box-layout-mini {
    max-width: 640px;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: $Space2 $Space1;

    @media (min-width: 640px) {
      grid-template-columns: repeat(6, minmax(0, 1fr));
    }
  }

  &__inner {
    width: 100%;
    aspect-ratio: 1 / 1.1;
  }

  .box-layout-mini &__inner {
    aspect-ratio: 1 / 1;
  }
}
</style>
