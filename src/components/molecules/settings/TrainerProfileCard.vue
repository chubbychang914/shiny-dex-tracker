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
          Trainer Name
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
      <span class="trainer-card__picker-label">Choose Starter Avatar</span>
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
        <span class="trainer-card__stat-label">Unique ★</span>
        <span class="trainer-card__stat-value trainer-card__stat-value--shiny">
          {{ caughtPokemonStore.totalUniqueCaught }} Caught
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
  background-color: $PokemonCardBg;
  border: 1px solid $PokemonCardBorder;
  border-radius: 16px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  transition:
    background-color 0.3s ease,
    border-color 0.3s ease;

  &__top {
    display: flex;
    align-items: center;
    gap: 14px;
  }

  &__avatar-btn {
    position: relative;
    width: 60px;
    height: 60px;
    border-radius: 14px;
    overflow: hidden;
    flex-shrink: 0;
    border: 2px solid $NavbarBg;
    background-color: $BgPrimary;
    transition: border-color 0.3s ease;

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  }

  &__avatar-edit {
    position: absolute;
    right: 0;
    bottom: 0;
    padding: 1px 5px;
    font-size: 0.65rem;
    font-weight: 600;
    background-color: rgba(0, 0, 0, 0.78);
    color: #ffffff;
    border-top-left-radius: 6px;
  }

  &__identity {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  &__label {
    font-size: 0.7rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: $TextMuted;
  }

  &__input {
    width: 100%;
    padding: 6px 10px;
    border-radius: 10px;
    border: 1px solid rgba(255, 255, 255, 0.12);
    background-color: rgba(0, 0, 0, 0.28);
    color: $TextPrimary;
    font-size: 0.95rem;
    font-weight: 600;

    &:focus {
      outline: none;
      border-color: $NavbarBg;
    }
  }

  &__picker {
    padding-top: 12px;
    border-top: 1px solid $SettingsDivider;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  &__picker-label {
    font-size: 0.75rem;
    color: $TextMuted;
  }

  &__avatar-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 10px;
  }

  &__avatar-option {
    aspect-ratio: 1 / 1;
    border-radius: 12px;
    overflow: hidden;
    border: 2px solid rgba(255, 255, 255, 0.12);
    opacity: 0.65;
    transition:
      opacity 0.15s ease,
      border-color 0.2s ease,
      transform 0.1s ease;

    &:active {
      transform: scale(0.95);
    }

    &--active {
      border-color: $NavbarBg;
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
    gap: 10px;
  }

  &__stat {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 9px 12px;
    border-radius: 12px;
    background-color: rgba(0, 0, 0, 0.28);
    border: 1px solid rgba(255, 255, 255, 0.06);
  }

  &__stat-label {
    font-size: 0.78rem;
    color: $TextMuted;
  }

  &__stat-value {
    font-size: 0.82rem;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    color: $TextPrimary;

    &--shiny {
      color: $ShinyGold;
    }
  }
}
</style>
