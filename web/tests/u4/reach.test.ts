/**
 * The reachability check of docs/u4-dungeon-audit.md, as a data test: each dungeon walked on foot by the port's own
 * rules - Advance by canAdvance (an energy field dispelled: Dispel allowed), the ladders, a room entered by its side
 * (entryBlock), the Avatar's place in it, its squares walked as a member walks them (walkable), its triggers set off
 * as they are stepped on, out by any side one cell on, an altar room's sides into the dungeons they lead to (D_261A).
 */

import { describe, expect, it } from 'vitest';
import { GameFiles } from '../../src/data/files.ts';
import { readDungeon, type Dungeon } from '../../src/u4/data/dungeons.ts';
import { canAdvance, DUNGEON_FILES, ladderDown, ladderUp, stepFrom } from '../../src/u4/game/dungeon.ts';
import { node, partySides, roomExits, type Node } from './dungeonWalk.ts';
import { entryBlock, roomNumber } from '../../src/u4/game/battle.ts';
import { u4Files } from './helpers.ts';
import { data } from './magicHelpers.ts';

const HYTHLOTH = 0x17;
const ABYSS = 0x18;

/**
 * Every cell reached from (loc, z, x, y), and the rooms entered ("loc,z,x,y" of the room's cell). The Abyss's altars of
 * the levels `answered` (0-7) are ways down, as C_0311 makes them.
 */
function walk(
  files: GameFiles,
  from: [number, number, number, number],
  answered: readonly number[] = [],
): { cells: Set<Node>; rooms: Set<Node> } {
  const dungeons = new Map(DUNGEON_FILES.map((n, i) => [0x11 + i, readDungeon(files.get(`${n}.DNG`))]));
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
    const answeredAltar = loc === ABYSS && c === 0xb0 && answered.includes(z);
    if ((ladderDown(c) || answeredAltar) && z < 7) visit(loc, z + 1, x, y);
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
  it('leaves no party of two to eight in a room without a side all may leave by, from every side it may come in by (the Abyss’s 64 too)', () => {
    expect(stranded(data.files)).toEqual([]);
    // The check bites: Deceit's room 1 with the Avatar's place (come in from the east) walled about, alone.
    const files = new GameFiles(data.files.names().map((n) => [n, data.files.get(n)]));
    const deceit = files.get('DECEIT.DNG').slice();
    const room = 0x200 + 1 * 0x100;
    [deceit[room + 0x50], deceit[room + 0x58]] = [5, 5];
    for (const [x, y] of [[4, 5], [6, 5], [5, 4], [5, 6]]) deceit[room + 0x80 + y * 11 + x] = 0x7e; // prettier-ignore
    files.set('DECEIT.DNG', deceit);
    expect(stranded(files)).toEqual([
      'DECEIT room 1 (0,1,L2) from 0, 2',
      ...[3, 4, 5, 6, 7, 8].map((n) => `DECEIT room 1 (0,1,L2) from 0, ${n}`),
    ]);
  });
});

describe('a room’s ways out for a whole party (roomExits by its size, the pilot’s: plan 12d)', () => {
  it('gives the sides every member of a party of eight can leave by - no more than one alone has, never none (the files’ rooms share all their sides)', () => {
    const dungeons = new Map(DUNGEON_FILES.map((n, i) => [0x11 + i, readDungeon(data.files.get(`${n}.DNG`))]));
    let rooms = 0;
    for (let loc = 0x11; loc <= HYTHLOTH; loc++) {
      const d = dungeons.get(loc)!;
      for (let z = 0; z < 8; z++)
        for (let i = 0; i < 64; i++) {
          if (d.levels[z][i] >> 4 !== 0xd) continue;
          for (let facing = 0; facing < 4; facing++) {
            const [x, y] = [i & 7, i >> 3];
            // Come in going `facing`: from the cell behind it, if that is not a wall.
            const [bx, by] = stepFrom(x, y, facing, -1);
            if (d.levels[z][by * 8 + bx] >> 4 === 0xf) continue;
            const one = roomExits(dungeons, loc, z, x, y, facing).map(([, f]) => f);
            const eight = roomExits(dungeons, loc, z, x, y, facing, 8).map(([, f]) => f);
            rooms++;
            expect(
              eight.every((f) => one.includes(f)),
              `${loc},${z},${x},${y} from ${facing}`,
            ).toBe(true);
            expect(eight.length, `${loc},${z},${x},${y} from ${facing}`).toBeGreaterThan(0);
            expect(eight, `${loc},${z},${x},${y} from ${facing}`).toEqual(one);
          }
        }
    }
    expect(rooms).toBeGreaterThan(100);
  });
});

describe('a room’s ways out with no Dispel (plan 12e: the pilot ran out of mixtures in the Abyss)', () => {
  it('gives no more sides than with Dispel, fewer for some rooms whose way is barred by an energy field', () => {
    const dungeons = new Map(DUNGEON_FILES.map((n, i) => [0x11 + i, readDungeon(data.files.get(`${n}.DNG`))]));
    let fewer = 0;
    for (let loc = 0x11; loc <= ABYSS; loc++) {
      const d = dungeons.get(loc)!;
      for (let z = 0; z < 8; z++)
        for (let i = 0; i < 64; i++) {
          if (d.levels[z][i] >> 4 !== 0xd) continue;
          for (let facing = 0; facing < 4; facing++) {
            const [x, y] = [i & 7, i >> 3];
            const [bx, by] = stepFrom(x, y, facing, -1);
            if (d.levels[z][by * 8 + bx] >> 4 === 0xf) continue;
            const can = roomExits(dungeons, loc, z, x, y, facing, 8).map(([, f]) => f);
            const cannot = roomExits(dungeons, loc, z, x, y, facing, 8, false).map(([, f]) => f);
            expect(
              cannot.every((f) => can.includes(f)),
              `${loc},${z},${x},${y} from ${facing}`,
            ).toBe(true);
            if (cannot.length < can.length) fewer++;
          }
        }
    }
    expect(fewer).toBeGreaterThan(0);
  });
});

describe('the Abyss walked on foot (plan 9c)', () => {
  const abyss = (): Dungeon => readDungeon(data.files.get('ABYSS.DNG'));
  const ALL = [0, 1, 2, 3, 4, 5, 6, 7];
  it('walks the Abyss from its way in to its eighth altar, each altar answered in turn, every level reached', () => {
    const { cells } = walk(data.files, [ABYSS, 0, 1, 1], ALL);
    const found = altars(abyss());
    expect(found.map(([z]) => z)).toEqual([0, 1, 1, 2, 3, 4, 4, 5, 6, 7]); // two on levels 2 and 5 (O5)
    for (const [z, x, y] of found) expect(cells.has(node(ABYSS, z, x, y)), `level ${z + 1}'s altar (${x},${y})`).toBe(true);
    for (let z = 0; z < 8; z++)
      expect(
        [...cells].some((k) => k.startsWith(`${ABYSS},${z},`)),
        `level ${z + 1}`,
      ).toBe(true);
    // No altar answered: level 1 alone (its altar the only way down).
    expect([...walk(data.files, [ABYSS, 0, 1, 1]).cells].every((k) => k.startsWith(`${ABYSS},0,`))).toBe(true);
  });
  it('has a plain ladder down at (1,1) of level 2 - into a pocket of level 3, no way past Love’s altar (O4)', () => {
    const d = abyss();
    expect(d.levels[1][1 * 8 + 1]).toBe(0x20);
    // From level 2's way in (under level 1's altar, 5,5), its altars left unanswered: the ladder is reached, and below
    // it only row 1 and column 1 of level 3, its ladder up the one way on - Love's question cannot be skipped.
    expect(d.levels[1][5 * 8 + 5]).toBe(0x10);
    const skipped = walk(data.files, [ABYSS, 1, 5, 5], [0, 2, 3, 4, 5, 6, 7]);
    expect(skipped.cells.has(node(ABYSS, 1, 1, 1))).toBe(true);
    const below = [...skipped.cells].filter((k) => k.startsWith(`${ABYSS},2,`)).map((k) => k.split(',').map(Number));
    expect(below.length).toBeGreaterThan(0);
    for (const [, , x, y] of below) expect(x === 1 || y === 1, `(${x},${y})`).toBe(true);
    expect([...skipped.cells].some((k) => /^24,[3-7],/.test(k))).toBe(false);
    // Its two altars are reached from there too (O5).
    const twos = altars(d).filter(([z]) => z === 1);
    expect(twos).toHaveLength(2);
    for (const [z, x, y] of twos) expect(skipped.cells.has(node(ABYSS, z, x, y))).toBe(true);
  });
});

/** The rooms (and the side come in by, the party's size) where a party of two to eight shares no side to leave by. */
function stranded(files: GameFiles): string[] {
  const out: string[] = [];
  for (let loc = 0x11; loc <= ABYSS; loc++) {
    const d = readDungeon(files.get(`${DUNGEON_FILES[loc - 0x11]}.DNG`));
    for (let z = 0; z < 8; z++)
      for (let i = 0; i < 64; i++) {
        const c = d.levels[z][i];
        if (c >> 4 !== 0xd) continue;
        const [x, y] = [i & 7, i >> 3];
        for (let facing = 0; facing < 4; facing++) {
          // Come in going `facing`: from the cell behind it, if that is not a wall.
          const [bx, by] = stepFrom(x, y, facing, -1);
          if (d.levels[z][by * 8 + bx] >> 4 === 0xf) continue;
          const room = d.rooms[roomNumber(loc, z, c)];
          const block = entryBlock(facing);
          for (let size = 2; size <= 8; size++) {
            // What any of them opens, open to all; then each member's sides, and those all share (partySides).
            if (partySides(room, block, size).size === 0)
              out.push(`${DUNGEON_FILES[loc - 0x11]} room ${roomNumber(loc, z, c)} (${x},${y},L${z + 1}) from ${facing}, ${size}`);
          }
        }
      }
  }
  return out;
}
