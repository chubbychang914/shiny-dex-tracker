<template>
  <div class="appearance-preview">
    <button
      type="button"
      class="preview-card"
      :class="{
        'is-caught': isPreviewCaught,
        'is-dimmed-uncaught': isDimmedUncaught,
        'no-labels': !userPreferencesStore.showCardLabels
      }"
      aria-label="Toggle live card preview caught state"
      @click="handleTogglePreview"
    >
      <div class="slide-in top" />
      <div class="slide-in bottom" />
      <div
        v-show="userPreferencesStore.showCardLabels"
        class="preview-card__header"
      >
        <span>#25</span>
        <span class="preview-card__star">★</span>
      </div>
      <div class="preview-card__body">
        <img
          :src="previewSpriteUrl"
          alt="Shiny Pikachu preview"
          @error="handleImageError"
        />
      </div>
      <div
        v-show="userPreferencesStore.showCardLabels"
        class="preview-card__footer"
      >
        Pikachu
      </div>
    </button>

    <div class="appearance-preview__info">
      <div class="appearance-preview__title">Live Card Preview</div>
      <p class="appearance-preview__desc">
        Tap the card to test the caught animation, uncaught dimming, and sprite style.
      </p>
      <div class="appearance-preview__chips">
        <span class="preview-chip">{{ isPreviewCaught ? 'Caught' : 'Uncaught' }}</span>
        <span class="preview-chip">{{ activeSpriteLabel }}</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { getPokemonSpriteUrl } from '@/utils/helpers'
import { useUserPreferencesStore } from '@/stores/userPreferences/settings'
import { useConfirmDialogStore } from '@/stores/confirmDialog'
import type { SpriteType } from '@/types'

const SPRITE_LABELS: Record<SpriteType, string> = {
  home: 'HOME 3D',
  showdown: 'Animated',
  artwork: 'Artwork',
  default: 'Pixel'
}

const userPreferencesStore = useUserPreferencesStore()
const confirmDialogStore = useConfirmDialogStore()

// ******************************
// STATE
// ******************************
const isPreviewCaught = ref(true)
const useFallbackArtwork = ref(false)

const isDimmedUncaught = computed(() => {
  return !isPreviewCaught.value && userPreferencesStore.uncaughtCardStyle === 'dimmed'
})

const previewSpriteUrl = computed(() => {
  return getPokemonSpriteUrl(25, useFallbackArtwork.value ? 'artwork' : userPreferencesStore.spriteStyle)
})

const activeSpriteLabel = computed(() => {
  return SPRITE_LABELS[userPreferencesStore.spriteStyle]
})

// ******************************
// METHODS
// ******************************
const handleTogglePreview = async () => {
  if (isPreviewCaught.value && userPreferencesStore.confirmBeforeUncatch) {
    const confirmed = await confirmDialogStore.confirm({
      title: 'Remove Shiny Pikachu?',
      message: 'Confirm Before Uncatching is enabled. Unmark Pikachu (#25) in this preview?',
      confirmText: 'Remove',
      cancelText: 'Keep',
      variant: 'danger'
    })
    if (!confirmed) return
  }
  isPreviewCaught.value = !isPreviewCaught.value
}

const handleImageError = () => {
  if (!useFallbackArtwork.value) {
    useFallbackArtwork.value = true
  }
}

watch(
  () => userPreferencesStore.spriteStyle,
  () => {
    useFallbackArtwork.value = false
  }
)
</script>

<style lang="scss" scoped>
.appearance-preview {
  padding: 16px;
  display: flex;
  align-items: center;
  gap: 16px;

  &__info {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  &__title {
    font-size: 0.95rem;
    font-weight: 600;
    color: $TextPrimary;
  }

  &__desc {
    font-size: 0.78rem;
    color: $TextMuted;
    line-height: 1.45;
  }

  &__chips {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    padding-top: 2px;
  }
}

.preview-chip {
  font-size: 0.75rem;
  padding: 2px 9px;
  border-radius: 9999px;
  background-color: rgba(255, 255, 255, 0.1);
  color: $TextPrimary;
}

.preview-card {
  position: relative;
  width: 112px;
  height: 112px;
  flex-shrink: 0;
  border-radius: 10px;
  border: 1px solid $PokemonCardBorder;
  background-color: $BgPrimary;
  overflow: hidden;
  display: grid;
  grid-template-rows: 22px 1fr 22px;
  color: $PokemonCardText;
  transition: transform 0.12s ease;

  &:active {
    transform: scale(0.96);
  }

  &.no-labels {
    grid-template-rows: 1fr;
  }

  &__header,
  &__body,
  &__footer {
    position: relative;
    z-index: 2;
    width: 100%;
  }

  &__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 6px;
    font-size: 0.75rem;
    font-weight: 600;
  }

  &__star {
    color: $ShinyGold;
  }

  &__body {
    padding: 6px;
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 0;

    img {
      width: 100%;
      height: 100%;
      object-fit: contain;
      transition:
        filter 0.3s ease,
        opacity 0.3s ease;
    }
  }

  &__footer {
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 0.78rem;
    font-weight: 600;
    transition: color 0.25s ease;
  }

  .slide-in {
    position: absolute;
    left: 0;
    z-index: 1;
    width: 100%;
    height: 50%;
    opacity: 0.85;
    transition:
      transform 0.22s ease-out,
      background-color 0.3s ease;

    &.top {
      top: 0;
      background-color: $NavbarBg;
      transform: translateY(-102%);
      border-bottom: 3px solid $SystemBlack;
    }

    &.bottom {
      bottom: 0;
      background-color: $SystemWhite;
      transform: translateY(102%);
      border-top: 3px solid $SystemBlack;
    }
  }

  &.is-dimmed-uncaught {
    .preview-card__body img {
      filter: grayscale(0.85) brightness(0.65);
      opacity: 0.55;
    }
  }

  &.is-caught {
    .slide-in.top,
    .slide-in.bottom {
      transform: translateY(0);
    }

    .preview-card__footer {
      color: $SystemBlack;
    }

    .preview-card__body img {
      filter: drop-shadow(0 0 5px rgba(0, 0, 0, 0.8));
      opacity: 1;
    }
  }
}
</style>
