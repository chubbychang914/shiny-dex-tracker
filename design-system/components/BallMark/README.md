BallMark is the app's identity glyph: a Poké Ball drawn from the theme tokens accent, ball-band, ball-trim and seam.

Markup: `<span class="sd-ball" role="img" aria-label="Poké Ball"><span class="sd-ball__trim sd-ball__trim--l"></span><span class="sd-ball__trim sd-ball__trim--r"></span></span>`. Sizes: default 32px, `--sm` 20px, `--lg` 56px, or set `--ball-size`.

- It always draws the Poké Ball, in the current mode's tokens.
- Use it as the progress-card icon, the app-bar mark and the empty-state mark. Not as a loading spinner and not as decoration in lists.
- Always give it an accessible name, or `aria-hidden="true"` when a text label sits beside it.
