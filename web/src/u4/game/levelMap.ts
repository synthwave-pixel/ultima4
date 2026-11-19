/**
 * levelMap.ts
 *
 * The dungeon map below (the port's, decision 7 of `docs/u4-dungeon-audit.md`: Ultima V's map, game/dungeonMap.ts, in
 * every mode): what the party has seen of each level of each dungeon, kept per dungeon and level beside the save (as
 * the journal is, never inside PARTY.SAV) - a cell SEEN once the view has shown it (dungeonView.ts), and FOUND once a
 * trap in it has sprung (C_9209) or a secret door in it has been walked into, or Peer or View has shown it (C_C23B's
 * flood marks both). The map shows a trap or a secret door only once FOUND; till then a trap is the passage it lies in,
 * a secret door the wall it looks.
 */

import type { U4Game } from './game.ts';

/** A cell the view (or a gem) has shown. */
export const SEEN = 1;
/** A cell whose trap or secret door has been found (sprung, walked into, or shown by Peer or View). */
export const FOUND = 2;

/** Per "<location>.<z>": the level's 64 cells (y * 8 + x), each SEEN and FOUND's bits. */
export type MappedState = Record<string, Uint8Array>;

const CELLS = 64;
const KEY = /^\d+\.[0-7]$/;
const DIGITS = /^[0-3]{64}$/;

const keyOf = (location: number, z: number): string => `${location}.${z}`;

/** The record of level `z` (the party's, by default) of the dungeon the party is in, made the first time. */
export function levelRecord(g: U4Game, z = g.s.z): Uint8Array {
  const key = keyOf(g.s.location, z);
  return (g.mapped[key] ??= new Uint8Array(CELLS));
}

/** Cells of the dungeon the party is in, each [z, x, y], given `bits` (SEEN, FOUND). */
export function markCells(g: U4Game, cells: readonly (readonly [number, number, number])[], bits: number): void {
  for (const [z, x, y] of cells) if (z >= 0 && z < 8) levelRecord(g, z)[(y & 7) * 8 + (x & 7)] |= bits;
}

/** The record as the save holds it: a level 64 digits, 0-3. */
export function encodeMapped(m: MappedState): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, cells] of Object.entries(m)) out[key] = Array.from(cells, (c) => String(c & 3)).join('');
  return out;
}

/** A save's record as far as it is sound: a level whose key or digits are not is dropped (older saves have none). */
export function validMapped(d: unknown): MappedState {
  const out: MappedState = {};
  if (!d || typeof d !== 'object') return out;
  for (const [key, text] of Object.entries(d as Record<string, unknown>))
    if (KEY.test(key) && typeof text === 'string' && DIGITS.test(text)) out[key] = Uint8Array.from(text, (c) => Number(c));
  return out;
}
