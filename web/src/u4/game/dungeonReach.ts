/**
 * dungeonReach.ts
 *
 * A dungeon walked on foot by the port's own rules, from its files (the port's; the reachability check of
 * docs/u4-dungeon-audit.md, the pilot's planner, and what the journal says each dungeon calls for): Advance by
 * canAdvance (an energy field dispelled where Dispel is allowed), the ladders, a room entered by its side (entryBlock),
 * the party's places in it, its squares walked as a member walks them (walkable), its triggers set off as they are
 * stepped on, out by any side every member can leave by, one cell on; an altar room's sides into the dungeons they lead
 * to (D_261A). The Abyss's altars answered are its ways down (C_0311).
 */

import type { Dungeon, Room } from '../data/dungeons.ts';
import { ALTAR_LINKS, entryBlock, REMAINS, roomNumber } from './battle.ts';
import { ABYSS, canAdvance, ladderDown, ladderUp, stepFrom } from './dungeon.ts';
import { walkable } from './move.ts';

/** A cell of a dungeon: "loc,z,x,y". */
export type Node = string;
export const node = (loc: number, z: number, x: number, y: number): Node => `${loc},${z},${x},${y}`;

/** The four ways, W N E S, as [facing, dx, dy]. */
const DIRS: [number, number, number][] = [
  [0, -1, 0],
  [1, 0, -1],
  [2, 1, 0],
  [3, 0, 1],
];

/** A room's fields (poison, lightning, fire, sleep). */
const isField = (t: number): boolean => t >= 0x44 && t <= 0x47;

/**
 * The sides of `room` reached from the squares `starts` (each y * 11 + x) - its squares walked as a member walks them,
 * a field dispelled where it bars the way (only where the party can: `dispel`; else an energy field bars), a trigger's
 * opening kept once stepped on (triggers may put back what another took away: the walk counts it open) - and the
 * squares opened. `opened` given: opened already.
 */
export function roomSides(
  room: Room,
  starts: number[],
  opened = new Set<number>(),
  dispel = true,
): { sides: Set<number>; opened: Set<number> } {
  // The remains on a room's floor are ground (battle.ts standable).
  const open = (i: number): boolean =>
    walkable(room.map[i]) || room.map[i] === REMAINS || (dispel && isField(room.map[i])) || opened.has(i);
  const fired = new Set<number>();
  const seen = new Set<number>(starts);
  const queue = [...seen];
  const sides = new Set<number>(); // by the facing left in
  while (queue.length) {
    const at = queue.shift()!;
    const [sx, sy] = [at % 11, Math.floor(at / 11)];
    room.triggers.forEach((t, k) => {
      if (!t.tile || t.at[0] !== sx || t.at[1] !== sy || fired.has(k)) return;
      fired.add(k);
      if (!walkable(t.tile)) return;
      for (const [px, py] of [t.to1, t.to2]) if (px | py) opened.add(py * 11 + px);
      queue.push(...seen); // what was walked may lead on now
    });
    for (const [f, dx, dy] of DIRS) {
      const [nx, ny] = [sx + dx, sy + dy];
      if (nx < 0 || ny < 0 || nx > 10 || ny > 10) sides.add(f);
      else if (!seen.has(ny * 11 + nx) && open(ny * 11 + nx)) {
        seen.add(ny * 11 + nx);
        queue.push(ny * 11 + nx);
      }
    }
  }
  return { sides, opened };
}

/**
 * The sides a party of `size` come into `room` by entry block `block` may all leave it by (combat.ts sameExit: all by
 * one side): what any member's walk opens, open to all; then the sides each member's own place reaches, and those all
 * share.
 */
export function partySides(room: Room, block: number, size = 1, dispel = true): Set<number> {
  const places = Array.from({ length: size }, (_, k) => room.partyY[block][k] * 11 + room.partyX[block][k]);
  const { opened } = roomSides(room, places, new Set(), dispel);
  return places.map((p) => roomSides(room, [p], new Set(opened), dispel).sides).reduce((a, b) => new Set([...a].filter((f) => b.has(f))));
}

/**
 * The ways out of the room at (x, y) of level z, come in facing `facing` by a party of `size` (the Avatar alone by
 * default), its fields dispelled where `dispel` (a mixture and a caster): where each side leads, as [loc, facing, 0].
 */
export function roomExits(
  dungeons: Map<number, Dungeon>,
  loc: number,
  z: number,
  x: number,
  y: number,
  facing: number,
  size = 1,
  dispel = true,
): [number, number, number][] {
  const d = dungeons.get(loc)!;
  const c = d.levels[z][y * 8 + x];
  const room = d.rooms[roomNumber(loc, z, c)];
  // Room 15 an altar room but in the Abyss (U4_COMBC.C:437).
  const altar = (c & 0x0f) === 15 && loc < ABYSS ? (x === 3 ? 1 : x < 3 ? 0 : 2) : -1;
  const sides = partySides(room, entryBlock(facing), size, dispel);
  return [...sides].map((f) => [altar >= 0 ? ALTAR_LINKS[altar][(f - 1) & 3] : loc, f, 0]);
}

/**
 * Every cell reached from (loc, z, x, y), and the rooms entered (each "loc,z,x,y" of the room's cell, and with
 * ":facing" for each way it was come into). The Abyss's altars of the levels `answered` (0-7) are ways down; without
 * `dispel`, no energy field is crossed, in a corridor or a room.
 */
export function walkDungeon(
  dungeons: Map<number, Dungeon>,
  from: [number, number, number, number],
  answered: readonly number[] = [],
  dispel = true,
): { cells: Set<Node>; rooms: Set<Node> } {
  const cells = new Set<Node>();
  const rooms = new Set<Node>();
  const queue: [number, number, number, number][] = [];
  const visit = (loc: number, z: number, x: number, y: number): void => {
    const k = node(loc, z, x, y);
    if (!cells.has(k)) {
      cells.add(k);
      queue.push([loc, z, x, y]);
    }
  };
  /** Into the cell (x, y) of level z going `facing`: a room fought through, else the cell. */
  const into = (loc: number, z: number, x: number, y: number, facing: number, depth = 0): void => {
    const c = dungeons.get(loc)!.levels[z][y * 8 + x];
    if ((c & 0xf0) !== 0xd0 || depth > 8) return visit(loc, z, x, y);
    const key = `${node(loc, z, x, y)}:${facing}`;
    if (rooms.has(key)) return;
    rooms.add(key);
    rooms.add(node(loc, z, x, y));
    for (const [to, f] of roomExits(dungeons, loc, z, x, y, facing, 1, dispel)) {
      const [nx, ny] = stepFrom(x, y, f);
      into(to, z, nx, ny, f, depth + 1);
    }
  };
  visit(...from);
  while (queue.length) {
    const [loc, z, x, y] = queue.shift()!;
    const c = dungeons.get(loc)!.levels[z][y * 8 + x];
    for (let f = 0; f < 4; f++) {
      const [nx, ny] = stepFrom(x, y, f);
      const n = dungeons.get(loc)!.levels[z][ny * 8 + nx];
      if (canAdvance(n) || (dispel && n === 0xa1)) into(loc, z, nx, ny, f);
    }
    if (ladderUp(c) && z > 0) visit(loc, z - 1, x, y);
    const answeredAltar = loc === ABYSS && c === 0xb0 && answered.includes(z);
    if ((ladderDown(c) || answeredAltar) && z < 7) visit(loc, z + 1, x, y);
  }
  return { cells, rooms };
}
