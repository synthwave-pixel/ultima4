/**
 * Test helpers for Ultima IV's dungeons: a party on foot at a dungeon's square, or gone into it.
 */

import { enter } from '../../src/u4/game/town.ts';
import { data, party } from './magicHelpers.ts';

export const DECEIT = 0x11;
export const HYTHLOTH = 0x17;

/** A party of `size` on foot on a dungeon's square in Britannia (Deceit's), and what it is told. */
export function atDungeon(loc = DECEIT, size = 1): ReturnType<typeof party> {
  const it = party(size);
  [it.g.s.x, it.g.s.y] = data.exe.places[loc - 1];
  return it;
}

/** A party gone into a dungeon (CMD_Enter), the lines said kept. */
export function inDungeon(loc = DECEIT, size = 1): ReturnType<typeof party> {
  const it = atDungeon(loc, size);
  enter(it.g, (t) => void it.said.push(t));
  it.said.length = 0;
  return it;
}
