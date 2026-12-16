<template>
  <div
    v-if="target"
    ref="rootRef"
    class="inspect"
    :class="{ 'is-backdrop': isBackdrop, 'is-revealed': isRevealed, 'is-closing': isClosing }"
    role="dialog"
    tabindex="-1"
    aria-modal="true"
    :aria-label="`${originEntry.displayName} details`"
    @keydown.esc.stop="requestClose"
    @keydown.tab="trapFocus"
  >
    <InspectBallCover
      :shut="isCoverShut"
      @shut="handleCoverShut"
      @opened="handleCoverOpened"
    />

    <InspectStage
      v-if="isBackdrop && useStage && familyIds"
      ref="stageRef"
      class="inspect__stage"
      :family-ids="familyIds"
      :origin-id="originEntry.id"
      :focus-id="focusId"
      :caught-ids="caughtIds"
      :sprite-style="spriteStyle"
      :is-shiny="showShinySprites"
      :mode="themeStore.themeMode"
      :rest-focus-y="REST_FOCUS_Y"
      @pick="focusId = $event"
      @ready="handleStageReady"
      @unsupported="isStageUnsupported = true"
    />

    <!-- Without WebGL: the sprite on the meadow, no 3D -->
    <div
      v-else-if="isBackdrop && !useStage"
      class="inspect__flat"
    >
      <img
        :src="getPokemonSpriteUrl(focusId, spriteStyle, showShinySprites)"
        :class="{ 'is-pixel': isPixelStyle }"
        alt=""
        decoding="async"
        crossorigin="anonymous"
      />
    </div>

    <button
      v-show="isBackdrop"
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
      v-if="isBackdrop"
      class="inspect-card"
      :class="{ 'is-holo': isFocusCaught }"
    >
      <header class="inspect-card__header">
        <div class="inspect-card__titles">
          <span class="inspect-card__number">#{{ focusDexNumber }}</span>
          <h2 class="inspect-card__name">{{ focusEntry.displayName }}</h2>
        </div>
        <div class="inspect-card__tags">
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
        </div>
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
                :src="getPokemonSpriteUrl(stage.id, spriteStyle, showShinySprites)"
                alt=""
                loading="lazy"
                decoding="async"
                crossorigin="anonymous"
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
import { GAME_GROUP_LIST } from '@/constants/referenceData'
import { getTypeIconUrl } from '@/constants/typeIcons'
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
import { preloadSpriteImages } from '@/utils/spritePreload'
import AppIcon from '@/components/atoms/AppIcon.vue'
import InspectBallCover from '@/components/organisms/inspect/InspectBallCover.vue'
import InspectStage from '@/components/organisms/inspect/InspectStage.vue'
import type { PokemonEntry } from '@/types'

type TabId = 'evolution' | 'moves' | 'pokedex'
type Phase = 'shutting' | 'loading' | 'opening' | 'open' | 'dropping' | 'closing' | 'leaving'

const TABS: readonly { id: TabId; label: string }[] = [
  { id: 'evolution', label: 'Evolution' },
  { id: 'moves', label: 'Moves' },
  { id: 'pokedex', label: 'Pokédex' }
]
/** The focused Pokémon rests in the middle of the space above the card */
const REST_FOCUS_Y = 0.33
const MIN_HOLD_MS = 250
const MAX_HOLD_MS = 1500
const CARD_LEAD_MS = 120
const CLOSE_HOLD_MS = 250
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
const phase = ref<Phase>('shutting')
const isStageUnsupported = ref(false)
const activeTab = ref<TabId>('evolution')
const stages = shallowRef<EvolutionStage[] | null>(null)
const focusId = ref(target?.entry.id ?? 0)
const selectedGroup = ref<GameGroup | null>(null)
const details = shallowRef<GroupDetails | null>(null)
const moves = shallowRef<MoveData | null>(null)
const detailState = ref<'loading' | 'ready' | 'error'>('loading')
let shutAt = 0
let isCloseQueued = false
let loadedGroup: GameGroup | null = null
let revealTimer: ReturnType<typeof setTimeout> | null = null
let maxHoldTimer: ReturnType<typeof setTimeout> | null = null
let closeTimer: ReturnType<typeof setTimeout> | null = null

// ******************************
// COMPUTED
// ******************************
const originEntry = computed<PokemonEntry>(() => target!.entry)
const spriteStyle = computed(() => userPreferencesStore.spriteStyle)
const showShinySprites = computed(() => userPreferencesStore.showShinySprites)
const isPixelStyle = computed(() => spriteStyle.value === 'default')
const useStage = computed(() => !isStageUnsupported.value)
const familyIds = computed(() => stages.value?.map((stage) => stage.id) ?? null)
const isCoverShut = computed(() => ['shutting', 'loading', 'closing'].includes(phase.value))
const isBackdrop = computed(() => phase.value !== 'shutting' && phase.value !== 'leaving')
const isRevealed = computed(() => phase.value === 'opening' || phase.value === 'open')
const isClosing = computed(() => ['dropping', 'closing', 'leaving'].includes(phase.value))

const focusEntry = computed(() => pokeApiStore.getPokemonById(focusId.value) ?? originEntry.value)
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
    name: pokeApiStore.getPokemonById(stage.id)?.displayName ?? `#${stage.id}`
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
    loadedGroup = null
    detailState.value = 'ready'
    return
  }
  detailState.value = 'loading'
  try {
    const [groupDetails, moveData] = await Promise.all([loadGroupDetails(group), loadMoves()])
    if (group !== selectedGroup.value) return
    details.value = groupDetails
    moves.value = moveData
    loadedGroup = group
    detailState.value = 'ready'
  } catch {
    if (group === selectedGroup.value) detailState.value = 'error'
  }
}

watch([activeTab, selectedGroup], ([tab, group]) => {
  if (group !== loadedGroup) {
    details.value = null
    loadedGroup = null
  }
  if (tab === 'evolution') return
  if (group === null) {
    detailState.value = 'ready'
    return
  }
  if (group !== loadedGroup || detailState.value === 'error') {
    void loadDetails(group)
  }
})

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
// TRANSITION
// ******************************
const clearHoldTimers = () => {
  if (revealTimer !== null) clearTimeout(revealTimer)
  if (maxHoldTimer !== null) clearTimeout(maxHoldTimer)
  if (closeTimer !== null) clearTimeout(closeTimer)
  revealTimer = null
  maxHoldTimer = null
  closeTimer = null
}

const revealScene = async () => {
  if (phase.value !== 'loading') return
  clearHoldTimers()
  stageRef.value?.reveal()
  phase.value = 'opening'
  await nextTick()
  closeBtnRef.value?.focus({ preventScroll: true })
}

const leave = () => {
  clearHoldTimers()
  phase.value = 'leaving'
}

const scheduleReveal = () => {
  if (phase.value !== 'loading' || revealTimer !== null) return
  const minHold = prefersReducedMotion() ? 0 : MIN_HOLD_MS
  revealTimer = setTimeout(() => void revealScene(), Math.max(0, minHold - (performance.now() - shutAt)))
}

const handleStageReady = () => {
  if (phase.value === 'loading') scheduleReveal()
  else stageRef.value?.reveal()
}

const handleCoverShut = () => {
  if (phase.value === 'closing') {
    closeTimer = setTimeout(leave, CLOSE_HOLD_MS)
    return
  }
  if (phase.value === 'shutting' && isCloseQueued) {
    leave()
    return
  }
  if (phase.value !== 'shutting') return
  phase.value = 'loading'
  shutAt = performance.now()
  maxHoldTimer = setTimeout(() => void revealScene(), MAX_HOLD_MS)
  if (!useStage.value) scheduleReveal()
}

const handleCoverOpened = () => {
  if (phase.value === 'opening') phase.value = 'open'
  else if (phase.value === 'leaving') inspectStore.close()
}

watch(useStage, (supported) => {
  if (!supported) scheduleReveal()
})

const requestClose = () => {
  if (prefersReducedMotion()) {
    inspectStore.close()
    return
  }
  if (phase.value === 'shutting') isCloseQueued = true
  else if (phase.value === 'loading') leave()
  else if (phase.value === 'opening' || phase.value === 'open') {
    phase.value = 'dropping'
    closeTimer = setTimeout(() => {
      closeTimer = null
      phase.value = 'closing'
    }, CARD_LEAD_MS)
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
  rootRef.value?.focus({ preventScroll: true })

  try {
    stages.value = getEvolutionStages(await loadEvolutions(), originEntry.value.id)
  } catch {
    stages.value = [{ id: originEntry.value.id, depth: 0, condition: null }]
  }
  preloadSpriteImages(familyIds.value ?? [], spriteStyle.value, showShinySprites.value)
})

onBeforeUnmount(clearHoldTimers)
</script>

<style lang="scss" scoped>
.inspect {
  position: fixed;
  inset: 0;
  z-index: 900;
  overflow: hidden;
  outline: none;

  &.is-backdrop {
    background-color: $Surface0;
  }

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
  transform: translateY(110%);
  transition: transform $DurBase $EaseOut;

  .is-revealed & {
    transform: none;
    transition: transform calc(#{$DurSheet} * 1.6) $EaseSpring calc(#{$DurSheet} * 0.8);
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
    flex-wrap: wrap;
    align-items: center;
    gap: $Space1 $Space2;
  }

  &__titles {
    flex: 1 0 auto;
    max-width: 100%;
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
  &__tags {
    display: flex;
    align-items: center;
    gap: $Space2;
  }

  &__types {
    display: flex;
    align-items: center;
    gap: $Space1;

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
</style>
