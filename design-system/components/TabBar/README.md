TabBar is the bottom navigation between the four top-level views. It is a floating meadow-glass dock.

Markup: `nav.sd-tabbar` holding one `span.sd-tabbar__droplet` (`aria-hidden`) and a `button.sd-tabbar__item` per destination, each a `.sd-tabbar__pill` icon and a label. The current tab gets `.is-active` and `aria-current="page"`; set `--sd-tabbar-active` on the nav to its index (and `--sd-tabbar-count` if it isn't 4).

- Consumer provides: 3–5 destinations, each with an icon and a one-word label.
- The dock is a pill `size-tabbar` tall, floating `space-2` above `env(safe-area-inset-bottom)` with `space-3` side gutters. It sits over the content, so the scrolling area pads its bottom by the dock height plus those gaps.
- Glass: `meadow-dock` fill with a backdrop blur, a `meadow-border` edge, a 1px inset `glass-highlight` top line and a `meadow-shadow` below. Without backdrop-filter support, fall back to `meadow-panel`. No glossy sheen.
- The droplet is the active marker: `accent-soft` fill with the same edge and highlight. It slides between tabs in `dur-base` on `ease-out`, with no overshoot (the dock stays calm), and moves instantly under `prefers-reduced-motion`.
- Labels are always shown; no icon-only tabs.
