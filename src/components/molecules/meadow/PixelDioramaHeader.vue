<template>
  <header class="diorama-header">
    <!-- Interactive Dex Box variant: Pokémon Center + 4 flanking trees + caption; scales with the `dex` container's height -->
    <button
      v-if="interactive && variant !== 'hero'"
      type="button"
      class="diorama-trigger"
      :aria-label="title ? `${title}. Open box jump` : 'Open box jump'"
      @click="emit('select')"
    >
      <div
        class="diorama-scene"
        aria-hidden="true"
      >
        <div class="diorama-scene__trees diorama-scene__trees--left">
          <PixelTree
            class="diorama-scene__tree-back"
            :width="44"
            :height="48"
          />
          <PixelTree
            class="diorama-scene__tree-front"
            :width="48"
            :height="52"
          />
        </div>

        <PixelPokemonCenter
          class="diorama-scene__center"
          :width="104"
          :height="104"
        />

        <div class="diorama-scene__trees diorama-scene__trees--right">
          <PixelTree
            class="diorama-scene__tree-back"
            :width="44"
            :height="48"
          />
          <PixelTree
            class="diorama-scene__tree-front"
            :width="48"
            :height="52"
          />
        </div>
      </div>

      <span class="diorama-info">
        <span
          v-if="title"
          class="diorama-caption"
        >
          {{ title }}
        </span>
        <span
          v-if="total > 0"
          class="diorama-progress"
          :class="{ 'diorama-progress--complete': caught >= total }"
          aria-hidden="true"
        >
          <span
            class="diorama-progress__fill"
            :style="{ width: `${toPercent(caught, total)}%` }"
          />
        </span>
      </span>
    </button>

    <!-- Hero / Fallback variant: non-interactive diorama with title + optional subtitle -->
    <template v-else>
      <div
        class="diorama-scene"
        aria-hidden="true"
      >
        <div class="diorama-scene__trees diorama-scene__trees--left">
          <PixelTree
            class="diorama-scene__tree-back"
            :width="46"
            :height="52"
          />
          <PixelTree
            class="diorama-scene__tree-front"
            :width="50"
            :height="56"
          />
        </div>

        <PixelPokemonCenter
          :width="112"
          :height="112"
        />

        <div class="diorama-scene__trees diorama-scene__trees--right">
          <PixelTree
            class="diorama-scene__tree-back"
            :width="46"
            :height="52"
          />
          <PixelTree
            class="diorama-scene__tree-front"
            :width="50"
            :height="56"
          />
        </div>
      </div>

      <div
        v-if="title"
        class="diorama-hero__caption"
      >
        <h2 class="diorama-hero__title">{{ title }}</h2>
        <p
          v-if="subtitle"
          class="diorama-hero__subtitle"
        >
          {{ subtitle }}
        </p>
      </div>
    </template>
  </header>
</template>

<script setup lang="ts">
import { toPercent } from '@/utils/helpers'
import PixelPokemonCenter from '@/components/atoms/PixelPokemonCenter.vue'
import PixelTree from '@/components/atoms/PixelTree.vue'

withDefaults(
  defineProps<{
    variant?: 'hero' | 'compact'
    title?: string
    subtitle?: string
    caught?: number
    total?: number
    interactive?: boolean
  }>(),
  {
    variant: 'compact',
    title: '',
    subtitle: '',
    caught: 0,
    total: 0,
    interactive: true
  }
)

const emit = defineEmits<{
  select: []
}>()
</script>

<style lang="scss" scoped>
.diorama-header {
  width: 100%;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.diorama-trigger {
  width: 100%;
  max-width: 360px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 0 $Space1;
  border-radius: $RadiusCard;
  color: $Ink;
  @include pressable;
  @include focus-ring;
}

.diorama-scene {
  display: flex;
  align-items: flex-end;
  justify-content: center;
  gap: $Space2;

  &__center {
    flex-shrink: 0;
  }

  &__trees {
    display: flex;
    flex-direction: column;
    align-items: center;

    &--left .diorama-scene__tree-front {
      margin-left: -6px;
    }

    &--right .diorama-scene__tree-front {
      margin-right: -6px;
    }
  }

  &__tree-back {
    opacity: 0.96;
  }

  &__tree-front {
    margin-top: -14px;
    position: relative;
    z-index: 1;
  }
}

.diorama-info {
  width: 100%;
  max-width: 220px;
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}

.diorama-caption {
  max-width: 100%;
  @include text-label;
  color: $Ink;
  font-variant-numeric: tabular-nums;
  text-shadow: var(--meadow-text-halo);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.diorama-progress {
  width: 100%;
  max-width: 140px;
  height: 4px;
  border-radius: $RadiusPill;
  background-color: $Surface2;
  overflow: hidden;

  &__fill {
    display: block;
    height: 100%;
    border-radius: inherit;
    background-color: $Accent;
    transition: width $DurBase $EaseOut;
  }

  // Shiny gold is earned: only a completed box turns gold
  &--complete &__fill {
    background-color: $Shiny;
  }
}

.diorama-hero {
  &__caption {
    margin-top: $Space1;
    text-align: center;
  }

  &__title {
    @include text-heading;
    color: $Ink;
    text-shadow: var(--meadow-text-halo);
  }

  &__subtitle {
    @include text-caption;
    font-weight: 600;
    color: $InkMuted;
    text-shadow: var(--meadow-text-halo);
  }
}

// Medium: shorter screens (phones with browser toolbars) get a smaller scene
@container dex (max-height: 640px) {
  .diorama-trigger .diorama-scene {
    gap: $Space1;

    &__center {
      width: 72px;
      height: 72px;
    }

    &__tree-back {
      width: 31px;
      height: 34px;
    }

    &__tree-front {
      width: 34px;
      height: 37px;
      margin-top: -10px;
    }
  }
}

// Short: landscape phones and tiny screens collapse to one row
@container dex (max-height: 480px) {
  .diorama-trigger {
    max-width: 420px;
    flex-direction: row;
    gap: $Space3;
    padding: 2px $Space2;
  }

  .diorama-trigger .diorama-scene {
    &__trees {
      display: none;
    }

    &__center {
      width: 40px;
      height: 40px;
    }
  }

  .diorama-info {
    max-width: none;
    flex: 1;
    align-items: flex-start;
  }

  .diorama-progress {
    max-width: none;
  }
}
</style>
