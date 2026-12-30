/**
 * slots.ts
 *
 * Where a thing left on the map is kept. 1985 had one table of 32 (MONSTERS.SAV's: in Britannia creatures in 0-7, the
 * ships, horses, balloon and chests in 8-31), and with 8-31 full wrote a thing over another at random - a fight's chest
 * or pirate's ship (C_8228), the craft X-it leaves (C_4164) - so a ship the party left could vanish. The owner's
 * rulings since (after 12d; 2026-11-27, after Ultima V's #69) kept the craft, and a player's report (2026-12-29) showed
 * the cost: 24 ships about, and every fight's chest was lost. So the two are parted (the owner's, 2026-12-29, every
 * mode): 24 vehicles in 8-31 and 24 chests in slots of their own after the table (maps.ts CHESTS), neither ever taking
 * the other's. A vehicle more lets the farthest ship go, a chest more the farthest chest (vehicleSlot, chestSlot).
 */

import { CHESTS, TABLE, type Npcs } from '../data/maps.ts';

/** The first of the vehicles' slots in Britannia (0-7 are its creatures'); a chest's tile. */
const VEHICLES = 8;
const CHEST = 0x3c;

/** A ship, of any facing. */
const isShipTile = (tile: number): boolean => tile >= 0x10 && tile <= 0x13;
const isHorse = (tile: number): boolean => tile === 0x14 || tile === 0x15;

/** A ship (any facing), a horse (either), or the balloon. */
export const isCraft = (tile: number): boolean => isShipTile(tile) || isHorse(tile) || tile === 0x18;

/** From slot `from` on, round `lo`..`hi`, the first slot whose thing is no craft; -1 where every one is. */
export function spareSlot(n: Npcs, from: number, lo: number, hi: number): number {
  const span = hi - lo + 1;
  for (let k = 0; k < span; k++) {
    const i = lo + ((from - lo + k) % span);
    if (!isCraft(n.baseTile[i])) return i;
  }
  return -1;
}

/** The squares between two along one of Britannia's axes, round its wrap (256 each way). */
const apart = (a: number, b: number): number => Math.abs(((((a - b) & 255) + 128) & 255) - 128);

/**
 * Of slots `hi` down to `lo` whose thing passes `ok`, the one farthest from (x, y) in Britannia (its wrap counted, the
 * steps east-west and north-south added); where some are as far, the highest. -1 where none passes.
 */
function farthest(n: Npcs, hi: number, lo: number, x: number, y: number, ok: (tile: number) => boolean): number {
  let best = -1;
  let far = -1;
  for (let i = hi; i >= lo; i--) {
    if (!ok(n.baseTile[i])) continue;
    const d = apart(n.x[i], x) + apart(n.y[i], y);
    if (d > far) [best, far] = [i, d];
  }
  return best;
}

/**
 * Britannia's slot for a vehicle left - by X-it, a beaten pirate, the balloon at Hythloth's mouth - from the last, as
 * C_4164: a free one, or (none now, but in a table not of the port's) one of a thing that is no craft. With 24 about,
 * the ship farthest from the party at (x, y) goes for it - never the only one - and with none to spare the farthest
 * horse: the owner's, 2026-11-27, "maximize the player's closest access to a ship, reaping the furthest one away", and
 * 2026-12-29. The balloon never, there being one.
 */
export function vehicleSlot(n: Npcs, x: number, y: number): number {
  const last = TABLE - 1;
  const far = (ok: (tile: number) => boolean): number => farthest(n, last, VEHICLES, x, y, ok);
  for (let i = last; i >= VEHICLES; i--) if (!n.baseTile[i]) return i;
  const other = far((t) => !isCraft(t));
  if (other >= 0) return other;
  const ships = n.baseTile.subarray(VEHICLES, TABLE).filter(isShipTile).length;
  const horse = ships > 1 ? -1 : far(isHorse);
  // (Neither a ship nor a horse among 24: no game has it.)
  return horse >= 0 ? horse : Math.max(far(isShipTile), VEHICLES);
}

/** A chest laid at (x, y): in a free one of the chests' slots, else in the farthest chest's from the party at `from`. */
export function layChest(n: Npcs, x: number, y: number, from: { x: number; y: number }): void {
  let i = TABLE;
  while (i < TABLE + CHESTS && n.baseTile[i]) i++;
  if (i === TABLE + CHESTS) i = farthest(n, i - 1, TABLE, from.x, from.y, () => true);
  [n.tile[i], n.baseTile[i], n.x[i], n.y[i], n.prevX[i], n.prevY[i], n.movement[i], n.talk[i]] = [CHEST, CHEST, x, y, x, y, 0, 0];
}

/** The chests' squares, for a save (saves.ts). */
export function chestSquares(n: Npcs): [number, number][] {
  const out: [number, number][] = [];
  for (let i = TABLE; i < TABLE + CHESTS; i++) if (n.baseTile[i]) out.push([n.x[i], n.y[i]]);
  return out;
}

/** Britannia's chests in the vehicles' slots, as saves before 2026-12-29 kept them, moved to their own. */
export function partChests(n: Npcs, from: { x: number; y: number }): void {
  for (let i = VEHICLES; i < TABLE; i++) {
    if (n.baseTile[i] !== CHEST) continue;
    [n.tile[i], n.baseTile[i], n.movement[i], n.talk[i]] = [0, 0, 0, 0];
    layChest(n, n.x[i], n.y[i], from);
  }
}

/** A town's slot for a craft left with all its 32 full: 1985's `roll` (16-31), else round 16-31, else 8-31, else the roll. */
export function townCraftSlot(n: Npcs, roll: number): number {
  const i = spareSlot(n, roll, 16, 31);
  if (i >= 0) return i;
  const j = spareSlot(n, roll, 8, 31);
  return j >= 0 ? j : roll;
}
