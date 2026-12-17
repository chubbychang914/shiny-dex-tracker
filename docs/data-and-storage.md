# Data Schemas & LocalStorage Reference

This document describes the Pokémon catalog data model, HOME-style game groups, and all `localStorage` schemas/migrations used in `shiny-dex-tracker`.

## 1. Pokémon Catalog Data (`src/types/index.ts`)

### Runtime Catalog Entry (`PokemonEntry`)
All runtime consumers operate on frozen `PokemonEntry` records created by `normalizePokemonEntry()` (`src/utils/helpers.ts`):

```ts
export type PokemonEntry = {
  id: number                               // Unique Pokémon/form ID (used as caught-tracking key)
  speciesId: number                        // National species number (shared by base + regional forms)
  slug: string                             // Raw PokeAPI slug (e.g. 'mr-mime', 'vulpix-alola')
  displayName: string                      // Human-friendly label (e.g. 'Mr. Mime', 'Alolan Vulpix')
  types: readonly string[]                 // Lowercase type slugs
  originRegion: string                     // Origin region slug (e.g. 'kanto', 'hisui', 'paldea')
  isRegionalVariant: boolean               // Places base species before regional variants in dex sort
  spriteType?: SpriteType                  // Optional override ('artwork' | 'home' | 'default')
  dexMap: Readonly<Record<string, number>> // Map of pokedexName -> dex entry number
}
```

### Generated catalog (`public/raw-pokemon-data.json`)
`scripts/generate-pokemon-data.js` (`npm run gen:pokemon-data`) builds the catalog from the PokeAPI GraphQL API (`https://graphql.pokeapi.co/v1beta2`) at build time and writes pre-normalized `PokemonEntry` records (no `spriteType`):

- **1,025 species**: `id === speciesId`, English name (`’` normalized to `'`), types of the default Pokémon, `originRegion` from the National Dex range (899–905 are `hisui`), and `dexMap` for `national` plus every tracked game dex.
- **57 regional forms** (18 Alolan, 19 Galarian, 16 Hisuian, 4 Paldean; each Paldean Tauros breed counts; totem, cap and battle-only forms excluded): own PokeAPI `id` (e.g. `10103` Alolan Vulpix), the species' `speciesId`, PokeAPI's English form name (`Alolan Vulpix`), `originRegion` = the form's region, `isRegionalVariant: true`.
- **Form dex placement**: a form reuses its species' dex numbers and is placed in a game dex when its species is in that dex **and** PokeAPI has learnset data for the form in that game. Hard rules: BDSP has no forms, LGPE only Alolan, PLA only Hisuian (`GROUP_ALLOWED_FORM_REGIONS`); manual fixes go in `FORM_DEX_OVERRIDES` (`scripts/lib/config.js`). The generator prints the per-dex placement for review.
- **Forms that replace their species**: when a form is in a dex and PokeAPI has no data at all for the species' default Pokémon in that game, the species leaves that dex and the form keeps the number (`dropReplacedSpecies`). Today this removes 15 species from `hisui` (Growlithe, Typhlosion, Decidueye…: only the Hisuian form exists in Legends: Arceus), so PLA lists 243 entries over 242 numbers (Sneasel and Hisuian Sneasel both exist there).
- Totals count entries, forms included (National: 1,082). `pokemonEntries` in `referenceData.ts` is the dex size, i.e. the number of dex numbers (pre-load fallback and generator check).

The generator validates before writing anything (species total, number of dex numbers per dex vs `EXPECTED_DEX_SIZE`, form count, unique ids, names/types, move references, evolution tree shape) and exits non-zero on failure. `scripts/lib/__tests__/generatedData.spec.js` re-checks the committed files.

### Legacy REST Shape (`StructuredPokemonData`)
The pre-GraphQL generator wrote this shape. `normalizePokemonEntry()` still accepts it (and formats names with `formatLegacyPokemonName`), so old fixtures and files keep working:

```ts
export type StructuredPokemonData = {
  id: number
  name: string
  types: string[]
  generationIntroduced: string
  generation: string
  isLegendary: boolean
  isMythical: boolean
  variants: { name: string; id: number }[]
  dexMap: Record<string, number>
  isRegionVariant: boolean
}
```

`normalizePokemonEntry()` accepts both shapes (pre-normalized entries are detected by `speciesId` + `displayName`) and freezes the entry, `types`, and `dexMap`.

### Detail data (`public/data/`, generated; read by the inspect view)
Written by the same generator for the long-press inspect view (Evolution / Moves / Pokédex tabs), which loads it through `src/utils/inspectData.ts` (one cached fetch per file). All files are minified JSON, keyed by catalog `id` (as strings). `moves.json` and `evolutions.json` are precached by Workbox, while `data/details/<group>.json` (~847 KB total) are excluded from install precaching and runtime-cached with Workbox `CacheFirst` on first view. Load them lazily: they total ~0.9 MB raw.

| File | Content |
| :--- | :--- |
| `data/moves.json` | `{ [moveId]: { name, type } }` — English move name and type slug, for every move referenced by a learnset |
| `data/evolutions.json` | `{ chains: { [rootId]: EvolutionNode }, byPokemon: { [pokemonId]: rootId } }` |
| `data/details/<group>.json` | One per game group (`lgpe`, `bdsp`, `swsh`, `pla`, `sv`, `plza`): `{ [pokemonId]: { moves: [level, moveId][], entries: { version, text }[] } }` for every catalog entry in the group's dexes |

```ts
type EvolutionNode = { id: number; steps: { to: EvolutionNode; condition: string }[] }
```

- **Moves**: level-up only, sorted by level. Level `0` means "learned on evolution"; several moves can share level `1`. A game group with DLC version groups (e.g. SV + Teal Mask + Indigo Disk) uses the first version group that has rows for that Pokémon, so DLC never duplicates base-game moves. Regional forms have their own learnsets.
- **Entries**: English Pokédex text for the group's versions, in version order, cleaned of line breaks. Versions with identical text collapse into one entry labelled `"Sword / Shield"`. Forms use form-specific text when PokeAPI has it (it rarely does), otherwise their species' text.
- **Evolutions**: built from PokeAPI's `pokemonevolution` rows, including their regional-form links, so Alolan Vulpix has its own chain (Alolan Vulpix → Alolan Ninetales) and Pikachu's chain branches to both Raichu and Alolan Raichu. Non-catalog forms collapse into their species and are named in the condition (`"Level 25, at night (Midnight Form)"`). Conditions are plain English; when PokeAPI lists several games' rules for one step, its default rows win and distinct texts are joined with `" or "`. Pokémon that do not evolve have no `byPokemon` key.
- **Known PokeAPI gaps** (printed as generator warnings): no PLA level-up moves for Basculin, and no Z-A Pokédex text for ~140 Pokémon, mostly those added by the Mega Dimension DLC.

Example (Charmander in `details/plza.json`, resolved through `moves.json`):

```json
{ "4": { "moves": [[1, 33], [1, 45], [4, 52], [8, 108], [12, 225]], "entries": [{ "version": "Legends: Z-A", "text": "…" }] } }
```

### Pre-Sorted Dex Buckets (`usePokeApiDataStore`)
- `pokeApiData`: all entries sorted by `compareByDexOrder('national')`.
- `pokemonByDex`: `ReadonlyMap<string, readonly PokemonEntry[]>` keyed by `pokedexName`, each sorted by:
  1. `dexMap[pokedexName] ?? speciesId` (ascending)
  2. `isRegionalVariant` (`false` before `true`)
  3. `id` (ascending)

---

## 2. HOME-Style Game Groups & Pokédex Mapping

Defined in `src/constants/referenceData.ts` (`ALL_POKEDEX_GROUPS` and `DEX_GROUPS`).
Caught progress is stored per **`DexGroup`**, so base games and their DLC Pokédexes share caught state.

| `order` | `pokedexName` | `displayName` | `DexGroup` | `pokemonEntries` | Game Icons |
| :---: | :--- | :--- | :---: | :---: | :--- |
| 1 | `national` | National | `national` | 1025 | *(none)* |
| 2 | `lumiose-city` | Lumiose City | `plza` | 232 | `plZA` |
| 3 | `hyperspace` | Hyperspace | `plza` | 132 | `plZA` |
| 4 | `paldea` | Paldea | `sv` | 400 | `scarlet`, `violet` |
| 5 | `kitakami` | Kitakami | `sv` | 200 | `scarlet`, `violet` |
| 6 | `blueberry` | Blueberry | `sv` | 243 *(HOME 240)* | `scarlet`, `violet` |
| 7 | `hisui` | Hisui | `pla` | 242 | `plArceus` |
| 8 | `galar` | Galar | `swsh` | 400 | `sword`, `shield` |
| 9 | `isle-of-armor` | Isle of Armor | `swsh` | 211 *(HOME 210)* | `sword`, `shield` |
| 10 | `crown-tundra` | Crown Tundra | `swsh` | 210 | `sword`, `shield` |
| 11 | `original-sinnoh` | Sinnoh | `bdsp` | 151 *(HOME 150)* | `bDiamond`, `sPearl` |
| 12 | `letsgo-kanto` | Kanto | `lgpe` | 153 *(HOME 150)* | `lgPikachu`, `lgEevee` |

---

## 3. `localStorage` Keys & Migrations

### A. Caught Pokémon (`pokedex/caught-data-v2`)
Managed by `src/stores/caughtPokemon.ts`:

```json
{
  "version": 2,
  "groups": {
    "national": { "25": { "isShiny": true, "timestamp": 1700000001000, "synced": true } },
    "lgpe": {},
    "bdsp": {},
    "swsh": {},
    "pla": {},
    "sv": { "25": { "isShiny": true, "timestamp": 1700000001000 } },
    "plza": {}
  }
}
```

- **National sync (`synced`)**: Catching in a game group also marks National when it isn't caught there yet, as `{ "synced": true }`. Un-catching in a game, or resetting a game group, removes a `synced` National entry once no game group holds that Pokémon any more. National entries without the flag (caught in National itself, or saved before the flag existed) are never removed by a game. Un-catching in National removes only National and never touches game groups. A `merge` import marks National `synced` for game catches it adds; a `replace` import keeps the backup's National as is.
- **Legacy migration (`caught-pokemon-data` -> `pokedex/caught-data-v2`)**:
  If `pokedex/caught-data-v2` is absent on load and legacy `caught-pokemon-data` exists, all numeric entries are migrated once into `groups.national` and immediately persisted to `pokedex/caught-data-v2`.
- **Forward compatibility**: When loading v2 storage, `createEmptyGroups()` initializes all current `DEX_GROUPS`, so adding a new `DexGroup` safely defaults it to `{}` for existing users.

### B. Per-Dex Filters (`pokedex/dex-filters`)
Managed by `src/utils/localStorageDB/dexFilters.ts`:

```json
{
  "national": {
    "sortBy": "number-asc",
    "regions": ["kanto"],
    "types": ["fire"]
  },
  "paldea": {
    "sortBy": "name-asc",
    "regions": [],
    "types": ["electric"]
  }
}
```

- **Legacy fallback (`national-dex` -> `national`)**:
  `getSingleDexFilter('national')` falls back to `allFilters['national-dex']` if `allFilters['national']` is missing. Saving or clearing `'national'` automatically deletes the legacy `'national-dex'` key.

### C. Appearance (`theme-mode`)
Managed by `src/stores/userPreferences/theme.ts`:
- `theme-mode` — raw string, a `ThemeMode` (currently only `'dark'`, the default). Invalid values, including the removed `'light'` and `'system'`, fall back to the default and are rewritten. The old `theme` (ball) key is no longer read.

### D. Grid Layout (`pokedex/grid-layout`)
Managed by `src/stores/userPreferences/layout.ts`:
- Raw string value: `'default' | 'mini'` (defaults to `'default'`).

### E. User Preferences (`pokedex/user-preferences-v1`)
Managed by `src/stores/userPreferences/settings.ts`:

```json
{
  "spriteStyle": "default",
  "showShinySprites": true,
  "uncaughtCardStyle": "dimmed",
  "showCardLabels": true,
  "homeStrictDex": false,
  "confirmBeforeUncatch": false,
  "hiddenGameGroups": [],
  "trainerName": "Trainer",
  "trainerAvatar": "pikachu"
}
```

- When `homeStrictDex` is enabled, `usePokeApiDataStore().getCountedDexEntries()` (used by game dex lists, `getDexProgress()`, and the game card totals) excludes entries listed in `homeExcludedIds` in `src/constants/referenceData.ts` (`letsgo-kanto` -> 150, `original-sinnoh` -> 150, `isle-of-armor` -> 210, `blueberry` -> 240; `hisui` remains 242).
- Backup export/import (`AppBackupPayload`, `backupVersion: 1`) bundles `caughtData` (`version: 2`) and optional `preferences` (including `themeMode` and `gridLayoutType`) with `merge` or `replace` restore modes.

### F. Sprite Cache Purge (`pokedex/sprite-cache-opaque-purged`)
Set to `'1'` by `purgeOpaqueSpriteCache()` once opaque entries are gone from the `pokemon-sprites` cache (see section 4).

---

## 4. Sprite URLs & Offline Cache

Resolved via `getPokemonSpriteUrl(id, spriteType, isShiny = true)` (`src/utils/helpers.ts`) under:
`https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon`

- `'artwork'` (automatic `@error` fallback in `PokemonCard.vue`): `/other/official-artwork/shiny/${id}.png` (or `/other/official-artwork/${id}.png` when `isShiny` is `false`)
- `'home'`: `/other/home/shiny/${id}.png` (or `/other/home/${id}.png` when `isShiny` is `false`)
- `'default'` (default sprite style): `/shiny/${id}.png` (or `/${id}.png` when `isShiny` is `false`)

Cached offline by Workbox (`CacheFirst`, cache name `pokemon-sprites`, max `3000` entries, 1-year TTL) in `vite.config.ts`.

Every sprite `<img>` and the sprite preloader request with `crossorigin="anonymous"`. Older versions loaded card sprites without it, so installed apps can hold opaque (no-CORS) copies in `pokemon-sprites` that a CORS image rejects, which made those cards fall back to official artwork. `purgeOpaqueSpriteCache()` (`src/utils/spritePreload.ts`, started in `main.ts`) deletes those entries once and then sets `pokedex/sprite-cache-opaque-purged` to `'1'`; if Cache Storage fails it leaves the key unset and retries on the next launch.
