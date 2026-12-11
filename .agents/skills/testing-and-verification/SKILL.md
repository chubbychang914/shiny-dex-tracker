---
name: testing-and-verification
description: >-
  Use this skill when writing or updating unit tests with Vitest, or when
  verifying any code, UI, store, routing, or persistence change with automated
  checks and mandatory real-browser testing.
---

# Testing & Real-Browser Verification

Every non-trivial change in `shiny-dex-tracker` requires **both** automated checks (type-check, unit tests, lint) **and** an actual browser test against the running app.

## Part 1: Vitest Unit Testing Patterns

- **Runner**: Vitest 4 with `jsdom` environment (`vitest.config.ts`).
- **Command**: `npm run test:unit -- --run` (pass `--run` so Vitest exits instead of entering watch mode).
- **Location**: Co-locate specs under `__tests__/*.spec.ts` next to the module being tested:
  - `src/stores/__tests__/*.spec.ts`
  - `src/composables/__tests__/*.spec.ts`
  - `src/components/**/__tests__/*.spec.ts` (when adding component tests with `@vue/test-utils`)

### Standard Store & Composable Test Harness
```ts
import { describe, it, expect, beforeEach } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { usePokeApiDataStore } from '@/stores/pokeApiData'

beforeEach(() => {
  localStorage.clear()
  setActivePinia(createPinia())
})
```
- **Seed data deterministically**: Call `pokeApiStore.hydrateCatalog(sampleCatalog)` with minimal `PokemonEntry` or `StructuredPokemonData` fixtures rather than mocking `fetch` (unless explicitly testing `initData()`).
- **Test persistence across reloads**: Call `setActivePinia(createPinia())` mid-test without clearing `localStorage`, then instantiate the store again to simulate a fresh page load.
- **Test legacy migrations**: Seed `LEGACY_CAUGHT_STORAGE_KEY` (`'caught-pokemon-data'`) or `'national-dex'` inside `'pokedex/dex-filters'` before initializing stores/helpers.
- **Test immutability**: Assert that sorting/filtering via `useFilteredPokedex` never mutates frozen store arrays from `getPokemonListByDex()`.

## Part 2: Automated Verification Commands

Run all three and ensure zero errors:
```bash
npm run type-check
npm run test:unit -- --run
npm run lint
```

## Part 3: Mandatory Actual Browser Verification

Do **not** skip browser testing after UI, routing, store, filter, theme, or persistence changes.

### Setup
1. Start the local dev server: `npm run dev` (serves `http://localhost:5173`).
2. Open `http://localhost:5173` in a real browser (using your built-in browser tool, Playwright, or Chrome DevTools).
3. Test at a **mobile viewport first** (e.g., `390x844`), plus desktop if layout changes affect wider screens.

### Verification Checklist
Run the checks relevant to your change (and at least a smoke pass across core routes):
1. **Console & Network**: Confirm zero uncaught console errors, Vue warnings, or failed app asset/JSON requests (including `/raw-pokemon-data.json`).
2. **Home (`/`)**: Confirm the Home placeholder renders cleanly on the twilight tufted meadow without console errors.
3. **National Dex (`/national-dex`) & Game Dex (`/game-dex` -> `/game-dex/<pokedexName>`)**:
   - Confirm Pokémon cards render with shiny sprites (and fallback artwork works if a showdown GIF is missing).
   - Toggle a Pokémon's caught state -> confirm `.is-caught` animation/styling applies.
   - **Reload the page** -> confirm caught state persists in `localStorage` (`pokedex/caught-data-v2`) and shared DLC dexes (e.g., `paldea` & `kitakami` in group `sv`) reflect the same caught Pokémon.
4. **Search, Filters & Bottom Drawer**:
   - Tap the navbar Search icon to expand the in-place search input, type a query (e.g., name or dex number), confirm filtered results update, and close or switch routes to confirm search collapses/clears cleanly.
   - Open `AdvancedFilters` from the navbar filter icon -> select sort option, region, and/or type -> click `Apply filters` -> verify cards reorder/filter and persist after navigating away and back (or reloading).
   - Click `Reset` and verify defaults restore.
5. **Grid Layout & Themes**:
   - Toggle default (3-col) vs. mini (6-col) grid layout via the navbar layout icon and scroll to confirm infinite-scroll batch loading works smoothly.
   - Set `localStorage['theme-mode'] = 'light'` and reload -> confirm `<html data-theme="dark">`, `<meta name="theme-color">` is `#122922`, and storage is rewritten to `dark`. `/settings` shows no Mode row while dark is the only mode.
6. **Cleanup**: Stop the dev server process once verification completes.
