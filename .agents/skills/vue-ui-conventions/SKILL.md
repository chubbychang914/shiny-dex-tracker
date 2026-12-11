---
name: vue-ui-conventions
description: >-
  Use this skill when creating or editing Vue views, Atomic Design components,
  global bottom drawers, themes, SCSS styles, Element Plus components/icons,
  or DexLayout infinite-scroll grids in shiny-dex-tracker.
---

# Vue UI, Layout, Theme & Component Conventions

Reference `docs/architecture.md` for route, layout, and store diagrams.

## Component Placement (Atomic Design)
- `src/components/atoms/` — Reusable low-level UI primitives (`AppIcon.vue`, `BallMark.vue`, `BaseButton.vue`, `PixelPokemonCenter.vue`, `PixelSparkle.vue`, `PixelTree.vue`). Use `BaseButton` for standard primary/secondary/danger buttons instead of hand-rolled button styles.
- `src/components/molecules/cards/` — Composite cards/tiles (`PokemonCard.vue`).
- `src/components/molecules/drawers/` — `DrawerHeader.vue`: the grab handle + title + close button every bottom drawer starts with.
- `src/components/molecules/meadow/` — Pixel-art meadow scenery (`PixelDioramaHeader.vue`, `BoxPager.vue`).
- `src/components/molecules/settings/` — Settings building blocks (`SettingsSection`, `SettingsRow`, `SettingsToggle`, `SettingsSegmentedControl`, `TrainerProfileCard`).
- `src/components/organisms/layouts/` — Page/section layouts (`NavbarLayout.vue`, `FooterLayout.vue`, `DexLayout.vue`, `NoDataLayout.vue`).
- `src/components/organisms/drawers/` — Content rendered inside the global bottom drawer (`AdvancedFilters.vue`, `BoxJumpDrawer.vue`).
- `src/components/organisms/modals/` — Global modals (`ConfirmDialog.vue`, driven by `useConfirmDialogStore`).
- `src/components/organisms/settings/` — One component per Settings section; `_SettingsView.vue` only composes them and owns the status banner. Put new settings in the matching section, not the view.
- `src/views/` — Route-level views:
  - Top-level bottom-tab routes use a leading underscore: `_HomeView.vue`, `_NationalDexView.vue`, `_GameDexView.vue`, `_SettingsView.vue`.
  - Nested detail routes omit the underscore: `GameDexDetailView.vue`.

## Vue SFC & Code Style
- Always use `<script setup lang="ts">` and `<style lang="scss" scoped>`.
- Follow `.prettierrc`: no semicolons, single quotes, no trailing commas, `printWidth: 120`, `singleAttributePerLine: true`.
- Section comments inside `<script setup>` follow the repo convention (`// ******************************`).
- Prefer small local utilities over adding third-party packages (e.g., use `debounce` from `@/utils/helpers`).

## Selective Element Plus Registration (`src/main.ts`)
Element Plus is **manually tree-shaken** in `src/main.ts`:
- Registered components: `ElDrawer`, `ElInput` (each with its explicit `element-plus/es/components/<name>/style/css` import).
- No Element Plus icons: use `<AppIcon name="…" />` (`src/components/atoms/AppIcon.vue`, icon markup in `src/constants/icons.ts`: 24px grid, 1.75 stroke, `currentColor`). Add new icons there in the same style.

If you use a new Element Plus component in any template, you **must** import its component/CSS and register it in `src/main.ts`, or it will silently fail to render. Restyle it with tokens via `:deep()`.

## Routing & `keep-alive` Views
- `App.vue` wraps `<RouterView>` in `<keep-alive :include="['NationalDexView', 'GameDexDetailView']">`.
- Cached views must declare matching `defineOptions({ name: '...' })`.
- Re-hydrate per-dex filters on activation/param change:
  - Static cached view (`_NationalDexView.vue`): call `loadSavedFilterForDex('national')` inside `onActivated`.
  - Dynamic cached view (`GameDexDetailView.vue`): watch `pokedexName` with `{ immediate: true }` and call `loadSavedFilterForDex(newVal)`.
- Wait for `pokeApiDataStore.isLoaded` before rendering `<NoDataLayout />` so users don't see an empty state while `initData()` is still in flight.

## Adding a New Global Bottom Drawer
1. Add the drawer key to `export type DrawerComponentName` in `src/types/index.ts`.
2. Create the drawer component in `src/components/organisms/drawers/<Name>.vue`, starting it with `<DrawerHeader title="…" close-label="…" @close="bottomDrawerStore.closeDrawer()" />`.
3. Register it lazily with `defineAsyncComponent` in `drawerComponents` inside `src/App.vue`.
4. Open/close it via `useBottomDrawerStore().openDrawer('<key>', '<size>')` and `closeDrawer()`.
   - Note: `<el-drawer>` uses `:destroy-on-close="true"`, `z-index: 10000`, and safe-area bottom padding (`env(safe-area-inset-bottom)`).

## Theming & Global SCSS
- `vite.config.ts` auto-injects `@use "@/styles/variable.scss" as *;` into every SCSS block—do **not** manually re-import `variable.scss`.
- The Shiny Dex design system (https://claude.ai/artifact/HM6UkPiLHMSfHNp4hDwjEh) is the source of truth: read its README before building UI. Its versioned copy is `design-system/` (brand book `README.md`, component guidelines). `src/styles/tokens.scss` is generated from `design-system/tokens.json`: change tokens there and run `npm run ds:tokens` (it also checks contrast), never edit `tokens.scss` by hand.
- Appearance = **mode only**. `useThemeStore` sets `<html data-theme>` from `themeMode` (persisted to `theme-mode`; dark is currently the only mode and the default) and syncs `<meta name="theme-color">`. `AppearanceSettings.vue` shows the Mode row only when `THEME_MODES` has 2+ entries. The accent is always Poké Ball red; there are no ball themes.
- Use the semantic SCSS aliases: surfaces `$Surface0` (page) → `$Surface1` (cards, rows) → `$Surface2` (sheets, dialogs, inputs); text `$Ink`/`$InkMuted`; accent fills `$Accent` + `$OnAccent`, accent text `$AccentInk`, tints `$AccentSoft`; `$Border` (dividers) vs `$BorderStrong` (control outlines); `$Shiny` only for shiny/completion; `$Danger*` always with a word. Spacing `$Space1–7`, radii `$RadiusSm/Md/Lg/Sheet/Pill`, `$SizeTap` minimum targets.
- Use the type mixins (`@include text-title`, `text-heading`, `text-body`, `text-label`, `text-caption`, `text-dex-number`, `text-overline`) plus `focus-ring` and `pressable`. No raw hex in components.
- `BallMark` (atom) draws the Poké Ball from tokens. Copy is sentence case; dex numbers are zero-padded to 4 digits.

## Mobile-First Layout & `DexLayout.vue` PC Box Switching
- Root shell (`App.vue`) uses `display: grid; grid-template-rows: auto 1fr; height: 100dvh; overflow: hidden;` with `@include meadow-ground` behind transparent scrolling views. The meadow-glass `FooterLayout.vue` pill dock floats over `main` (absolute, bottom); `main` pads its bottom by `--dock-clearance`, so full-height views stop above the dock and scrolling views end clear of it. A view that paints its own full-page background (`/game-dex`) sets route `meta.fullBleed: true` and pads its bottom controls by `var(--dock-clearance, 0px)` instead.
- `FooterLayout.vue` and drawer footers respect `env(safe-area-inset-bottom)` for notched mobile devices.
- `DexLayout.vue` renders one frameless PC Box at a time synced with `useDexBoxStore`:
  - Supports `'default'` (`4×4`, 16 Pokémon/box) and `'mini'` (`6×5`, 30 Pokémon/box across all viewports) via `useLayoutStore`.
  - Keeps `<PixelDioramaHeader />` (Pokémon Center + 4 flanking trees + range/caught caption and progress bar, opening `BoxJumpDrawer.vue`) pinned above the stage. It scales with the `dex` size container's height (full ≥ 640px, smaller ≥ 480px, one compact row below).
  - Fits the whole box on screen: the stage is a size container and the grid width is capped by `100cqh` so a full box fits its height (rows always sized for a full box; 40px tile floor is the only scroll fallback). Don't reintroduce width-only tile sizing.
  - `<BoxPager />` (`‹ Box N / total ›`) is pinned below the stage, outside any scroll area; hidden when there is only one box.
  - Supports vertical touch drag and wheel/trackpad scrolling with elastic edge resistance (`elastic.out`) and GSAP row-by-row exit → bounce entrance transitions (`back.out`), pull feedback on the pager arrows, and keyboard navigation (`ArrowUp`/`ArrowDown`).
  - `PokemonCard.vue` shows a zero-CLS Poké Ball shimmer placeholder while sprites download. A tap (or Enter/Space) toggles caught; there is no long-press action.
- Type icons are loaded eagerly once in `src/constants/referenceData.ts` (`import.meta.glob('/src/assets/images/typeIcons/*.png', …)`); use `getTypeIconUrl(type)`.
- Format dex numbers with `formatDexNumber` and completion with `toPercent` from `@/utils/helpers` rather than inline `padStart` / percent math.

## Verification
Run `npm run type-check`, `npm run test:unit -- --run`, `npm run lint`, and perform a real browser check at mobile viewport (`390x844`) verifying layout, scrolling, drawers, themes, and zero console errors (see `testing-and-verification` skill).
