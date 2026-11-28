# Ultima IV's things' slots: the last gaps closed

The owner's choice, 2026-11-27, after Ultima V's #69 (object stores) was merged: "Close the gaps only" (option A).

## Why

Ultima IV keeps its own 32-slot table (MONSTERS.SAV's: creatures 0-7, things 8-31; a town's all 32), apart from Ultima
V's actor table and its new stores. After 12d and today's craft fixes, nothing the party rides is written over, except
in one corner. Beyond that, a full table puts a fight's chest over a random thing. The aim is Ultima V's: what the party
leaves stays.

## Goals (bug fixes, every mode)

1. **No craft is ever written over by X-it.** Each pirate ship beaten leaves its ship (C_8283), so ships pile up. Once
   every one of the 24 things' slots held a craft, the next X-it would write over one at random (`craftSlot`'s last
   fallback). The fix: a beaten pirate leaves its ship only while the table's craft, together with the one the party
   rides, number fewer than 24. The party's own ship, horse and balloon then always find a slot. Nothing the party owned
   is lost: at worst, a pirate's ship is not left when the sea is already full of them.
2. **A full table lets the farthest chest go first.** A fight's chest (C_8228), and a craft left with no free slot,
   take the slot of the chest (or other non-craft thing) farthest from the party, instead of a random one. One in sight
   then goes only when every one is in sight. Britannia only: in a town a full table's things are its townsfolk, so
   the town keeps today's roll, never over a craft (a town's chests are option B).

## Non-goals

- Town chests kept across visits, and a chest never displacing a townsperson (option B, not taken).
- The shared stores (option C, not taken). Ultima V and the save format stay unchanged.
- How many creatures appear, or anything about slots 0-7.

## Approaches

- **A (taken): close the gaps** in u4/game/slots.ts and its callers.
- B: A, plus town chests kept (Story and Modern). More work; not wanted now.
- C: move onto the shared stores. That needs an Ultima V PR and a new save field, for little gain over A.

## Design

- slots.ts gains `farthestSpare(n, x, y, lo, hi)`: the slot of the non-craft thing farthest from (x, y), with the
  world's wrap (signed byte deltas, Manhattan, ties to the higher slot). It returns -1 where every one is a craft.
- In Britannia, `craftSlot` and combat's `freeSlot` use it where they took a random slot. Distance is from the party's square, or
  in `outsideWith` from the town's square in Britannia.
- slots.ts gains `roomForShip(n, riding)`: the craft in 8-31, plus 1 if the party rides one, number fewer than 24.
  combat.ts `leftBehind` consults it before putting a pirate's ship.
- Cheats' "Summon a ship" is unchanged; it uses craftSlot as now.

## Tests

- 23 ships in 8-31 and the party aboard a ship: a pirate beaten leaves no ship, and X-it then finds a slot with every
  craft kept (Classic and Story).
- A full table of chests: a fight's chest replaces the farthest one, and X-it's craft does the same.
- Chests near and far: the near one, in sight, is kept.
- The full suite and the sims, as ever.
