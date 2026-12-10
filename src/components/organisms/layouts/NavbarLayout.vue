<template>
  <header class="navbar">
    <div class="navbar__bar">
      <button
        v-if="isDetailRoute"
        type="button"
        class="icon-btn"
        aria-label="Back to games"
        @click="navigateToGames"
      >
        <AppIcon
          name="back"
          :size="24"
        />
      </button>
      <h1
        class="navbar__title"
        :class="{ 'navbar__title--inset': !isDetailRoute }"
        @click="navigateToHome"
      >
        {{ navbarTitle }}
      </h1>
      <template v-if="isDexRoute">
        <button
          type="button"
          class="icon-btn"
          :aria-label="layoutStore.gridLayoutType === 'default' ? 'Switch to 6-column grid' : 'Switch to 3-column grid'"
          @click="handleChangeLayoutType"
        >
          <AppIcon
            :name="layoutStore.gridLayoutType === 'default' ? 'list' : 'grid'"
            :size="24"
          />
        </button>
        <button
          type="button"
          class="icon-btn"
          aria-label="Filters"
          @click="handleClickAdvancedFilters"
        >
          <AppIcon
            name="filter"
            :size="24"
          />
        </button>
      </template>
    </div>
    <div
      class="navbar__search"
      v-if="isDexRoute"
    >
      <el-input
        v-model="searchQuery"
        size="large"
        placeholder="Search name or #"
        aria-label="Search Pokémon"
        clearable
        @input="handleChangeSearchQuery"
      >
        <template #prefix>
          <AppIcon name="search" />
        </template>
      </el-input>
    </div>
  </header>
</template>

<script setup lang="ts">
import { ref, computed, watch, onBeforeUnmount } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useBottomDrawerStore } from '@/stores/bottomDrawer'
import { useFilterQueriesStore } from '@/stores/filterQueries'
import { useLayoutStore } from '@/stores/userPreferences/layout'
import { getPokedexGroupConfig } from '@/constants/referenceData'
import { debounce } from '@/utils/helpers'
import AppIcon from '@/components/atoms/AppIcon.vue'

const route = useRoute()
const router = useRouter()
const bottomDrawerStore = useBottomDrawerStore()
const filterQueriesStore = useFilterQueriesStore()
const layoutStore = useLayoutStore()

// ******************************
// STATE
// ******************************
const searchQuery = ref('')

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

// ******************************
// METHODS
// ******************************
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

// Clear search query when switching between dex views
watch(
  () => route.fullPath,
  () => {
    handleChangeSearchQuery.cancel()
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
  background-color: $Surface0;

  &__bar {
    display: flex;
    align-items: center;
    gap: $Space2;
    min-height: calc(#{$SizeAppbar} + env(safe-area-inset-top));
    padding: env(safe-area-inset-top) $Space2 0;
    background-color: $Accent;
    color: $OnAccent;
    border-bottom: $SizeSeam solid $Seam;
    transition: background-color $DurBase $EaseOut;
  }

  &__title {
    flex: 1;
    min-width: 0;
    @include text-title;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    cursor: pointer;

    &--inset {
      padding-left: $Space2;
    }
  }

  &__search {
    padding: $Space3 $Space4 $Space1;

    :deep(.el-input__wrapper) {
      min-height: $SizeTap;
      padding: 0 $Space3;
      border-radius: $RadiusMd;
      background-color: $Surface2;
      box-shadow: inset 0 0 0 1px $BorderStrong;
    }

    :deep(.el-input__wrapper.is-focus) {
      box-shadow: inset 0 0 0 1px $BorderStrong;
      outline: 2px solid $Focus;
      outline-offset: 2px;
    }

    :deep(.el-input__inner) {
      @include text-body;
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

.icon-btn {
  display: grid;
  place-items: center;
  width: $SizeTap;
  height: $SizeTap;
  flex-shrink: 0;
  border-radius: $RadiusPill;
  color: inherit;

  &:focus-visible {
    outline: 2px solid currentColor;
    outline-offset: -4px;
  }

  &:active {
    background-color: $AccentPressed;
  }
}
</style>
