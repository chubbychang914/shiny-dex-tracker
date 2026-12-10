Shiny Dex is a mobile-first tracker for shiny Pokémon collections. The interface is a cozy pixel-art meadow (pastel blue daytime pasture or starry twilight meadow) framing colourful sprites, frosted meadow-glass cards, and the user's chosen Poké Ball accent. Every theme is a ball: change the ball and the dock highlight, buttons, selection, active box dot, and caught badges change with it, while layout, type and spacing stay the same.

## Principles

- **The sprites are the colour.** Pokémon sit framelessly on the tufted meadow; frosted cards stay neutral and translucent. Never add noisy decorative colour to grids or lists.
- **One accent, used for state.** `accent` marks what is active, selected or caught. If everything is accented, nothing is.
- **Caught = shiny pops on the meadow.** Uncaught Pokémon rest softly dimmed on the grass; caught shinies pop in full colour with golden pixel sparkles, a warm ground halo, and a mini pixel Poké Ball badge.
- **Shiny is earned.** `shiny` gold is only for shiny marks and completed dexes/boxes, never for general highlights.
- **Thumb-first.** Controls are at least `size-tap`, primary actions sit low on the screen, and overlays are bottom sheets.

## Themes: mode × ball

Two independent settings on `<html>`:

- **Mode** is `data-theme`: `dark` or `light`. The user picks System, Light or Dark; System follows `prefers-color-scheme`. It changes surfaces, ink, borders and semantic colours.
- **Ball** is `data-ball`: `pokeball` (default), `greatball`, `masterball`, `safariball`. It changes only `accent`, `accent-pressed`, `on-accent`, `accent-ink`, `accent-soft` and `ball-trim`, which `bundle.css` remaps to that ball's tokens (`greatball-accent`, `greatball-accent-ink` …). Any ball works in either mode.

Components only ever read the semantic names (`accent`, `accent-ink` …), never a ball token directly.

To add a ball, add six tokens to `tokens.json`: `<ball>-accent`, `<ball>-accent-pressed`, `<ball>-on-accent`, `<ball>-accent-ink` (dark and light), `<ball>-accent-soft` (dark and light) and `<ball>-trim`. Then add its `[data-ball]` block to the ball map in `bundle.css`, and add its id to the app's ball list. Check `<ball>-on-accent` on `<ball>-accent`, and `<ball>-accent-ink` on all three surfaces in both modes, at 4.5:1. A ball with a black or yellow top (Ultra, Quick) sets `<ball>-on-accent` to a dark ink.

## Colour

- Page background is `surface-0`; cards, rows and groups are `surface-1`; sheets, dialogs and input tracks are `surface-2`. Don't skip a level, and don't put a surface on the same surface.
- Body text is `ink`; secondary text, dex numbers and hints are `ink-muted`. Both hold 4.5:1 on every surface in every theme.
- Fill with `accent` and put `on-accent` on it. When the accent is the text or icon itself (selected chip, active tab, ghost button), use `accent-ink`. `accent-soft` is only a background behind `accent-ink` or `ink`.
- Destructive actions use `danger` text or a `danger-fill` button with `on-danger`, and always a word. In the Poké Ball theme danger and accent are both red, so the word does the work.
- `success`, `danger` and `shiny` notices always carry an icon.
- Control outlines (inputs, chips, toggles off) use `border-strong` (3:1 in both modes). Dividers and resting card edges use `border`, which is decorative.

## Type

- `display`, `title` and `stat` use the display family (Outfit, from Google Fonts, falling back to Avenir Next and system-ui). Everything else uses the system sans, so the app feels native and loads fast.
- Use `title` for app bar, sheet and dialog titles; `heading` for section and card titles; `body` for copy and rows; `label` for buttons, chips, tabs and card names; `caption` for hints.
- Dex numbers are `dex-number`: mono, tabular, always four digits (`#0025`).
- Use sentence case everywhere ("Export backup", not "Export Backup"). Pokémon, game and ball names keep their own capitals and accent: Pokémon, Pokédex, Poké Ball.

## Spacing, shape, depth

- Use the 4px scale: `space-2` between grid cards and chips, `space-3` inside cards, `space-4` for screen gutters and sheet padding, `space-5` between sections.
- Grids are 4 columns (`4×4`, 16/box) or 5/6 columns (`Box`, 30/box) inside swipeable PC Box pages.
- Use `radius-md` for cards, buttons and inputs; `radius-lg` for settings groups and dialogs; `radius-sheet` for the top of sheets; `radius-pill` for segmented controls, toggles, progress bars and balls. Chips use `radius-sm`, so they read as filters, not buttons.
- Depth comes from surface steps. `shadow-raised` is only for toggle thumbs and the selected segment; `shadow-overlay` is only for sheets and dialogs.
- Layout fills `100dvh`: AppBar, scrolling content, TabBar. Respect `env(safe-area-inset-top/bottom)`.

## Motion

- Controls change in 150ms and the caught slide takes 220ms, both on `cubic-bezier(0.2, 0.8, 0.2, 1)`. Sheets rise in 260ms.
- With `prefers-reduced-motion`, states change instantly.
- Nothing loops or bounces. The caught slide is the only flourish.

## Focus and accessibility

- Every interactive element shows a 2px solid `focus` ring with a 2px offset. The offset keeps it on the surface, not on the accent.
- Caught state is exposed as `aria-pressed` on the card, chips use `aria-pressed` plus a check icon, and radio-like controls use `role="radio"` and `aria-checked`.
- Sheets and dialogs trap focus and return it to whatever opened them.

## Voice

Write like a fellow collector: short, plain and specific.

- Name the thing: "Remove Shiny Gengar?", "Unmark Gengar (#0094) from the National group."
- Buttons are verbs: Remove / Keep, Export backup, Reset filters. Never OK / Cancel.
- Counts read "412 / 1025". Completion reads "Hisui complete — 242 / 242".
- Address the user as "you", sparingly. No exclamation marks and no emoji in UI copy.

## Iconography

- Use outline icons on a 24px grid: 1.75px stroke, round caps and joins, `currentColor`. Draw them at 20px inline, 22px in the TabBar and 24px in the AppBar. The component previews show the set: search, close, filter, chevron, back, check, home, dex, games, settings, trash, grid.
- The shiny sparkle is the only filled icon and is always `shiny` or `on-shiny`.
- The app mark is `assets/Logo/pokeball.svg`, a full-colour Poké Ball for the PWA icon and About screen. Inside the UI, draw the ball with BallMark so it follows the theme.
- Pokémon sprites come from PokeAPI at runtime. They aren't stored in this system; previews use a neutral silhouette.
