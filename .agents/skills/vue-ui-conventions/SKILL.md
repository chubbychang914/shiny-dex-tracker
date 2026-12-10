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
- `src/components/atoms/` — Reusable low-level UI primitives (e.g., `BaseButton.vue`).
- `src/components/molecules/cards/` — Composite cards (`PokemonCard.vue`, `TrackProgressCard.vue`).
- `src/components/molecules/settings/` — Settings building blocks (`SettingsSection`, `SettingsRow`, `SettingsToggle`, `SettingsSegmentedControl`, `TrainerProfileCard`, `AppearancePreviewCard`).
- `src/components/organisms/layouts/` — Page/section layouts (`NavbarLayout.vue`, `FooterLayout.vue`, `DexLayout.vue`, `NoDataLayout.vue`).
- `src/components/organisms/drawers/` — Content rendered inside the global bottom drawer (`AdvancedFilters.vue`).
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
- Registered components: `ElDrawer`, `ElIcon`, `ElInput` (each with its explicit `element-plus/es/components/<name>/style/css` import).
- Registered icons: `Check`, `CircleCloseFilled`, `Filter`, `Grid`, `Menu`.

If you use a new Element Plus component or icon in any template, you **must** import its component/CSS and register it in `src/main.ts`, or it will silently fail to render.

## Routing & `keep-alive` Views
- `App.vue` wraps `<RouterView>` in `<keep-alive :include="['NationalDexView', 'GameDexDetailView']">`.
- Cached views must declare matching `defineOptions({ name: '...' })`.
- Re-hydrate per-dex filters on activation/param change:
  - Static cached view (`_NationalDexView.vue`): call `loadSavedFilterForDex('national')` inside `onActivated`.
  - Dynamic cached view (`GameDexDetailView.vue`): watch `pokedexName` with `{ immediate: true }` and call `loadSavedFilterForDex(newVal)`.
- Wait for `pokeApiDataStore.isLoaded` before rendering `<NoDataLayout />` so users don't see an empty state while `initData()` is still in flight.

## Adding a New Global Bottom Drawer
1. Add the drawer key to `export type DrawerComponentName` in `src/types/index.ts`.
2. Create the drawer component in `src/components/organisms/drawers/<Name>.vue`.
3. Register it lazily with `defineAsyncComponent` in `drawerComponents` inside `src/App.vue`.
4. Open/close it via `useBottomDrawerStore().openDrawer('<key>', '<size>')` and `closeDrawer()`.
   - Note: `<el-drawer>` uses `:destroy-on-close="true"`, `z-index: 10000`, and safe-area bottom padding (`env(safe-area-inset-bottom)`).

## Theming & Global SCSS
- `vite.config.ts` auto-injects `@use "@/styles/variable.scss" as *;` into every SCSS block—do **not** manually re-import `variable.scss`.
- Supported themes: `'pokeball'` (default), `'greatball'`, `'masterball'`. `useThemeStore` sets `document.documentElement.setAttribute('data-theme', theme)` and persists to `localStorage.getItem('theme')`.
- Use semantic SCSS tokens (`$BgPrimary`, `$NavbarBg`, `$FooterBg`, `$TextPrimary`, `$PokemonCardBg`, `$PokemonCardBorder`, `$PokemonCardText`) instead of raw hex values.

## Mobile-First Layout & `DexLayout.vue` Infinite Scroll
- Root shell (`App.vue`) uses `display: grid; grid-template-rows: auto 1fr auto; height: 100dvh; overflow: hidden;`. Scrolling happens inside child containers (`main-content`, `.pokemon-cards-container`), not the document body.
- `FooterLayout.vue` and drawer footers respect `env(safe-area-inset-bottom)` for notched mobile devices.
- `DexLayout.vue` uses `IntersectionObserver` (`INITIAL_BATCH_SIZE = 36`, `ITEMS_PER_BATCH = 24`) with a `sentinelRef` at the bottom of the grid:
  - Supports `'default'` (3 columns) and `'mini'` (6 columns) via `useLayoutStore`.
  - Preserves the `containerRect.height === 0` guard inside `ensureViewportFilled()` so inactive `keep-alive` tabs do not loop-load all cards.
  - Resets `displayCount` and scrolls to top whenever `[props.pokemonList, props.pokedexName]` changes.
- Type icons in `AdvancedFilters.vue` are loaded eagerly with `import.meta.glob('/src/assets/images/typeIcons/*.png', { eager: true, import: 'default' })`.

## Verification
Run `npm run type-check`, `npm run test:unit -- --run`, `npm run lint`, and perform a real browser check at mobile viewport (`390x844`) verifying layout, scrolling, drawers, themes, and zero console errors (see `testing-and-verification` skill).
