TabBar is the bottom navigation between the four top-level views.

Markup: `nav.sd-tabbar` with `button.sd-tabbar__item`, each a `.sd-tabbar__pill` icon and a label. The current tab gets `.is-active` and `aria-current="page"`.

- Consumer provides: 3–5 destinations, each with an icon and a one-word label.
- Height is size-tabbar plus `env(safe-area-inset-bottom)`.
- Labels are always shown; no icon-only tabs.
