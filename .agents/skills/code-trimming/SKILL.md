---
name: code-trimming
description: >-
  Trim redundant or unused code only when the change fixes a real defect,
  deletes code nothing calls, or removes duplication that is likely to drift
  into a bug. Use when the user asks to scan for redundant, unused, or
  unnecessary code, clean up the codebase, or trim code without making
  changes for their own sake.
---

# Code trimming

You can reshuffle if it brings a lot of benefits. Do not make changes just for the sake of making changes. Prioritize readability over simplicity.

A change earns its place when it removes a defect, deletes code with no caller, or stops two copies of logic from drifting apart. "Cleaner", "more DRY", or "one less helper inline" is not a benefit on its own.

## Decide before editing

For each candidate, write one sentence naming the defect, the missing caller, or the drift that has already happened. If that sentence is only about structure, leave the code.

Then make the smallest edit that captures that benefit. Do not rewrite a component, extract a module, or rename classes along the way.

## Change

- **No caller.** Nothing imports it, no test mounts it, and it is not a public design-system or storage API. Delete it, and update docs or skills that still name the file.
- **Unread input.** A prop, argument, or branch is declared and a caller passes it, but the implementation never reads it. Wire the existing API. Do not rebuild the component to do it.
- **Drift that matters.** Two copies of the same rule have already diverged, or they are long enough that the next edit will miss one and cause a user-visible bug. Share them only when the shared form is as easy to read as the copy you replace.

## Leave alone

- A helper, composable, or component whose only effect is to move working code into a new file.
- A local one-liner (clamp, boolean read, short confirm copy) used twice in the same area.
- Two explicit templates that differ on purpose. A `v-for` or dynamic component is not an improvement when the explicit markup is easier to check.
- Code that looks unused but is an API other work depends on. In this repo, leave:
  - Design-system SCSS mixins and token aliases in `src/styles/variable.scss`, including ones no component uses yet (`text-display`, `$OnBand`, `$SizeAppbar`, `$SizeTabbar`). `src/styles/tokens.scss` is generated.
  - Icon entries in `src/constants/icons.ts` that belong to the design-system set (`trash`).
  - `url` on `ALL_POKEDEX_GROUPS` entries. `add-game-dex` requires it.
  - Legacy fields on `StructuredPokemonData` and the `caught-pokemon-data` → `pokedex/caught-data-v2` and `national-dex` → `national` migrations.
  - `defineOptions({ name })` for `NationalDexView` and `GameDexDetailView`. `App.vue` keep-alive matches those names. Do not merge the two views; one uses `onActivated`, the other watches the route param.
  - The empty Home meadow placeholder in `_HomeView.vue`.
  - `height: 100vh` before `height: 100dvh` in `App.vue`. The first is the fallback.
  - One-line preference setters on the user-preferences stores. They are the public API.
  - Separate canvas painters in `switchCaseTexture.ts` and `pokemonCenterTexture.ts`. Do not unify them.
  - Unused art assets kept on purpose: `pokemonCenterTexture.ts` (and its spec) and the `hero` variant of `PixelDioramaHeader.vue`. They outlived the removed hold-to-inspect diorama for reuse.
- Generated data (`public/raw-pokemon-data.json`, `public/data/`), `src/config/version.ts`, and `vite.config.ts`, unless the user asked.

## Examples

**Delete.** `TrackProgressCard.vue` had no importer. Game progress is `GameDexStats.vue`. Home does not mount the card. Deleting it, and retargeting the docs that named it, is the whole change.

**Wire, do not rewrite.** A caller passed `variant="hero"` plus a subtitle to `PixelDioramaHeader`, which only branched on `interactive` (default `true`), so it rendered a box-jump button and dropped the subtitle. The fix was the existing condition: `interactive && variant !== 'hero'`. The compact and hero scenes stay duplicated because their tree and center sizes differ, and the explicit markup is easier to read.

**Skip.** These only relocated working code:

- A shared Poké Ball placeholder component for the card and other sprite overlays. The card test pins `.pokemon-tile__placeholder`.
- A `useShinySprite` composable for the artwork fallback. Each caller still owns its own `<img>` and load state.
- A shared unmark-shiny confirm helper. The option object is short and sits next to the toggle.
- `clampBoxIndex` in `dexBox.ts` and `readBoolean` in preference sanitizing.

## After the edit

- Run `npm run type-check`, `npm run test:unit -- --run`, and `npm run lint`.
- Browser-check when a rendered path changed. Follow `testing-and-verification`. Deleting a component nothing mounts does not need a browser pass. A behavior fix does, on the path that was wrong and on the path that must stay the same.
- If you edit this skill or any other under `.agents/skills/`, run `npm run sync:skills`.
