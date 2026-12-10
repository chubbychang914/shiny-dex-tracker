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
        <span>#0025</span>
        <AppIcon
          class="preview-card__star"
          name="sparkle"
          :size="14"
        />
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
      <div class="appearance-preview__title">Live card preview</div>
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
import AppIcon from '@/components/atoms/AppIcon.vue'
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
      message: 'Unmark Pikachu (#0025) in this preview?',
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
  padding: $Space4;
  display: flex;
  align-items: center;
  gap: $Space4;

  &__info {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: $Space1;
  }

  &__title {
    @include text-heading;
    color: $Ink;
  }

  &__desc {
    @include text-caption;
    color: $InkMuted;
  }

  &__chips {
    display: flex;
    flex-wrap: wrap;
    gap: $Space1;
    padding-top: $Space1;
  }
}

.preview-chip {
  @include text-caption;
  font-weight: 600;
  padding: 2px $Space2;
  border-radius: $RadiusSm;
  background-color: $Surface2;
  color: $Ink;
}

.preview-card {
  position: relative;
  width: 112px;
  height: 112px;
  flex-shrink: 0;
  border-radius: $RadiusMd;
  border: 1px solid $Border;
  background-color: $Surface0;
  overflow: hidden;
  display: grid;
  grid-template-rows: 22px 1fr 22px;
  color: $Ink;
  @include pressable;
  @include focus-ring;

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
    padding: 0 $Space2;
    @include text-dex-number;
    color: $InkMuted;
    transition: color $DurBase $EaseOut;
  }

  &__star {
    color: $Shiny;
  }

  &__body {
    padding: $Space1;
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 0;

    img {
      width: 100%;
      height: 100%;
      object-fit: contain;
      transition:
        filter $DurBase $EaseOut,
        opacity $DurBase $EaseOut;
    }
  }

  &__footer {
    display: flex;
    align-items: center;
    justify-content: center;
    @include text-label;
    transition: color $DurBase $EaseOut;
  }

  .slide-in {
    position: absolute;
    left: 0;
    z-index: 1;
    width: 100%;
    height: 50%;
    transition: transform $DurBase $EaseOut;

    &.top {
      top: 0;
      background-color: $Accent;
      transform: translateY(-102%);
      border-bottom: $SizeSeam solid $Seam;
    }

    &.bottom {
      bottom: 0;
      background-color: $BallBand;
      transform: translateY(102%);
      border-top: $SizeSeam solid $Seam;
    }
  }

  &.is-dimmed-uncaught {
    .preview-card__body img {
      filter: grayscale(0.85) brightness(0.7);
      opacity: 0.55;
    }
  }

  &.is-caught {
    border-color: $Seam;

    .slide-in.top,
    .slide-in.bottom {
      transform: translateY(0);
    }

    .preview-card__header {
      color: $OnAccent;
    }

    .preview-card__footer {
      color: $OnBand;
    }

    .preview-card__body img {
      filter: drop-shadow(0 0 4px rgba(0, 0, 0, 0.55));
      opacity: 1;
    }
  }
}
</style>
