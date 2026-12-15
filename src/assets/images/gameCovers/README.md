# Game case covers

Official Nintendo Switch box art. **Not used by the app**: the `/game-dex` rooms and their fallback trading cards are built in code (`src/components/organisms/games/GameRooms.vue`, `GameCardDeck.vue`). The files are kept for reference.

Name each file after its `GAME_ICONS` key (`.jpg`, `.png` or `.webp`), portrait front insert, ~512 px wide, under ~100 KB:

| Group | Files |
| :--- | :--- |
| `plza` | `plZA` |
| `sv` | `scarlet`, `violet` |
| `pla` | `plArceus` |
| `swsh` | `sword`, `shield` |
| `bdsp` | `bDiamond`, `sPearl` |
| `lgpe` | `lgPikachu`, `lgEevee` |

Current files are the North American packshots from the official game sites (`legends.pokemon.com`, `scarletviolet.pokemon.com`, `swordshield.pokemon.com`, `pokemonletsgo.pokemon.com`, and `diamondpearl.pokemon.com` for Arceus), resized to 512 px and encoded with `cwebp -q 80`. `plArceus` is only available at 196 px, so it is kept at that size. `bDiamond` / `sPearl` are missing because the official site only has angled 3D renders, so BDSP still uses the drawn case.

Box art © Nintendo / Creatures / GAME FREAK / The Pokémon Company.
