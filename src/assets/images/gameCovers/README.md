# Game case covers

Official Nintendo Switch box art for the `/game-dex` carousel, picked up automatically by `GAME_COVERS` in `src/constants/referenceData.ts`.

Name each file after its `GAME_ICONS` key (`.jpg`, `.png` or `.webp`), portrait front insert, ~512 px wide, under ~100 KB:

| Group | Files |
| :--- | :--- |
| `plza` | `plZA` |
| `sv` | `scarlet`, `violet` |
| `pla` | `plArceus` |
| `swsh` | `sword`, `shield` |
| `bdsp` | `bDiamond`, `sPearl` |
| `lgpe` | `lgPikachu`, `lgEevee` |

A case uses its covers only when every version's file is present (two-version groups are split diagonally); otherwise it falls back to the drawn case.

Box art © Nintendo / Creatures / GAME FREAK / The Pokémon Company.
