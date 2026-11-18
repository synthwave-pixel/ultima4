/**
 * townsfolk.ts
 *
 * The people of a castle, town or village moving after the party's turn (U4_NPC.C C_5293, C_51A7, C_4E94): by each
 * one's `movement` (_var) - 0 stands; 1-0x7f wanders, half the turns, a random way; 0x80 and more follows the party,
 * stopping beside it; 0xff, beside it, attacks (C_7DFE: combat, its plan; until then the one attacking is named and
 * stands). None steps off the place, onto a wall, another or the party; few step back where they came from.
 */

import type { Npcs } from '../data/maps.ts';
import { slowGround, walkable } from './move.ts';

/** u4_sign((char)u_rand_a()): a random way along one axis, -1, 0 or 1, as a signed random byte's sign. */
function randomSign(rand: (mask: number) => number): number {
  const r = rand(0xff);
  return r === 0 ? 0 : r > 0x7f ? -1 : 1;
}

const sign = (n: number): number => (n < 0 ? -1 : n > 0 ? 1 : 0);

/** C_4E94 (in a place): whether townsman `i` may step to (x, y), whose square is `t`. */
function mayStep(
  map: Uint8Array,
  n: Npcs,
  i: number,
  x: number,
  y: number,
  party: { x: number; y: number },
  rand: (mask: number) => number,
): boolean {
  if (x < 0 || y < 0 || x >= 32 || y >= 32) return false;
  const t = map[y * 32 + x];
  const what = n.baseTile[i];
  if (slowGround(t, rand)) return false;
  if (what !== 0x8c && what !== 0x8e) {
    for (let j = 31; j >= 0; j--) if (n.baseTile[j] && n.x[j] === x && n.y[j] === y && n.baseTile[j] !== 0x3c) return false;
    if (party.x === x && party.y === y) return false;
  }
  // Back where it came from, but one time in four.
  if (what !== 0x80 && x === n.prevX[i] && y === n.prevY[i] && rand(3) === 0) return false;
  return groundFor(what, t);
}

/** The creatures that go on water or land alike (C_4E94): a squid's kin, the sea serpent's, the Balron's... */
const AMPHIBIOUS = new Set([0x8e, 0x94, 0xb4, 0xf0, 0xf8, 0xfc]);

/**
 * C_4E94's ground, by who steps: townsfolk (under 0x80) by C_2999; the sea's creatures on water (a pirate ship's 0x80
 * the deep only); the amphibious on either; a ghost (0x9C) or 0xEC through anything but water and 0x45.
 */
export function groundFor(what: number, t: number): boolean {
  if (what < 0x80) return walkable(t);
  if (what < 0x8e) return what === 0x80 ? t <= 0x01 : t <= 0x02;
  if (AMPHIBIOUS.has(what)) return t <= 0x02 || walkable(t);
  if (what === 0x9c || what === 0xec) return t >= 0x03 && t !== 0x45;
  return walkable(t);
}

/** C_4FF8: townsman `i` to (x, y), where it was kept as where it came from. */
function step(n: Npcs, i: number, x: number, y: number): void {
  [n.prevX[i], n.prevY[i], n.x[i], n.y[i]] = [n.x[i], n.y[i], x, y];
}

/** C_51A7: townsman `i` tries (dx, dy) - across half the time, else down - and failing, a random way, `tries` more. */
function tryMove(
  map: Uint8Array,
  n: Npcs,
  i: number,
  dx: number,
  dy: number,
  tries: number,
  party: { x: number; y: number },
  rand: (mask: number) => number,
): void {
  const [x, y] = [n.x[i], n.y[i]];
  if (rand(1) && dx) {
    if (mayStep(map, n, i, x + dx, y, party, rand)) step(n, i, x + dx, y);
    return;
  }
  if (dy) {
    if (mayStep(map, n, i, x, y + dy, party, rand)) step(n, i, x, y + dy);
    return;
  }
  if (mayStep(map, n, i, x + dx, y, party, rand)) {
    step(n, i, x + dx, y);
    return;
  }
  if (n.movement[i] !== 0x80 && tries >= 0) tryMove(map, n, i, randomSign(rand), randomSign(rand), tries - 1, party, rand);
}

/** C_5293: each of the place's people moves, the last first; the one attacking the party (0xff, beside it), if any. */
export function moveTownsfolk(
  map: Uint8Array,
  n: Npcs,
  party: { x: number; y: number },
  rand: (mask: number) => number,
): { attacker: number | null } {
  let attacker: number | null = null;
  for (let i = 31; i >= 0; i--) {
    const m = n.movement[i];
    if (!n.baseTile[i] || !m) continue;
    if (m < 0x80) {
      if (rand(1)) tryMove(map, n, i, randomSign(rand), randomSign(rand), 2, party, rand);
      continue;
    }
    const [dx, dy] = [party.x - n.x[i], party.y - n.y[i]];
    if (Math.abs(dx) + Math.abs(dy) >= 2) tryMove(map, n, i, sign(dx), sign(dy), 2, party, rand);
    else if (m === 0xff) attacker = i;
  }
  return { attacker };
}
