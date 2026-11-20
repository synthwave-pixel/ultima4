import { existsSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useStore } from '../../src/game/keyStore.ts';
import { APPLE_COLOUR, APPLE_LINES, APPLE_MONO, appleX, DNGD_TABLES } from '../../src/u4/game/apple2Lines.ts';
import { drawDungeon } from '../../src/u4/game/dungeonView.ts';
import { PC_EGA, PC_LINES, type LineLook } from '../../src/u4/game/lineLooks.ts';
import { DEFAULT_DISKS, diskSides, dos33Binary } from '../../tools/art/u4apple2.ts';
import { DECEIT, inDungeon } from './dungeonHelpers.ts';
import { memoryStore } from './magicHelpers.ts';

/**
 * The Apple II's line dungeon (apple2Lines.ts): DNGD.s's tables laid into the port's view at 8/7, its faces in blue
 * and orange (solid on a colour monitor, every other column on a monochrome one), its doors white with their top and
 * bottom edges each stepped on its own, its fields dots of their kind's colour, its things at its four sizes.
 */

beforeEach(memoryStore);
afterEach(() => useStore());

const CELLS: readonly [string, number][] = [
  ['corridor', 0x00],
  ['ladder up', 0x10],
  ['ladder down', 0x20],
  ['ladders up and down', 0x30],
  ['chest', 0x40],
  ['hole above', 0x50],
  ['hole below', 0x60],
  ['orb', 0x70],
  ['trap', 0x81],
  ['fountain', 0x90],
  ['poison field', 0xa0],
  ['energy field', 0xa1],
  ['fire field', 0xa2],
  ['sleep field', 0xa3],
  ['altar', 0xb0],
  ['door', 0xc0],
  ['room', 0xd0],
  ['secret door', 0xe0],
  ['wall', 0xf0],
  ['creature', 0x05],
];

/** The party at (3,3) facing north (1) down an open corridor, `cell` at `depth`, lit (or `light` 0); drawn in `look`. */
function view(look: LineLook, cell: number, depth: number, light = 50, sides = 0xf0) {
  const it = inDungeon(DECEIT);
  const s = it.g.s;
  [s.x, s.y, s.z, s.facing, s.flying] = [3, 3, 0, 1, light];
  const level = it.g.dungeon!.levels[0];
  level.fill(sides);
  for (let y = 0; y <= 3; y++) level[y * 8 + 3] = 0;
  level[(3 - depth) * 8 + 3] = cell;
  const lines: number[][] = [];
  const plots: number[][] = [];
  const things: number[][] = [];
  const scaled: number[][] = [];
  const inks: boolean[] = [];
  const d = it.p.draw;
  d.line = (x1, y1, x2, y2) => void lines.push([x1, y1, x2, y2, d.pen]);
  d.fill = () => {};
  d.plot = (x, y) => void plots.push([x, y, d.pen]);
  it.p.fx.tilePx = (t, x, y) => void things.push([t, x, y]);
  it.p.fx.transferScaled = (...a: number[]) => void scaled.push(a);
  it.p.fx.viewInk = (on) => {
    inks.push(on);
    return true;
  };
  let dice = 0;
  const random = it.g.random.bind(it.g);
  it.g.random = (a, b) => {
    dice++;
    return random(a, b);
  };
  drawDungeon(it.g, 0, () => 1, look);
  return { lines, plots, things, scaled, inks, dice };
}

describe('the Apple’s geometry', () => {
  it('lays the Apple’s 154 columns into the view’s 176 at 8/7, its edges on the PC’s', () => {
    expect([appleX(0x07), appleX(0xa0), appleX(0x53), appleX(0x54)]).toEqual([8, 0xb7, 0x5f, 0x60]);
    // DNGD's walls, laid in, are U4_3D.C's: the two games' views are the same picture.
    expect(APPLE_LINES.wallX0.slice(0, 5)).toEqual(PC_LINES.wallX0.slice(0, 5));
    expect(APPLE_LINES.wallX1.slice(0, 5)).toEqual(PC_LINES.wallX1.slice(0, 5));
    expect(APPLE_LINES.wallY0).toEqual(DNGD_TABLES.wall_top_y);
    expect(APPLE_LINES.lDoorX0).toEqual(DNGD_TABLES.door_left_start_x.map(appleX));
    expect(APPLE_LINES.centre).toEqual({ x: 0x5f, y: 0x5f });
  });

  it('draws things at DNGD’s four sizes: each source line four times, twice, once, every other one; widths doubled', () => {
    expect(APPLE_LINES.things).toEqual([
      { x: 0x50, y: 0x70, w: 32, h: 64 },
      { x: 0x50, y: 0x68, w: 32, h: 32 },
      { x: 0x58, y: 0x60, w: 16, h: 16 },
      { x: 0x58, y: 0x60, w: 16, h: 8 },
    ]);
    const v = view(APPLE_COLOUR, 0x40, 0);
    expect(v.scaled.map((a) => a.slice(-4))).toEqual([[0x50, 0x70, 32, 64]]);
  });

  it('fills a field’s box as DNGD’s field tables give it: the face’s', () => {
    for (let e = 0; e < 4; e++)
      expect(APPLE_COLOUR.fieldBox!(e)).toEqual([
        APPLE_LINES.wallX0[e],
        APPLE_LINES.wallY0[e],
        APPLE_LINES.wallX1[e],
        APPLE_LINES.wallY1[e],
      ]);
  });
});

describe('the Apple’s line looks', () => {
  for (const [name, look] of [
    ['colour', APPLE_COLOUR],
    ['monochrome', APPLE_MONO],
  ] as const)
    it(`draw every cell kind at every depth in their own inks: ${name}`, () => {
      for (const [what, cell] of CELLS)
        for (let depth = 0; depth <= 3; depth++) {
          const v = view(look, cell, depth);
          expect(v.lines.length + v.plots.length + v.things.length, `${what} at ${depth}`).toBeGreaterThan(0);
          expect(v.inks, `${what} at ${depth}`).toEqual([true, false]);
          const allowed = new Set([...look.inks, ...look.fieldInks!]);
          expect(
            [...v.lines, ...v.plots].every((m) => allowed.has(m.at(-1)!)),
            `${what} at ${depth}`,
          ).toBe(true);
          expect(v.dice, `${what} at ${depth}`).toBe(0);
        }
    });

  it('are blue ahead and orange beside facing north, white doors, ladders and holes; the fields green, blue, orange, violet', () => {
    expect(APPLE_COLOUR.inks).toEqual([0, 12, 9, 15]);
    expect(APPLE_COLOUR.fieldInks).toEqual([10, 9, 12, 13]);
    const wall = view(APPLE_COLOUR, 0xf0, 1);
    expect(wall.lines.filter((l) => l[0] >= 0x28 && l[0] <= 0x97 && l[1] === 0x28 && l[3] === 0x97).every((l) => l[4] === 9)).toBe(true);
    expect(wall.lines.filter((l) => l[0] < 0x28).every((l) => l[4] === 12)).toBe(true); // the sides beside, at depth 0
  });

  it('draw a face whole in colour, every other column on a monochrome monitor', () => {
    const cols = (look: LineLook) =>
      view(look, 0xf0, 1)
        .lines.filter((l) => l[0] === l[2] && l[0] >= 0x28 && l[0] <= 0x97 && l[1] === 0x28 && l[3] === 0x97)
        .map((l) => l[0]);
    expect(cols(APPLE_COLOUR)).toHaveLength(0x97 - 0x28 + 1);
    expect(cols(APPLE_MONO)).toHaveLength((0x97 - 0x28 + 1) / 2);
  });

  it('step a side door’s top and bottom each on its own, as DNGD’s draw_wall: its top ends at its own row', () => {
    const door = (look: LineLook) => view(look, 0x00, 0, 50, 0xc0).lines.filter((l) => l[4] === 15 && l[0] === l[2]);
    const left = door(APPLE_COLOUR).filter((l) => l[0] < 0x30);
    const last = left.reduce((a, b) => (b[0] > a[0] ? b : a));
    expect(Math.abs(Math.min(last[1], last[3]) - DNGD_TABLES.door_top_end_y[0])).toBeLessThanOrEqual(1);
    expect(Math.abs(Math.max(last[1], last[3]) - DNGD_TABLES.door_bottom_end_y[0])).toBeLessThanOrEqual(1);
    // The PC's Gra_18 steps both on the bottom's error: its top runs on past its own end.
    const pc = view(PC_EGA, 0x00, 0, 50, 0xc0).lines.filter((l) => l[4] === 7 && l[0] === l[2] && l[0] < 0x18);
    const pcLast = pc.reduce((a, b) => (b[0] > a[0] ? b : a));
    expect(Math.min(pcLast[1], pcLast[3])).toBeGreaterThan(0x3d + 1);
  });

  it('bring each side door’s edges to their own ends at its last column, at every depth (draw_wall draws its end)', () => {
    const lines = view(APPLE_COLOUR, 0x00, 0, 50, 0xc0).lines.filter((l) => l[4] === 15 && l[0] === l[2]);
    for (let e = 0; e < 4; e++) {
      const [x0, x1] = [APPLE_LINES.lDoorX0[e], APPLE_LINES.lDoorX1[e]];
      const cols = lines.filter((l) => l[0] >= x0 && l[0] < x1);
      const last = cols.reduce((a, b) => (b[0] > a[0] ? b : a));
      const first = cols.reduce((a, b) => (b[0] < a[0] ? b : a));
      expect([Math.min(first[1], first[3]), Math.max(first[1], first[3])], `depth ${e}`).toEqual([
        DNGD_TABLES.door_top_start_y[e],
        DNGD_TABLES.door_bottom_start_y[e],
      ]);
      expect([Math.min(last[1], last[3]), Math.max(last[1], last[3])], `depth ${e}`).toEqual([
        DNGD_TABLES.door_top_end_y[e],
        DNGD_TABLES.door_bottom_end_y[e],
      ]);
    }
  });

  it('dot a field anew each draw, with the view’s own dice', () => {
    const [a, b] = [view(APPLE_COLOUR, 0xa1, 1), view(APPLE_COLOUR, 0xa1, 1)];
    expect(a.plots.length).toBeGreaterThan(50);
    expect(a.plots.every((p) => p[2] === 9)).toBe(true);
    expect(a.plots).not.toEqual(b.plots);
    expect([a.dice, b.dice]).toEqual([0, 0]);
  });

  it('draw nothing in the dark, the skin’s ink off again after', () => {
    const v = view(APPLE_MONO, 0x10, 1, 0);
    expect([v.lines.length, v.plots.length, v.things.length]).toEqual([0, 0, 0]);
    expect(v.inks).toEqual([true, false]);
  });
});

describe.skipIf(!existsSync(DEFAULT_DISKS))('the Apple’s tables, against the developer’s Underworld disk', () => {
  it('are DNGD’s own bytes, in DNGD.s’s order', () => {
    const dngd = dos33Binary(diskSides(DEFAULT_DISKS).get('D')!, 'DNGD')!;
    const find = (names: (keyof typeof DNGD_TABLES)[]) => {
      const run = Buffer.from(names.flatMap((n) => DNGD_TABLES[n]));
      return Buffer.from(dngd).indexOf(run);
    };
    expect(find(['field_y1', 'field_y2', 'field_x1', 'field_x2'])).toBeGreaterThan(0);
    const order = Object.keys(DNGD_TABLES).filter((n) => !n.startsWith('field_')) as (keyof typeof DNGD_TABLES)[];
    expect(order[0]).toBe('wall_left_x');
    expect(find(order)).toBeGreaterThan(0);
  });
});
