<template>
  <div
    class="pokemon-tile"
    role="button"
    tabindex="0"
    :aria-pressed="isCaught"
    :aria-label="`${singlePokemonData.displayName}, #${displayDexNumber}`"
    :class="{
      'is-caught': isCaught,
      'is-dimmed-uncaught': isDimmedUncaught,
      'is-holding': isHolding,
      'tile-layout-mini': layoutType === 'mini' || !showLabels
    }"
    @pointerdown="handlePointerDown"
    @pointermove="handlePointerMove"
    @pointerup="cancelHold"
    @pointercancel="cancelHold"
    @contextmenu.prevent
    @click="handleClick"
    @keydown.enter.prevent="handleToggleCaughtStatus"
    @keydown.space.prevent="handleToggleCaughtStatus"
  >
    <div class="pokemon-tile__stage">
      <svg
        class="pokemon-tile__hold-ring"
        viewBox="0 0 40 40"
        aria-hidden="true"
      >
        <circle
          cx="20"
          cy="20"
          r="17"
        />
      </svg>

      <div
        v-if="!isImageLoaded"
        class="pokemon-tile__placeholder"
        :class="{ 'is-error': hasImageError }"
        aria-hidden="true"
      >
        <svg
          class="pokemon-tile__placeholder-ball"
          viewBox="0 0 24 24"
        >
          <circle
            cx="12"
            cy="12"
            r="9.5"
          />
          <line
            x1="2.5"
            y1="12"
            x2="21.5"
            y2="12"
          />
          <circle
            class="pokemon-tile__placeholder-center"
            cx="12"
            cy="12"
            r="3"
          />
        </svg>
      </div>

      <img
        ref="spriteImgRef"
        class="pokemon-tile__sprite"
        :class="{
          'is-pixel-sprite': isPixelSprite,
          'is-catch-pop': isJustCaught,
          'is-loading': !isImageLoaded
        }"
        :src="pokemonCardImage"
        :alt="singlePokemonData.displayName"
        loading="lazy"
        draggable="false"
        @load="handleImageLoad"
        @error="handleImageError"
      />

      <PixelSparkle
        v-if="isCaught"
        class="pokemon-tile__sparkle"
        :size="layoutType === 'mini' ? 11 : 14"
      />
    </div>

    <div
      v-if="layoutType === 'default' && showLabels"
      class="pokemon-tile__labels"
    >
      <span
        class="pokemon-tile__name"
        :style="{ fontSize: nameFontSize }"
      >
        {{ singlePokemonData.displayName }}
      </span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, nextTick, onMounted, onBeforeUnmount } from 'vue'
import { formatDexNumber, getPokemonSpriteUrl } from '@/utils/helpers'
import { useCaughtPokemonStore } from '@/stores/caughtPokemon'
import { useUserPreferencesStore } from '@/stores/userPreferences/settings'
import { useConfirmDialogStore } from '@/stores/confirmDialog'
import PixelSparkle from '@/components/atoms/PixelSparkle.vue'
import type { DexGroup, PokemonEntry } from '@/types'

const HOLD_DURATION_MS = 450
const HOLD_MOVE_THRESHOLD_PX = 10

// ******************************
// Props & Emits
// ******************************
const props = withDefaults(
  defineProps<{
    singlePokemonData: PokemonEntry
    layoutType: string // 'default' (4x4) or 'mini' (30-box)
    pokedexName?: string
    dexGroup?: DexGroup
  }>(),
  {
    pokedexName: 'national',
    dexGroup: 'national'
  }
)

const emit = defineEmits<{
  inspect: [pokemon: PokemonEntry]
}>()

const caughtPokemonStore = useCaughtPokemonStore()
const userPreferencesStore = useUserPreferencesStore()
const confirmDialogStore = useConfirmDialogStore()

// ******************************
// STATE
// ******************************
const spriteImgRef = ref<HTMLImageElement | null>(null)
const isImageLoaded = ref(false)
const hasImageError = ref(false)
const useFallbackArtwork = ref(false)
const isHolding = ref(false)
const isJustCaught = ref(false)

let holdTimer: ReturnType<typeof setTimeout> | null = null
let popTimer: ReturnType<typeof setTimeout> | null = null
let holdTriggered = false
let pointerStartX = 0
let pointerStartY = 0

const syncImageLoadedState = () => {
  const img = spriteImgRef.value
  if (img && img.complete && img.naturalWidth > 0) {
    isImageLoaded.value = true
    hasImageError.value = false
  }
}

watch(
  () => [props.singlePokemonData.id, userPreferencesStore.spriteStyle] as const,
  () => {
    useFallbackArtwork.value = false
  }
)

const isCaught = computed(() => {
  return caughtPokemonStore.isCaught(props.dexGroup, props.singlePokemonData.id)
})

const showLabels = computed(() => userPreferencesStore.showCardLabels)

const isDimmedUncaught = computed(() => {
  return !isCaught.value && userPreferencesStore.uncaughtCardStyle === 'dimmed'
})

const displayDexNumber = computed(() => formatDexNumber(props.singlePokemonData, props.pokedexName))

const resolvedSpriteStyle = computed(() => {
  if (useFallbackArtwork.value) return 'artwork'
  return userPreferencesStore.spriteStyle
})

const isPixelSprite = computed(() => resolvedSpriteStyle.value === 'default')

const pokemonCardImage = computed(() => {
  return getPokemonSpriteUrl(props.singlePokemonData.id, resolvedSpriteStyle.value)
})

watch(pokemonCardImage, () => {
  isImageLoaded.value = false
  hasImageError.value = false
  nextTick(syncImageLoadedState)
})

const nameFontSize = computed(() => {
  const length = props.singlePokemonData.displayName.length
  if (length > 15) return '10px'
  if (length > 11) return '11px'
  return '12px'
})

// ******************************
// GESTURES & ACTIONS
// ******************************
const cancelHold = () => {
  if (holdTimer !== null) {
    clearTimeout(holdTimer)
    holdTimer = null
  }
  isHolding.value = false
}

const handlePointerDown = (event: PointerEvent) => {
  if (event.button && event.button !== 0) return
  holdTriggered = false
  pointerStartX = event.clientX
  pointerStartY = event.clientY
  isHolding.value = true

  holdTimer = setTimeout(() => {
    holdTimer = null
    holdTriggered = true
    isHolding.value = false
    emit('inspect', props.singlePokemonData)
  }, HOLD_DURATION_MS)
}

const handlePointerMove = (event: PointerEvent) => {
  if (holdTimer === null) return
  if (Math.hypot(event.clientX - pointerStartX, event.clientY - pointerStartY) > HOLD_MOVE_THRESHOLD_PX) {
    cancelHold()
  }
}

const handleClick = () => {
  if (holdTriggered) {
    holdTriggered = false
    return
  }
  void handleToggleCaughtStatus()
}

const handleToggleCaughtStatus = async () => {
  if (isCaught.value && userPreferencesStore.confirmBeforeUncatch) {
    const confirmed = await confirmDialogStore.confirm({
      title: `Remove Shiny ${props.singlePokemonData.displayName}?`,
      message: `Unmark ${props.singlePokemonData.displayName} (#${displayDexNumber.value}) from this Pokédex group?`,
      confirmText: 'Remove',
      cancelText: 'Keep',
      variant: 'danger'
    })
    if (!confirmed) return
  }

  const wasCaught = isCaught.value
  caughtPokemonStore.toggleCaught(props.dexGroup, props.singlePokemonData.id)

  if (!wasCaught) {
    isJustCaught.value = true
    if (popTimer !== null) clearTimeout(popTimer)
    popTimer = setTimeout(() => {
      isJustCaught.value = false
      popTimer = null
    }, 300)
  }
}

const handleImageLoad = () => {
  isImageLoaded.value = true
  hasImageError.value = false
}

const handleImageError = () => {
  if (!useFallbackArtwork.value) {
    useFallbackArtwork.value = true
    return
  }
  hasImageError.value = true
}

onMounted(() => {
  syncImageLoadedState()
})

onBeforeUnmount(() => {
  cancelHold()
  if (popTimer !== null) {
    clearTimeout(popTimer)
    popTimer = null
  }
})
</script>

<style lang="scss" scoped>
@keyframes catch-pop {
  0% {
    transform: scale(0.86) translateY(3px);
  }
  50% {
    transform: scale(1.16) translateY(-4px);
  }
  100% {
    transform: scale(1) translateY(0);
  }
}

@keyframes sprite-placeholder-pulse {
  0%,
  100% {
    opacity: 0.48;
    transform: scale(0.95);
  }
  50% {
    opacity: 0.88;
    transform: scale(1);
  }
}

.pokemon-tile {
  position: relative;
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  padding: 2px;
  border-radius: $RadiusMd;
  color: $Ink;
  cursor: pointer;
  user-select: none;
  -webkit-touch-callout: none;
  -webkit-tap-highlight-color: transparent;
  transition: transform $DurFast $EaseOut;
  @include focus-ring;

  &:active {
    transform: scale(0.95);
  }

  &__stage {
    position: relative;
    width: 100%;
    flex: 1;
    min-height: 0;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  &__hold-ring {
    position: absolute;
    inset: 2px;
    width: calc(100% - 4px);
    height: calc(100% - 4px);
    opacity: 0;
    pointer-events: none;
    transition: opacity $DurFast $EaseOut;

    circle {
      fill: none;
      stroke: $Accent;
      stroke-width: 2.5;
      stroke-linecap: round;
      stroke-dasharray: 107;
      stroke-dashoffset: 107;
      transform: rotate(-90deg);
      transform-origin: center;
      transition: stroke-dashoffset 450ms linear;
    }
  }

  &.is-holding &__hold-ring {
    opacity: 1;

    circle {
      stroke-dashoffset: 0;
    }
  }

  &__placeholder {
    position: absolute;
    inset: 14%;
    border-radius: $RadiusPill;
    background-color: $MeadowPanel;
    border: 1px solid $MeadowBorder;
    display: grid;
    place-items: center;
    pointer-events: none;
    z-index: 1;
    animation: sprite-placeholder-pulse 1.35s ease-in-out infinite;

    &.is-error {
      animation: none;
      opacity: 0.45;
    }
  }

  &__placeholder-ball {
    width: 58%;
    height: 58%;
    fill: none;
    stroke: $InkMuted;
    stroke-width: 1.75;
    opacity: 0.42;
  }

  &__placeholder-center {
    fill: $MeadowPanel;
  }

  &__sprite {
    position: relative;
    z-index: 2;
    width: 82%;
    height: 82%;
    object-fit: contain;
    transition:
      filter $DurBase $EaseOut,
      opacity $DurBase $EaseOut;

    &.is-pixel-sprite {
      @include pixel-art;
      width: 92%;
      height: 92%;
      transform: scale(1.14);
    }

    &.is-catch-pop {
      animation: catch-pop 260ms $EaseOut;
    }
  }

  &__sparkle {
    position: absolute;
    top: 2px;
    right: 4px;
    z-index: 3;
  }

  &__labels {
    width: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    line-height: 1.15;
    min-width: 0;
  }

  &__name {
    max-width: 100%;
    font-family: $FontSans;
    font-weight: 600;
    color: $Ink;
    text-shadow: var(--meadow-text-halo);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &.tile-layout-mini {
    padding: 1px;

    .pokemon-tile__sprite {
      width: 88%;
      height: 88%;

      &.is-pixel-sprite {
        width: 96%;
        height: 96%;
        transform: scale(1.16);
      }
    }
  }

  &.is-dimmed-uncaught {
    .pokemon-tile__sprite {
      filter: grayscale(0.78) saturate(0.55) brightness(0.86);
      opacity: 0.54;
    }
  }

  &.is-caught {
    .pokemon-tile__sprite {
      filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.28));
      opacity: 1;
    }
  }

  &.is-dimmed-uncaught .pokemon-tile__sprite.is-loading,
  &.is-caught .pokemon-tile__sprite.is-loading,
  .pokemon-tile__sprite.is-loading {
    opacity: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .pokemon-tile__placeholder {
    animation: none;
  }

  .pokemon-tile__sprite.is-catch-pop {
    animation: none;
  }
}
</style>
