ProgressCard summarises one dex group on Home and links into it.

Markup: `a.sd-progress-card` with a head (BallMark, `__title`, `__meta`, chevron), a `__stat` count and an `.sd-progress` bar whose `__fill` width is the percentage. Add `.is-complete` at 100%: the bar and count turn shiny.

- Consumer provides: dex name, a meta line (region or the DLC dexes that share the group), caught and total counts, the target route.
- The bar has `role="progressbar"` with `aria-valuenow`/`aria-valuemax`.
- The card is a trading-card panel (`card-frame`) and takes its game's colour with `data-game-scope="<group>"`, so the frame, bar and chevron follow the game.
- Shiny is reserved for completion; don't use it for partial progress.
