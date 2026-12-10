ConfirmDialog asks before a destructive or hard-to-undo action.

Markup: `.sd-scrim` and `.sd-dialog-layer` with `.sd-dialog[role=alertdialog]`: `__title` as a question, `__message` naming exactly what changes, and `__actions` with the safe choice (secondary) first and the action (danger or primary) second.

- Consumer provides: title, message, confirm and cancel labels, variant (danger or primary).
- Button labels are verbs ("Remove" / "Keep"), never "OK" / "Cancel".
- Initial focus goes to the safe button.
