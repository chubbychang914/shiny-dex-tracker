BottomSheet is the overlay for filters and secondary settings; it rises from the bottom over a scrim.

Markup: `.sd-scrim` then `section.sd-sheet[role=dialog]` with `__grabber`, `__head` (title + close), scrolling `__body` of titled sections, and an optional sticky `__foot` with a secondary and a primary button.

- Consumer provides: title, body content, footer actions; closes on scrim tap, close button, Escape and swipe down.
- The sheet rises in `dur-sheet` on `ease-spring`, overshooting a touch as it lands; under reduced motion it appears instantly.
- Max height 85% of the viewport; the body scrolls, the head and foot don't.
- Trap focus inside while open and return it to the trigger on close.
