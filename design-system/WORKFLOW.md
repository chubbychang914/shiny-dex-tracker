# Working on the design system

This folder is the versioned copy of the Shiny Dex design system. It is also published as a design-system page on Claude: https://claude.ai/artifact/HM6UkPiLHMSfHNp4hDwjEh. `README.md` is the brand book. This file covers how to change the system.

## Layout

| Path | What | Edit by hand? |
| --- | --- | --- |
| `README.md` | Brand book: principles, themes, colour, type, spacing, motion, voice, icons | Yes |
| `tokens.json` | **Source of truth** for every colour, type style, spacing, radius, shadow and size | Yes |
| `tokens.css` | Compiled tokens | No, generated |
| `components/bundle.css` | Component styles (`sd-` classes) used by the previews | Yes, except the `@ball-map` block |
| `components/<Name>/README.md` | Guidelines for each component | Yes |
| `components/<Name>/preview.html` | Live preview card (line 1 is the `@dsCard` marker) | Yes |
| `components/Cover/preview.html` | Cover shown above the brand book | Yes |
| `assets/Logo/` | App mark | Yes |
| `preview.html` | Local preview of every card, with mode and ball switchers | Yes |
| `scripts/build-tokens.mjs` | Builds the generated files and checks contrast | Yes |

The app's `src/styles/tokens.scss` is also generated from `tokens.json`.

## Changing a token

1. Edit `tokens.json`.
2. Run `npm run ds:tokens`. It rewrites `tokens.css`, the `@ball-map` block in `components/bundle.css` and `src/styles/tokens.scss`. It also fails if any text or control pair drops below its contrast minimum in any ball and mode.
3. Preview the cards with `npm run dev`, then open http://localhost:5173/design-system/preview.html. Check the app too.

`npm run ds:check` makes no changes. It fails if a generated file is out of date or a contrast pair fails.

## Adding a ball

1. In `tokens.json`, add six tokens: `<id>-accent`, `<id>-accent-pressed`, `<id>-on-accent`, `<id>-accent-ink` (dark and light), `<id>-accent-soft` (dark and light) and `<id>-trim`.
2. Run `npm run ds:tokens`. The script finds the ball, adds it to the ball map and checks its contrast.
3. In the app, add the id to `BallTheme` (`src/types/index.ts`), `BALL_THEMES` (`src/constants/referenceData.ts`) and the pre-paint script in `index.html`.
4. Add it to the BallMark and ThemePicker previews.

## Keeping the published page in sync

The published page and this folder are two copies. People can edit the page directly. After changing either one, ask Claude to sync them. To pull edits made on the page: "pull the design system page into design-system/". To push changes from here: "publish design-system/ to the design system page". Changes made on the page don't reach `src/styles/tokens.scss` until they're pulled here and `npm run ds:tokens` is run.
