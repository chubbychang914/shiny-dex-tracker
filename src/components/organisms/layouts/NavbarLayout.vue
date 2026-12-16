<template>
  <header class="navbar">
    <div
      class="navbar__bar"
      :class="{
        'navbar__bar--dex': isDexRoute,
        'navbar__bar--search': isDexRoute && isSearchOpen
      }"
    >
      <div
        class="navbar__left"
        :inert="(isDexRoute && isSearchOpen) || undefined"
      >
        <button
          v-if="isDetailRoute || isGameStatsRoute"
          type="button"
          class="pill-icon-btn"
          :aria-label="isGameStatsRoute ? 'Back to all games' : 'Back to games'"
          @click="isGameStatsRoute ? leaveGameStats() : navigateToGames()"
        >
          <AppIcon
            name="back"
            :size="22"
          />
        </button>
        <button
          type="button"
          class="navbar__title-pill"
          @click="navigateToHome"
        >
          <BallMark :size="16" />
          <h1 class="navbar__title">{{ navbarTitle }}</h1>
        </button>
      </div>

      <div
        v-if="isDexRoute"
        class="navbar__search"
        :inert="!isSearchOpen || undefined"
      >
        <div class="navbar__search-field">
          <AppIcon
            class="navbar__search-icon"
            name="search"
            :size="18"
          />
          <input
            ref="searchInputRef"
            v-model="searchQuery"
            type="search"
            class="navbar__search-input"
            placeholder="Search name or #"
            aria-label="Search Pokémon"
            @input="handleChangeSearchQuery"
            @keydown.escape="closeSearch"
          />
          <button
            v-if="searchQuery"
            type="button"
            class="navbar__search-clear"
            aria-label="Clear search"
            @click="clearSearch"
          >
            <AppIcon
              name="close"
              :size="16"
            />
          </button>
        </div>
      </div>

      <div
        v-if="isDexRoute"
        class="navbar__actions"
        :inert="isSearchOpen || undefined"
      >
        <button
          type="button"
          class="pill-icon-btn navbar__action navbar__action--search"
          :class="{ 'pill-icon-btn--on': hasActiveSearch }"
          aria-label="Search Pokémon"
          @click="openSearch"
        >
          <AppIcon
            name="search"
            :size="20"
          />
        </button>
        <button
          type="button"
          class="pill-icon-btn navbar__action"
          :aria-label="layoutStore.gridLayoutType === 'default' ? 'Switch to 6×5 PC Box' : 'Switch to 4×4 Box'"
          @click="handleChangeLayoutType"
        >
          <AppIcon
            :name="layoutStore.gridLayoutType === 'default' ? 'list' : 'grid'"
            :size="20"
          />
        </button>
        <button
          type="button"
          class="pill-icon-btn navbar__action"
          :class="{ 'pill-icon-btn--on': hasActiveFilters }"
          :aria-label="hasActiveFilters ? 'Filters, active' : 'Filters'"
          @click="handleClickAdvancedFilters"
        >
          <AppIcon
            name="filter"
            :size="20"
          />
        </button>
      </div>

      <button
        v-if="isDexRoute"
        type="button"
        class="pill-icon-btn navbar__close"
        aria-label="Close search"
        :inert="!isSearchOpen || undefined"
        @click="closeSearch"
      >
        <AppIcon
          name="close"
          :size="20"
        />
      </button>
    </div>
  </header>
</template>

<script setup lang="ts">
import { ref, computed, watch, nextTick, onBeforeUnmount } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useBottomDrawerStore } from '@/stores/bottomDrawer'
import { useFilterQueriesStore } from '@/stores/filterQueries'
import { useLayoutStore } from '@/stores/userPreferences/layout'
import { getPokedexGroupConfig } from '@/constants/referenceData'
import { debounce } from '@/utils/helpers'
import AppIcon from '@/components/atoms/AppIcon.vue'
import BallMark from '@/components/atoms/BallMark.vue'

const route = useRoute()
const router = useRouter()
const bottomDrawerStore = useBottomDrawerStore()
const filterQueriesStore = useFilterQueriesStore()
const layoutStore = useLayoutStore()

// ******************************
// STATE
// ******************************
const searchQuery = ref('')
const isSearchOpen = ref(false)
const searchInputRef = ref<HTMLInputElement | null>(null)

const navbarTitle = computed(() => {
  if (route.name === 'GameDexDetail') {
    const pokedexName = route.params.pokedexName as string
    return getPokedexGroupConfig(pokedexName)?.displayName ?? pokedexName
  }
  return route.meta.title as string
})

const isDetailRoute = computed(() => route.name === 'GameDexDetail')
const isGameStatsRoute = computed(() => route.name === 'GameDexList' && route.query.view === 'stats')

const isDexRoute = computed(() => {
  return route.name === 'NationalDex' || route.name === 'GameDexDetail'
})

const hasActiveSearch = computed(() => Boolean(searchQuery.value.trim()))

const hasActiveFilters = computed(
  () =>
    filterQueriesStore.selectedSortOption !== 'number-asc' ||
    filterQueriesStore.selectedRegions.length > 0 ||
    filterQueriesStore.selectedTypes.length > 0
)

// ******************************
// METHODS
// ******************************
const openSearch = () => {
  isSearchOpen.value = true
  nextTick(() => {
    searchInputRef.value?.focus?.()
  })
}

const closeSearch = () => {
  searchInputRef.value?.blur?.()
  isSearchOpen.value = false
}

const handleClickAdvancedFilters = () => {
  bottomDrawerStore.openDrawer('advanced-filters', '85%')
}

const handleChangeSearchQuery = debounce(() => {
  filterQueriesStore.setSearchQuery(searchQuery.value)
}, 100)

const clearSearch = () => {
  handleChangeSearchQuery.cancel()
  searchQuery.value = ''
  filterQueriesStore.setSearchQuery('')
  searchInputRef.value?.focus?.()
}

const handleChangeLayoutType = () => {
  layoutStore.toggleGridLayoutType()
}

const navigateToHome = () => {
  router.replace('/')
}

const navigateToGames = () => {
  const pokedexName = route.params.pokedexName as string | undefined
  const group = pokedexName ? getPokedexGroupConfig(pokedexName)?.group : undefined
  if (group && group !== 'national') {
    router.replace({ path: '/game-dex', query: { game: group, view: 'stats' } })
    return
  }
  router.replace('/game-dex')
}

// Stats → game cards: step back through history when the stats entry was pushed from the cards
const leaveGameStats = () => {
  const back = router.options.history.state?.back
  if (
    typeof back === 'string' &&
    (back === '/game-dex' || back.startsWith('/game-dex?')) &&
    !back.includes('view=stats')
  ) {
    router.back()
    return
  }
  const game = route.query.game
  router.replace({ path: '/game-dex', query: typeof game === 'string' ? { game } : {} })
}

// Clear search query and collapse inline bar when switching between dex views
watch(
  () => route.fullPath,
  () => {
    handleChangeSearchQuery.cancel()
    closeSearch()
    if (searchQuery.value !== '' || filterQueriesStore.searchQuery !== '') {
      searchQuery.value = ''
      filterQueriesStore.setSearchQuery('')
    }
  }
)

onBeforeUnmount(() => {
  handleChangeSearchQuery.cancel()
})
</script>

<style lang="scss" scoped>
.navbar {
  width: 100%;
  background-color: transparent;
  padding: calc(#{$Space2} + env(safe-area-inset-top)) $Space3 $Space1;

  &__bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: $Space2;
    min-height: 44px;

    // Dex routes: the search field morphs out of the search button. Layout never changes;
    // only opacity, transform and clip-path animate, so nothing reflows mid-transition.
    &--dex {
      position: relative;
    }
  }

  &__left {
    display: flex;
    align-items: center;
    gap: $Space2;
    min-width: 0;
    flex: 1;
    transition:
      opacity $DurBase $EaseOut,
      transform $DurBase $EaseOut;
  }

  &__bar--search &__left {
    opacity: 0;
    transform: translateX(-12px);
    pointer-events: none;
  }

  &__title-pill {
    @include meadow-card;
    border-radius: $RadiusPill;
    min-height: 40px;
    padding: 0 $Space3;
    display: inline-flex;
    align-items: center;
    gap: $Space2;
    min-width: 0;
    max-width: 100%;
    color: $Ink;
    @include pressable;
    @include focus-ring;
  }

  &__title {
    @include text-heading;
    font-size: 16px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__actions {
    display: flex;
    align-items: center;
    gap: $Space2;
    flex-shrink: 0;
  }

  // Bar-scoped so these beat .pill-icon-btn's own position/transition further down
  &__actions .pill-icon-btn,
  &__bar &__close {
    transition:
      opacity $DurFast $EaseOut,
      transform $DurFast $EaseOut,
      background-color $DurFast $EaseOut,
      border-color $DurFast $EaseOut,
      color $DurFast $EaseOut;
  }

  // Closing: the search button reappears as the field shrinks back onto it
  &__actions &__action--search {
    transition-delay: calc(#{$DurSheet} - #{$DurFast});
  }

  &__bar--search &__actions .pill-icon-btn {
    opacity: 0;
    transform: scale(0.85);
    pointer-events: none;
    transition-delay: calc(#{$DurFast} * 0.3);
  }

  &__bar--search &__actions &__action--search {
    transition-delay: 0ms;
  }

  // Sits over the filter button's spot; shown only while searching
  &__bar &__close {
    position: absolute;
    top: 50%;
    right: 0;
    margin-top: -20px;
    opacity: 0;
    transform: scale(0.85);
    pointer-events: none;
  }

  &__bar--search &__close {
    opacity: 1;
    transform: none;
    pointer-events: auto;
    transition-delay: calc(#{$DurFast} * 0.3);
  }

  &__search {
    // Collapsed clip = a 40px pill exactly over the search button. The overlay ends one
    // button + gap from the bar's right edge (room for the close button), so the search
    // button (3rd from the right) spans [btn + gap, 2 * btn + gap] from the overlay's right.
    --search-btn: 40px;
    --search-origin-right: calc(var(--search-btn) + #{$Space2});
    --search-origin-left: calc(100% - (2 * var(--search-btn) + #{$Space2}));

    position: absolute;
    top: 50%;
    left: 0;
    right: var(--search-origin-right);
    height: var(--search-btn);
    margin-top: calc(var(--search-btn) / -2);
    z-index: 1;
    min-width: 0;
    opacity: 0;
    pointer-events: none;
    clip-path: inset(0 var(--search-origin-right) 0 var(--search-origin-left) round 20px);
    // Closing: shrink back onto the icon first, then fade out
    transition:
      clip-path $DurSheet $EaseOut,
      opacity $DurFast linear calc(#{$DurSheet} - #{$DurFast});

    &-icon,
    &-input,
    &-clear {
      opacity: 0;
      transition: opacity $DurFast $EaseOut;
    }

    &-field {
      width: 100%;
      min-width: 0;
      min-height: 40px;
      padding: 0 $Space3;
      display: flex;
      align-items: center;
      gap: $Space2;
      border-radius: $RadiusPill;
      @include meadow-card;

      &:focus-within {
        outline: 2px solid $Focus;
        outline-offset: 2px;
      }
    }

    &-icon,
    &-clear {
      flex-shrink: 0;
      color: $InkMuted;
    }

    &-input {
      flex: 1;
      min-width: 0;
      background: transparent;
      border: none;
      outline: none;
      @include text-body;
      font-size: 14px;
      color: $Ink;

      &::placeholder {
        color: $InkMuted;
      }

      &::-webkit-search-decoration,
      &::-webkit-search-cancel-button {
        -webkit-appearance: none;
        appearance: none;
      }
    }

    &-clear {
      display: grid;
      place-items: center;
      width: 24px;
      height: 24px;
      border-radius: $RadiusPill;
      @include focus-ring;

      &:hover {
        color: $Ink;
      }
    }
  }

  // Open: negative inset so the focus ring and card shadow aren't clipped
  &__bar--search &__search {
    opacity: 1;
    pointer-events: auto;
    clip-path: inset(-12px round 32px);
    transition:
      clip-path $DurSheet $EaseOut,
      opacity $DurFast $EaseOut;

    &-icon,
    &-input,
    &-clear {
      opacity: 1;
      transition-delay: calc(#{$DurSheet} * 0.4);
    }
  }
}

.pill-icon-btn {
  position: relative;
  @include meadow-card;
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  flex-shrink: 0;
  border-radius: $RadiusPill;
  color: $Ink;
  @include pressable;
  @include focus-ring;

  // In use (search query or filters applied): same soft red as the selected chips in the Filters sheet
  &--on {
    background-color: $AccentSoft;
    border-color: $AccentInk;
    color: $AccentInk;
  }

  &:active {
    background-color: $AccentSoft;
    color: $AccentInk;
  }
}
</style>
