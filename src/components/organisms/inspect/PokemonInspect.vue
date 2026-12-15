<template>
  <div
    v-if="target"
    ref="rootRef"
    class="inspect"
    :class="{ 'is-closing': isClosing, 'is-flat': !useStage }"
    role="dialog"
    aria-modal="true"
    :aria-label="`${originEntry.displayName} details`"
    @keydown.esc.stop="requestClose"
    @keydown.tab="trapFocus"
  >
    <InspectStage
      v-if="useStage && familyIds"
      ref="stageRef"
      class="inspect__stage"
      :family-ids="familyIds"
      :origin-id="originEntry.id"
      :focus-id="focusId"
      :caught-ids="caughtIds"
      :sprite-style="spriteStyle"
      :mode="themeStore.themeMode"
      :origin-rect="target.originRect"
      :rest-focus-y="REST_FOCUS_Y"
      @pick="focusId = $event"
      @unsupported="isStageUnsupported = true"
    />

    <!-- Without WebGL: the sprite on the meadow, no 3D -->
    <div
      v-else-if="!useStage"
      class="inspect__flat"
    >
      <img
        :src="getPokemonSpriteUrl(focusId, spriteStyle)"
        :class="{ 'is-pixel': isPixelStyle }"
        alt=""
      />
    </div>

    <button
      ref="closeBtnRef"
      type="button"
      class="inspect__close"
      aria-label="Close"
      @click="requestClose"
    >
      <AppIcon
        name="close"
        :size="20"
      />
    </button>

    <section
      class="inspect-card"
      :class="{ 'is-holo': isFocusCaught }"
    >
      <header class="inspect-card__header">
        <div class="inspect-card__titles">
          <span class="inspect-card__number">#{{ focusDexNumber }}</span>
          <h2 class="inspect-card__name">{{ focusEntry.displayName }}</h2>
        </div>
        <div class="inspect-card__types">
          <img
            v-for="type in focusEntry.types"
            :key="type"
            :src="getTypeIconUrl(type)"
            :alt="type"
            :title="type"
          />
        </div>
        <span
          v-if="isFocusCaught"
          class="inspect-card__caught"
        >
          <AppIcon
            name="sparkle"
            :size="14"
          />
          Caught
        </span>
      </header>

      <div
        v-if="gameChoices.length > 1 && target.dexGroup === 'national'"
        class="inspect-card__games"
        role="radiogroup"
        aria-label="Game data"
      >
        <button
          v-for="group in gameChoices"
          :key="group"
          type="button"
          role="radio"
          class="game-chip"
          :class="{ 'is-active': group === selectedGroup }"
          :aria-checked="group === selectedGroup"
          :data-game-scope="group"
          @click="selectedGroup = group"
        >
          {{ GAME_SHORT_NAMES[group] }}
        </button>
      </div>

      <div
        class="inspect-tabs"
        role="tablist"
        aria-label="Details"
      >
        <button
          v-for="tab in TABS"
          :id="`inspect-tab-${tab.id}`"
          :key="tab.id"
          type="button"
          role="tab"
          class="inspect-tabs__tab"
          :class="{ 'is-active': activeTab === tab.id }"
          :aria-selected="activeTab === tab.id"
          :aria-controls="`inspect-panel-${tab.id}`"
          @click="activeTab = tab.id"
        >
          {{ tab.label }}
        </button>
      </div>

      <div
        :id="`inspect-panel-${activeTab}`"
        class="inspect-card__panel"
        role="tabpanel"
        :aria-labelledby="`inspect-tab-${activeTab}`"
      >
        <!-- EVOLUTION -->
        <ol
          v-if="activeTab === 'evolution'"
          class="evo-list"
        >
          <li
            v-for="stage in evolutionRows"
            :key="stage.id"
          >
            <button
              type="button"
              class="evo-list__row"
              :class="{ 'is-focused': stage.id === focusId }"
              :style="{ '--depth': stage.depth }"
              :aria-current="stage.id === focusId ? 'true' : undefined"
              @click="focusId = stage.id"
            >
              <img
                class="evo-list__sprite"
                :class="{ 'is-pixel': isPixelStyle }"
                :src="getPokemonSpriteUrl(stage.id, spriteStyle)"
                alt=""
                loading="lazy"
              />
              <span class="evo-list__text">
                <span class="evo-list__name">
                  {{ stage.name }}
                  <AppIcon
                    v-if="caughtIds.has(stage.id)"
                    class="evo-list__caught"
                    name="sparkle"
                    :size="12"
                  />
                </span>
                <span class="evo-list__condition">{{ stage.condition ?? 'Base form' }}</span>
              </span>
            </button>
          </li>
        </ol>

        <!-- MOVES -->
        <template v-else-if="activeTab === 'moves'">
          <p
            v-if="detailState === 'loading'"
            class="inspect-card__note"
          >
            Loading moves…
          </p>
          <p
            v-else-if="!levelUpMoves.length"
            class="inspect-card__note"
          >
            {{ noDataNote('level-up moves') }}
          </p>
          <ul
            v-else
            class="move-list"
          >
            <li
              v-for="(move, idx) in levelUpMoves"
              :key="`${move.level}-${move.name}-${idx}`"
              class="move-list__row"
            >
              <span class="move-list__level">{{ move.label }}</span>
              <span class="move-list__name">{{ move.name }}</span>
              <img
                class="move-list__type"
                :src="getTypeIconUrl(move.type)"
                :alt="move.type"
                :title="move.type"
              />
            </li>
          </ul>
        </template>

        <!-- POKÉDEX -->
        <template v-else>
          <p
            v-if="detailState === 'loading'"
            class="inspect-card__note"
          >
            Loading Pokédex entries…
          </p>
          <p
            v-else-if="!dexEntries.length"
            class="inspect-card__note"
          >
            {{ noDataNote('Pokédex entries') }}
          </p>
          <div
            v-else
            class="entry-list"
          >
            <figure
              v-for="entry in dexEntries"
              :key="entry.version"
              class="entry-list__item"
            >
              <figcaption class="entry-list__version">{{ entry.version }}</figcaption>
              <blockquote class="entry-list__text">{{ entry.text }}</blockquote>
            </figure>
          </div>
        </template>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { useRoute } from 'vue-router'
import { usePokemonInspectStore } from '@/stores/pokemonInspect'
import { usePokeApiDataStore } from '@/stores/pokeApiData'
import { useCaughtPokemonStore } from '@/stores/caughtPokemon'
import { useThemeStore } from '@/stores/userPreferences/theme'
import { useUserPreferencesStore } from '@/stores/userPreferences/settings'
import { GAME_GROUP_LIST, getTypeIconUrl } from '@/constants/referenceData'
import {
  getDexEntries,
  getEvolutionStages,
  getInspectGroups,
  getLevelUpMoves,
  loadEvolutions,
  loadGroupDetails,
  loadMoves,
  type EvolutionStage,
  type GameGroup,
  type GroupDetails,
  type MoveData
} from '@/utils/inspectData'
import { formatDexNumber, getPokemonSpriteUrl, prefersReducedMotion } from '@/utils/helpers'
import AppIcon from '@/components/atoms/AppIcon.vue'
import InspectStage from '@/components/organisms/inspect/InspectStage.vue'
import type { PokemonEntry } from '@/types'

type TabId = 'evolution' | 'moves' | 'pokedex'

const TABS: readonly { id: TabId; label: string }[] = [
  { id: 'evolution', label: 'Evolution' },
  { id: 'moves', label: 'Moves' },
  { id: 'pokedex', label: 'Pokédex' }
]
/** The focused Pokémon rests in the middle of the space above the card */
const REST_FOCUS_Y = 0.25
const CARD_OUT_MS = 220
const GAME_SHORT_NAMES = Object.fromEntries(GAME_GROUP_LIST.map((game) => [game.group, game.shortName])) as Record<
  GameGroup,
  string
>

const inspectStore = usePokemonInspectStore()
const pokeApiStore = usePokeApiDataStore()
const caughtStore = useCaughtPokemonStore()
const themeStore = useThemeStore()
const userPreferencesStore = useUserPreferencesStore()
const route = useRoute()

// ******************************
// STATE
// ******************************
// Captured once: the overlay keeps showing this Pokémon while it animates closed
const target = inspectStore.target
const rootRef = ref<HTMLElement | null>(null)
const closeBtnRef = ref<HTMLButtonElement | null>(null)
const stageRef = ref<InstanceType<typeof InspectStage> | null>(null)
const isClosing = ref(false)
const isStageUnsupported = ref(false)
const activeTab = ref<TabId>('evolution')
const stages = shallowRef<EvolutionStage[] | null>(null)
const focusId = ref(target?.entry.id ?? 0)
const selectedGroup = ref<GameGroup | null>(null)
const details = shallowRef<GroupDetails | null>(null)
const moves = shallowRef<MoveData | null>(null)
const detailState = ref<'loading' | 'ready' | 'error'>('loading')
let closeTimer: ReturnType<typeof setTimeout> | null = null

// ******************************
// COMPUTED
// ******************************
const originEntry = computed<PokemonEntry>(() => target!.entry)
const spriteStyle = computed(() => userPreferencesStore.spriteStyle)
const isPixelStyle = computed(() => spriteStyle.value === 'default' || spriteStyle.value === 'showdown')
const useStage = computed(() => !isStageUnsupported.value)
const familyIds = computed(() => stages.value?.map((stage) => stage.id) ?? null)

const entriesById = computed(() => new Map(pokeApiStore.pokeApiData.map((entry) => [entry.id, entry])))
const focusEntry = computed(() => entriesById.value.get(focusId.value) ?? originEntry.value)
const focusDexNumber = computed(() => formatDexNumber(focusEntry.value, target?.pokedexName ?? 'national'))

const caughtIds = computed<ReadonlySet<number>>(() => {
  const group = target?.dexGroup ?? 'national'
  return new Set((familyIds.value ?? [originEntry.value.id]).filter((id) => caughtStore.isCaught(group, id)))
})
const isFocusCaught = computed(() => caughtIds.value.has(focusId.value))

// A game's Pokédex shows that game's data; the National Dex lets you pick among the games it appears in
const gameChoices = computed<GameGroup[]>(() => getInspectGroups(originEntry.value))

const evolutionRows = computed(() =>
  (stages.value ?? [{ id: originEntry.value.id, depth: 0, condition: null }]).map((stage) => ({
    ...stage,
    name: entriesById.value.get(stage.id)?.displayName ?? `#${stage.id}`
  }))
)

const levelUpMoves = computed(() =>
  details.value && moves.value ? getLevelUpMoves(details.value, moves.value, focusId.value) : []
)
const dexEntries = computed(() => (details.value ? getDexEntries(details.value, focusId.value) : []))

const noDataNote = (what: string) => {
  if (detailState.value === 'error') return `Couldn't load ${what}. Check your connection and try again.`
  if (!selectedGroup.value) return `${focusEntry.value.displayName} isn't in any Switch game Pokédex.`
  const game = GAME_GROUP_LIST.find((g) => g.group === selectedGroup.value)?.displayName ?? 'this game'
  return `No ${what} for ${focusEntry.value.displayName} in ${game}.`
}

// ******************************
// DATA
// ******************************
const loadDetails = async (group: GameGroup | null) => {
  if (!group) {
    details.value = null
    detailState.value = 'ready'
    return
  }
  detailState.value = 'loading'
  try {
    const [groupDetails, moveData] = await Promise.all([loadGroupDetails(group), loadMoves()])
    if (group !== selectedGroup.value) return
    details.value = groupDetails
    moves.value = moveData
    detailState.value = 'ready'
  } catch {
    if (group === selectedGroup.value) detailState.value = 'error'
  }
}

watch(selectedGroup, loadDetails)

// Tab and Shift+Tab stay inside the dialog (README: Focus and accessibility)
const trapFocus = (event: KeyboardEvent) => {
  const focusables = [...(rootRef.value?.querySelectorAll<HTMLElement>('button:not([disabled])') ?? [])]
  const first = focusables[0]
  const last = focusables[focusables.length - 1]
  if (!first || !last) return
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault()
    last.focus()
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault()
    first.focus()
  }
}

// ******************************
// CLOSE
// ******************************
const requestClose = () => {
  if (isClosing.value) return
  isClosing.value = true
  const finish = () => inspectStore.close()
  const stage = stageRef.value
  if (stage && !prefersReducedMotion()) {
    stage.tiltOutAndClose(finish)
  } else if (prefersReducedMotion()) {
    finish()
  } else {
    closeTimer = setTimeout(finish, CARD_OUT_MS)
  }
}

// Leaving the page (a tab in the dock, Back) closes inspect at once
watch(
  () => route.fullPath,
  () => inspectStore.close()
)

onMounted(async () => {
  if (!target) return
  const group = target.dexGroup
  selectedGroup.value = group === 'national' ? (gameChoices.value[0] ?? null) : group
  if (selectedGroup.value === null) void loadDetails(null)
  await nextTick()
  closeBtnRef.value?.focus({ preventScroll: true })

  try {
    stages.value = getEvolutionStages(await loadEvolutions(), originEntry.value.id)
  } catch {
    stages.value = [{ id: originEntry.value.id, depth: 0, condition: null }]
  }
})

onBeforeUnmount(() => {
  if (closeTimer !== null) clearTimeout(closeTimer)
})
</script>

<style lang="scss" scoped>
@keyframes inspect-fade-in {
  from {
    opacity: 0;
  }
}

@keyframes inspect-card-in {
  from {
    transform: translateY(105%);
  }
}

.inspect {
  position: fixed;
  inset: 0;
  z-index: 900;
  background-color: $Surface0;
  animation: inspect-fade-in 200ms $EaseOut both;
  overflow: hidden;

  &__stage {
    position: absolute;
    inset: 0;
  }

  &__flat {
    position: absolute;
    inset: 0 0 auto;
    height: 50%;
    display: grid;
    place-items: center;
    @include meadow-ground;

    img {
      width: min(52vw, 220px);
      aspect-ratio: 1;
      object-fit: contain;
      filter: drop-shadow(0 6px 8px $MeadowShadow);

      &.is-pixel {
        @include pixel-art;
      }
    }
  }

  &__close {
    position: absolute;
    top: calc(#{$Space3} + env(safe-area-inset-top));
    right: $Space3;
    z-index: 2;
    width: $SizeTap;
    height: $SizeTap;
    display: grid;
    place-items: center;
    border-radius: $RadiusPill;
    color: $Ink;
    @include meadow-card;
    @include pressable;
    @include focus-ring;
  }

  &.is-closing {
    pointer-events: none;
  }
}

// The trading card under the scene: framed, with a foil edge when the Pokémon is caught
.inspect-card {
  position: absolute;
  left: $Space3;
  right: $Space3;
  bottom: calc(#{$Space3} + env(safe-area-inset-bottom));
  z-index: 1;
  height: 50%;
  display: flex;
  flex-direction: column;
  gap: $Space3;
  padding: $Space4 $Space4 0;
  @include card-frame;
  animation: inspect-card-in $DurSheet $EaseSpring 260ms both;
  transition: transform $DurBase $EaseOut;

  .is-closing & {
    transform: translateY(110%);
  }

  .is-flat & {
    animation-delay: 0ms;
  }

  &.is-holo {
    border-color: transparent;
    background:
      linear-gradient($Surface1, $Surface1) padding-box,
      linear-gradient(125deg, $Shiny 0%, var(--game-plza) 25%, var(--game-pla) 50%, var(--game-bdsp) 75%, $Shiny 100%)
        border-box;
  }

  &__header {
    display: flex;
    align-items: center;
    gap: $Space2;
  }

  &__titles {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }

  &__number {
    @include text-caption;
    color: $InkMuted;
    font-variant-numeric: tabular-nums;
  }

  &__name {
    @include text-title;
    color: $Ink;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  // Type labels are 5:1 badges
  &__types {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 2px;

    img {
      height: 18px;
      width: auto;
    }
  }

  &__caught {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    padding: 2px $Space2;
    border-radius: $RadiusPill;
    background-color: $Shiny;
    color: $OnShiny;
    @include text-caption;
    font-weight: 700;
  }

  &__games {
    display: flex;
    gap: $Space2;
    overflow-x: auto;
    scrollbar-width: none;
  }

  &__panel {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    padding-bottom: $Space4;
    overscroll-behavior: contain;
  }

  &__note {
    padding: $Space4 0;
    @include text-body;
    color: $InkMuted;
    text-align: center;
  }
}

.game-chip {
  flex-shrink: 0;
  min-height: 36px;
  padding: 0 $Space3;
  border-radius: $RadiusPill;
  border: 1px solid $Border;
  background-color: $Surface2;
  color: $Ink;
  @include text-label;
  @include pressable;
  @include focus-ring;

  &.is-active {
    background-color: $Accent;
    border-color: $Accent;
    color: $OnAccent;
  }
}

.inspect-tabs {
  display: flex;
  gap: $Space1;
  padding: $Space1;
  border-radius: $RadiusPill;
  background-color: $Surface2;

  &__tab {
    flex: 1;
    min-height: 36px;
    border-radius: $RadiusPill;
    color: $InkMuted;
    @include text-label;
    @include pressable;
    @include focus-ring;

    &.is-active {
      background-color: $Surface1;
      color: $Ink;
      box-shadow: $ShadowRaised;
    }
  }
}

.evo-list {
  display: flex;
  flex-direction: column;
  gap: $Space1;

  &__row {
    width: 100%;
    min-height: $SizeTap;
    display: flex;
    align-items: center;
    gap: $Space3;
    padding: $Space1 $Space2;
    padding-left: calc(#{$Space2} + var(--depth) * #{$Space4});
    border-radius: $RadiusCard;
    text-align: left;
    color: $Ink;
    @include pressable;
    @include focus-ring;

    &.is-focused {
      background-color: $AccentSoft;
    }
  }

  &__sprite {
    width: 48px;
    height: 48px;
    object-fit: contain;

    &.is-pixel {
      @include pixel-art;
    }
  }

  &__text {
    min-width: 0;
    display: flex;
    flex-direction: column;
  }

  &__name {
    display: inline-flex;
    align-items: center;
    gap: $Space1;
    @include text-label;
  }

  &__caught {
    color: $ShinyInk;
  }

  &__condition {
    @include text-caption;
    color: $InkMuted;
  }
}

.move-list {
  display: flex;
  flex-direction: column;

  &__row {
    display: flex;
    align-items: center;
    gap: $Space3;
    min-height: 40px;
    border-bottom: 1px solid $Border;

    &:last-child {
      border-bottom: none;
    }
  }

  &__level {
    width: 56px;
    flex-shrink: 0;
    @include text-caption;
    color: $AccentInk;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }

  &__name {
    flex: 1;
    min-width: 0;
    @include text-body;
    color: $Ink;
  }

  &__type {
    height: 16px;
    width: auto;
  }
}

.entry-list {
  display: flex;
  flex-direction: column;
  gap: $Space3;

  &__item {
    margin: 0;
  }

  &__version {
    @include text-caption;
    color: $AccentInk;
    font-weight: 700;
  }

  &__text {
    margin: 2px 0 0;
    @include text-body;
    color: $Ink;
  }
}

@media (prefers-reduced-motion: reduce) {
  .inspect,
  .inspect-card {
    animation: none;
  }
}
</style>
