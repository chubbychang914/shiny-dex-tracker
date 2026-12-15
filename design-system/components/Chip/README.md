Chips are multi-select filters (status, region, type) inside the filter sheet.

Markup: `<button class="sd-chip" aria-pressed="false">Kanto</button>` inside `.sd-chips`. Selected: add `.is-selected`, set `aria-pressed="true"` and prepend a 16px check icon, so selection never relies on colour.

- Consumer provides: label, selected state.
- One-of-many choices use SegmentedControl instead.
- Chips are pills (`radius-sm`) and squish on press like every other control.
- Type chips stay plain text; don't recolour them per type (it fights the accent). On a game's screens the selected chip takes the game colour automatically.
