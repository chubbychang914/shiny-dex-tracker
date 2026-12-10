AppBar is the top bar of every screen, painted in the ball's accent with a seam underneath.

Markup: `header.sd-appbar` with an optional leading `.sd-icon-btn` (back), `.sd-appbar__title`, then up to two trailing icon buttons (layout, filters).

- Consumer provides: title, optional back target, trailing actions with `aria-label`s.
- Height is size-appbar plus `env(safe-area-inset-top)`.
- Titles ellipsize; never put a SearchField inside the bar, put it under it.
