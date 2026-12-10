<template>
  <header class="diorama-header">
    <!-- Interactive Dex Box variant: Pokémon Center + 4 flanking trees + single-line meadow caption -->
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

      <span
        v-if="title"
        class="diorama-caption"
      >
        {{ title }}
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
import PixelPokemonCenter from '@/components/atoms/PixelPokemonCenter.vue'
import PixelTree from '@/components/atoms/PixelTree.vue'

withDefaults(
  defineProps<{
    variant?: 'hero' | 'compact'
    title?: string
    subtitle?: string
    interactive?: boolean
  }>(),
  {
    variant: 'compact',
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
  border-radius: $RadiusMd;
  @include pressable;
  @include focus-ring;
}

.diorama-scene {
  display: flex;
  align-items: flex-end;
  justify-content: center;
  gap: $Space2;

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

.diorama-caption {
  max-width: 100%;
  @include text-label;
  color: $Ink;
  text-shadow: var(--meadow-text-halo);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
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
</style>
