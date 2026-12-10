<template>
  <section
    class="inspect-overlay"
    role="dialog"
    aria-modal="true"
    :aria-label="`${target.pokemon.displayName} 3D Pokémon Center inspect`"
  >
    <!-- Three.js WebGL Stage -->
    <div
      v-if="isWebGLSupported"
      ref="canvasHostRef"
      class="inspect-overlay__canvas"
      @pointerdown="handlePointerDown"
      @pointermove="handlePointerMove"
      @pointerup="handlePointerUp"
      @pointercancel="handlePointerUp"
    />

    <!-- Fallback 2.5D Scenic Meadow Stage when WebGL is unavailable -->
    <div
      v-else
      class="inspect-overlay__fallback"
    >
      <PixelDioramaHeader
        variant="hero"
        :title="target.pokemon.displayName"
        :subtitle="`#${displayDexNumber} · ${originLabel}`"
      />
      <div class="fallback-sprite-wrap">
        <div
          v-if="!isOverlaySpriteLoaded"
          class="inspect-sprite-placeholder"
          :class="{ 'is-error': hasOverlaySpriteError }"
          aria-hidden="true"
        >
          <svg
            class="inspect-sprite-placeholder__ball"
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
              class="inspect-sprite-placeholder__center"
              cx="12"
              cy="12"
              r="3"
            />
          </svg>
        </div>
        <img
          ref="fallbackImgRef"
          :src="spriteUrl"
          :alt="target.pokemon.displayName"
          :class="{
            'is-pixel-sprite': spriteStyle === 'default',
            'is-dimmed': isDimmedUncaught,
            'is-loading': !isOverlaySpriteLoaded
          }"
          @load="handleOverlayImgLoad"
          @error="handleOverlayImgError"
        />
      </div>
    </div>

    <!-- Projected Showdown Animated GIF Overlay -->
    <div
      v-if="isWebGLSupported && spriteStyle === 'showdown' && projectedOverlay.visible && !isOverlaySpriteLoaded"
      class="inspect-overlay__projected-placeholder"
      aria-hidden="true"
      :style="{
        left: `${projectedOverlay.x}px`,
        top: `${projectedOverlay.y}px`,
        width: `${projectedOverlay.size}px`,
        height: `${projectedOverlay.size}px`
      }"
    >
      <div
        class="inspect-sprite-placeholder"
        :class="{ 'is-error': hasOverlaySpriteError }"
      >
        <svg
          class="inspect-sprite-placeholder__ball"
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
            class="inspect-sprite-placeholder__center"
            cx="12"
            cy="12"
            r="3"
          />
        </svg>
      </div>
    </div>
    <img
      v-if="isWebGLSupported && spriteStyle === 'showdown' && projectedOverlay.visible"
      ref="projectedImgRef"
      class="inspect-overlay__projected-gif"
      :class="{ 'is-dimmed': isDimmedUncaught, 'is-loading': !isOverlaySpriteLoaded }"
      :src="spriteUrl"
      :alt="target.pokemon.displayName"
      :style="{
        left: `${projectedOverlay.x}px`,
        top: `${projectedOverlay.y}px`,
        width: `${projectedOverlay.size}px`,
        height: `${projectedOverlay.size}px`
      }"
      @load="handleOverlayImgLoad"
      @error="handleOverlayImgError"
    />

    <!-- Top Frosted HUD -->
    <div class="inspect-hud-top">
      <button
        ref="backBtnRef"
        type="button"
        class="hud-pill hud-pill--btn"
        :disabled="isPanningOut"
        aria-label="Back to PC Box"
        @click="handleClose"
      >
        <AppIcon
          name="back"
          :size="18"
        />
        <span>Back</span>
      </button>

      <span
        v-if="isWebGLSupported"
        class="hud-pill hud-pill--hint"
      >
        Drag to orbit 3D
      </span>

      <span class="hud-pill hud-pill--mono">#{{ displayDexNumber }}</span>
    </div>

    <!-- Bottom Frosted Info Card -->
    <div class="inspect-hud-bottom">
      <div class="inspect-card">
        <div class="inspect-card__row">
          <div class="inspect-card__meta">
            <div class="inspect-card__title-wrap">
              <h2 class="inspect-card__name">{{ target.pokemon.displayName }}</h2>
              <span
                v-if="isCaught"
                class="inspect-card__shiny-badge"
              >
                <PixelSparkle :size="12" />
                <span>Shiny</span>
              </span>
            </div>
            <p class="inspect-card__origin">{{ originLabel }} · {{ dexLabel }}</p>
          </div>

          <div class="inspect-card__types">
            <img
              v-for="type in target.pokemon.types"
              :key="type"
              :src="getTypeIconUrl(type)"
              :alt="capitalizeFirstLetter(type)"
              :title="capitalizeFirstLetter(type)"
            />
          </div>
        </div>

        <BaseButton
          :variant="isCaught ? 'secondary' : 'primary'"
          block
          @click="handleToggleCaught"
        >
          <template #icon>
            <PixelSparkle
              v-if="isCaught"
              :size="15"
            />
          </template>
          {{ isCaught ? 'Shiny Caught ✓ (Tap to remove)' : 'Mark Shiny Caught' }}
        </BaseButton>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useCaughtPokemonStore } from '@/stores/caughtPokemon'
import { useUserPreferencesStore } from '@/stores/userPreferences/settings'
import { useThemeStore } from '@/stores/userPreferences/theme'
import { useConfirmDialogStore } from '@/stores/confirmDialog'
import { useDexBoxStore } from '@/stores/dexBox'
import { getPokedexGroupConfig, getTypeIconUrl } from '@/constants/referenceData'
import { capitalizeFirstLetter, formatDexNumber, getPokemonSpriteUrl } from '@/utils/helpers'
import { usePokemonCenterDiorama } from '@/composables/usePokemonCenterDiorama'
import AppIcon from '@/components/atoms/AppIcon.vue'
import BaseButton from '@/components/atoms/BaseButton.vue'
import PixelSparkle from '@/components/atoms/PixelSparkle.vue'
import PixelDioramaHeader from '@/components/molecules/meadow/PixelDioramaHeader.vue'
import type { PokemonInspectTarget } from '@/types'

const props = defineProps<{
  target: PokemonInspectTarget
}>()

const caughtPokemonStore = useCaughtPokemonStore()
const userPreferencesStore = useUserPreferencesStore()
const themeStore = useThemeStore()
const confirmDialogStore = useConfirmDialogStore()
const dexBoxStore = useDexBoxStore()

const canvasHostRef = ref<HTMLElement | null>(null)
const backBtnRef = ref<HTMLButtonElement | null>(null)
const fallbackImgRef = ref<HTMLImageElement | null>(null)
const projectedImgRef = ref<HTMLImageElement | null>(null)
const useFallbackArtwork = ref(false)
const isOverlaySpriteLoaded = ref(false)
const hasOverlaySpriteError = ref(false)

const pokemonId = computed(() => props.target.pokemon.id)
const spriteStyle = computed(() => (useFallbackArtwork.value ? 'artwork' : userPreferencesStore.spriteStyle))
const isCaught = computed(() => caughtPokemonStore.isCaught(props.target.dexGroup, props.target.pokemon.id))
const isDimmedUncaught = computed(() => !isCaught.value && userPreferencesStore.uncaughtCardStyle === 'dimmed')
const displayDexNumber = computed(() => formatDexNumber(props.target.pokemon, props.target.pokedexName))
const originLabel = computed(() => capitalizeFirstLetter(props.target.pokemon.originRegion || 'Unknown'))
const dexLabel = computed(
  () => getPokedexGroupConfig(props.target.pokedexName)?.displayName ?? props.target.pokedexName
)
const spriteUrl = computed(() => getPokemonSpriteUrl(props.target.pokemon.id, spriteStyle.value))

const {
  isWebGLSupported,
  isPanningOut,
  projectedOverlay,
  handlePointerDown,
  handlePointerMove,
  handlePointerUp,
  panOutAndClose
} = usePokemonCenterDiorama({
  containerRef: canvasHostRef,
  pokemonId,
  spriteStyle,
  isCaught,
  isDimmedUncaught,
  mode: computed(() => themeStore.themeMode)
})

const handleClose = () => {
  panOutAndClose(() => {
    dexBoxStore.closeInspect()
  })
}

const handleToggleCaught = async () => {
  if (isCaught.value && userPreferencesStore.confirmBeforeUncatch) {
    const confirmed = await confirmDialogStore.confirm({
      title: `Remove Shiny ${props.target.pokemon.displayName}?`,
      message: `Unmark ${props.target.pokemon.displayName} (#${displayDexNumber.value}) from this Pokédex group?`,
      confirmText: 'Remove',
      cancelText: 'Keep',
      variant: 'danger'
    })
    if (!confirmed) return
  }

  caughtPokemonStore.toggleCaught(props.target.dexGroup, props.target.pokemon.id)
}

const handleOverlayImgLoad = () => {
  isOverlaySpriteLoaded.value = true
  hasOverlaySpriteError.value = false
}

const handleOverlayImgError = () => {
  if (!useFallbackArtwork.value) {
    useFallbackArtwork.value = true
    return
  }
  hasOverlaySpriteError.value = true
}

const syncOverlayImgLoaded = () => {
  const img = projectedImgRef.value ?? fallbackImgRef.value
  if (img && img.complete && img.naturalWidth > 0) {
    isOverlaySpriteLoaded.value = true
    hasOverlaySpriteError.value = false
  }
}

const handleKeydown = (event: KeyboardEvent) => {
  if (event.key === 'Escape') {
    event.preventDefault()
    handleClose()
  }
}

watch(
  () => props.target.pokemon.id,
  () => {
    useFallbackArtwork.value = false
  }
)

watch(spriteUrl, () => {
  isOverlaySpriteLoaded.value = false
  hasOverlaySpriteError.value = false
  nextTick(syncOverlayImgLoaded)
})

onMounted(() => {
  window.addEventListener('keydown', handleKeydown)
  syncOverlayImgLoaded()
  nextTick(() => {
    backBtnRef.value?.focus()
  })
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeydown)
})
</script>

<style lang="scss" scoped>
.inspect-overlay {
  position: fixed;
  inset: 0;
  z-index: 9500;
  @include meadow-ground;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  justify-content: space-between;

  &__canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    touch-action: none;
    cursor: grab;

    &:active {
      cursor: grabbing;
    }
  }

  &__fallback {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: $Space4;
    padding: $Space6 $Space4;

    .fallback-sprite-wrap {
      position: relative;
      width: 160px;
      height: 160px;
      display: flex;
      align-items: center;
      justify-content: center;

      img {
        width: 100%;
        height: 100%;
        object-fit: contain;
        filter: drop-shadow(0 8px 16px rgba(0, 0, 0, 0.25));
        transition: opacity $DurBase $EaseOut;

        &.is-pixel-sprite {
          @include pixel-art;
        }

        &.is-dimmed {
          filter: grayscale(0.75) opacity(0.6);
        }

        &.is-loading {
          opacity: 0;
        }
      }
    }
  }

  &__projected-placeholder {
    position: absolute;
    z-index: 2;
    transform: translate(-50%, -50%);
    display: grid;
    place-items: center;
    pointer-events: none;
  }

  &__projected-gif {
    position: absolute;
    z-index: 2;
    transform: translate(-50%, -50%);
    object-fit: contain;
    pointer-events: none;
    filter: drop-shadow(0 6px 12px rgba(0, 0, 0, 0.28));
    transition: opacity $DurBase $EaseOut;

    &.is-dimmed {
      filter: grayscale(0.75) opacity(0.6);
    }

    &.is-loading {
      opacity: 0;
    }
  }
}

@keyframes inspect-placeholder-pulse {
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

.inspect-sprite-placeholder {
  position: absolute;
  width: 72%;
  height: 72%;
  border-radius: $RadiusPill;
  background-color: $MeadowPanel;
  border: 1px solid $MeadowBorder;
  display: grid;
  place-items: center;
  pointer-events: none;
  animation: inspect-placeholder-pulse 1.35s ease-in-out infinite;

  &.is-error {
    animation: none;
    opacity: 0.45;
  }

  &__ball {
    width: 56%;
    height: 56%;
    fill: none;
    stroke: $InkMuted;
    stroke-width: 1.75;
    opacity: 0.42;
  }

  &__center {
    fill: $MeadowPanel;
  }
}

@media (prefers-reduced-motion: reduce) {
  .inspect-sprite-placeholder {
    animation: none;
  }
}

.inspect-hud-top {
  position: relative;
  z-index: 4;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: $Space2;
  padding: calc(#{$Space3} + env(safe-area-inset-top)) $Space3 0;
  pointer-events: none;
}

.hud-pill {
  pointer-events: auto;
  @include meadow-card;
  border-radius: $RadiusPill;
  padding: $Space1 $Space3;
  min-height: 36px;
  display: inline-flex;
  align-items: center;
  gap: $Space1;
  color: $Ink;
  @include text-label;

  &--btn {
    @include pressable;
    @include focus-ring;

    &:disabled {
      opacity: 0.6;
    }
  }

  &--hint {
    @include text-caption;
    color: $InkMuted;
    pointer-events: none;
  }

  &--mono {
    @include text-dex-number;
    font-size: 12px;
  }
}

.inspect-hud-bottom {
  position: relative;
  z-index: 4;
  padding: 0 $Space3 calc(#{$Space4} + env(safe-area-inset-bottom));
  pointer-events: none;
}

.inspect-card {
  pointer-events: auto;
  max-width: 480px;
  margin: 0 auto;
  @include meadow-card;
  border-radius: $RadiusLg;
  padding: $Space4;
  display: flex;
  flex-direction: column;
  gap: $Space3;

  &__row {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: $Space3;
  }

  &__meta {
    min-width: 0;
  }

  &__title-wrap {
    display: flex;
    align-items: center;
    gap: $Space2;
    flex-wrap: wrap;
  }

  &__name {
    @include text-title;
    color: $Ink;
  }

  &__shiny-badge {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 2px $Space2;
    border-radius: $RadiusPill;
    background-color: $Shiny;
    color: $OnShiny;
    font-size: 11px;
    line-height: 14px;
    font-weight: 700;
  }

  &__origin {
    @include text-caption;
    color: $InkMuted;
    margin-top: 2px;
  }

  &__types {
    display: flex;
    align-items: center;
    gap: $Space1;
    flex-shrink: 0;

    img {
      height: 22px;
      width: auto;
      object-fit: contain;
    }
  }
}
</style>
