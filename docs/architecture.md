# Architecture Overview

`shiny-dex-tracker` is a mobile-first Vue 3 + TypeScript PWA for tracking Shiny Pokémon collections across the National Pokédex and Nintendo Switch game Pokédexes.

## High-Level Data & UI Flow

```mermaid
flowchart TD
  Gen["scripts/generate-pokemon-data.js (PokeAPI GraphQL, build time)"] --> JSON
  Gen --> Details["public/data/* (moves, evolutions, per-game details)"]
  Details -->|lazy fetch| Inspect["PokemonInspect (long-press 3D view)"]
  JSON["public/raw-pokemon-data.json"] -->|fetch on boot| PokeStore["usePokeApiDataStore (shallowRef + frozen)"]
  RefData["src/constants/referenceData.ts"] --> PokeStore
  RefData --> CaughtStore["useCaughtPokemonStore"]
  LS["localStorage"] <--> CaughtStore
  LS <--> DexFilters["src/utils/localStorageDB/dexFilters.ts"]
  LS <--> ThemeStore["useThemeStore"]

  PokeStore --> Filtered["useFilteredPokedex composable"]
  FilterStore["useFilterQueriesStore"] --> Filtered
  DexFilters --> FilterStore

  Filtered --> Views["NationalDexView / GameDexDetailView"]
  Views --> DexLayout["DexLayout (PC Box Pagination)"]
  DexLayout --> Card["PokemonCard (Meadow Tile)"]
  CaughtStore <--> Card
  CaughtStore --> Home["HomeView (shiny garden + game progress)"]
  Card -->|long-press| Inspect
```

## App Bootstrap (`src/main.ts`)

1. Imports `styles/tokens.scss` once. Icons are local (`atoms/AppIcon.vue`).
2. Installs Pinia (`createPinia()`).
3. Eagerly initializes `useThemeStore()` (an inline script in `index.html` already applied the saved `data-theme` and `theme-color` meta before first paint).
4. Starts `void pokeApiDataStore.initData()` asynchronously so the UI mounts immediately without waiting on JSON parsing.
5. Installs Vue Router and mounts `App.vue`.

## Root Layout & Routing

`src/App.vue` renders a fixed-viewport `100dvh` 2-row CSS grid with a floating dock:
- **Top (`auto`)**: `NavbarLayout.vue` — seamless floating meadow header with frosted pill controls (Back, title pill, in-place search toggle/input, `4×4` / `30`-Pokémon box toggle, and filter drawer trigger on dex routes). Clears search query whenever `route.fullPath` changes.
- **Middle (`1fr`)**: `<main class="main-content">` hosting `<RouterView>` inside `<keep-alive :include="['NationalDexView', 'GameDexDetailView']">`.
- **Bottom (floating)**: `FooterLayout.vue` — meadow-glass 4-tab pill dock, absolutely positioned over `main` (backdrop blur, sliding `$AccentSoft` droplet on the active tab, `env(safe-area-inset-bottom)` gap). `main` pads its bottom by `--dock-clearance` (set on `.app-layout`) so content never ends under it. Routes with `meta.fullBleed` (`/game-dex`) drop that padding: the view paints under the dock and pads its own bottom controls by `var(--dock-clearance, 0px)`.
- **Global Overlays**: `<BottomSheet>` (native `<dialog>` bottom sheet) driven by `useBottomDrawerStore` and lazily mapped via `drawerComponents` in `App.vue` (`advanced-filters`, `box-jump`) and `<ConfirmDialog />` (native `<dialog>`) driven by `useConfirmDialogStore`.

### Route Table (`src/router/index.ts`)

| Path | Name | View File | Cached (`keep-alive`) |
| :--- | :--- | :--- | :---: |
| `/` | `Home` | `src/views/_HomeView.vue` | No |
| `/national-dex` | `NationalDex` | `src/views/_NationalDexView.vue` | Yes (`NationalDexView`) |
| `/game-dex` | `GameDexList` | `src/views/_GameDexView.vue` | No |
| `/game-dex/:pokedexName` | `GameDexDetail` | `src/views/GameDexDetailView.vue` | Yes (`GameDexDetailView`) |
| `/settings` | `Settings` | `src/views/_SettingsView.vue` | No |

## Pinia Store Ownership (`src/stores/`)

| Store | File | Responsibility | Persistence |
| :--- | :--- | :--- | :--- |
| `usePokeApiDataStore` | `src/stores/pokeApiData.ts` | Fetches, normalizes, freezes, and indexes catalog by `pokedexName` (`shallowRef`) | None (loaded from `public/raw-pokemon-data.json`) |
| `useCaughtPokemonStore` | `src/stores/caughtPokemon.ts` | Tracks caught shiny Pokémon per `DexGroup` (game catches sync to National as `synced` entries) and computes per-dex progress | `localStorage` (`pokedex/caught-data-v2`) |
| `useFilterQueriesStore` | `src/stores/filterQueries.ts` | Active search query, sort option, selected origin regions, and selected types | Synced per dex via `src/utils/localStorageDB/dexFilters.ts` |
| `useBottomDrawerStore` | `src/stores/bottomDrawer.ts` | Controls global bottom drawer open state, height (`drawerSize`), and active component key | None |
| `useConfirmDialogStore` | `src/stores/confirmDialog.ts` | Promise-based global confirmation modal state (`ConfirmDialog.vue`) | None |
| `useThemeStore` | `src/stores/userPreferences/theme.ts` | Mode (`themeMode`: `dark` default or `light` → `<html data-theme>` and `<meta name="theme-color">` from `--surface-0`) and game colour (`gameAccent` → `<html data-game>`) | `localStorage` (`theme-mode`); game colour is not stored |
| `usePokemonInspectStore` | `src/stores/pokemonInspect.ts` | The Pokémon open in the long-press inspect view, with its dex group, dex name and the tile to refocus | None |
| `useLayoutStore` | `src/stores/userPreferences/layout.ts` | PC Box density (`default` 4×4 / 16 vs. `mini` 30-Pokémon box) | `localStorage` (`pokedex/grid-layout`) |
| `useDexBoxStore` | `src/stores/dexBox.ts` | Per-dex active PC Box index, and Quick Box Jump context | Session memory |
| `useUserPreferencesStore` | `src/stores/userPreferences/settings.ts` | Appearance options, Pokémon HOME tracking rules, visible games, and trainer profile | `localStorage` (`pokedex/user-preferences-v1`) |

## Component Hierarchy (Atomic Design)

- `src/components/atoms/` — `AppIcon.vue`, `BallMark.vue`, `BaseButton.vue`, `PixelPokemonCenter.vue`, `PixelSparkle.vue`, `PixelTree.vue`
- `src/components/molecules/cards/` — `PokemonCard.vue`
- `src/components/molecules/drawers/` — `DrawerHeader.vue` (grab handle, title, close button for every bottom drawer)
- `src/components/molecules/meadow/` — `PixelDioramaHeader.vue`, `BoxPager.vue`
- `src/components/molecules/settings/` — `SettingsSection.vue`, `SettingsRow.vue`, `SettingsToggle.vue`, `SettingsSegmentedControl.vue`, `TrainerProfileCard.vue`
- `src/components/organisms/layouts/` — `NavbarLayout.vue`, `FooterLayout.vue`, `DexLayout.vue`, `NoDataLayout.vue`
- `src/components/organisms/drawers/` — `BottomSheet.vue`, `AdvancedFilters.vue`, `BoxJumpDrawer.vue`
- `src/components/organisms/modals/` — `ConfirmDialog.vue`
- `src/components/organisms/games/` — `GameRooms.vue` (async in `_GameDexView.vue`; `useGameRoomScene`: a row of open corner-room dioramas, one per visible game (`src/utils/gameRoomDioramas.ts`): a back wall in the game's colour with its name painted on, a window onto a pixel backdrop of its world, set pieces along the walls and ink outlines; static meshes merged per material, rooms off screen not drawn, MSAA on the HD-2D pipeline. Its box legendaries from `GAME_CARD_VISUALS` roam the open front of the floor. Drag slides the row 1:1, release (or the prev/next arrows) springs to a room and selects it straight away (`src/utils/gameRoomRow.ts`). The row loops: each room stands in the slot nearest the scroll position, so past the last game comes the first, and the sun's shadow box follows the front room in whole shadow-map texels. Below it: a fixed-height progress card in the game's colour (`data-game-scope`; fixed so the stage never resizes between games), a Stats button and 44px jump pills. The scene is keyed on theme mode, sprite style and the visible games, and pauses while the stats view covers it), `GameCardDeck.vue` (the 2D trading-card deck; shown instead when WebGL is missing or its context is lost; progress from `src/composables/useGameProgress.ts`) and `GameDexStats.vue` (full-view shiny stats and Base/DLC Pokédex picker; `_GameDexView.vue` owns the `?game=` / `?view=stats` URL contract and the GSAP transition: the camera dives into the front room and the stats page springs out of the room's on-screen box, or the card flips on the deck; the navbar back button reverses it)
- `src/components/organisms/inspect/` — `PokemonInspect.vue` (long-press / `I` key overlay, loaded async by `App.vue`: framed trading card with Evolution, Moves and Pokédex tabs, a game chip row on the National Dex, foil edge when caught, 2D fallback without WebGL) and `InspectBallCover.vue` (a Poké Ball that glides shut over the page in about 0.4 s and holds still, with no bounce, wobble or glow; the overlay mounts the scene behind it and splits it open, in about 0.5 s, once the stage reports ready and the ball has held at least 0.65 s, or after 1.5 s; closing drops the card, shuts the ball, holds 0.3 s, unmounts the scene and opens it on the page) and `InspectStage.vue` (hosts `usePokemonInspectScene`: builds the whole scene at full size with the Pokémon Center behind the family and the camera resting at ground level, stands each sprite on its pedestal by the empty rows under its feet (`measureFootGap`, so HOME renders don't sink in), waits for the family sprites and the meadow tile, warms shaders with `compileAsync` and one frame, emits `ready`, then on `reveal()` starts rendering at the resting view with no camera move)
- `src/components/organisms/home/` — `HomeGarden.vue` (async in `_HomeView.vue`; `useShinyGardenScene`: a grounded circular vibrant pixel-grass meadow island with an earthy dirt cutaway rim, a compact 3D Pokémon Center on a warm pale stone central courtyard with stepping stones leading through a low open split-rail fence and front double-door ranch gate with Poké Ball finials, wildflower tufts, drifting fireflies/petals, and up to 6 enlarged shinies roaming the open lawn inside the fence; includes a compact frosted National Dex counter pill and tap-to-inspect; renders only while on screen and unpaused; frozen under reduced motion)
- `src/components/organisms/settings/` — `AppearanceSettings.vue`, `HomeRulesSettings.vue`, `DataStorageSettings.vue`, `AboutSettings.vue` (sections composed by `_SettingsView.vue`; Data & Storage actions live in `src/composables/useSettingsActions.ts` and report back via a `status` event to the view's banner)

### `DexLayout.vue` PC Box Mechanics
- Renders one active frameless PC Box at a time (`4×4` 16-item default or `6×5` 30-item mini across all viewports), synced per dex in `useDexBoxStore`.
- Supports horizontal touch drag and horizontal or edge-aware vertical wheel/trackpad scrolling (down → next, up → prev) with elastic edge rubber-banding (`src/utils/boxTransition.ts`) plus GSAP column-by-column horizontal exit and spring-bounce entrance transitions, a pinned `BoxPager.vue` (`‹ Box N / total ›`, center opens the jump drawer, arrows light up during a pull), `ArrowLeft`/`ArrowRight`/`ArrowUp`/`ArrowDown`/`PageUp`/`PageDown` keys, and animated `BoxJumpDrawer.vue` jumps while `PixelDioramaHeader.vue` stays pinned at the top.
- Fit to screen: `.meadow-box-stage` is a size container; the grid width is the smallest of stage width, max width, and the width at which a full box fills the stage height (`100cqh`), with rows always sized for a full box. Tiles never go below 40px, the only case where the stage scrolls (phone landscape).
- `.dex-layout` is the `dex` size container: `PixelDioramaHeader` shows the full scene when it is 640px+ tall, a smaller scene down to 480px, and one compact row (small Pokémon Center, range, caught bar) below that. The header caption is the box range plus caught count; the box number lives in the pager.
- Resets cleanly to Box 1 when active search/filter/sort queries or layout change and clamps safely on list shrinks.

## Styling & Theming

- `vite.config.ts` globally injects `@use "@/styles/variable.scss" as *;` into every SCSS block.
- Design tokens come from the Shiny Dex design system (https://claude.ai/artifact/HM6UkPiLHMSfHNp4hDwjEh) and live as CSS custom properties in `src/styles/tokens.scss`, generated from `design-system/tokens.json` by `npm run ds:tokens` (see `design-system/WORKFLOW.md`) and imported once from `main.ts`. `variable.scss` holds only SCSS aliases (`$Surface0`, `$Ink`, `$Accent`, …) and mixins, so it emits no CSS per component.
- Mode: `[data-theme="dark"]` (also `:root`, the fallback: Deep Night-Meadow Moss) and `[data-theme="light"]` (daytime meadow) set surfaces, ink, borders and semantic colours; every entry in `tokens.json` `color.themes` generates its own `[data-theme]` block, and the first one is the `:root` fallback. The accent is a fixed Poké Ball red (`data-game` swaps it on game screens).
