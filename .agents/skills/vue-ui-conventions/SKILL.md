---
name: vue-ui-conventions
description: >-
  Use this skill when creating or editing Vue views, Atomic Design components,
  global bottom drawers, SCSS styles, Element Plus components, or the DexLayout
  PC Box stage in shiny-dex-tracker.
---

# Vue UI conventions

AGENTS.md already carries the component map, the Element Plus registration rule, the keep-alive view names, the design-system/token rules and the Prettier settings. This skill holds what those leave out. Route, layout and store diagrams: `docs/architecture.md`.

## Components & views

- Buttons: use `BaseButton` (primary/secondary/danger) rather than hand-rolled button styles.
- Settings: one component per section in `organisms/settings/`; `_SettingsView.vue` only composes them and owns the status banner. Put a new setting in its matching section.
- Section comments inside `<script setup>` use the `// ******************************` divider.
- Icons: add new ones to `src/constants/icons.ts` in the same style (24px grid, 1.75 stroke, `currentColor`).
- An Element Plus component that is used but not registered in `src/main.ts` renders nothing, silently. Restyle registered ones with tokens via `:deep()`.

## Cached views

- Re-hydrate per-dex filters when a cached view shows again: `_NationalDexView.vue` calls `loadSavedFilterForDex('national')` in `onActivated`; `GameDexDetailView.vue` watches `pokedexName` with `{ immediate: true }`.
- Render `<NoDataLayout />` only once `pokeApiDataStore.isLoaded` is true, so the empty state never flashes while `initData()` is in flight.

## Adding a global bottom drawer

1. Add the key to `DrawerComponentName` in `src/types/index.ts`.
2. Create `src/components/organisms/drawers/<Name>.vue`, starting with `<DrawerHeader title="…" close-label="…" @close="bottomDrawerStore.closeDrawer()" />`.
3. Register it lazily with `defineAsyncComponent` in `drawerComponents` in `src/App.vue`.
4. Open/close via `useBottomDrawerStore().openDrawer('<key>', '<size>')` / `closeDrawer()`.

## SCSS

- `variable.scss` is auto-injected into every SCSS block by `vite.config.ts`; components use its aliases and mixins directly.
- Alias roles: `$Surface0` page → `$Surface1` cards and rows → `$Surface2` sheets, dialogs, inputs. `$Border` for dividers, `$BorderStrong` for control outlines. `$Shiny` only for shiny/completion. `$Danger*` always paired with a word. Tap targets at least `$SizeTap`.
- Dex numbers via `formatDexNumber`, completion via `toPercent`, type icons via `getTypeIconUrl`.

## Layout

- The `FooterLayout` dock floats over `main`, which pads its bottom by `--dock-clearance`. A route that paints its own full-page background (`/game-dex`) sets `meta.fullBleed: true` and pads its bottom controls by `var(--dock-clearance, 0px)` itself.
- `DexLayout.vue` fits a whole box on screen: the stage is a size container and grid width is capped by `100cqh`, rows always sized for a full box, with a 40px tile floor as the only scroll fallback. Size tiles from both width and height.
- `PixelDioramaHeader` stays pinned above the stage (opens `BoxJumpDrawer`) and scales with the `dex` container height; `BoxPager` stays pinned below it, outside any scroll area, hidden with one box.
- Box switching: horizontal drag and horizontal/edge-aware vertical wheel (down → next, up → prev) with `elastic.out` edge resistance, GSAP column-by-column horizontal exit → `back.out` entrance, and `ArrowLeft`/`ArrowRight`/`ArrowUp`/`ArrowDown`. Never lock input during a transition: `finishTransition()` lands the pending box so the next drag or step starts at once.
- HD-2D: `HdAtmosphere` (in `App.vue`, `z-index: -1` inside the isolated `.app-layout`) paints shafts, lens blur and vignette between the ground and the views. A route that paints its own full background covers it. Panels get the key light through `card-frame` (`$HdKeyLight`); layer it first if a panel sets its own `background-image`.
- `PokemonCard` toggles caught on tap or Enter/Space; it has a zero-CLS Poké Ball shimmer placeholder while sprites load.

Verify with the `testing-and-verification` skill.
