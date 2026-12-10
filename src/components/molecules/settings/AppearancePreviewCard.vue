<template>
  <div class="appearance-preview">
    <button
      type="button"
      class="preview-meadow"
      :class="{
        'is-caught': isPreviewCaught,
        'is-dimmed-uncaught': isDimmedUncaught,
        'no-labels': !userPreferencesStore.showCardLabels
      }"
      aria-label="Toggle live meadow preview caught state"
      @click="handleTogglePreview"
    >
      <div class="preview-meadow__stage">
        <div
          class="preview-meadow__shadow"
          aria-hidden="true"
        />
        <img
          class="preview-meadow__sprite"
          :class="{ 'is-pixel-sprite': isPixelSprite }"
          :src="previewSpriteUrl"
          alt="Shiny Pikachu preview"
          @error="handleImageError"
        />
        <PixelBallBadge
          v-if="isPreviewCaught"
          class="preview-meadow__ball"
          :size="14"
        />
        <PixelSparkle
          v-if="isPreviewCaught"
          class="preview-meadow__sparkle"
          :size="14"
        />
      </div>

      <div
        v-show="userPreferencesStore.showCardLabels"
        class="preview-meadow__labels"
      >
        <span class="preview-meadow__name">Pikachu</span>
        <span class="preview-meadow__dex">#0025</span>
      </div>
    </button>

    <div class="appearance-preview__info">
      <div class="appearance-preview__title">Live meadow preview</div>
      <p class="appearance-preview__desc">
        Tap Pikachu on the grass to test caught sparkles, uncaught dimming, and sprite style.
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
import PixelBallBadge from '@/components/atoms/PixelBallBadge.vue'
import PixelSparkle from '@/components/atoms/PixelSparkle.vue'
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

const resolvedSprite = computed<SpriteType>(() => {
  return useFallbackArtwork.value ? 'artwork' : userPreferencesStore.spriteStyle
})

const isPixelSprite = computed(() => resolvedSprite.value === 'default')

const previewSpriteUrl = computed(() => {
  return getPokemonSpriteUrl(25, resolvedSprite.value)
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

.preview-meadow {
  position: relative;
  width: 104px;
  height: 110px;
  flex-shrink: 0;
  border-radius: $RadiusMd;
  border: 1px solid $Border;
  @include meadow-ground;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  padding: $Space1;
  color: $Ink;
  @include pressable;
  @include focus-ring;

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
    bottom: 4px;
    width: 60%;
    height: 12px;
    border-radius: $RadiusPill;
    background: rgba(22, 32, 56, 0.22);
    transition: background $DurBase $EaseOut;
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
      transform: scale(1.14);
    }
  }

  &__ball {
    position: absolute;
    top: 2px;
    left: 4px;
    z-index: 3;
  }

  &__sparkle {
    position: absolute;
    top: 2px;
    right: 4px;
    z-index: 3;
  }

  &__labels {
    display: flex;
    flex-direction: column;
    align-items: center;
    line-height: 1.15;
  }

  &__name {
    font-size: 12px;
    font-weight: 600;
    color: $Ink;
    text-shadow: var(--meadow-text-halo);
  }

  &__dex {
    @include text-dex-number;
    font-size: 10px;
    line-height: 12px;
    color: $InkMuted;
    text-shadow: var(--meadow-text-halo);
  }

  &.is-dimmed-uncaught {
    .preview-meadow__sprite {
      filter: grayscale(0.78) saturate(0.55) brightness(0.86);
      opacity: 0.54;
    }
  }

  &.is-caught {
    .preview-meadow__shadow {
      background: radial-gradient(circle, rgba(245, 196, 81, 0.58) 0%, rgba(22, 32, 56, 0.22) 85%);
    }

    .preview-meadow__sprite {
      filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.3));
      opacity: 1;
    }
  }
}
</style>
