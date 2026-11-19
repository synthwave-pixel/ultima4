/**
 * abyss.ts
 *
 * The Great Stygian Abyss (plan 9c). Its mouth (location 0x18's square in Britannia, 0xE9, 0xE9): C_3FB9 lets in a
 * party holding the bell, book and candle that has rung, read and lit them there (use.ts) - else "Can't!" - and
 * C_3F03 takes it below (dungeon.ts enterDungeon, on foot only); nothing else is asked at the door (the key, the Word
 * of Passage, the party of eight and Avatarhood are the Codex's: codex.ts). Below, its eight levels are any
 * dungeon's (dungeon.ts, dungeonPlay.ts; its 64 rooms battle.ts roomIndex), read afresh on every entry (O6).
 *
 * The port's (docs/u4-endgame-audit.md section 3): A's menu offers Enter on the mouth grey, "Can't!" its note, while a
 * bit is missing, and Use first while one of the three is still to use there.
 */

import type { U4Game } from './game.ts';
import { ITEM } from './search.ts';

/** The Abyss's mouth in Britannia (C_0487 and its fellows' 0xE9, 0xE9; AVATAR.EXE's place 24). */
export const ABYSS_MOUTH: [number, number] = [0xe9, 0xe9];
/** U4.H's ST_USE_ bits: the bell rung, the book read, the candle lit. */
export const USED = { candle: 10, book: 11, bell: 12 } as const;
const THREE = ['bell', 'book', 'candle'] as const;

const has = (g: U4Game, bit: number): boolean => (g.s.items & (1 << bit)) !== 0;

/** Whether the party stands on the mouth's square in Britannia. */
export const atMouth = (g: U4Game): boolean => g.s.location === 0 && g.s.x === ABYSS_MOUTH[0] && g.s.y === ABYSS_MOUTH[1];

/** C_3FB9's test: the bell, book and candle held, and each used at the mouth. */
export function abyssOpen(g: U4Game): boolean {
  return THREE.every((t) => has(g, ITEM[t]) && has(g, USED[t]));
}

/** At the mouth, one of the three held and not yet used there: Use goes first on A's menu. */
export function stillToUse(g: U4Game): boolean {
  return atMouth(g) && THREE.some((t) => has(g, ITEM[t]) && !has(g, USED[t]));
}
