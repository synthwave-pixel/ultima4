/**
 * shipHelp.ts
 *
 * Ship help (the owner's, 2026-12-19: Ultima III's port's pirates.ts brought to Ultima IV - discussion #29, playtest
 * F36; docs/superpowers/specs/2026-12-19-u4-remains-ship-help-design.md), with the Story and Modern rules; Classic
 * spawns as 1985 (C_5851: a sea creature where a spawn lands on water, one time in eight, a pirate a quarter of those).
 * A party that lost its ship otherwise waits long for a pirate to take one from. With ship help:
 *
 * - A party on the coast (on foot or horseback, beside water a ship sails) with no ship and no pirate within
 *   PIRATE_REACH, and an Avatar past the beginner's two levels, is sent a pirate: on the sea 7 to 12 moves of water off,
 *   out of the view and inside the window, so it sails in. Then none is sent for PIRATE_WAIT turns.
 * - With the four wanderers' slots taken, the pirate takes the place of the creature farthest from the party.
 *
 * Ultima III's ship limit and keeping of ships through a reset are not brought: Ultima IV resets nothing.
 */

import { worldTile } from '../data/maps.ts';
import type { U4Game } from './game.ts';
import { isShip } from './move.ts';
import { inWindow, type Window } from './wanderers.ts';

/** No ship or pirate within this many squares (the view's 5, three times and a bit) before a pirate is sent. */
export const PIRATE_REACH = 16;
/** Turns in Britannia between one pirate sent and the next. */
export const PIRATE_WAIT = 150;
/** The beginner's gate: the Avatar's hit points at the third level (100 a level). */
const PAST_BEGINNER = 300;
/** A pirate sent is put this many moves of water from the party: past the view's edge, and not too far to come. */
const NEAREST = 7;
const FARTHEST = 12;
/** The view's reach each way: a pirate sent farther than this is out of sight. */
const VIEW = 5;
const PIRATE = 0x80;
const ON_FOOT = 0x1f;
const HORSE_W = 0x14;
const HORSE_E = 0x15;
/**
 * A pirate's ways: west, north, east, south. It sails no other (wanderers.ts sailToward) and fights only beside the party,
 * so the coast is water beside the party by these, and the water a pirate is sent over is joined by them.
 */
const STEPS: [number, number][] = [
  [-1, 0],
  [0, -1],
  [1, 0],
  [0, 1],
];

const byte = (n: number): number => n & 0xff;
/** Squares between two points of Britannia, which wraps at its edges; a diagonal step is one. */
function apart(ax: number, ay: number, bx: number, by: number): number {
  const d = (a: number, b: number): number => {
    const v = byte(a - b);
    return Math.min(v, 256 - v);
  };
  return Math.max(d(ax, bx), d(ay, by));
}
/** Water a ship sails: deep or medium (C_5851's < 2). */
const sailable = (g: U4Game, x: number, y: number): boolean => worldTile(g.world, byte(x), byte(y)) < 0x02;

/** A party in Britannia, on foot or horseback (not aboard, not aloft), on land beside water a ship sails (not at a corner). */
export function onCoast(g: U4Game): boolean {
  const s = g.s;
  if (g.town || s.location !== 0) return false;
  if (s.transport !== ON_FOOT && s.transport !== HORSE_W && s.transport !== HORSE_E) return false;
  if (worldTile(g.world, s.x, s.y) < 0x03) return false;
  return STEPS.some(([dx, dy]) => sailable(g, s.x + dx, s.y + dy));
}

/** A ship (a craft left in Britannia) or a pirate within `reach` of the party. */
function shipNear(g: U4Game, reach: number): boolean {
  const n = g.monsters;
  for (let i = 0; i < n.tile.length; i++) {
    const craft = isShip(n.tile[i]) || isShip(n.baseTile[i]) || n.baseTile[i] === PIRATE;
    if (craft && apart(n.x[i], n.y[i], g.s.x, g.s.y) <= reach) return true;
  }
  return false;
}

/** Is a pirate owed the party now? Counts the wait down as it asks, once a turn in Britannia. */
export function pirateDue(g: U4Game): boolean {
  if (g.pirateWait > 0) g.pirateWait--;
  if (g.options.rules === 'classic' || g.pirateWait > 0 || !onCoast(g)) return false;
  if (g.s.members[0].maxHp < PAST_BEGINNER) return false;
  return !shipNear(g, PIRATE_REACH);
}

/**
 * The open water a pirate could sail in from: squares NEAREST to FARTHEST moves of water from the sea beside the party,
 * out of the view, inside the window, with nothing on them.
 */
function pirateSpots(g: U4Game, w: Window): [number, number][] {
  const s = g.s;
  const key = (x: number, y: number): number => (byte(y) << 8) | byte(x);
  const seen = new Set<number>();
  let edge: [number, number][] = [];
  for (const [dx, dy] of STEPS) {
    const [x, y] = [byte(s.x + dx), byte(s.y + dy)];
    if (sailable(g, x, y) && !seen.has(key(x, y))) {
      seen.add(key(x, y));
      edge.push([x, y]);
    }
  }
  const spots: [number, number][] = [];
  for (let moves = 1; moves < FARTHEST && edge.length; moves++) {
    const next: [number, number][] = [];
    for (const [x, y] of edge)
      for (const [dx, dy] of STEPS) {
        const [nx, ny] = [byte(x + dx), byte(y + dy)];
        if (!sailable(g, nx, ny) || seen.has(key(nx, ny))) continue;
        seen.add(key(nx, ny));
        next.push([nx, ny]);
      }
    edge = next;
    if (moves + 1 >= NEAREST) spots.push(...next);
  }
  const n = g.monsters;
  const taken = (x: number, y: number): boolean => n.tile.some((t, i) => (t || n.baseTile[i]) && n.x[i] === x && n.y[i] === y);
  return spots.filter(([x, y]) => apart(x, y, s.x, s.y) > VIEW && inWindow(w, x, y) && !taken(x, y));
}

/** A pirate sent: put on a spot (pirateSpots) in a wanderer's slot, facing the party. Whether one was. */
export function sendPirate(g: U4Game, w: Window): boolean {
  const spots = pirateSpots(g, w);
  if (!spots.length) return false;
  const n = g.monsters;
  let slot = [0, 1, 2, 3].find((i) => !n.baseTile[i]);
  if (slot === undefined) {
    const far = [0, 1, 2, 3]
      .filter((i) => n.baseTile[i] !== PIRATE)
      .sort((a, b) => apart(n.x[b], n.y[b], g.s.x, g.s.y) - apart(n.x[a], n.y[a], g.s.x, g.s.y));
    slot = far[0];
  }
  if (slot === undefined) return false;
  const [x, y] = spots[g.random(0, spots.length - 1)];
  const dx = ((byte(g.s.x - x) << 24) >> 24) | 0;
  const dy = ((byte(g.s.y - y) << 24) >> 24) | 0;
  // C_5443's turn toward the party: west 0x80, north 0x81, east 0x82, south 0x83.
  const tile = Math.abs(dx) < Math.abs(dy) ? (dy >= 0 ? 0x83 : 0x81) : dx >= 0 ? 0x82 : 0x80;
  [n.tile[slot], n.baseTile[slot], n.x[slot], n.y[slot], n.prevX[slot], n.prevY[slot], n.movement[slot], n.talk[slot]] = [
    tile,
    PIRATE,
    x,
    y,
    x,
    y,
    0,
    0,
  ];
  return true;
}

/** A turn in Britannia under Story or Modern: a pirate sent where one is owed, and the wait begun again. */
export function shipHelp(g: U4Game, w: Window): void {
  if (pirateDue(g) && sendPirate(g, w)) g.pirateWait = PIRATE_WAIT;
}
