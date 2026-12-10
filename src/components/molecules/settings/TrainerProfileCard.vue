<template>
  <section class="trainer-card">
    <div class="trainer-card__top">
      <button
        type="button"
        class="trainer-card__avatar-btn"
        :aria-expanded="isAvatarPickerOpen"
        aria-label="Choose trainer avatar"
        @click="isAvatarPickerOpen = !isAvatarPickerOpen"
      >
        <img
          :src="activeAvatarIcon"
          :alt="userPreferencesStore.trainerAvatar"
        />
        <span class="trainer-card__avatar-edit">Edit</span>
      </button>

      <div class="trainer-card__identity">
        <label
          for="trainer-name-input"
          class="trainer-card__label"
        >
          Trainer name
        </label>
        <input
          id="trainer-name-input"
          v-model="trainerNameDraft"
          type="text"
          maxlength="20"
          placeholder="Trainer"
          class="trainer-card__input"
          @blur="commitTrainerName"
          @keydown.enter="commitTrainerName"
        />
      </div>
    </div>

    <div
      v-if="isAvatarPickerOpen"
      class="trainer-card__picker"
    >
      <span class="trainer-card__picker-label">Choose starter avatar</span>
      <div class="trainer-card__avatar-grid">
        <button
          v-for="avatar in avatarOptions"
          :key="avatar.id"
          type="button"
          class="trainer-card__avatar-option"
          :class="{ 'trainer-card__avatar-option--active': userPreferencesStore.trainerAvatar === avatar.id }"
          :aria-label="`Select ${avatar.label} avatar`"
          @click="handleSelectAvatar(avatar.id)"
        >
          <img
            :src="avatar.icon"
            :alt="avatar.label"
          />
        </button>
      </div>
    </div>

    <div class="trainer-card__stats">
      <div class="trainer-card__stat">
        <span class="trainer-card__stat-label">National</span>
        <span class="trainer-card__stat-value">
          {{ caughtPokemonStore.nationalCaughtCount }} / {{ nationalTotal }}
        </span>
      </div>
      <div class="trainer-card__stat">
        <span class="trainer-card__stat-label">Unique shinies</span>
        <span class="trainer-card__stat-value trainer-card__stat-value--shiny">
          {{ caughtPokemonStore.totalUniqueCaught }}
        </span>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import pikachuIcon from '@/assets/images/squareIcons/pikachu-icon.jpg'
import bulbasaurIcon from '@/assets/images/squareIcons/bulbasaur-icon.jpg'
import charmanderIcon from '@/assets/images/squareIcons/charmander-icon.jpg'
import squirtleIcon from '@/assets/images/squareIcons/squirtle-icon.jpg'
import { useUserPreferencesStore } from '@/stores/userPreferences/settings'
import { useCaughtPokemonStore } from '@/stores/caughtPokemon'
import { usePokeApiDataStore } from '@/stores/pokeApiData'
import type { TrainerAvatarId } from '@/types'

const userPreferencesStore = useUserPreferencesStore()
const caughtPokemonStore = useCaughtPokemonStore()
const pokeApiDataStore = usePokeApiDataStore()

// ******************************
// STATE
// ******************************
const isAvatarPickerOpen = ref(false)
const trainerNameDraft = ref(userPreferencesStore.trainerName)

const avatarOptions: { id: TrainerAvatarId; label: string; icon: string }[] = [
  { id: 'pikachu', label: 'Pikachu', icon: pikachuIcon },
  { id: 'bulbasaur', label: 'Bulbasaur', icon: bulbasaurIcon },
  { id: 'charmander', label: 'Charmander', icon: charmanderIcon },
  { id: 'squirtle', label: 'Squirtle', icon: squirtleIcon }
]

const avatarMap: Record<TrainerAvatarId, string> = {
  pikachu: pikachuIcon,
  bulbasaur: bulbasaurIcon,
  charmander: charmanderIcon,
  squirtle: squirtleIcon
}

const activeAvatarIcon = computed(() => avatarMap[userPreferencesStore.trainerAvatar] ?? pikachuIcon)

const nationalTotal = computed(() => {
  return pokeApiDataStore.pokeApiData.length || 1025
})

// ******************************
// METHODS
// ******************************
const commitTrainerName = () => {
  userPreferencesStore.setTrainerName(trainerNameDraft.value)
  trainerNameDraft.value = userPreferencesStore.trainerName
}

const handleSelectAvatar = (avatarId: TrainerAvatarId) => {
  userPreferencesStore.setTrainerAvatar(avatarId)
  isAvatarPickerOpen.value = false
}

// ******************************
// WATCHERS
// ******************************
watch(
  () => userPreferencesStore.trainerName,
  (nextName) => {
    trainerNameDraft.value = nextName
  }
)
</script>

<style lang="scss" scoped>
.trainer-card {
  background-color: $Surface1;
  border-radius: $RadiusLg;
  padding: $Space4;
  display: flex;
  flex-direction: column;
  gap: $Space4;

  &__top {
    display: flex;
    align-items: center;
    gap: $Space3;
  }

  &__avatar-btn {
    position: relative;
    width: 60px;
    height: 60px;
    border-radius: $RadiusPill;
    overflow: hidden;
    flex-shrink: 0;
    box-shadow: 0 0 0 $SizeSeam $Accent;
    background-color: $Surface0;
    @include focus-ring;

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  }

  &__avatar-edit {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    padding: 1px 0 3px;
    font: 600 10px/12px $FontSans;
    text-align: center;
    background-color: $Accent;
    color: $OnAccent;
  }

  &__identity {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: $Space1;
  }

  &__label {
    @include text-overline;
  }

  &__input {
    width: 100%;
    min-height: $SizeTap;
    padding: 0 $Space3;
    border-radius: $RadiusMd;
    border: 0;
    box-shadow: inset 0 0 0 1px $BorderStrong;
    background-color: $Surface2;
    color: $Ink;
    @include text-heading;
    @include focus-ring;
  }

  &__picker {
    padding-top: $Space3;
    border-top: 1px solid $Border;
    display: flex;
    flex-direction: column;
    gap: $Space2;
  }

  &__picker-label {
    @include text-caption;
    color: $InkMuted;
  }

  &__avatar-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: $Space2;
  }

  &__avatar-option {
    aspect-ratio: 1 / 1;
    border-radius: $RadiusMd;
    overflow: hidden;
    box-shadow: inset 0 0 0 1px $Border;
    opacity: 0.6;
    transition: opacity $DurFast $EaseOut;
    @include pressable;
    @include focus-ring;

    &--active {
      box-shadow: 0 0 0 2px $AccentInk;
      opacity: 1;
    }

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  }

  &__stats {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: $Space2;
  }

  &__stat {
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: $Space3;
    border-radius: $RadiusMd;
    background-color: $Surface2;
  }

  &__stat-label {
    @include text-caption;
    color: $InkMuted;
  }

  &__stat-value {
    @include text-heading;
    font-variant-numeric: tabular-nums;
    color: $Ink;

    &--shiny {
      color: $ShinyInk;
    }
  }
}
</style>
