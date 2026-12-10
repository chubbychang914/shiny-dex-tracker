SettingsGroup is an inset list of rows on the Settings screen.

Markup: `.sd-group-label` above `.sd-group` containing `.sd-row`s. A row holds `.sd-row__text` (`__title`, optional `__hint`) and one trailing control: Toggle, `.sd-row__value` + chevron (opens a sheet), or nothing. Destructive rows: `.sd-row--danger` inside `.sd-group--danger`.

- Consumer provides: rows, each with title, optional hint, trailing control.
- Groups are separated by space-5; rows by a hairline `border`.
- Keep the danger group last on the screen.
