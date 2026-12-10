<template>
  <div class="pokemon-tile-wrap">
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
        'tile-layout-default': layoutType === 'default' && showLabels,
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
        <div
          class="pokemon-tile__shadow"
          aria-hidden="true"
        />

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

        <img
          class="pokemon-tile__sprite"
          :class="{
            'is-pixel-sprite': isPixelSprite,
            'is-catch-pop': isJustCaught
          }"
          :src="pokemonCardImage"
          :alt="singlePokemonData.displayName"
          loading="lazy"
          draggable="false"
          @error="handleImageError"
        />

        <PixelBallBadge
          v-if="isCaught"
          class="pokemon-tile__ball"
          :size="layoutType === 'mini' ? 11 : 14"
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
        <span class="pokemon-tile__dex">#{{ displayDexNumber }}</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onBeforeUnmount } from 'vue'
import { getPokemonSpriteUrl } from '@/utils/helpers'
import { getEntryDexNumber } from '@/composables/useFilteredPokedex'
import { useCaughtPokemonStore } from '@/stores/caughtPokemon'
import { useUserPreferencesStore } from '@/stores/userPreferences/settings'
import { useConfirmDialogStore } from '@/stores/confirmDialog'
import PixelBallBadge from '@/components/atoms/PixelBallBadge.vue'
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
const useFallbackArtwork = ref(false)
const isHolding = ref(false)
const isJustCaught = ref(false)

let holdTimer: ReturnType<typeof setTimeout> | null = null
let popTimer: ReturnType<typeof setTimeout> | null = null
let holdTriggered = false
let pointerStartX = 0
let pointerStartY = 0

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

const displayDexNumber = computed(() => {
  return String(getEntryDexNumber(props.singlePokemonData, props.pokedexName)).padStart(4, '0')
})

const resolvedSpriteStyle = computed(() => {
  if (useFallbackArtwork.value) return 'artwork'
  return userPreferencesStore.spriteStyle ?? props.singlePokemonData.spriteType ?? 'default'
})

const isPixelSprite = computed(() => resolvedSpriteStyle.value === 'default')

const pokemonCardImage = computed(() => {
  return getPokemonSpriteUrl(props.singlePokemonData.id, resolvedSpriteStyle.value)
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

const handleImageError = () => {
  if (!useFallbackArtwork.value) {
    useFallbackArtwork.value = true
  }
}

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

.pokemon-tile-wrap {
  width: 100%;
  height: 100%;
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

  &__shadow {
    position: absolute;
    bottom: 4%;
    width: 64%;
    height: 18%;
    border-radius: $RadiusPill;
    background: rgba(22, 32, 56, 0.2);
    transition:
      background $DurBase $EaseOut,
      transform $DurBase $EaseOut;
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

  &__ball {
    position: absolute;
    top: 2px;
    left: 2px;
    z-index: 3;
  }

  &__sparkle {
    position: absolute;
    top: 1px;
    right: 2px;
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

  &__dex {
    @include text-dex-number;
    font-size: 10px;
    line-height: 12px;
    color: $InkMuted;
    text-shadow: var(--meadow-text-halo);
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
    .pokemon-tile__shadow {
      background: radial-gradient(circle, rgba(245, 196, 81, 0.58) 0%, rgba(22, 32, 56, 0.22) 85%);
      transform: scale(1.08);
    }

    .pokemon-tile__sprite {
      filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.3));
      opacity: 1;
    }
  }
}

@media (prefers-reduced-motion: reduce) {
  .pokemon-tile__sprite.is-catch-pop {
    animation: none;
  }
}
</style>
