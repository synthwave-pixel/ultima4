/**
 * townsfolk.ts
 *
 * The people of a castle, town or village moving after the party's turn (U4_NPC.C C_5293, C_51A7, C_4E94): by each
 * one's `movement` (_var) - 0 stands; 1-0x7f wanders, half the turns, a random way; 0x80 and more follows the party,
 * stopping beside it; 0xff, beside it, attacks (C_7DFE: combat, its plan; until then the one attacking is named and
 * stands). None steps off the place, onto a wall, another or the party; few step back where they came from.
 *
 * Story and Modern (the port's: Ultima V's ultima5 5f1dd61, its npc.ts passAside): one of the place's people who
 * wanders, beside the party at two Passes in a row, steps aside at the second (passAside, stepAside). And one who
 * follows (0x80) and has a conversation - Jhelom's Nostro, freed from the wall's passage - finds his way to the party
 * (wayStep), where 1985's straight step sticks at the first corner. Classic is 1985's.
 */

import type { Npcs } from '../data/maps.ts';
import type { TownState } from './town.ts';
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

/**
 * Whether townsman `i` would step aside for the party (Ultima V's movesAside, by Ultima IV's people): a person's tile -
 * the eight classes (0x20-0x2f), a guard, a citizen, a bard, a jester, a beggar or a child (0x50-0x5b); not a horse
 * (0x14, 0x15), the bull (0x5c), Lord British (0x5e) or a creature (0x80 up) - who wanders (movement 1-0x7f). One who
 * stands at a post (0), follows the party (0x80) or is hostile (0xff) moves for nobody.
 */
export function movesAside(n: Npcs, i: number): boolean {
  const t = n.baseTile[i];
  const person = (t >= 0x20 && t < 0x30) || (t >= 0x50 && t < 0x5c);
  return person && n.movement[i] >= 1 && n.movement[i] < 0x80;
}

const apart = (n: Npcs, i: number, x: number, y: number): number => Math.abs(n.x[i] - x) + Math.abs(n.y[i] - y);

/** Those who would step aside (movesAside) standing beside the party: on one of the four squares a step reaches. */
export function besideParty(n: Npcs, party: { x: number; y: number }): number[] {
  const out: number[] = [];
  for (let i = 0; i < 32; i++) if (movesAside(n, i) && apart(n, i, party.x, party.y) === 1) out.push(i);
  return out;
}

/**
 * Townsman `i` beside the party, a step aside (Ultima V's stepAside): one step of the four, by its own wandering's rules
 * (C_4E94: within the place, onto nobody - a chest is nobody - nor the party, onto ground it may stand on; not refused
 * by the ground's chance of slowing it, nor for going back, a step aside being no wander), to a square not beside the
 * party. Which, of those open, by `pick` (how many, the one taken); none open, nothing moved, false. Ultima IV's people
 * wander anywhere in the place, so every square is in their reach (Ultima V's kind 2).
 */
export function stepAside(map: Uint8Array, n: Npcs, i: number, party: { x: number; y: number }, pick: (count: number) => number): boolean {
  const open: [number, number][] = [];
  for (const [dx, dy] of [
    [0, -1],
    [1, 0],
    [0, 1],
    [-1, 0],
  ]) {
    const [x, y] = [n.x[i] + dx, n.y[i] + dy];
    if (x < 0 || y < 0 || x >= 32 || y >= 32 || Math.abs(x - party.x) + Math.abs(y - party.y) < 2) continue;
    if (!groundFor(n.baseTile[i], map[y * 32 + x])) continue;
    let taken = false;
    for (let j = 0; j < 32; j++) if (n.baseTile[j] && n.baseTile[j] !== 0x3c && n.x[j] === x && n.y[j] === y) taken = true;
    if (!taken) open.push([x, y]);
  }
  if (open.length === 0) return false;
  const [x, y] = open[open.length === 1 ? 0 : pick(open.length)];
  step(n, i, x, y);
  return true;
}

/**
 * A turn in a place, `passed` if it was a Pass (Ultima V's passAside): at the second Pass in a row, each who stood
 * beside the party at both (besideParty, as each Pass was taken) steps aside (stepAside); anything else between starts
 * the count over. Those who stepped aside, whose move for the turn that was (moveTownsfolk's `still`).
 */
export function passAside(
  town: TownState,
  n: Npcs,
  party: { x: number; y: number },
  passed: boolean,
  pick: (count: number) => number,
): Set<number> {
  const moved = new Set<number>();
  if (!passed) {
    town.passedBeside = null;
    return moved;
  }
  const beside = besideParty(n, party);
  if (town.passedBeside) for (const i of beside) if (town.passedBeside.includes(i) && stepAside(town.map, n, i, party, pick)) moved.add(i);
  town.passedBeside = beside;
  return moved;
}

/**
 * C_5293: each of the place's people moves, the last first; the one attacking the party (0xff, beside it), if any.
 * Those `still` (stepped aside this turn: passAside) take no step of their own besides. With `ways` (Story and Modern),
 * a follower who has a conversation steps along his way (wayStep), by C_4E94's rules; with none to be had, 1985's step.
 */
export function moveTownsfolk(
  map: Uint8Array,
  n: Npcs,
  party: { x: number; y: number },
  rand: (mask: number) => number,
  still: ReadonlySet<number> = new Set(),
  ways: FollowWays | null = null,
): { attacker: number | null } {
  let attacker: number | null = null;
  for (let i = 31; i >= 0; i--) {
    const m = n.movement[i];
    if (!n.baseTile[i] || !m || still.has(i)) continue;
    if (m < 0x80) {
      if (rand(1)) tryMove(map, n, i, randomSign(rand), randomSign(rand), 2, party, rand);
      continue;
    }
    const [dx, dy] = [party.x - n.x[i], party.y - n.y[i]];
    if (Math.abs(dx) + Math.abs(dy) >= 2) {
      const to = ways && m === 0x80 && n.talk[i] ? wayStep(map, n, i, party, ways.line, rand) : null;
      if (!to) tryMove(map, n, i, sign(dx), sign(dy), 2, party, rand);
      else if (mayStep(map, n, i, to[0], to[1], party, rand)) step(n, i, to[0], to[1]);
    } else if (m === 0xff) attacker = i;
  }
  return { attacker };
}

/** The squares the town's line is drawn on (viewArt.ts figuresOf), for a follower's way (Story and Modern). */
export interface FollowWays {
  line: readonly { x: number; y: number }[];
}

const WAYS: readonly (readonly [number, number])[] = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];

/**
 * Story and Modern: follower `i`'s next square on a shortest way to one beside the party, over ground he may stand on
 * (groundFor), never through the party; of the ways as short, the one over the fewest of the line's squares (`line`),
 * the rest by the dice. Planned round the place's other people first (a chest is nobody, as C_4E94 has it); where they
 * close every way, through them, the step then waiting on whoever stands there. Null where there is no way at all.
 */
export function wayStep(
  map: Uint8Array,
  n: Npcs,
  i: number,
  party: { x: number; y: number },
  line: readonly { x: number; y: number }[],
  rand: (mask: number) => number,
): [number, number] | null {
  return shortestStep(map, n, i, party, line, true, rand) ?? shortestStep(map, n, i, party, line, false, rand);
}

function shortestStep(
  map: Uint8Array,
  n: Npcs,
  i: number,
  party: { x: number; y: number },
  line: readonly { x: number; y: number }[],
  people: boolean,
  rand: (mask: number) => number,
): [number, number] | null {
  const start = n.y[i] * 32 + n.x[i];
  const partyAt = party.y * 32 + party.x;
  const onLine = new Set(line.map((a) => a.y * 32 + a.x));
  const taken = new Set<number>();
  if (people) for (let j = 0; j < 32; j++) if (j !== i && n.baseTile[j] && n.baseTile[j] !== 0x3c) taken.add(n.y[j] * 32 + n.x[j]);
  const open = (k: number): boolean => k === start || (k !== partyAt && !taken.has(k) && groundFor(n.baseTile[i], map[k]));
  const near = (k: number): number[] =>
    WAYS.flatMap(([dx, dy]) => {
      const [x, y] = [(k % 32) + dx, (k >> 5) + dy];
      return x < 0 || y < 0 || x > 31 || y > 31 ? [] : [y * 32 + x];
    });
  // Out from the squares beside the party, a ring a step: each square's steps to the nearest, and the line's squares
  // on the fewest-crossing way of that length (its own counted).
  const far = new Int16Array(1024).fill(-1);
  const over = new Uint8Array(1024);
  let ring = near(partyAt).filter(open);
  for (const k of ring) [far[k], over[k]] = [0, onLine.has(k) ? 1 : 0];
  while (ring.length) {
    const next: number[] = [];
    for (const u of ring)
      for (const v of near(u)) {
        if (!open(v)) continue;
        const cost = over[u] + (onLine.has(v) ? 1 : 0);
        if (far[v] < 0) {
          [far[v], over[v]] = [far[u] + 1, cost];
          next.push(v);
        } else if (far[v] === far[u] + 1 && cost < over[v]) over[v] = cost;
      }
    ring = next;
  }
  if (far[start] < 0) return null;
  let best: number[] = [];
  let bestCost = Infinity;
  for (const v of near(start)) {
    if (v === start || far[v] < 0 || !open(v)) continue;
    const cost = far[v] * 64 + over[v];
    if (cost < bestCost) [best, bestCost] = [[v], cost];
    else if (cost === bestCost) best.push(v);
  }
  if (!best.length) return null;
  const k = best.length === 1 ? best[0] : best[rand(0xff) % best.length];
  return [k % 32, k >> 5];
}
