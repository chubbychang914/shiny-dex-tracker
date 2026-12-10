Toggle switches a boolean setting on immediately, with no save step.

Markup: `<label class="sd-toggle"><input type="checkbox" role="switch" aria-label="…"><span class="sd-toggle__track"></span></label>`.

- Consumer provides: checked state and an accessible name (usually the row title).
- Put it at the end of a SettingsGroup row; the whole row's text explains it.
- Don't use a toggle for actions (export, reset): those are buttons or danger rows.
