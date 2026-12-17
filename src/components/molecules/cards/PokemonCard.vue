<template>
  <div
    class="pokemon-tile"
    role="button"
    tabindex="0"
    :aria-pressed="isCaught"
    :aria-label="`${singlePokemonData.displayName}, #${displayDexNumber}`"
    aria-keyshortcuts="I"
    :class="{
      'is-caught': isCaught,
      'is-dimmed-uncaught': isDimmedUncaught,
      'is-holding': isHolding,
      'tile-layout-mini': layoutType === 'mini' || !showLabels
    }"
    @contextmenu.prevent
    @pointerdown="handlePointerDown"
    @pointermove="handlePointerMove"
    @pointerup="cancelHold"
    @pointercancel="cancelHold"
    @pointerleave="cancelHold"
    @click="handleClick"
    @keydown.enter.prevent="handleToggleCaughtStatus"
    @keydown.space.prevent="handleToggleCaughtStatus"
    @keydown.i.exact.prevent="openInspect"
  >
    <div class="pokemon-tile__stage">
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
        decoding="async"
        crossorigin="anonymous"
        draggable="false"
        @load="handleImageLoad"
        @error="handleImageError"
      />

      <!-- Catch burst: one-shot ring of pixel stars (README: Motion) -->
      <span
        v-if="isJustCaught"
        class="pokemon-tile__burst"
        aria-hidden="true"
      >
        <i
          v-for="n in CATCH_BURST_STARS"
          :key="n"
          :style="{ '--star-angle': `${(360 / CATCH_BURST_STARS) * n}deg` }"
        />
      </span>

      <!-- Hold ring: fills while a long-press builds up, so the user knows how long to hold for inspect -->
      <svg
        v-if="isHolding"
        class="pokemon-tile__hold-ring"
        viewBox="0 0 40 40"
        aria-hidden="true"
        :style="{ '--hold-ms': `${HOLD_DURATION_MS}ms` }"
      >
        <circle
          class="pokemon-tile__hold-track"
          cx="20"
          cy="20"
          r="18"
        />
        <circle
          class="pokemon-tile__hold-fill"
          cx="20"
          cy="20"
          r="18"
          pathLength="100"
        />
      </svg>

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
import { GAME_GROUP_LIST } from '@/constants/referenceData'
import { useCaughtPokemonStore } from '@/stores/caughtPokemon'
import { useUserPreferencesStore } from '@/stores/userPreferences/settings'
import { useConfirmDialogStore } from '@/stores/confirmDialog'
import { usePokemonInspectStore } from '@/stores/pokemonInspect'
import { warmInspect } from '@/utils/inspectData'
import PixelSparkle from '@/components/atoms/PixelSparkle.vue'
import type { DexGroup, PokemonEntry, SpriteType, UncaughtCardStyle } from '@/types'

// ******************************
// Props & Emits
// ******************************
const props = withDefaults(
  defineProps<{
    singlePokemonData: PokemonEntry
    layoutType: string // 'default' (4x4) or 'mini' (30-box)
    pokedexName?: string
    dexGroup?: DexGroup
    spriteStyle?: SpriteType
    showShinySprites?: boolean
    showCardLabels?: boolean
    uncaughtCardStyle?: UncaughtCardStyle
  }>(),
  {
    pokedexName: 'national',
    dexGroup: 'national',
    showShinySprites: undefined,
    showCardLabels: undefined
  }
)

const caughtPokemonStore = useCaughtPokemonStore()
const userPreferencesStore = useUserPreferencesStore()
const confirmDialogStore = useConfirmDialogStore()
const inspectStore = usePokemonInspectStore()

// ******************************
// STATE
// ******************************
const spriteImgRef = ref<HTMLImageElement | null>(null)
const isImageLoaded = ref(false)
const hasImageError = ref(false)
const useFallbackArtwork = ref(false)
const CATCH_BURST_STARS = 6
const CATCH_BURST_MS = 460

const isJustCaught = ref(false)

let popTimer: ReturnType<typeof setTimeout> | null = null

// Long-press to inspect (README: 3D views). Moving more than a few pixels cancels it, so a box swipe in
// DexLayout never opens inspect; the click that ends a long-press doesn't toggle caught.
const HOLD_DURATION_MS = 450
const HOLD_WARM_MS = 150
const HOLD_MOVE_PX = 8
const isHolding = ref(false)
let holdTimer: ReturnType<typeof setTimeout> | null = null
let holdTriggered = false
let holdStartX = 0
let holdStartY = 0

const syncImageLoadedState = () => {
  const img = spriteImgRef.value
  if (img && img.complete && img.naturalWidth > 0) {
    isImageLoaded.value = true
    hasImageError.value = false
  }
}

watch(
  () => props.singlePokemonData.id,
  () => {
    cancelHold()
    holdTriggered = false
    isJustCaught.value = false
    if (popTimer !== null) {
      clearTimeout(popTimer)
      popTimer = null
    }
  }
)

const resolvedSpriteStylePref = computed(() => props.spriteStyle ?? userPreferencesStore.spriteStyle)
const showShinySpritesPref = computed(() => props.showShinySprites ?? userPreferencesStore.showShinySprites)

watch(
  () => [props.singlePokemonData.id, resolvedSpriteStylePref.value, showShinySpritesPref.value] as const,
  () => {
    useFallbackArtwork.value = false
  }
)

const isCaught = computed(() => {
  return caughtPokemonStore.isCaught(props.dexGroup, props.singlePokemonData.id)
})

const showLabels = computed(() => props.showCardLabels ?? userPreferencesStore.showCardLabels)

const isDimmedUncaught = computed(() => {
  return !isCaught.value && (props.uncaughtCardStyle ?? userPreferencesStore.uncaughtCardStyle) === 'dimmed'
})

const displayDexNumber = computed(() => formatDexNumber(props.singlePokemonData, props.pokedexName))

const resolvedSpriteStyle = computed(() => {
  if (useFallbackArtwork.value) return 'artwork'
  return resolvedSpriteStylePref.value
})

const isPixelSprite = computed(() => resolvedSpriteStyle.value === 'default')

const pokemonCardImage = computed(() => {
  return getPokemonSpriteUrl(props.singlePokemonData.id, resolvedSpriteStyle.value, showShinySpritesPref.value)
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
const handleToggleCaughtStatus = async () => {
  if (isCaught.value && userPreferencesStore.confirmBeforeUncatch) {
    const { removesFromNational, stillCaughtIn } = caughtPokemonStore.getUncatchEffect(
      props.dexGroup,
      props.singlePokemonData.id
    )
    const stillCaughtNames = GAME_GROUP_LIST.filter((game) => stillCaughtIn.includes(game.group)).map(
      (game) => game.displayName
    )
    const nationalNote = removesFromNational
      ? ' It also leaves National, since no other game has it.'
      : stillCaughtNames.length > 0
        ? ` Still caught in ${stillCaughtNames.join(', ')}.`
        : ''
    const confirmed = await confirmDialogStore.confirm({
      title: `Remove Shiny ${props.singlePokemonData.displayName}?`,
      message: `Unmark ${props.singlePokemonData.displayName} (#${displayDexNumber.value}) from this Pokédex group?${nationalNote}`,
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
    }, CATCH_BURST_MS)
  }
}

const openInspect = () => {
  const sprite = spriteImgRef.value
  inspectStore.open({
    entry: props.singlePokemonData,
    dexGroup: props.dexGroup,
    pokedexName: props.pokedexName,
    returnFocus: (sprite?.closest('.pokemon-tile') as HTMLElement | null) ?? null
  })
}

const cancelHold = () => {
  if (holdTimer !== null) {
    clearTimeout(holdTimer)
    holdTimer = null
  }
  isHolding.value = false
}

const handlePointerDown = (event: PointerEvent) => {
  if (event.button && event.button !== 0) return
  cancelHold()
  holdTriggered = false
  holdStartX = event.clientX
  holdStartY = event.clientY
  isHolding.value = true
  holdTimer = setTimeout(() => {
    warmInspect(props.singlePokemonData.id, resolvedSpriteStylePref.value, showShinySpritesPref.value)
    holdTimer = setTimeout(() => {
      holdTimer = null
      holdTriggered = true
      isHolding.value = false
      openInspect()
    }, HOLD_DURATION_MS - HOLD_WARM_MS)
  }, HOLD_WARM_MS)
}

const handlePointerMove = (event: PointerEvent) => {
  if (holdTimer === null) return
  if (Math.hypot(event.clientX - holdStartX, event.clientY - holdStartY) > HOLD_MOVE_PX) cancelHold()
}

const handleClick = () => {
  if (holdTriggered) {
    holdTriggered = false
    return
  }
  void handleToggleCaughtStatus()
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

@keyframes catch-burst {
  0% {
    opacity: 1;
    transform: rotate(var(--star-angle)) translateY(0) scale(0.4);
  }
  60% {
    opacity: 1;
  }
  100% {
    opacity: 0;
    transform: rotate(var(--star-angle)) translateY(-34px) scale(0.9);
  }
}

@keyframes hold-ring-in {
  to {
    opacity: 0.7;
  }
}

@keyframes hold-ring-fill {
  to {
    stroke-dashoffset: 0;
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
  border-radius: $RadiusCard;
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
    transition: transform $DurBase $EaseBounce;

    // HD-2D: a soft contact shadow under every sprite, as if it stands on the meadow
    &::after {
      content: '';
      position: absolute;
      left: 23%;
      right: 23%;
      bottom: 6%;
      height: 11%;
      border-radius: 50%;
      background: radial-gradient(closest-side, $HdContact, transparent);
      pointer-events: none;
      z-index: 0;
    }

    // HD-2D bloom: a caught sprite glows shiny gold from behind
    &::before {
      content: '';
      position: absolute;
      inset: 18%;
      border-radius: 50%;
      background: radial-gradient(closest-side, $HdGlow, transparent);
      opacity: 0;
      transition: opacity $DurBase $EaseOut;
      pointer-events: none;
      z-index: 0;
    }
  }

  &.is-caught &__stage::before {
    opacity: 1;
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
      animation: catch-pop 260ms $EaseBounce;
    }
  }

  // Charging squish while a long-press builds up; it springs back if released early
  &.is-holding .pokemon-tile__stage {
    transform: scale(0.88);
    transition: transform var(--hold-ms, 450ms) $EaseOut;
  }

  // The ring fades in after a short beat (a quick tap never shows it), then fills clockwise from the top
  &__hold-ring {
    position: absolute;
    inset: 2%;
    width: 96%;
    height: 96%;
    margin: auto;
    z-index: 4;
    pointer-events: none;
    transform: rotate(-90deg);
    opacity: 0;
    animation: hold-ring-in 120ms $EaseOut 90ms forwards;
  }

  // A thin, quiet ring: enough to show progress without covering the sprite
  &__hold-track,
  &__hold-fill {
    fill: none;
    stroke-width: 1.75;
  }

  &__hold-track {
    stroke: $MeadowBorder;
  }

  &__hold-fill {
    stroke: $Shiny;
    stroke-linecap: round;
    stroke-dasharray: 100;
    stroke-dashoffset: 100;
    animation: hold-ring-fill var(--hold-ms, 450ms) linear forwards;
  }

  // Six gold pixel stars fly out from the sprite and fade; ends with the pop (nothing loops)
  &__burst {
    position: absolute;
    inset: 0;
    z-index: 2;
    pointer-events: none;

    i {
      position: absolute;
      top: 50%;
      left: 50%;
      width: 4px;
      height: 4px;
      margin: -2px 0 0 -2px;
      background-color: $Shiny;
      box-shadow:
        4px 0 0 $Shiny,
        -4px 0 0 $Shiny,
        0 4px 0 $Shiny,
        0 -4px 0 $Shiny;
      opacity: 0;
      animation: catch-burst 440ms $EaseOut forwards;
    }

    @media (prefers-reduced-motion: reduce) {
      display: none;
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

  .pokemon-tile.is-holding .pokemon-tile__stage {
    transform: none;
  }
}
</style>
