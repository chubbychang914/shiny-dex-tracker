<template>
  <div class="home">
    <section
      class="home-hero"
      aria-labelledby="home-hero-title"
    >
      <h2
        id="home-hero-title"
        class="home-hero__eyebrow"
      >
        Shiny collection
      </h2>
      <p class="home-hero__count">
        <strong>{{ nationalCaught }}</strong>
        <span>/ {{ nationalTotal }}</span>
      </p>
      <p class="home-hero__label">shinies in your National Dex · {{ nationalPercent }}%</p>
      <div
        class="home-hero__bar"
        :class="{ 'is-complete': isNationalComplete }"
        role="progressbar"
        :aria-valuenow="nationalCaught"
        aria-valuemin="0"
        :aria-valuemax="nationalTotal"
        aria-label="National Dex shinies"
      >
        <span :style="{ width: `${nationalPercent}%` }" />
      </div>
    </section>

    <div class="home-garden-slot">
      <HomeGarden
        v-if="isGardenMounted"
        :roamer-ids="roamerIds"
        :progress="nationalTotal ? nationalCaught / nationalTotal : 0"
        :sprite-style="userPreferencesStore.spriteStyle"
        :is-shiny="userPreferencesStore.showShinySprites"
        :mode="themeStore.themeMode"
      />
    </div>

    <section
      v-if="visibleGameChapters.length"
      class="home-games"
      aria-labelledby="home-games-title"
    >
      <h2
        id="home-games-title"
        class="home-games__title"
      >
        Games
      </h2>
      <RouterLink
        v-for="chapter in visibleGameChapters"
        :key="chapter.game.group"
        class="game-row"
        :data-game-scope="chapter.game.group"
        :to="{ path: '/game-dex', query: { game: chapter.game.group } }"
      >
        <span class="game-row__icons">
          <img
            v-for="iconKey in chapter.game.gameIconList"
            :key="iconKey"
            :src="GAME_ICONS[iconKey]"
            alt=""
          />
        </span>
        <span class="game-row__body">
          <span class="game-row__top">
            <span class="game-row__name">{{ chapter.game.displayName }}</span>
            <span class="game-row__count">
              {{ chapter.groupProgress.caught }} / {{ chapter.groupProgress.total }}
            </span>
          </span>
          <span
            class="game-row__bar"
            aria-hidden="true"
          >
            <span :style="{ width: `${chapter.groupProgress.percent}%` }" />
          </span>
        </span>
        <AppIcon
          class="game-row__chevron"
          name="chevron"
          :size="18"
        />
      </RouterLink>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { GAME_ICONS, GARDEN_MAX_ROAMERS } from '@/constants/referenceData'
import { useCaughtPokemonStore } from '@/stores/caughtPokemon'
import { usePokeApiDataStore } from '@/stores/pokeApiData'
import { useThemeStore } from '@/stores/userPreferences/theme'
import { useUserPreferencesStore } from '@/stores/userPreferences/settings'
import { useGameProgress } from '@/composables/useGameProgress'
import { getRandomCaughtIds, toPercent } from '@/utils/helpers'
import { preloadSpriteImages } from '@/utils/spritePreload'
import AppIcon from '@/components/atoms/AppIcon.vue'

// three.js stays out of the main bundle: the garden loads after Home renders
const HomeGarden = defineAsyncComponent(() => import('@/components/organisms/home/HomeGarden.vue'))

const caughtStore = useCaughtPokemonStore()
const pokeApiStore = usePokeApiDataStore()
const themeStore = useThemeStore()
const userPreferencesStore = useUserPreferencesStore()
const { visibleGameChapters } = useGameProgress()

const nationalCaught = computed(() => caughtStore.nationalCaughtCount)
const nationalTotal = computed(() => pokeApiStore.nationalTotal)
const nationalPercent = computed(() => toPercent(nationalCaught.value, nationalTotal.value))
const isNationalComplete = computed(() => nationalTotal.value > 0 && nationalCaught.value >= nationalTotal.value)

// A fresh random handful of your shinies each time Home opens (the garden's cast is fixed while it is shown)
const roamerIds = getRandomCaughtIds(caughtStore.caughtByGroup, GARDEN_MAX_ROAMERS)
// Start fetching & decoding sprites right away so they overlap with the lazy three.js chunk load
preloadSpriteImages(roamerIds, userPreferencesStore.spriteStyle, userPreferencesStore.showShinySprites)

// Defer mounting the 3D garden until after first paint so Three.js doesn't compete with initial render
const isGardenMounted = ref(false)
let gardenRafId: number | null = null
let gardenIdleId: number | null = null
let gardenTimerId: ReturnType<typeof setTimeout> | null = null

onMounted(() => {
  const mountGarden = () => {
    isGardenMounted.value = true
  }
  gardenRafId = requestAnimationFrame(() => {
    gardenRafId = null
    if (typeof window.requestIdleCallback === 'function') {
      gardenIdleId = window.requestIdleCallback(mountGarden, { timeout: 150 })
    } else {
      gardenTimerId = setTimeout(mountGarden, 0)
    }
  })
})

onBeforeUnmount(() => {
  if (gardenRafId !== null) cancelAnimationFrame(gardenRafId)
  if (gardenIdleId !== null) window.cancelIdleCallback?.(gardenIdleId)
  if (gardenTimerId !== null) clearTimeout(gardenTimerId)
})
</script>

<style lang="scss" scoped>
.home {
  width: 100%;
  max-width: 560px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: $Space3;
  padding: $Space3 $Space4 $Space6;
}

.home-hero {
  padding: $Space4;
  @include card-frame;

  &__eyebrow {
    @include text-label;
    color: $AccentInk;
  }

  &__count {
    display: flex;
    align-items: baseline;
    gap: $Space2;
    margin-top: $Space1;
    color: $Ink;
    font-variant-numeric: tabular-nums;

    strong {
      @include text-display;
    }

    span {
      @include text-title;
      color: $InkMuted;
    }
  }

  &__label {
    @include text-caption;
    color: $InkMuted;
  }

  &__bar {
    height: 10px;
    margin-top: $Space3;
    border-radius: $RadiusPill;
    background-color: $Surface2;
    overflow: hidden;

    span {
      display: block;
      height: 100%;
      border-radius: inherit;
      background-color: $Accent;
      transition: width $DurBase $EaseOut;
    }

    // Gold only when the whole dex is done (gold is reserved for shiny)
    &.is-complete span {
      background-color: $Shiny;
    }
  }
}

.home-garden-slot {
  height: clamp(240px, 38dvh, 340px);
  margin: 0 calc(#{$Space4} * -1);
}

.home-games {
  display: flex;
  flex-direction: column;
  gap: $Space2;

  &__title {
    @include text-label;
    color: $InkMuted;
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }
}

// A row in its game's colour (data-game-scope remaps the accent tokens)
.game-row {
  display: flex;
  align-items: center;
  gap: $Space3;
  min-height: 64px;
  padding: $Space2 $Space3;
  color: $Ink;
  text-decoration: none;
  @include card-frame;
  @include pressable;
  @include focus-ring;

  &__icons {
    display: flex;
    align-items: center;
    gap: 2px;
    width: 58px; // 2 × 28px icons + 2px gap so 1-icon games align with 2-icon games
    flex-shrink: 0;

    img {
      width: 28px;
      height: 28px;
      border-radius: calc(#{$RadiusCard} / 2);
      object-fit: contain;
    }
  }

  &__body {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: $Space1;
  }

  &__top {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: $Space2;
  }

  &__name {
    @include text-label;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__count {
    flex-shrink: 0;
    @include text-caption;
    color: $InkMuted;
    font-variant-numeric: tabular-nums;
  }

  &__bar {
    height: 6px;
    border-radius: $RadiusPill;
    background-color: $Surface2;
    overflow: hidden;

    span {
      display: block;
      height: 100%;
      border-radius: inherit;
      background-color: $Accent;
    }
  }

  &__chevron {
    flex-shrink: 0;
    color: $AccentInk;
  }
}
</style>
