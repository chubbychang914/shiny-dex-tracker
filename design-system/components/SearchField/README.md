SearchField filters the visible dex by name or number as the user types.

Markup: `label.sd-search` with a search icon, `<input type="search">` and a `.sd-search__clear` button shown only when there's text.

- Consumer provides: value, placeholder ("Search name or #"), debounced change handler (~200ms).
- Clearing restores the full list and keeps focus in the field.
