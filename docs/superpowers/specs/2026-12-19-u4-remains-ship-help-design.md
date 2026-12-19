# Room remains drawn as a rotted body; ship help in Ultima IV

Owner's decisions, 2026-12-19 (playtest F12, issue #20; F36, discussion #29).

## Why

- **Remains.** Five dungeon rooms hold 1985's sleeper tile (0x38) on their
  floor: Covetous room 0 (4), Deceit room 12 (2), Destard room 9 (3),
  Hythloth room 5 (3), Shame room 1 (1). Ultima IV has no remains tile; 1985
  reused its figure lying sprawled (the sleeper), and it blocks. Remastered drew
  it as Ultima V's corpse (a red splatter), which looked like floor - what the
  playtester walked into. None of the 13 blocks a way through a room.
- **Ships.** After losing a ship, finding a pirate to take one from is slow:
  1985 spawns a sea creature 1 time in 8 when a spawn lands on water, a pirate
  a quarter of those. Ultima III's port already helps ("ship help",
  `ultima3/web/src/game/pirates.ts`).

## Design

### 1. Remains keep blocking (revised 2026-12-19)

First built walkable (sections as first approved), then reverted on the owner's
second look: every original look draws 0x38 as a body lying sprawled, which
reads as something in the way - 1985's blocking fits it. Only Remastered's art
misled. The rooms block as 1985's in every rule set.

### 2. Remastered draws them as a rotted body (revised 2026-12-19)

- Below ground the room sleeper is drawn as Ultima V's body asleep (0x11E,
  already shipped) recoloured at load into a cell of its own (`remains`, past
  the shots' cells), as the red sphere is: by EGA index, green tunic (2) to
  0x4A5A3A, red legs (4) to 0x5A2A20, brown skin (6) to 0x8A9A70, grey hair (8)
  to 0x3A3A3A - "rotted", the owner's pick of six samples. A body no one would
  step on, and not Ultima V's own figure.
- Ultima V's corpse (0x11F) is no longer drawn, so no longer shipped
  (`npm run u4bake`). The Retro looks keep 1985's tile.

### 3. Ship help (Story and Modern; not Classic)

Ported from Ultima III's `pirates.ts`; no setting of its own - on with the
Story and Modern rules, off with Classic (1985's spawning untouched).

- **Due** when: the party is in Britannia (location 0), on foot or horseback
  or balloon-less on land, beside water a ship sails (a square west, north, east or
  south of tile 0x00-0x01); no ship (a monster slot's tile 0x10-0x13) and no pirate
  within `PIRATE_REACH` = 16 squares; `PIRATE_WAIT` = 150 turns passed since
  the last pirate sent; and the Avatar at level 3 or more (hit points 300+:
  the beginner gate).
- **Sent**: a pirate (base 0x80, facing toward the party) put on sea water
  7-12 water-moves from the coast beside the party, more than 5 squares from
  the party each way it is seen (out of the 11x11 view), inside the window
  (`inWindow`) so it is not let go, on no other creature's square.
- **Slot**: the first empty of the four wanderer slots (0-3); with all four
  taken, the one farthest from the party (not a pirate) gives its place.
- Checked every turn on Britannia's map, before 1985's one-in-sixteen spawn,
  without drawing from the random numbers under Classic.
- The wait counter lives on the game in memory; a reload starts it again.
- Not ported: Ultima III's ship limit and keeping ships through a reset
  (Ultima IV resets nothing).

## How it is checked

- The art test (`sleeperArt.test.ts`): the room sleeper drawn as the `remains`
  cell, the body asleep's shape with none of its colours left;
  `remastered.test.ts` (0x11F no longer shipped) and `u4bake.test.ts` pass
  after the re-bake. Blocking is 1985's, unchanged.
- Ship help: sent on the coast with no ship near; none with a ship or pirate
  near, inland, aboard ship, under level 3, within the wait, or under Classic;
  the farthest creature replaced when the four slots are full; the pirate out
  of view and inside the window, joined to the party's side by water four ways
  (a pirate sails no other); water met at a corner alone no coast.
- Full suites, lint, format.
