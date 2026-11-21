/**
 * slots.ts
 *
 * Which of Britannia's things' slots (8-31 of MONSTERS.SAV's table) may be written over. 1985 writes a thing into a
 * slot already taken where every one is full - a fight's chest or pirate's ship (C_8228: 8-31 at random), the horse,
 * ship or balloon X-it leaves (C_4164: 16-31 at random) - and the balloon by Hythloth's mouth into slot 31 whatever
 * holds it; so a ship, horse or balloon the party left could vanish. The owner's ruling after 12d (a bug fixed, every
 * mode): the same roll, but where it lands on a craft, the next slot round that holds none.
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

/** C_4164's slot for a craft left with every one full: 1985's `roll` (16-31), else round 16-31, else 8-31, else the roll. */
export function craftSlot(n: Npcs, roll: number): number {
  const i = spareSlot(n, roll, 16, 31);
  if (i >= 0) return i;
  const j = spareSlot(n, roll, 8, 31);
  return j >= 0 ? j : roll;
}
