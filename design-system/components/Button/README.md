Buttons trigger one action; the label says the verb ("Mark caught", "Export backup").

Markup: `<button class="sd-btn sd-btn--primary">`. Variants: `--primary` (accent fill, one per screen or sheet), `--secondary` (surface-2 with border-strong, the default for everything else), `--ghost` (accent-ink text, low-emphasis links like "Reset filters"), `--danger` (danger-fill, only for destructive confirms). Add `--block` for full width. An optional leading `.sd-icon` SVG goes before the label.

- Consumer provides: the label, an optional 20px icon, `disabled` when the action can't run.
- Buttons are pills (`radius-md`). They squish to 94% while pressed and spring back with `ease-bounce`.
- Minimum height is `size-tap`; never shrink it.
- Do not put two primary buttons side by side; pair primary with secondary.
- Danger buttons always carry a word (Remove, Reset). Never icon-only.
