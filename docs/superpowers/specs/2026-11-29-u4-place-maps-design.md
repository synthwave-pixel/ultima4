# Ultima IV place maps (Ultima V's #84, for Ultima IV)

Owner-approved 2026-11-29: "We should absolutely be tracking maps in u4 like we do in u5"; a gem's Peer does not map
a town ("walking only"); saves from before start blank ("there are no saves other than what we are using for testing").

## Intent

A player can look back at the towns and dungeon levels they have walked, as in Ultima V: from the world map (A on a
place's mark), from the journal (X: View, then A), and - while inside - as the map's first page.

## What is built

- **Towns, castles, villages (places 1-16):** each square the view shows (play.ts refresh's raycast, UNSEEN left out)
  is marked in `U4Game.fog`'s place record (`Fog.markPlace(location, floor - 1, x, y)`), per floor: Lord British's
  castle keeps its two floors apart. Already saved with the fog (no save change). Peer at a gem marks nothing.
- **Dungeons (17-24, the Abyss included):** the record U4 already keeps for its in-view map (`U4Game.mapped`, SEEN
  and FOUND per cell per level). A trap or secret door shows only once found, as on the in-view map.
- **Pictures (512 px, as Ultima V's):** a town level from its file (`<PLACE>.ULT`, `LCB_2.ULT` for the castle's upper
  floor), 16 px a square in the look's art (Remastered's figure, else the screen's EGA tile), unseen squares dark, the
  party's mark (blinking) where it stands. A dungeon level drawn as Ultima V draws its own (`ui/interiorMap.ts`
  dungeonPicture; owner, 2026-11-29: "draw the dungeons so they look like the u5 dungeons"): the in-view map's own look,
  Remastered's cobbles and its rock in the dungeon's light, else PC EGA's; where the party is on the level, its passages
  unrolled round it and the party's mark (steady) in the middle, as many cells out as they reach (seven where the level
  loops); else the level's 8 by 8 in a nine-cell frame. From the live level where the party is in that dungeon, else
  the `.DNG` file.
- **Where:** the world map's `here` (the place the party is in, out of a fight) and `placeMap` (A on a mark of a place
  entered); levels listed top down, those seen only; up and down step through them. Map, and `#`, offered below ground
  too (they were not).
- **Loading a save** merges its maps into what is known (Ultima V's), never forgets.

## Not built

Maps of a dungeon's rooms, the shrines, the Codex chamber; a seed for older saves.

## Approaches considered

1. Reuse Ultima V's `ui/interiorMap.ts` pictures by widening them (a shared-file change, upstream first).
2. Ultima IV's own small picture module beside its world map (`u4/ui/placeMaps.ts`), Ultima V's viewer as is. **Chosen**:
   no shared file changes, Ultima IV's tiles and dungeon looks are its own.
3. Fold dungeons into `Fog` too: `Fog.placeSize` would make 32 by 32 records for them, and U4's FOUND bit has no home there.
