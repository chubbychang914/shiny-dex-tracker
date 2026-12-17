# AGENTS.md — Shiny Dex Tracker

Project guide for AI coding agents working in `shiny-dex-tracker`.
Keep this file concise and accurate; deeper references live in `docs/` and task-specific workflows live in `.agents/skills/`.

## Project Overview

Mobile-first Progressive Web App (PWA) for tracking Shiny Pokémon collections across the National Pokédex and Nintendo Switch game Pokédexes using Pokémon HOME-style game-group tracking.

- **Stack**: Vue 3.5 (`<script setup lang="ts">`), TypeScript 5.9, Vite 7, Pinia 3 (Setup Stores), Vue Router 4, GSAP (horizontal PC Box card transitions), three.js (only in lazy chunks: the long-press inspect view, Home's shiny garden and the Games rooms), Sass, `vite-plugin-pwa`, Vitest 4 + `@vue/test-utils` (`jsdom`).
- **Node**: `^20.19.0 || >=22.12.0` (`.nvmrc` pinned; ESM `"type": "module"`).
- **Path alias**: `@` -> `./src`.

## Common Commands

| Command | Purpose |
| :--- | :--- |
| `npm run dev` | Start Vite dev server (`http://localhost:5173`) |
| `npm run type-check` | Type-check with `vue-tsc --build` |
| `npm run test:unit -- --run` | Run Vitest suite once (non-watch) |
| `npm run lint` | Run ESLint with `--fix --cache` |
| `npm run format` / `npm run format:check` | Format / check `src/**/*.{js,ts,vue,json,css,scss}` |
| `npm run build` | Parallel `type-check` + production `vite build` |
| `npm run preview` | Preview production bundle locally |
| `npm run ds:tokens` / `npm run ds:check` | Regenerate token files from `design-system/tokens.json` + contrast check / verify they're current |
| `npm run sync:skills` | Mirror `.agents/skills/` -> `.claude/skills/` (also runs on `postinstall`) |
| `npm run gen:pokemon-data` | Rebuild the catalog + detail data from the PokeAPI GraphQL API (~10 requests) -> `public/raw-pokemon-data.json` + `public/data/` (**ask before running**) |

## Repository Map

- `src/main.ts` — App bootstrap, imports `styles/tokens.scss` once, eager `useThemeStore()`, non-blocking `pokeApiDataStore.initData()`.
- `src/App.vue` — Root `100dvh` grid (`NavbarLayout` / `RouterView` with `keep-alive`) with the liquid-glass `FooterLayout` dock floating over `main` (bottom padding clears it) + global native `<dialog>` `BottomSheet` registry.
- `src/router/index.ts` — Routes: `/` (`Home`), `/national-dex` (`NationalDex`), `/game-dex` (`GameDexList`), `/game-dex/:pokedexName` (`GameDexDetail`), `/settings` (`Settings`).
- `src/views/` — Top-level tab views use a leading `_` (`_HomeView.vue`, `_NationalDexView.vue`, `_GameDexView.vue`, `_SettingsView.vue`); detail view is `GameDexDetailView.vue`.
- `src/components/` — Atomic Design: `atoms/` (`AppIcon`, `BallMark`, `BaseButton`, `HdAtmosphere`, `PixelPokemonCenter`, `PixelSparkle`, `PixelTree`), `molecules/{cards,drawers,meadow,settings}/` (`DrawerHeader`, `PixelDioramaHeader`, `BoxPager`), `organisms/{layouts,drawers,modals,settings,games,inspect,home}/` (`BottomSheet`, `BoxJumpDrawer`). `organisms/games/GameRooms.vue` (async in `_GameDexView.vue`) is the `/game-dex` row of rooms: one open corner-room diorama per game with its box legendaries roaming inside, swiped (or prev/next arrows) from game to game, a fixed-height progress card and jump pills; `GameCardDeck.vue` (2D trading cards) is its fallback without WebGL. Tapping the front room reframes the live cubicle into a top header band while `organisms/games/GameDexStats.vue` springs up from the bottom as a scrollable sheet (`?view=stats`, full-view on the 2D fallback). `organisms/inspect/PokemonInspect.vue` (async in `App.vue`) is the long-press 3D inspect overlay with Evolution / Moves / Pokédex tabs; `InspectBallCover.vue` is the Poké Ball that snaps shut over the page while the scene loads and splits open on it (and again on close); `InspectStage.vue` hosts its scene. `warmInspect` in `inspectData.ts` starts the chunk, evolution data and sprites mid-hold. `organisms/home/HomeGarden.vue` (async in `_HomeView.vue`) is the shiny garden island.
- `src/stores/` — Pinia setup stores: `pokeApiData.ts`, `caughtPokemon.ts`, `dexBox.ts`, `filterQueries.ts`, `bottomDrawer.ts`, `confirmDialog.ts`, `pokemonInspect.ts` (the Pokémon open in inspect and its dex), `userPreferences/{theme,layout,settings}.ts`.
- `src/composables/` — `useFilteredPokedex.ts` (filter/search/sort pipeline, per-dex filter hydration), `useSettingsActions.ts` (Settings backup/import, cache clear, resets behind the confirm dialog), `useGameProgress.ts` (visible game groups with HOME-style shiny progress, shared by the Games tab and Home), `usePokemonInspectScene.ts` (inspect scene: Pokémon Center behind the family, a ground-level camera, family on pedestals with each sprite's feet measured onto the pedestal top so every sprite style stands on it, built and shader-warmed behind the Poké Ball cover, then shown at rest with no camera move, orbit, disposal), `useShinyGardenScene.ts` (Home island: pre-compiled shaders, merged island/fence & gate, budgeted texture-upload queue for roaming caught shinies, Poké Ball badge, pauses off-screen), `useGameRoomScene.ts` (Games rooms: the row, drag + spring snap that commits the game on release, roaming legendaries, wall signs, live header-band camera framing for the stats sheet; MSAA through the HD-2D pipeline's `samples`, rooms off screen aren't drawn).
- `src/constants/referenceData.ts` — `THEME_MODES` (+ `isThemeMode`), `REGIONS`, `TYPES`, `GAME_ICONS`, `ALL_POKEDEX_GROUPS`, `DEX_GROUPS`, `GAME_GROUP_LIST`, `GAME_CARD_VISUALS` (card subtitle + mascot legendaries), `GARDEN_MAX_ROAMERS`, and lookup helpers.
- `src/constants/typeIcons.ts` — `getTypeIconUrl` (eager-globbed type icons kept out of the entry bundle so only lazy chunks load them).
- `src/utils/helpers.ts` — `normalizePokemonEntry`, `formatLegacyPokemonName`, `getPokemonSpriteUrl`, `getEntryDexNumber` / `formatDexNumber` (4-digit dex numbers), `toPercent`, `prefersReducedMotion`, `isWebGLAvailable` (kept out of three.js chunks), `getRandomCaughtIds`, custom `debounce`.
- `src/utils/localStorageDB/dexFilters.ts` — Per-dex filter persistence (`pokedex/dex-filters`).
- `src/utils/pokemonCenterTexture.ts` — Procedural `NearestFilter` pixel-art canvas textures + toon gradient ramp for the 3D Pokémon Center and trees (palettes keyed by `ThemeMode`, night window emissive masks).
- `src/utils/hd2dScene.ts` — HD-2D look for the three.js scenes: post-processing pipeline (tilt-shift, bloom, warm grade + vignette), soft-shadow sun, shadow catcher.
- `src/utils/meadowScene.ts` — Shared three.js meadow pieces: live token colours (`readToken`), the DOM meadow tile as a cached texture, voxel trees, sprite textures and their measured foot gap (`measureFootGap` / `findFootGap`), roamers (`createRoamer` / `revealRoamer` / `stepRoamer`, shared by the garden and the Games rooms), and disposal helpers.
- `src/utils/spritePreload.ts` — Zero-`three.js` sprite image preloader and bounded LRU cache (`preloadSpriteImage` / `preloadSpriteImages`) with off-thread `img.decode()` and official artwork fallback; `purgeOpaqueSpriteCache` (run once from `main.ts`) drops opaque entries from the `pokemon-sprites` service worker cache.
- `src/utils/gameRoomRow.ts` — Pure maths for the Games rooms: room shape, the looping row along the camera's right axis (slots, `wrapIndex` / `nearestSlot`), flick snap (one room), spring step, visible range, roamer walk area (kept in front of every set piece).
- `src/utils/gameRoomDioramas.ts` — Games room builders: slab, back wall in the game's `game-*` colour with its name painted on, left wall with a window onto a pixel backdrop of the game's world (stars in Dark, clouds in Light), per-game set pieces, `mergeStaticMeshes` (one draw call per look-alike material), ink outlines (`buildOutlines`, fat lines in `meadow-outline`) and `steadyPixelTexture` (mipmapped pixel textures that don't sparkle in motion).
- `src/utils/inspectData.ts` — Lazy, cached loads of `public/data` (evolutions, moves, per-group details) and pure helpers (`getEvolutionStages`, `getLevelUpMoves`, `getDexEntries`, `getInspectGroups`).
- `src/utils/boxTransition.ts` — Rubber-band edge resistance, horizontal/edge-aware wheel delta, and 2D grid shape helpers for GSAP horizontal PC Box card switching.
- `src/styles/` — `tokens.scss` (CSS custom properties from the design system, imported once in `main.ts`), `variable.scss` (SCSS aliases + type/focus mixins only, auto-injected into all SCSS), `reset.scss`.
- `src/constants/icons.ts` — `APP_ICONS`, the outline icon set rendered by `atoms/AppIcon.vue`.
- `src/types/index.ts` — Shared domain types (`ThemeMode`, `DexGroup`, `PokemonEntry`, `CaughtByGroup`, `UserPreferences`, `AppBackupPayload`, `DrawerComponentName`, …).
- `scripts/` — `generate-pokemon-data.js` (GraphQL fetch → validate → write), `lib/` (`config.js` game/dex/form rules, `gql.js`, pure builders `buildCatalog.js` / `buildDetails.js`, tests in `lib/__tests__/`), and `sync-skills.js`.
- `public/` — `raw-pokemon-data.json` (catalog: 1,025 species + 57 regional forms) and `data/` (`moves.json`, `evolutions.json`, `details/<group>.json` with level-up moves + Pokédex entries per game; read by the inspect view through `src/utils/inspectData.ts`). All generated; schemas in [docs/data-and-storage.md](docs/data-and-storage.md).
- `design-system/` — Versioned copy of the Shiny Dex design system: `README.md` (brand book), `tokens.json` (**source of truth**), component guidelines + previews, `scripts/build-tokens.mjs`. Workflow in [design-system/WORKFLOW.md](design-system/WORKFLOW.md).
- `docs/` — Deeper references: [docs/architecture.md](docs/architecture.md) and [docs/data-and-storage.md](docs/data-and-storage.md).

## Core Architecture Invariants

1. **HOME-style group tracking**: Caught status is keyed by `DexGroup` (`national`, `lgpe`, `bdsp`, `swsh`, `pla`, `sv`, `plza`), **not** individual `pokedexName`. DLC dexes in the same group (e.g., `paldea`, `kitakami`, `blueberry` -> `sv`) share caught progress. A game catch marks National as `synced`, removed again when the last game holding it un-catches (see `docs/data-and-storage.md`).
2. **Frozen catalog in `shallowRef`**: `usePokeApiDataStore` freezes `PokemonEntry` objects and stores arrays in `shallowRef` (`pokeApiData`, `pokemonByDex`) to avoid Vue deep Proxy overhead across 1,000+ entries. Never mutate store entries/arrays in place (copy before sorting/reversing) and do not replace `shallowRef` with deep `ref`.
3. **Catalog schema**: The generator writes pre-normalized `PokemonEntry` records; regional forms are separate entries (own `id`, shared `speciesId` and dex numbers, `isRegionalVariant: true`). `normalizePokemonEntry` still accepts the legacy REST shape (`StructuredPokemonData`) — keep both working.
4. **Preserve `localStorage` migrations**: Do not break automatic migrations from `caught-pokemon-data` -> `pokedex/caught-data-v2` or `national-dex` -> `national` inside `pokedex/dex-filters`.
5. **Native UI overlays & inputs**: Global drawers use `BottomSheet.vue` (native `<dialog>`) in `App.vue`, confirmations use `ConfirmDialog.vue` (native `<dialog>`), navbar search uses a native `<input type="search">` in `NavbarLayout.vue`, and icons come from `AppIcon.vue` — keep the entry bundle free of heavy third-party UI component libraries.
6. **Design system & theming**: The source of truth is the Shiny Dex design system (https://claude.ai/artifact/HM6UkPiLHMSfHNp4hDwjEh; the local `design-system/` copy mirrors it; sync them as in `design-system/WORKFLOW.md`); `src/styles/tokens.scss` is **generated** from `design-system/tokens.json` (`npm run ds:tokens`) — never hand-edit it. Style: playful collectible in an HD-2D diorama (key light, tilt-shift lens, glow via the `hd-*` tokens and `HdAtmosphere` in `App.vue`) — Nunito, pill-shaped controls, trading-card panels (`card-frame` mixin; never on PC Box tiles), bouncy presses (`pressable`), catch burst, springy sheets. **Modes**: `data-theme` on `<html>`, `dark` (default + token fallback) and `light`; a mode needs `color.themes` + per-token values in `tokens.json`, the `ThemeMode` union + `THEME_MODES`, a meadow block in `reset.scss`, a `pokemonCenterTexture.ts` palette and the `surfaces` map in `index.html`. **Accent**: Poké Ball red app-wide; `useThemeStore().setGameAccent(group)` sets `data-game` on `<html>` (App.vue sets it for `/game-dex/:pokedexName`; the Games tab sets it for the selected game), which swaps the accent family for that game's `game-*` tokens; `data-game-scope="<group>"` colours a single element. `ball-trim` never changes (a Poké Ball is always red) and no game colour is gold. `useThemeStore` also keeps `<meta name="theme-color">` on the mode's `surface-0`. Style with the semantic SCSS aliases (`$Surface0/1/2`, `$Ink`, `$InkMuted`, `$Accent`, `$OnAccent`, `$AccentInk`, `$AccentSoft`, `$Border`, `$BorderStrong`, `$Shiny`, `$Danger`…, `$Space*`, `$Radius*` incl. `$RadiusCard`, `$Shadow*`, `$EaseOut/$EaseBounce/$EaseSpring`) and mixins (`text-*`, `focus-ring`, `pressable`, `card-frame`) — never raw hex in a component. Copy is sentence case; dex numbers are 4 digits.
7. **`keep-alive` views**: `App.vue` caches `['NationalDexView', 'GameDexDetailView']`. Keep matching `defineOptions({ name })` declarations and preserve the zero-height container guard in `DexLayout.vue`.
8. **Formatting**: Follow `.prettierrc` — no semicolons, single quotes, no trailing commas, `printWidth: 120`, `singleAttributePerLine: true` in Vue templates.

## Guardrails & Verification

1. **Mandatory automated + real browser verification**:
   - Before finishing code changes, run:
     ```bash
     npm run type-check
     npm run test:unit -- --run
     npm run lint
     ```
   - **Always run an actual browser test** for UI, routing, store, or persistence changes: start `npm run dev` (`http://localhost:5173`), open the app in a real browser at a mobile viewport (e.g., `390x844`), exercise the affected user flows (navigation, filters/drawers, caught toggle + reload persistence, theme/layout toggles), and confirm zero uncaught console or runtime errors. See `.agents/skills/testing-and-verification/SKILL.md`.
   - After touching `design-system/tokens.json`, also run `npm run ds:check`.
2. **Protect generated data**: Never hand-edit `public/raw-pokemon-data.json` or `public/data/`. Always ask the user before running `npm run gen:pokemon-data` (live PokeAPI GraphQL beta; it rewrites all generated files).
3. **Mobile-first & lean dependencies**: Preserve the mobile-first PWA layout (`100dvh`, `env(safe-area-inset-bottom)`, `4×4` 16-item / `6×5` 30-item single-box PC Box stage sized to fit both stage width and height (no scrolling) with GSAP horizontal card switching and a pinned `BoxPager`, bottom drawers) and avoid adding new npm packages when a small local helper (like `debounce` in `src/utils/helpers.ts`) suffices.
4. **Keep docs & skills in sync**: When changing architecture, storage schemas, or Pokédex lists, update `AGENTS.md`, `docs/`, and the relevant `.agents/skills/*/SKILL.md`. After editing any skill in `.agents/skills/`, run `npm run sync:skills` to refresh `.claude/skills/`.
5. **Version & Vite config stability**: Change `src/config/version.ts` or `vite.config.ts` (server or `VitePWA` settings) only when explicitly requested. The version's single source of truth is `version` in `package.json` (keep `package-lock.json` in step); Vite injects it as `__APP_VERSION__`. The `server` block in `vite.config.ts` is marked `// DELETE on production`: confirm with the user before touching it.
6. **Release check** (only when asked): run the three checks above plus `npm run format:check`, then `npm run build` and confirm `dist/` holds `sw.js`, `manifest.webmanifest` and `raw-pokemon-data.json`. Then `npm run preview` at `390x844`: the app boots, the service worker registers without console errors, and caught data survives a reload. Stop the preview afterwards.

## Project Skills (`.agents/skills/`)

Activate the relevant skill before performing these workflows:
- `code-trimming` — Removing redundant or unused code. Reshuffle only when the benefit is large.
- `add-game-dex` — Adding a new Pokémon game or DLC Pokédex.
- `pokemon-data-pipeline` — Modifying data generation, normalization, naming rules, variants, or sprite URLs.
- `vue-ui-conventions` — Building/refactoring views, Atomic Design components, drawers, SCSS, or `DexLayout`.
- `testing-and-verification` — Writing Vitest unit tests and running mandatory real-browser verification.
