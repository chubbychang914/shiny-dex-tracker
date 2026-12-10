SegmentedControl picks one of 2–4 short options (layout, sort, status).

Markup: `.sd-segmented[role=radiogroup]` with `button.sd-segmented__option[role=radio]`; the chosen one has `.is-selected` and `aria-checked="true"`.

- Consumer provides: options (one or two words each), the selected value.
- More than four options or long labels: use a settings row that opens a sheet.
