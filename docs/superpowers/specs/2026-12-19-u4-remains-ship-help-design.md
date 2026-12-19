# Room remains walkable and drawn as bones; ship help in Ultima IV

Owner's decisions, 2026-12-19 (playtest F12, issue #20; F36, discussion #29).

## Why

- **Remains.** Five dungeon rooms hold 1985's sleeper tile (0x38) on their
  floor: Covetous room 0 (4), Deceit room 12 (2), Destard room 9 (3),
  Hythloth room 5 (3), Shame room 1 (1). Ultima IV has no remains tile; 1985
  reused the bed. It blocks the party and the creatures, which nobody wants,
  and Remastered draws it as Ultima V's corpse (a red splatter). None of the 13
  blocks a way through a room: making them walkable only adds 13 squares of
  floor.
- **Ships.** After losing a ship, finding a pirate to take one from is slow:
  1985 spawns a sea creature 1 time in 8 when a spawn lands on water, a pirate
  a quarter of those. Ultima III's port already helps ("ship help",
  `ultima3/web/src/game/pirates.ts`).

## Design

### 1. Remains walkable in dungeon rooms, every rule set

- In a dungeon room's fight (`Battle.room` set), tile 0x38 is ground: the
  party steps on it, a member can be placed on it, creatures that walk walk on
  it, auto combat plans over it, spells that need open ground accept it.
- Shots, blows and spells pass over it (`unstruck` no longer counts it). It
  appears on no fight field but the inn's ambush map, whose bed is the only
  other; shots crossing that bed is harmless.
- Town and castle beds (the world's map) and the inn ambush map's bed stay
  blocking: only a room's field changes.
- `dungeonReach.ts` (the room's reach, used by hints and the bot) counts it as
  open.
- Classic too (owner: nobody wants it blocking; a Classic player who does can
  file an issue). `docs/u4-classic.md` and `docs/fixing-1985.md` list it.

### 2. Remastered draws it as Ultima V's bones

- Below ground, the room sleeper is drawn as Ultima V's bones (TILES.16 0xCF,
  which Ultima V uses for remains in its own dungeons) instead of its corpse
  (0x11F). `BONES_ART = 0xcf` joins `DRAWN_BY_NUMBER`; `CORPSE_ART` leaves it
  if nothing else draws it. `npm run u4bake` re-bakes `u4-u5-tiles.png`.
- The Retro looks keep 1985's tile.

### 3. Ship help (Story and Modern; not Classic)

Ported from Ultima III's `pirates.ts`; no setting of its own - on with the
Story and Modern rules, off with Classic (1985's spawning untouched).

- **Due** when: the party is in Britannia (location 0), on foot or horseback
  or balloon-less on land, beside water a ship sails (a neighbouring square of
  tile 0x00-0x01); no ship (a monster slot's tile 0x10-0x13) and no pirate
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

- Unit tests: a room's 0x38 stepped on by a member and a walking foe; a shot
  passing over it; a town bed and the inn bed still blocking; Classic the same
  as Story; `dungeonReach` counting it.
- The art test (`sleeperArt.test.ts`) draws the room sleeper as 0xCF;
  `remastered.test.ts` / `u4bake.test.ts` pass after the re-bake.
- Ship help: sent on the coast with no ship near; none with a ship or pirate
  near, inland, aboard ship, under level 3, within the wait, or under Classic;
  the farthest creature replaced when the four slots are full; the pirate out
  of view and inside the window.
- Full suites, lint, format.
