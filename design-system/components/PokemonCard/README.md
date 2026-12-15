PokemonCard is one tile in the dex grid; tapping it toggles caught for the current dex group.

Markup: `.sd-card` containing two `.sd-card__half` (`--top`, `--bottom`), `.sd-card__num`, `.sd-card__body` (the sprite `<img>`), `.sd-card__name`. States: `.is-caught` closes the ball around the sprite (accent top, ball-band bottom, seam between, slide 220ms); `.is-dimmed` greys uncaught sprites when the user prefers it; `--mini` hides number and name. Optional `.sd-card__shiny` sparkle in the corner.

- Consumer provides: the sprite URL (with `loading="lazy"` and an artwork fallback on error), the 4-digit dex number, the display name, caught state.
- Lay cards out in `.sd-grid`: 3 columns on phones, 6 from 768px, gap space-2.
- The card is a toggle: `role="button"`, `aria-pressed` mirrors caught, Enter/Space toggle.
- Un-catching goes through ConfirmDialog when the user has "Confirm before un-catching" on.
- Long names shrink to the caption size, then ellipsize. Never wrap to two lines.
- Catching plays the catch burst: six gold pixel stars fly out from the sprite (about 440ms) as it pops in with `ease-bounce`. Nothing in the grid loops.
- The tile stays frameless on the meadow: no trading-card frame and no holo in the grid.
- Long-press (450ms, cancelled by a drag) or `I` opens the 3D inspect view instead of toggling caught.
