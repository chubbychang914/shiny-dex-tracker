<template>
  <header class="navbar">
    <div class="navbar__bar">
      <div class="navbar__left">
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
        class="navbar__actions"
      >
        <button
          type="button"
          class="pill-icon-btn"
          :aria-label="layoutStore.gridLayoutType === 'default' ? 'Switch to 30-Pokémon PC Box' : 'Switch to 4×4 Box'"
          @click="handleChangeLayoutType"
        >
          <AppIcon
            :name="layoutStore.gridLayoutType === 'default' ? 'list' : 'grid'"
            :size="20"
          />
        </button>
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
  background-color: transparent;
  padding: calc(#{$Space2} + env(safe-area-inset-top)) $Space3 $Space1;
  display: flex;
  flex-direction: column;
  gap: $Space2;

  &__bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: $Space2;
    min-height: 44px;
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
    gap: $Space2;
    flex-shrink: 0;
  }

  &__search {
    :deep(.el-input__wrapper) {
      min-height: 40px;
      padding: 0 $Space3;
      border-radius: $RadiusPill;
      background-color: $MeadowPanel;
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
      border: 1px solid $MeadowBorder;
      box-shadow: 0 2px 10px $MeadowShadow;
    }

    :deep(.el-input__wrapper.is-focus) {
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

  &:active {
    background-color: $AccentSoft;
    color: $AccentInk;
  }
}
</style>
