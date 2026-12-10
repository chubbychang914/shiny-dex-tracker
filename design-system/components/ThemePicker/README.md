ThemePicker sets the two appearance settings: mode (System, Light, Dark) and ball.

Markup: a SegmentedControl for mode, then `.sd-theme-picker[role=radiogroup]` with `button.sd-theme-option[role=radio]`, each holding a large BallMark with its own `data-ball` and the ball's name. The selected ball gets `.is-selected` and `aria-checked`.

- Consumer provides: the mode and ball lists and the current values. Choosing writes `data-theme` (the resolved mode) and `data-ball` on `<html>` and saves both.
- System mode listens to `prefers-color-scheme` and updates live.
- Adding a ball to the system adds an option here; nothing else changes.
- Changes apply instantly, so the user sees the real UI rather than a mock.
