# Architecture Overview

`shiny-dex-tracker` is a mobile-first Vue 3 + TypeScript PWA for tracking Shiny Pokémon collections across the National Pokédex and Nintendo Switch game Pokédexes.

## High-Level Data & UI Flow

```mermaid
flowchart TD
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
  CaughtStore --> Home["HomeView / TrackProgressCard"]
```

## App Bootstrap (`src/main.ts`)

1. Imports `styles/tokens.scss` once, then registers selective Element Plus components (`ElDrawer`, `ElInput`) with per-component CSS imports. Icons are local (`atoms/AppIcon.vue`).
2. Installs Pinia (`createPinia()`).
3. Eagerly initializes `useThemeStore()` (an inline script in `index.html` already applied the saved `data-theme`/`data-ball` before first paint).
4. Starts `void pokeApiDataStore.initData()` asynchronously so the UI mounts immediately without waiting on JSON parsing.
5. Installs Vue Router and mounts `App.vue`.

## Root Layout & Routing

`src/App.vue` renders a fixed-viewport `100dvh` 3-row CSS grid:
- **Top (`auto`)**: `NavbarLayout.vue` — seamless floating meadow header with frosted pill controls (Back, title pill, `4×4` / `30`-Pokémon box toggle, filter drawer trigger, and debounced `100ms` frosted search pill on dex routes). Clears search query whenever `route.fullPath` changes.
- **Middle (`1fr`)**: `<main class="main-content">` hosting `<RouterView>` inside `<keep-alive :include="['NationalDexView', 'GameDexDetailView']">`.
- **Bottom (`auto`)**: `FooterLayout.vue` — frosted translucent floating pill 4-tab dock with `env(safe-area-inset-bottom)` padding.
- **Global Overlays**: `<el-drawer direction="btt" :destroy-on-close="true">` driven by `useBottomDrawerStore` and lazily mapped via `drawerComponents` in `App.vue` (`advanced-filters`, `box-jump`), `<ConfirmDialog />` (native `<dialog>`) driven by `useConfirmDialogStore`, and lazy `<PokemonCenterInspect />` driven by `useDexBoxStore`.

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
| `useCaughtPokemonStore` | `src/stores/caughtPokemon.ts` | Tracks caught shiny Pokémon per `DexGroup` and computes per-dex progress | `localStorage` (`pokedex/caught-data-v2`) |
| `useFilterQueriesStore` | `src/stores/filterQueries.ts` | Active search query, sort option, selected origin regions, and selected types | Synced per dex via `src/utils/localStorageDB/dexFilters.ts` |
| `useBottomDrawerStore` | `src/stores/bottomDrawer.ts` | Controls global bottom drawer open state, height (`drawerSize`), and active component key | None |
| `useConfirmDialogStore` | `src/stores/confirmDialog.ts` | Promise-based global confirmation modal state (`ConfirmDialog.vue`) | None |
| `useThemeStore` | `src/stores/userPreferences/theme.ts` | Ball (`currentTheme` → `<html data-ball>`) and mode (`themeMode` system/light/dark → resolved `<html data-theme>`, live `prefers-color-scheme`) | `localStorage` (`theme`, `theme-mode`) |
| `useLayoutStore` | `src/stores/userPreferences/layout.ts` | PC Box density (`default` 4×4 / 16 vs. `mini` 30-Pokémon box) | `localStorage` (`pokedex/grid-layout`) |
| `useDexBoxStore` | `src/stores/dexBox.ts` | Per-dex active PC Box index, Quick Box Jump context, and 3D inspect target | Session memory |
| `useUserPreferencesStore` | `src/stores/userPreferences/settings.ts` | Appearance options, Pokémon HOME tracking rules, visible games, and trainer profile | `localStorage` (`pokedex/user-preferences-v1`) |

## Component Hierarchy (Atomic Design)

- `src/components/atoms/` — `AppIcon.vue`, `BallMark.vue`, `BaseButton.vue`, `PixelBallBadge.vue`, `PixelSparkle.vue`
- `src/components/molecules/cards/` — `PokemonCard.vue`, `TrackProgressCard.vue`
- `src/components/molecules/meadow/` — `PixelDioramaHeader.vue`, `PixelFenceNav.vue`
- `src/components/molecules/settings/` — `SettingsSection.vue`, `SettingsRow.vue`, `SettingsToggle.vue`, `SettingsSegmentedControl.vue`, `TrainerProfileCard.vue`, `AppearancePreviewCard.vue`
- `src/components/organisms/layouts/` — `NavbarLayout.vue`, `FooterLayout.vue`, `DexLayout.vue`, `NoDataLayout.vue`
- `src/components/organisms/drawers/` — `AdvancedFilters.vue`, `BoxJumpDrawer.vue`
- `src/components/organisms/modals/` — `ConfirmDialog.vue`
- `src/components/organisms/meadow/` — `PokemonCenterInspect.vue` (lazy-loaded 3D voxel Pokémon Center diorama driven by `src/composables/usePokemonCenterDiorama.ts` on press-and-hold)
- `src/components/organisms/games/` — `SwitchCaseStage.vue` (full-page three.js game-case carousel driven by `src/composables/useSwitchCaseCarousel.ts`, 3D CSS flip fallback when WebGL is unavailable) and `GameDexStats.vue` (full-view shiny stats and Base/DLC Pokédex picker revealed after spinning a case to its back)
- `src/components/organisms/settings/` — `AppearanceSettings.vue`, `HomeRulesSettings.vue`, `DataStorageSettings.vue`, `AboutSettings.vue` (sections composed by `_SettingsView.vue`; Data & Storage actions live in `src/composables/useSettingsActions.ts` and report back via a `status` event to the view's banner)

### `DexLayout.vue` PC Box Mechanics
- Paginates filtered Pokémon into PC Boxes of 16 (`4×4` default) or 30 (`5×6` mobile / `6×5` desktop mini), synced per dex in `useDexBoxStore`.
- Supports horizontal pointer swipe, prev/next pixel fence arrows, windowed pagination dots, ArrowLeft/ArrowRight keys, and `BoxJumpDrawer.vue`.
- Resets to Box 1 when active search/filter/sort queries change and clamps safely on box density switches.

## Styling & Theming

- `vite.config.ts` globally injects `@use "@/styles/variable.scss" as *;` into every SCSS block.
- Design tokens come from the Shiny Dex design system (https://claude.ai/artifact/HM6UkPiLHMSfHNp4hDwjEh) and live as CSS custom properties in `src/styles/tokens.scss`, generated from `design-system/tokens.json` by `npm run ds:tokens` (see `design-system/WORKFLOW.md`) and imported once from `main.ts`. `variable.scss` holds only SCSS aliases (`$Surface0`, `$Ink`, `$Accent`, …) and mixins, so it emits no CSS per component.
- Mode: `[data-theme="dark"]` (also `:root`) and `[data-theme="light"]` set surfaces, ink and semantic colours.
- Ball: `[data-ball="<id>"]` remaps `--accent`, `--accent-pressed`, `--on-accent`, `--accent-ink`, `--accent-soft`, `--ball-trim` to that ball's tokens. It works on any element, which is how `BallMark` previews other balls. To add a ball: add its six tokens to `design-system/tokens.json` and run `npm run ds:tokens`, then add its id to `BallTheme`, `BALL_THEMES` and the `index.html` pre-paint script.
