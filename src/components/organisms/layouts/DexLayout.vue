<template>
  <div class="dex-layout">
    <div
      v-show="pokemonList.length"
      class="pokemon-cards-container"
      :class="{
        'three-row-layout': layoutType === 'default',
        'six-row-layout': layoutType === 'mini'
      }"
      ref="containerRef"
    >
      <div
        class="pokemon-cards-container__inner"
        v-for="pokemon in displayedPokemonList"
        :key="pokemon.id"
      >
        <PokemonCard
          :single-pokemon-data="pokemon"
          :layout-type="layoutType"
          :pokedex-name="pokedexName"
          :dex-group="dexGroup"
        />
      </div>
      <div
        v-show="hasMore"
        class="sentinel"
        ref="sentinelRef"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, onBeforeUnmount, nextTick } from 'vue'
import { useLayoutStore } from '@/stores/userPreferences/layout'
import { getDexGroupByPokedexName } from '@/constants/referenceData'
import type { PokemonEntry } from '@/types'
import PokemonCard from '@/components/molecules/cards/PokemonCard.vue'

const layoutStore = useLayoutStore()

// ******************************
// INTERSECTION OBSERVER SETUP
// ******************************
const INITIAL_BATCH_SIZE = 36 // first load 36 cards
const ITEMS_PER_BATCH = 24 // load 24 cards each batch when sentinel hit
const displayCount = ref<number>(INITIAL_BATCH_SIZE) // how many cards are shown
const sentinelRef = ref<HTMLElement | null>(null)
const containerRef = ref<HTMLElement | null>(null)
let observer: IntersectionObserver | null = null
let fillTimeoutId: ReturnType<typeof setTimeout> | null = null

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
// STATE
// ******************************
const layoutType = computed(() => layoutStore.gridLayoutType)
const dexGroup = computed(() => getDexGroupByPokedexName(props.pokedexName))

// ******************************
// COMPUTED
// ******************************
const displayedPokemonList = computed(() => {
  return props.pokemonList.slice(0, displayCount.value)
})

// determines if pokemon list has more items to load (displayCount will increment by ITEMS_PER_BATCH)
const hasMore = computed(() => {
  return displayCount.value < props.pokemonList.length
})

// ******************************
// INFINITE SCROLL
// ******************************
const setUpObserver = () => {
  if (!sentinelRef.value) return
  observer = new IntersectionObserver(
    (entries) => {
      const entry = entries[0]
      if (entry?.isIntersecting && hasMore.value) {
        loadMore()
      }
    },
    {
      root: containerRef.value,
      rootMargin: '200px',
      threshold: 0
    }
  )
  observer.observe(sentinelRef.value)
}

const clearFillTimer = () => {
  if (fillTimeoutId !== null) {
    clearTimeout(fillTimeoutId)
    fillTimeoutId = null
  }
}

// if initial viewport is not filled, load more cards until filled or list exhausted
const ensureViewportFilled = () => {
  clearFillTimer()

  const checkSentinel = () => {
    if (!hasMore.value || !containerRef.value || !sentinelRef.value) return

    const containerRect = containerRef.value.getBoundingClientRect()
    const sentinelRect = sentinelRef.value.getBoundingClientRect()

    // Guard against hidden/zero-size container (e.g. inactive keep-alive tab)
    if (containerRect.height === 0) return

    if (sentinelRect.top < containerRect.bottom) {
      displayCount.value += ITEMS_PER_BATCH
      nextTick(() => {
        checkSentinel()
      })
    }
  }

  fillTimeoutId = setTimeout(() => {
    fillTimeoutId = null
    checkSentinel()
  }, 100)
}

// load more batch of cards when sentinel is visible
const loadMore = () => {
  if (!hasMore.value) return
  displayCount.value += ITEMS_PER_BATCH
}

// ******************************
// WATCH
// ******************************
watch(layoutType, () => {
  if (observer && sentinelRef.value) {
    observer.disconnect()
    observer.observe(sentinelRef.value)
  }
  ensureViewportFilled()
})

watch(
  () => [props.pokemonList, props.pokedexName] as const,
  () => {
    displayCount.value = INITIAL_BATCH_SIZE
    if (containerRef.value) {
      containerRef.value.scrollTo({ top: 0, behavior: 'instant' })
    }
    ensureViewportFilled()
  }
)

// ******************************
// LIFECYCLE HOOKS
// ******************************
onMounted(() => {
  setUpObserver()
  ensureViewportFilled()
})

onBeforeUnmount(() => {
  clearFillTimer()
  if (observer) {
    observer.disconnect()
    observer = null
  }
})
</script>

<style lang="scss" scoped>
.dex-layout {
  width: 100%;
  height: 100%;
  padding: $Space2 $Space4 0;
  overflow: hidden;
}

.pokemon-cards-container {
  width: 100%;
  max-height: 100%;
  display: grid;
  padding-bottom: $Space6;
  overflow-y: auto;
  justify-items: stretch;

  &.three-row-layout {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: $Space2;
  }

  &.six-row-layout {
    grid-template-columns: repeat(6, minmax(0, 1fr));
    gap: $Space1;
  }

  &__inner {
    width: 100%;
    aspect-ratio: 1/1;
  }
}

.sentinel {
  height: 1px;
  grid-column: 1 / -1;
}
</style>
