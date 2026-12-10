BallMark is the app's identity glyph: a Poké Ball drawn from the theme tokens accent, ball-band, ball-trim and seam.

Markup: `<span class="sd-ball" role="img" aria-label="Great Ball"><span class="sd-ball__trim sd-ball__trim--l"></span><span class="sd-ball__trim sd-ball__trim--r"></span></span>`. Sizes: default 32px, `--sm` 20px, `--lg` 56px, or set `--ball-size`.

- It follows the current ball. Put `data-ball="<ball id>"` on the element itself to draw a specific ball (ThemePicker does this).
- Use it as the theme swatch, the progress-card icon and the empty-state mark. Not as a loading spinner and not as decoration in lists.
- Always give it an accessible name, or `aria-hidden="true"` when a text label sits beside it.
