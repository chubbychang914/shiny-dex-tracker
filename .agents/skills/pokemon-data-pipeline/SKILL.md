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

1. **Offline generation**: `scripts/generate-pokemon-data.js` (`npm run gen:pokemon-data`) queries the PokeAPI GraphQL API (`https://graphql.pokeapi.co/v1beta2`, Hasura, POST, beta; ~10 requests, a few seconds) and writes `public/raw-pokemon-data.json` (catalog) plus `public/data/` (moves, evolutions, per-game details).
   - **Never hand-edit `public/raw-pokemon-data.json` or `public/data/`.**
   - **Always ask the user before running `npm run gen:pokemon-data`** (live beta API; rewrites every generated file).
   - Layout: the script only fetches, validates, writes and reports. Config lives in `scripts/lib/config.js`; pure, tested builders in `scripts/lib/buildCatalog.js` (species + forms) and `scripts/lib/buildDetails.js` (learnsets, Pokédex entries, evolutions, `describeEvolution`); `scripts/lib/gql.js` is the POST helper.
2. **Non-blocking boot load**: `src/main.ts` calls `void pokeApiDataStore.initData()` without blocking initial mount. `initData()` deduplicates concurrent calls via `inFlightInit` and fetches `/raw-pokemon-data.json`.
3. **Normalization**: `hydrateCatalog()` maps every record through `normalizePokemonEntry()` (`src/utils/helpers.ts`).
4. **Indexing & sorting**: `hydrateCatalog()` builds:
   - `pokeApiData`: `shallowRef<readonly PokemonEntry[]>` sorted by National Dex order and frozen (`Object.freeze`).
   - `pokemonByDex`: `shallowRef<ReadonlyMap<string, readonly PokemonEntry[]>>` where every dex bucket is pre-sorted with `compareByDexOrder(dexName)` and frozen.

## Key Invariants to Preserve

### Dual-Schema Compatibility
`normalizePokemonEntry()` intentionally accepts **both**:
- Pre-normalized `PokemonEntry` objects (what the generator writes, and unit test fixtures), detected via `'speciesId' in raw && 'displayName' in raw`.
- Legacy REST records (`StructuredPokemonData`, the pre-GraphQL file format).

When evolving the catalog schema (such as adding regional forms or switching to GraphQL):
- Keep `PokemonEntry` fields backwards-compatible and `Object.freeze` the entry, `types`, and `dexMap`.
- Ensure `id` remains stable for base species (`1..1025`) and unique for variants (e.g., PokeAPI variety IDs like `10103`), because `useCaughtPokemonStore` keys caught records by `entry.id`.
- Keep `speciesId` equal to the National species number so `compareByDexOrder` places base species immediately before regional variants (`isRegionalVariant: false` before `true`, then `a.id - b.id`).

### Regional Forms & Generator Rules (`scripts/lib/config.js`)
- Forms come from `pokemon` rows named `-alola|-galar|-hisui|-paldea` minus `EXCLUDED_FORMS` (totem, cap Pikachu, Zen Darmanitan) → `EXPECTED_FORM_COUNT` = 57. English names come from PokeAPI's `pokemon_name`; fix odd ones in `NAME_OVERRIDES`.
- Placement: species in the dex **and** the form has learnset data in that game's version groups, then `GROUP_ALLOWED_FORM_REGIONS` (BDSP none, LGPE Alolan, PLA Hisuian), then `FORM_DEX_OVERRIDES`. Review the per-dex report the script prints after every run.
- `dropReplacedSpecies` removes a species from a dex where its form is placed but the species' default Pokémon has no PokeAPI data in that game (PLA: 15 species, e.g. Growlithe). The script prints these drops too.
- `EXPECTED_DEX_SIZE` (number of dex numbers per dex) must match `pokemonEntries` in `referenceData.ts`; the script refuses to write if the catalog disagrees.
- `GAME_GROUPS` maps each `DexGroup` to its version groups (learnsets; base game first, then DLC) and versions (Pokédex entries). `VERSION_LABELS` gives entry labels.
- Evolution chains come entirely from PokeAPI `pokemonevolution` rows (they include `required_pokemon_form` / `evolved_pokemon_form`, so regional chains are correct without a curated table). New trigger types fall back to the trigger name: add a case to `describeEvolution`.
- Validation runs before any write (counts, duplicate ids, names/types, move references, evolution tree shape). Missing PokeAPI data (moves/entries) is printed as warnings, not failures.
- Detail-file schemas and known PokeAPI gaps: `docs/data-and-storage.md` § Detail data.

### Performance (`shallowRef` + Immutability)
- `pokeApiData` and `pokemonByDex` use `shallowRef` so Vue does not create deep Proxies for 1,000+ static records.
- Consumers (like `useFilteredPokedex`) must never sort/reverse store arrays in place—always clone (`[...result]`) first.

### Display Name Formatting (`src/utils/helpers.ts`)
- Special punctuation/casing slugs live in `SPECIAL_DISPLAY_NAMES` (`nidoran-f`, `mr-mime`, `ho-oh`, `porygon-z`, `flabebe`, `type-null`, `wo-chien`, etc.). Add new special cases there rather than adding fragile regex hacks.
- Multi-form base species with `variants.length > 1` strip their trailing form suffix (e.g., `deoxys-normal` -> `Deoxys`).
- Regional variants (`isRegionVariant: true`) keep hyphenated capitalized parts in legacy mode, or carry an explicit `displayName` in pre-normalized `PokemonEntry` objects.

### Sprites & Fallback
- `getPokemonSpriteUrl(id, spriteType)` builds URLs under `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon`:
  - `'artwork'` -> `/other/official-artwork/shiny/${id}.png`
  - `'home'` -> `/other/home/shiny/${id}.png`
  - `'default'` -> `/shiny/${id}.png`
- `PokemonCard.vue` uses `userPreferencesStore.spriteStyle` (default `'default'`) and falls back once to `'artwork'` on `@error` (resetting `useFallbackArtwork` when `singlePokemonData.id` changes).
- External PokeAPI sprite URLs are cached offline via Workbox `CacheFirst` (`pokemon-sprites`) in `vite.config.ts`. If the sprite host or URL prefix changes, note the matching `urlPattern` in `vite.config.ts` (do not edit `vite.config.ts` unless explicitly asked). Sprite images must keep `crossorigin="anonymous"`: a no-CORS load caches an opaque response that CORS images then reject (`purgeOpaqueSpriteCache` in `src/utils/spritePreload.ts` cleans up older installs).

## Verification
1. Update/add unit tests in `scripts/lib/__tests__/` (builders; `generatedData.spec.js` guards the committed output), `src/stores/__tests__/pokeApiData.spec.ts` and `src/composables/__tests__/useFilteredPokedex.spec.ts`.
2. Update `docs/data-and-storage.md` if `PokemonEntry` or `dexMap` changed.
3. Run `npm run type-check`, `npm run test:unit -- --run`, `npm run lint`, plus real browser verification (confirm National Dex & Game Dex lists load, search by name/number works, and sprites render with fallback).
