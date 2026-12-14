# Board model inventory

These are the imported models for the pawn comparison at `/playtest/pawns`. All three model packs are CC0. Their original license files are included with the models.

| Use | Asset | Local path from the project root |
| --- | --- | --- |
| Board prop | Gold coin stamped 1 | `public/board/models/kaykit/coin_1_gold.gltf` |
| Board prop | Six-sided die | `public/board/models/kaykit/D6_A.gltf` |
| Player pawn | Classic pawn | `public/board/models/kaykit/pawn_A_blue.gltf` |
| Player pawn | Meeple | `public/board/models/kaykit/meeple_blue.gltf` |
| Player pawn | Small sailboat | `public/board/models/pirate/ship-small.glb` |
| Player pawn | Space racer | `public/board/models/space/craft_racer.glb` |

Keep the KayKit `.bin` files and `boardgame_bits_texture.png` beside their `.gltf` files. Keep `pirate/Textures/colormap.png` in place for the sailboat. The space racer is self-contained.

## Full packs for the terrain chat

| Pack | Local archive | Other models visible in the pack preview |
| --- | --- | --- |
| [KayKit Board Game Bits Free](https://kaylousberg.itch.io/board-game-bits) | `C:/Users/Edgar/Downloads/KayKit_BoardGameBits_1.0_FREE.zip` | Houses, flags, tokens, dice, dominoes |
| [Kenney Pirate Kit](https://kenney.nl/assets/pirate-kit) | `C:/Users/Edgar/Downloads/kenney_pirate-kit.zip` | Palm trees, rock clusters, docks, fort walls, turrets |
| [Kenney Space Kit](https://kenney.nl/assets/space-kit) | `C:/Users/Edgar/Downloads/kenney_space-kit.zip` | Rocks, ground tiles, habitat modules, rover, modular rocket parts |

The [Quaternius Platformer Game Kit](https://quaternius.com/packs/ultimateplatformer.html) is a source for the previously suggested buzzer, key, and gem. Its Google Drive download failed, so those models are pending a local copy.

## Scenery on the main board

The live board uses the same CC0 Kenney Pirate Kit for its ridge tower and walls, dock, sailboat, palms, and rock clusters. Their GLBs and shared texture live in `public/board/models/pirate/`. The sailboat also appears in the pawn comparison.
