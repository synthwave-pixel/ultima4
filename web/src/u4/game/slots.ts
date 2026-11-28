/**
 * slots.ts
 *
 * Which of Britannia's things' slots (8-31 of MONSTERS.SAV's table) may be written over. 1985 writes a thing into a
 * slot already taken where every one is full - a fight's chest or pirate's ship (C_8228: 8-31 at random), the horse,
 * ship or balloon X-it leaves (C_4164: 16-31 at random) - and the balloon by Hythloth's mouth into slot 31 whatever
 * holds it; so a ship, horse or balloon the party left could vanish. The owner's ruling after 12d (a bug fixed, every
 * mode): the same roll, but where it lands on a craft, the next slot round that holds none. And in Britannia, after
 * Ultima V's #69 (the owner's, 2026-11-27, every mode): a full table's thing goes over the farthest chest from the
 * party, not a random one - the roll kept where they are as far - and a beaten pirate's ship is always left, the
 * farthest ship let go where the craft would leave the party's own none (combat.ts).
 */

import type { Npcs } from '../data/maps.ts';

/** A ship (any facing), a horse (either), or the balloon. */
export const isCraft = (tile: number): boolean => (tile >= 0x10 && tile <= 0x15) || tile === 0x18;

/** From slot `from` on, round `lo`..`hi`, the first slot whose thing is no craft; -1 where every one is. */
export function spareSlot(n: Npcs, from: number, lo: number, hi: number): number {
  const span = hi - lo + 1;
  for (let k = 0; k < span; k++) {
    const i = lo + ((from - lo + k) % span);
    if (!isCraft(n.baseTile[i])) return i;
  }
  return -1;
}

/** A ship, of any facing. */
export const isShipTile = (tile: number): boolean => tile >= 0x10 && tile <= 0x13;

/** The squares between two along one of Britannia's axes, round its wrap (256 each way). */
const apart = (a: number, b: number): number => Math.abs(((((a - b) & 255) + 128) & 255) - 128);

/** `lo`..`hi` round from `from`. */
const round = (from: number, lo: number, hi: number): number[] =>
  Array.from({ length: hi - lo + 1 }, (_, k) => lo + ((from - lo + k) % (hi - lo + 1)));

/**
 * Of the slots in `order` whose thing passes `ok`, the one farthest from (x, y) in Britannia (its wrap counted, the
 * steps east-west and north-south added); where some are as far, the first in `order`. -1 where none passes.
 */
export function farthestSlot(n: Npcs, order: number[], x: number, y: number, ok: (tile: number) => boolean): number {
  let best = -1;
  let far = -1;
  for (const i of order) {
    if (!ok(n.baseTile[i])) continue;
    const d = apart(n.x[i], x) + apart(n.y[i], y);
    if (d > far) [best, far] = [i, d];
  }
  return best;
}

/** Britannia's craft in the things' slots (8-31). */
export const craftAbout = (n: Npcs): number => n.baseTile.slice(8, 32).filter(isCraft).length;

/**
 * C_4164's slot for a craft left with every one full: 1985's `roll` (16-31), else round 16-31, else 8-31, else the roll.
 * In Britannia (`at`, the party's square there): of those holding no craft, the farthest from it, in that order where
 * some are as far.
 */
export function craftSlot(n: Npcs, roll: number, at?: readonly [number, number]): number {
  if (at) {
    const k = farthestSlot(n, [...round(roll, 16, 31), ...round(8, 8, 15)], at[0], at[1], (t) => !isCraft(t));
    return k >= 0 ? k : roll;
  }
  const i = spareSlot(n, roll, 16, 31);
  if (i >= 0) return i;
  const j = spareSlot(n, roll, 8, 31);
  return j >= 0 ? j : roll;
}
