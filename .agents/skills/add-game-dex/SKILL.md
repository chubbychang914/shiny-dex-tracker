---
name: add-game-dex
description: >-
  Use this skill when adding a new Pokémon game, adding a new DLC Pokédex,
  reordering game Pokédex cards, or modifying ALL_POKEDEX_GROUPS, DEX_GROUPS,
  or GAME_ICONS in shiny-dex-tracker.
---

# Add or Update a Game / DLC Pokédex

Adding a Pokémon game or DLC Pokédex touches several coordinated files across types, constants, assets, data generation, caught tracking, and tests. Follow every step in order.

See `docs/data-and-storage.md` for the current `DexGroup` -> `pokedexName` mapping table.

## Checklist

### 1. Decide `DexGroup` vs. `pokedexName`
- **Same game / new DLC** (e.g., adding a DLC for an existing Switch title): reuse the existing `DexGroup` so caught progress is shared HOME-style across base + DLC dexes.
- **Brand-new game title**: add a new short lowercase key to the `DexGroup` union.

### 2. Add Game Icon Asset(s) (if new game)
1. Place PNG icon(s) in `src/assets/images/gameIcons/`.
2. Import and register them in `GAME_ICONS` inside `src/constants/referenceData.ts`.
   - The `/game-dex` case covers and `GameDexStats.vue` lay out up to 2 icons per game.

### 3. Update Types & Reference Constants
1. If adding a new `DexGroup`:
   - Add it to `export type DexGroup` in `src/types/index.ts`.
   - Add it to `export const DEX_GROUPS` in `src/constants/referenceData.ts`.
2. Add the new entry to `ALL_POKEDEX_GROUPS` in `src/constants/referenceData.ts`:
   - `order`: display priority (`1` is `national`; `GameDexStats.vue` lists a game's dexes ascending by `order`).
   - `pokedexName`: exact PokeAPI pokedex slug (must match keys in `PokemonEntry.dexMap` and `/game-dex/:pokedexName`).
   - `displayName`: human-readable title shown in `_GameDexView.vue`, `TrackProgressCard.vue`, and `NavbarLayout.vue`.
   - `group`: matching `DexGroup`.
   - `dexTag`: `'Base'`, `'DLC'`, `'DLC 1'` or `'DLC 2'` (tag shown on the dex row).
   - `gameIconList`: array of keys from `GAME_ICONS`.
   - `pokemonEntries`: expected entry count.
   - `url`: PokeAPI pokedex reference URL.
3. If adding a new `DexGroup` (game title), also add it to `GAME_GROUP_LIST` (case order, `shortName` jump pill) and `GAME_CASE_VISUALS` (cover colors, subtitle, spine title, mascot IDs) in `src/constants/referenceData.ts`.
4. Optional official box art: drop one portrait cover per version into `src/assets/images/gameCovers/`, named after its `GAME_ICONS` key (`<key>.jpg|png|webp`, ~512 px wide, <100 KB). `GAME_COVERS` picks them up via `import.meta.glob`; the case uses them only when every version in `gameIconList` has a cover (two versions are split diagonally), otherwise it stays drawn in code.
5. If introducing a new origin region or type, also update `REGIONS` / `TYPES` in `src/constants/referenceData.ts` (and `src/assets/images/typeIcons/` for types).

### 4. Update Data Generation Script
All game config for the generator lives in `scripts/lib/config.js`:
1. Add the exact PokeAPI pokedex slug and its size (number of dex numbers) to `EXPECTED_DEX_SIZE` (same number as `pokemonEntries`).
2. Add the dex to its group in `GAME_GROUPS` (or add a new group keyed by the `DexGroup`, with its PokeAPI `versionGroups` — base game first, then DLC — and `versions` for Pokédex entries). Add any new version to `VERSION_LABELS`.
3. If the game restricts which regional forms exist, add a `GROUP_ALLOWED_FORM_REGIONS` rule; fix individual placements with `FORM_DEX_OVERRIDES`.
4. **Ask the user before running** `npm run gen:pokemon-data`. Review its per-dex regional-form report and warnings. Never hand-edit `public/raw-pokemon-data.json` or `public/data/`.

### 5. Verify Caught-State Compatibility
- `useCaughtPokemonStore` (`src/stores/caughtPokemon.ts`) builds `createEmptyGroups()` from `DEX_GROUPS` and copies existing groups during `loadOrMigrateCaughtData()`.
- Confirm existing `pokedex/caught-data-v2` users automatically get an empty `{}` map for any newly added `DexGroup` without losing existing data.

### 6. Update Docs & Tests
1. Update the dex mapping table in `docs/data-and-storage.md`.
2. Add or extend tests in `src/stores/__tests__/caughtPokemon.spec.ts` covering:
   - Caught-state isolation for a new `DexGroup` (or shared progress if adding a DLC dex to an existing group).
   - Hydration of existing v2 `localStorage` data that does not yet contain the new group key.
3. Run verification (see `testing-and-verification` skill):
   - `npm run type-check`
   - `npm run test:unit -- --run`
   - `npm run lint`
   - Real browser verification: open `/`, `/game-dex`, and `/game-dex/<new-pokedexName>` at mobile viewport, toggle a Pokémon caught, reload, and verify progress updates on Home and persists across reload with zero console errors.
