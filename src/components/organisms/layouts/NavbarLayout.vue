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
          v-if="isDetailRoute"
          type="button"
          class="pill-icon-btn"
          aria-label="Back to games"
          @click="navigateToGames"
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
        <el-input
          ref="searchInputRef"
          v-model="searchQuery"
          size="large"
          placeholder="Search name or #"
          aria-label="Search Pokémon"
          clearable
          @input="handleChangeSearchQuery"
          @keydown.escape="closeSearch"
        >
          <template #prefix>
            <AppIcon name="search" />
          </template>
        </el-input>
      </div>

      <div
        v-if="isDexRoute"
        class="navbar__actions"
      >
        <div
          class="navbar__slot"
          :class="{ 'is-hidden': isSearchOpen }"
          :inert="isSearchOpen || undefined"
        >
          <div class="navbar__slot-inner">
            <button
              type="button"
              class="pill-icon-btn"
              :class="{ 'is-active': hasActiveSearch }"
              aria-label="Search Pokémon"
              @click="openSearch"
            >
              <AppIcon
                name="search"
                :size="20"
              />
              <span
                v-if="hasActiveSearch"
                class="pill-icon-btn__dot"
                aria-hidden="true"
              />
            </button>
          </div>
        </div>
        <div
          class="navbar__slot"
          :class="{ 'is-hidden': isSearchOpen }"
          :inert="isSearchOpen || undefined"
        >
          <div class="navbar__slot-inner">
            <button
              type="button"
              class="pill-icon-btn"
              :aria-label="layoutStore.gridLayoutType === 'default' ? 'Switch to 6×5 PC Box' : 'Switch to 4×4 Box'"
              @click="handleChangeLayoutType"
            >
              <AppIcon
                :name="layoutStore.gridLayoutType === 'default' ? 'list' : 'grid'"
                :size="20"
              />
            </button>
          </div>
        </div>
        <div
          class="navbar__slot"
          :class="{ 'is-hidden': isSearchOpen }"
          :inert="isSearchOpen || undefined"
        >
          <div class="navbar__slot-inner">
            <button
              type="button"
              class="pill-icon-btn"
              aria-label="Filters"
              @click="handleClickAdvancedFilters"
            >
              <AppIcon
                name="filter"
                :size="20"
              />
            </button>
          </div>
        </div>
        <div
          class="navbar__slot"
          :class="{ 'is-hidden': !isSearchOpen }"
          :inert="!isSearchOpen || undefined"
        >
          <div class="navbar__slot-inner">
            <button
              type="button"
              class="pill-icon-btn"
              aria-label="Close search"
              @click="closeSearch"
            >
              <AppIcon
                name="close"
                :size="20"
              />
            </button>
          </div>
        </div>
      </div>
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
const searchInputRef = ref<{ focus?: () => void; blur?: () => void } | null>(null)

const navbarTitle = computed(() => {
  if (route.name === 'GameDexDetail') {
    const pokedexName = route.params.pokedexName as string
    return getPokedexGroupConfig(pokedexName)?.displayName ?? pokedexName
  }
  return route.meta.title as string
})

const isDetailRoute = computed(() => route.name === 'GameDexDetail')

const isDexRoute = computed(() => {
  return route.name === 'NationalDex' || route.name === 'GameDexDetail'
})

const hasActiveSearch = computed(() => Boolean(searchQuery.value.trim()))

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

    &--dex {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(0, 0fr) auto;
      gap: 0;
      transition: grid-template-columns $DurBase $EaseOut;

      .navbar__left {
        opacity: 1;
        transition: opacity $DurFast $EaseOut;
      }

      .navbar__search {
        opacity: 0;
        pointer-events: none;
        transition: opacity $DurFast $EaseOut;
      }

      .navbar__actions {
        margin-left: $Space2;
      }
    }

    &--search {
      grid-template-columns: minmax(0, 0fr) minmax(0, 1fr) auto;

      .navbar__left {
        overflow: hidden;
        opacity: 0;
        pointer-events: none;
      }

      .navbar__search {
        overflow: visible;
        opacity: 1;
        pointer-events: auto;
      }
    }
  }

  &__left {
    display: flex;
    align-items: center;
    gap: $Space2;
    min-width: 0;
    flex: 1;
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
    flex-shrink: 0;
  }

  &__slot {
    display: grid;
    grid-template-columns: 40px;
    min-width: 0;
    margin-left: 0;
    opacity: 1;
    transition:
      grid-template-columns $DurBase $EaseOut,
      margin-left $DurBase $EaseOut,
      opacity $DurFast $EaseOut;

    &:not(.is-hidden) + &:not(.is-hidden) {
      margin-left: $Space2;
    }

    &.is-hidden {
      grid-template-columns: 0px;
      margin-left: 0;
      opacity: 0;
      pointer-events: none;
    }
  }

  &__slot-inner {
    display: flex;
    justify-content: center;
    min-width: 0;

    .pill-icon-btn {
      width: 100%;
      max-width: 40px;
      overflow: hidden;
    }
  }

  &__slot.is-hidden &__slot-inner {
    overflow: hidden;
  }

  &__search {
    min-width: 0;
    overflow: hidden;

    :deep(.el-input),
    :deep(.el-input__wrapper) {
      width: 100%;
      max-width: 100%;
      min-width: 0;
    }

    :deep(.el-input__wrapper) {
      min-height: 40px;
      padding: 0 $Space3;
      border-radius: $RadiusPill;
      @include meadow-card;
    }

    :deep(.el-input__wrapper.is-focus),
    :deep(.el-input__wrapper:focus-within) {
      outline: 2px solid $Focus;
      outline-offset: 2px;
    }

    :deep(.el-input__inner) {
      @include text-body;
      font-size: 14px;
      color: $Ink;

      &::placeholder {
        color: $InkMuted;
      }
    }

    :deep(.el-input__prefix),
    :deep(.el-input__suffix),
    :deep(.el-input__clear) {
      color: $InkMuted;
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

  &.is-active {
    color: $AccentInk;
  }

  &__dot {
    position: absolute;
    top: 7px;
    right: 7px;
    width: 7px;
    height: 7px;
    border-radius: $RadiusPill;
    background-color: $Accent;
  }

  &:active {
    background-color: $AccentSoft;
    color: $AccentInk;
  }
}
</style>
