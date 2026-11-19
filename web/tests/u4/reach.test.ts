/**
 * The reachability check of docs/u4-dungeon-audit.md, as a data test: each dungeon walked on foot by the port's own
 * rules - Advance by canAdvance (an energy field dispelled: Dispel allowed), the ladders, a room entered by its side
 * (entryBlock), the Avatar's place in it, its squares walked as a member walks them (walkable), its triggers set off
 * as they are stepped on, out by any side one cell on, an altar room's sides into the dungeons they lead to (D_261A).
 */

import { describe, expect, it } from 'vitest';
import type { GameFiles } from '../../src/data/files.ts';
import { readDungeon, type Dungeon } from '../../src/u4/data/dungeons.ts';
import { ALTAR_LINKS, entryBlock } from '../../src/u4/game/battle.ts';
import { canAdvance, DUNGEON_FILES, ladderDown, ladderUp, stepFrom } from '../../src/u4/game/dungeon.ts';
import { walkable } from '../../src/u4/game/move.ts';
import { u4Files } from './helpers.ts';
import { data } from './magicHelpers.ts';

const HYTHLOTH = 0x17;
/** A cell of a dungeon: "loc,z,x,y". */
type Node = string;
const node = (loc: number, z: number, x: number, y: number): Node => `${loc},${z},${x},${y}`;

/** The ways out of the room at (x, y) of level z, come in facing `facing`: where each side leaves the party. */
function roomExits(
  dungeons: Map<number, Dungeon>,
  loc: number,
  z: number,
  x: number,
  y: number,
  facing: number,
): [number, number, number][] {
  const d = dungeons.get(loc)!;
  const c = d.levels[z][y * 8 + x];
  const room = d.rooms[c & 0x0f];
  const altar = (c & 0x0f) === 15 ? (x === 3 ? 1 : x < 3 ? 0 : 2) : -1;
  // A square once opened by a trigger stays open to the walk (triggers may put back what another took away).
  const opened = new Set<number>();
  // A field (0x44-0x47) dispelled where it bars the way (Dispel allowed, in a room as in the corridor).
  const open = (i: number): boolean => walkable(room.map[i]) || (room.map[i] >= 0x44 && room.map[i] <= 0x47) || opened.has(i);
  const fired = new Set<number>();
  const block = entryBlock(facing);
  const starts = [room.partyY[block][0] * 11 + room.partyX[block][0]]; // the Avatar's place: a party of one
  const seen = new Set<number>(starts);
  const queue = [...seen];
  const out = new Set<number>(); // sides left by: the facing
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
    for (const [f, dx, dy] of [
      [0, -1, 0],
      [1, 0, -1],
      [2, 1, 0],
      [3, 0, 1],
    ]) {
      // prettier-ignore
      const [nx, ny] = [sx + dx, sy + dy];
      if (nx < 0 || ny < 0 || nx > 10 || ny > 10) out.add(f);
      else if (!seen.has(ny * 11 + nx) && open(ny * 11 + nx)) {
        seen.add(ny * 11 + nx);
        queue.push(ny * 11 + nx);
      }
    }
  }
  return [...out].map((f) => [altar >= 0 ? ALTAR_LINKS[altar][(f - 1) & 3] : loc, f, 0]);
}

/** Every cell reached from (loc, z, x, y), and the rooms entered ("loc,z,x,y" of the room's cell). */
function walk(files: GameFiles, from: [number, number, number, number]): { cells: Set<Node>; rooms: Set<Node> } {
  const dungeons = new Map(DUNGEON_FILES.slice(0, 7).map((n, i) => [0x11 + i, readDungeon(files.get(`${n}.DNG`))]));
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
    for (const [to, f] of roomExits(dungeons, loc, z, x, y, facing)) {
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
      if (canAdvance(n) || n === 0xa1) into(loc, z, nx, ny, f);
    }
    if (ladderUp(c) && z > 0) visit(loc, z - 1, x, y);
    if (ladderDown(c) && z < 7) visit(loc, z + 1, x, y);
  }
  return { cells, rooms };
}

/** The stone's altar of each dungeon (Hythloth's has none: its altar is on level 1, no stone). */
function altars(d: Dungeon): [number, number, number][] {
  const out: [number, number, number][] = [];
  for (let z = 0; z < 8; z++) for (let i = 0; i < 64; i++) if (d.levels[z][i] >> 4 === 0xb) out.push([z, i & 7, i >> 3]);
  return out;
}

/** The altar rooms (room 15) of a dungeon's eighth level. */
function altarRooms(d: Dungeon): Node[] {
  const out: Node[] = [];
  for (let i = 0; i < 64; i++) if (d.levels[7][i] === 0xdf) out.push(`7,${i & 7},${i >> 3}`);
  return out;
}

describe('every dungeon walked on foot (the audit’s reachability check)', () => {
  it('walks every dungeon from its entrance to its stone’s altar and to every altar room on level 8, Dispel allowed', () => {
    for (let loc = 0x11; loc <= HYTHLOTH; loc++) {
      const d = readDungeon(data.files.get(`${DUNGEON_FILES[loc - 0x11]}.DNG`));
      const start: [number, number, number, number] = loc === HYTHLOTH ? [loc, 0, 1, 1] : [loc, 0, 1, 1];
      const { cells, rooms } = walk(data.files, start);
      for (const [z, x, y] of altars(d)) expect(cells.has(node(loc, z, x, y)), `${DUNGEON_FILES[loc - 0x11]}'s altar`).toBe(true);
      const want = altarRooms(d);
      expect(want.length).toBeGreaterThan(0);
      for (const r of want) expect(rooms.has(`${loc},${r}`), `${DUNGEON_FILES[loc - 0x11]}'s altar room ${r}`).toBe(true);
      // Every level reached.
      for (let z = 0; z < 8; z++)
        expect(
          [...cells].some((k) => k.startsWith(`${loc},${z},`)),
          `level ${z + 1}`,
        ).toBe(true);
    }
  });
  it('crosses Hythloth from below: up from its altar rooms to its way out', () => {
    const d = readDungeon(data.files.get('HYTHLOTH.DNG'));
    for (const r of altarRooms(d)) {
      const [, x, y] = r.split(',').map(Number);
      // Out of the altar room's south side (into Hythloth itself), one cell on.
      const [nx, ny] = stepFrom(x, y, 3);
      expect(walk(data.files, [HYTHLOTH, 7, nx, ny]).cells.has(node(HYTHLOTH, 0, 1, 1)), r).toBe(true);
    }
  });
  it('could not cross Hythloth’s sixth level unpatched (B1)', () => {
    const { cells } = walk(u4Files(), [HYTHLOTH, 0, 1, 1]);
    expect([...cells].some((k) => k.startsWith(`${HYTHLOTH},6,`))).toBe(false);
    expect([...cells].some((k) => k.startsWith(`${HYTHLOTH},5,`))).toBe(true);
  });
});
