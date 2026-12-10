Notice is an inline status message after an action (backup saved, import failed, dex completed).

Markup: `.sd-notice` plus `--success`, `--danger` or `--shiny`, with a leading icon and one sentence. Use `role="status"` for success and shiny, `role="alert"` for danger.

- Consumer provides: variant, message.
- Every notice has an icon and words; colour alone never carries the meaning.
- Shiny is only for completing a dex.
