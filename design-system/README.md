Shiny Dex is a mobile-first tracker for shiny Pokémon collections, styled like a **playful collectible**: a pixel-art meadow (a deep night meadow in Dark, a flowery daytime meadow in Light) framing colourful sprites, rounded friendly type, pill-shaped controls and trading-card panels. Poké Ball red is the accent app-wide; each game's screens take on that game's colour. Things bounce a little when they land, and caught shinies get a burst of gold.

## Principles

- **The sprites are the colour.** In the PC Box, Pokémon sit framelessly on the tufted meadow: no frames, no holo, no decorative colour in grids or lists. The box stays clean so a full box reads at a glance.
- **Panels are collectibles.** Cards around the grid (game cards, stats, settings groups, the inspect card) are trading cards: a rounded rectangle with an accent-tinted frame, a light inner edge and a short toy drop shadow (`card-frame`).
- **One accent, used for state.** `accent` marks what is active, selected or caught. If everything is accented, nothing is. On a game's screens the accent *is* that game's colour.
- **Caught = shiny pops on the meadow.** Uncaught Pokémon rest softly dimmed on the grass; catching one pops it into full colour with a burst of gold pixel stars and a golden sparkle.
- **Shiny is earned.** `shiny` gold is only for shiny marks and completed dexes/boxes, never for general highlights, and no game colour is gold.
- **Thumb-first.** Controls are at least `size-tap`, primary actions sit low on the screen, and overlays are bottom sheets.

## Themes: dark and light

The mode is set as `data-theme` on `<html>`: **Dark** (the default and the fallback when `data-theme` is missing) or **Light**. It sets surfaces, ink, borders, semantic colours and the meadow scenery. Settings shows the mode picker.

To add a mode, add an entry to `color.themes` (`id`, `name`, `colorScheme`) and give every themed token a value for it, then add its meadow block in the app.

## Game colours

Each game group has a colour set: `game-<group>` (fill), `game-<group>-pressed`, `on-game-<group>` (text on the fill), `game-<group>-ink` (text on surfaces, per mode) and `game-<group>-soft`.

| Group | Game | Colour |
| --- | --- | --- |
| `plza` | Legends: Z-A | Lumiose teal |
| `sv` | Scarlet / Violet | Violet |
| `pla` | Legends: Arceus | Hisui indigo |
| `swsh` | Sword / Shield | Galar blue |
| `bdsp` | Brilliant Diamond / Shining Pearl | Pearl pink |
| `lgpe` | Let's Go | Eevee orange |

- `data-game="<group>"` on `<html>` swaps the whole accent family (`accent`, `accent-pressed`, `on-accent`, `accent-ink`, `accent-soft`) for the game's set. It is on for that game's screens: the selected game on the Games tab, its stats, and its Pokédex pages. Sheets and the TabBar follow it.
- To colour one element instead of the page (a game card in a deck, a game row on Home), put `data-game-scope="<group>"` on it.
- `ball-trim` is never swapped: a Poké Ball is always red.
- Game colours are never gold, so they can't be mistaken for shiny.

## Colour

- Page background is `surface-0`; cards, rows and groups are `surface-1`; sheets, dialogs and input tracks are `surface-2`. Don't skip a level, and don't put a surface on the same surface.
- Body text is `ink`; secondary text, dex numbers and hints are `ink-muted`. Both hold 4.5:1 on every surface in every mode.
- Fill with `accent` and put `on-accent` on it. When the accent is the text or icon itself (selected chip, active tab, ghost button), use `accent-ink`. `accent-soft` is only a background behind `accent-ink` or `ink`. The same rules hold for every game colour.
- Destructive actions use `danger` text or a `danger-fill` button with `on-danger`, and always a word. Danger and accent are both red, so the word does the work.
- `success`, `danger` and `shiny` notices always carry an icon.
- Control outlines (inputs, chips, toggles off) use `border-strong` (3:1 in both modes). Dividers and resting card edges use `border`, which is decorative.
- `npm run ds:tokens` checks every text and control pair, game colours included, in both modes.

## Type

- Everything uses **Nunito** (rounded, friendly; Google Fonts), falling back to `ui-rounded` / SF Pro Rounded and system-ui. Weights run heavy: 800 for `display` and `stat`, 700 for `title`, `heading` and `label`.
- Use `title` for app bar, sheet and dialog titles; `heading` for section and card titles; `body` for copy and rows; `label` for buttons, chips, tabs and card names; `caption` for hints.
- Dex numbers are `dex-number`: mono, tabular, always four digits (`#0025`).
- Use sentence case everywhere ("Export backup", not "Export Backup"). Pokémon, game and ball names keep their own capitals and accent: Pokémon, Pokédex, Poké Ball.

## Spacing, shape, depth

- Use the 4px scale: `space-2` between grid cards and chips, `space-3` inside cards, `space-4` for screen gutters and sheet padding, `space-5` between sections.
- Grids are 4 columns (`4×4`, 16/box) or 6 columns (`6×5`, 30/box) inside swipeable PC Box pages.
- **Pill everything you press:** buttons, inputs, chips (`radius-sm`, `radius-md` and `radius-pill` are all pills), segmented controls, toggles, progress bars.
- **Cards stay rounded rectangles:** `radius-card` (16px) for cards, tiles and framed panels; `radius-lg` for settings groups and dialogs; `radius-sheet` for the top of sheets.
- Depth comes from surface steps. `shadow-card` is the trading-card drop under framed panels; `shadow-raised` is for toggle thumbs and the selected segment; `shadow-overlay` is for sheets and dialogs.
- The TabBar is the one piece of meadow glass that floats: a frosted `meadow-dock` pill (blur, `meadow-border`, a 1px `glass-highlight` top line, `meadow-shadow` below) over the content.
- Layout fills `100dvh`: AppBar, then scrolling content with the TabBar floating over its bottom edge. Content pads its bottom by the dock's height plus its gaps, so nothing ends up hidden under it. Respect `env(safe-area-inset-top/bottom)`.

## Motion

- Controls change in 150ms (`dur-fast`); the caught slide and the TabBar droplet take 220ms (`dur-base`); sheets rise in 260ms (`dur-sheet`).
- Easings: `ease-out` for state changes; `ease-bounce` (`cubic-bezier(0.34, 1.56, 0.64, 1)`) for one overshoot on things that land; `ease-spring` (`cubic-bezier(0.22, 1.28, 0.36, 1)`) for sheets, pages and cards arriving.
- **Bouncy presses:** everything pressable squishes to 94% while held and springs back on release.
- **Box switching never waits:** a swipe or step during a box transition lands that box at once and starts the next.
- **Things that land bounce once:** tiles entering a box, a pull snapping back, the catch pop. In GSAP use `back.out` / `elastic.out`.
- **Catch burst:** marking a Pokémon caught sends six gold pixel stars out from the sprite (about 440ms), then it rests.
- **Sheets and pages spring:** bottom sheets, game cards and page moves overshoot a touch as they arrive.
- UI chrome never loops: an animation always ends. Loading placeholders may pulse.
- With `prefers-reduced-motion`, states change instantly and nothing bounces, bursts or springs.

## HD-2D

The whole app is a pixel diorama seen through a lens: pixel sprites and pixel scenery with real depth, light and air around them. The `hd-*` tokens carry it.

- **Light:** a warm key light falls from the top-left. On 2D screens it shows as two soft `hd-light` shafts over the meadow and as a light wash across the top of every card panel (`card-frame`). In 3D it is a sun that casts soft shadows, sprites included.
- **Lens:** a tilt-shift focus. 2D screens soften the meadow at the top and bottom of the screen; 3D views blur away from the focused Pokémon. The edges darken in an `hd-vignette`. Text and controls are never blurred.
- **Depth behind layers:** sheets and dialogs blur what sits behind their scrim.
- **Glow:** only light sources bloom: night windows and the shiny gold. A caught sprite in the PC Box has a faint `hd-glow` halo behind it; every sprite stands on a soft `hd-contact` shadow.
- Atmosphere sits between the meadow ground and the content and never takes a tap.

## 3D views

three.js is used where depth adds something, and only there: the long-press **inspect** view (a Pokémon on a pedestal in the meadow in front of the Pokémon Center, with its evolution chain, level-up moves and Pokédex entry) the **shiny garden** meadow island on Home (a grounded circular vibrant green grass island with an earthy dirt cutaway rim, a central 3D Pokémon Center on a warm pale stone courtyard with stepping stones, a pixel pond with pebbles, lily pads and reeds, back/side voxel trees and wildflowers, subtle drifting fireflies/petals, and up to 6 enlarged shinies roaming the grass around the pond and opening inspect on tap), and the **Games rooms**: a row of open corner-room dioramas, one per game, its box legendaries wandering inside, that slides to the next game as you swipe or tap the arrows.
- Each room's back wall is its `game-*` colour with the game's name painted on in Nunito; the left wall is a lighter tint with a window onto a pixel backdrop of that game's world. Every edge gets a thin `meadow-outline` ink line, and the tilt-shift stays light so the room reads sharp. The front room gets a warm lamp. Tapping it dives in and the stats page springs out of it.

- All use the HD-2D lens: tilt-shift, soft sun shadows, depth haze and a warm grade (bloom and vignette only where the scene is opaque).
- Holding a PC Box tile fills a thin, faint gold ring around the sprite; inspect opens when the ring closes.

- 3D scenes are lazy-loaded, so the dex pages never pay for them.
- They use the same pixel meadow: `NearestFilter` canvas textures, the toon-shaded Pokémon Center, trees and tufts, with colours read from the live tokens, so they follow the mode and game colour.
- Camera moves use the same easings as the UI. Opening inspect shuts a Poké Ball over the page (red top, white bottom, a dark seam and a plain button). The halves glide shut without a bounce and hold still while the scene builds out of sight, then part on the finished meadow, already at rest at ground level, with no camera pan. The card rises just after. Closing drops the card, shuts the ball again and opens it on the grid. Nothing grows out of the ground.
- 3D scenes may have ambient life (shinies wandering the garden) only while visible; rendering stops off-screen. Under reduced motion the camera cuts instead of moving and nothing wanders.
- Holo foil is for the 3D views and the inspect card only, never the PC Box grid.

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
- The app mark is `assets/Logo/pokeball.svg`, a full-colour Poké Ball for the PWA icon and About screen. Inside the UI, draw the ball with BallMark so it follows the tokens.
- Pokémon sprites come from PokeAPI at runtime. They aren't stored in this system; previews use a neutral silhouette.
