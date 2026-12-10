---
name: pokemon-data-pipeline
description: >-
  Use this skill when modifying scripts/generate-pokemon-data.js,
  PokemonEntry or StructuredPokemonData types, normalizePokemonEntry,
  display name formatting, regional variants, PokeAPI sprite URLs,
  or usePokeApiDataStore catalog indexing.
---

# Pokémon Data Pipeline, Normalization & Sprites

Reference `docs/data-and-storage.md` for full type and storage schemas before making structural changes.

## Data Flow Overview

1. **Offline generation**: `scripts/generate-pokemon-data.js` (`npm run gen:pokemon-data`) queries PokeAPI REST (`/pokemon/{id}` and `/pokemon-species/{id}`) for IDs `1..1025` in batches of `30` with a `1000ms` delay, writing `public/raw-pokemon-data.json`.
   - **Never hand-edit `public/raw-pokemon-data.json`.**
   - **Always ask the user before running `npm run gen:pokemon-data`** (2,000+ live HTTP requests).
2. **Non-blocking boot load**: `src/main.ts` calls `void pokeApiDataStore.initData()` without blocking initial mount. `initData()` deduplicates concurrent calls via `inFlightInit` and fetches `/raw-pokemon-data.json`.
3. **Normalization**: `hydrateCatalog()` maps every record through `normalizePokemonEntry()` (`src/utils/helpers.ts`).
4. **Indexing & sorting**: `hydrateCatalog()` builds:
   - `pokeApiData`: `shallowRef<readonly PokemonEntry[]>` sorted by National Dex order and frozen (`Object.freeze`).
   - `pokemonByDex`: `shallowRef<ReadonlyMap<string, readonly PokemonEntry[]>>` where every dex bucket is pre-sorted with `compareByDexOrder(dexName)` and frozen.

## Key Invariants to Preserve

### Dual-Schema Compatibility
`normalizePokemonEntry()` intentionally accepts **both**:
- Legacy REST records (`StructuredPokemonData` from `public/raw-pokemon-data.json`).
- Pre-normalized `PokemonEntry` objects (e.g., future GraphQL pipeline or unit test fixtures), detected via `'speciesId' in raw && 'displayName' in raw`.

When evolving the catalog schema (such as adding regional forms or switching to GraphQL):
- Keep `PokemonEntry` fields backwards-compatible and `Object.freeze` the entry, `types`, and `dexMap`.
- Ensure `id` remains stable for base species (`1..1025`) and unique for variants (e.g., PokeAPI variety IDs like `10103`), because `useCaughtPokemonStore` keys caught records by `entry.id`.
- Keep `speciesId` equal to the National species number so `compareByDexOrder` places base species immediately before regional variants (`isRegionalVariant: false` before `true`, then `a.id - b.id`).

### Performance (`shallowRef` + Immutability)
- `pokeApiData` and `pokemonByDex` use `shallowRef` so Vue does not create deep Proxies for 1,000+ static records.
- Consumers (like `useFilteredPokedex`) must never sort/reverse store arrays in place—always clone (`[...result]`) first.

### Display Name Formatting (`src/utils/helpers.ts`)
- Special punctuation/casing slugs live in `SPECIAL_DISPLAY_NAMES` (`nidoran-f`, `mr-mime`, `ho-oh`, `porygon-z`, `flabebe`, `type-null`, `wo-chien`, etc.). Add new special cases there rather than adding fragile regex hacks.
- Multi-form base species with `variants.length > 1` strip their trailing form suffix (e.g., `deoxys-normal` -> `Deoxys`).
- Regional variants (`isRegionVariant: true`) keep hyphenated capitalized parts in legacy mode, or carry an explicit `displayName` in pre-normalized `PokemonEntry` objects.

### Sprites & Fallback
- `getPokemonSpriteUrl(id, spriteType)` builds URLs under `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon`:
  - `'showdown'` -> `/other/showdown/shiny/${id}.gif`
  - `'artwork'` -> `/other/official-artwork/shiny/${id}.png`
  - `'home'` -> `/other/home/shiny/${id}.png`
  - `'default'` -> `/shiny/${id}.png`
- `PokemonCard.vue` defaults to `entry.spriteType ?? 'showdown'` and falls back once to `'artwork'` on `@error` (resetting `useFallbackArtwork` when `singlePokemonData.id` changes).
- External PokeAPI sprite URLs are cached offline via Workbox `CacheFirst` (`pokemon-sprites`) in `vite.config.ts`. If the sprite host or URL prefix changes, note the matching `urlPattern` in `vite.config.ts` (do not edit `vite.config.ts` unless explicitly asked).

## Verification
1. Update/add unit tests in `src/stores/__tests__/pokeApiData.spec.ts` and `src/composables/__tests__/useFilteredPokedex.spec.ts`.
2. Update `docs/data-and-storage.md` if `PokemonEntry` or `dexMap` changed.
3. Run `npm run type-check`, `npm run test:unit -- --run`, `npm run lint`, plus real browser verification (confirm National Dex & Game Dex lists load, search by name/number works, and sprites render with fallback).
