import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useStore } from '../../src/game/keyStore.ts';
import { C64, C64_LINES, ONE_COLOUR, oneColour } from '../../src/u4/game/c64Lines.ts';
import { drawDungeon } from '../../src/u4/game/dungeonView.ts';
import { PC_EGA, PC_LINES, type LineLook } from '../../src/u4/game/lineLooks.ts';
import { DECEIT, inDungeon } from './dungeonHelpers.ts';
import { memoryStore } from './magicHelpers.ts';

/**
 * The C64's line view (c64Lines.ts; plan 10c): the remaster's dungeon.s tables and column drawing - its own doors,
 * holes, ladders and things' places, every other column of a face lit in the view's one colour, each face's top and
 * bottom on their own slopes and its last column drawn, a field's cells lit at random on every other column in the
 * field's colour, a thing or creature its tile in the view's one colour - less the remaster's own changes (no colour
 * for things, no darkening).
 */

beforeEach(() => {
  memoryStore();
  oneColour.made = true; // the C64's art made (c64Look.ts c64Made)
});
afterEach(() => useStore());

/** Every kind of cell the view draws, by its byte (as lineLooks.test.ts). */
const CELL_KINDS: readonly [string, number][] = [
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

type Mark = number[];
const STEP: Record<number, [number, number]> = { 0: [-1, 0], 1: [0, -1], 2: [1, 0], 3: [0, 1] };

/** The party at (3,3) facing `facing` down an open corridor, `cell` at depth `depth`, lit; `more` other cells set. */
function view(look: LineLook, cell: number, depth: number, { light = 50, facing = 1, more = [] as [number, number, number][] } = {}) {
  const it = inDungeon(DECEIT);
  const s = it.g.s;
  [s.x, s.y, s.z, s.facing, s.flying] = [3, 3, 0, facing, light];
  const level = it.g.dungeon!.levels[0];
  level.fill(0xf0);
  const [dx, dy] = STEP[facing];
  for (let e = 0; e <= 3; e++) level[(3 + dy * e) * 8 + 3 + dx * e] = 0;
  level[(3 + dy * depth) * 8 + 3 + dx * depth] = cell;
  for (const [x, y, v] of more) level[y * 8 + x] = v;
  const lines: Mark[] = [];
  const plots: Mark[] = [];
  const things: Mark[] = [];
  const scaled: Mark[] = [];
  const inks: boolean[] = [];
  const d = it.p.draw;
  d.line = (x1, y1, x2, y2) => void lines.push([x1, y1, x2, y2, d.pen]);
  d.fill = () => {};
  d.plot = (x, y) => void plots.push([x, y, d.pen]);
  it.p.fx.tilePx = (t, x, y) => void things.push([t, x, y]);
  it.p.fx.transferScaled = (...a: number[]) => void scaled.push(a.slice(6));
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

/** The columns of the vertical lines from (x, top) to (x, bottom) exactly. */
const columns = (lines: Mark[], top: number, bottom: number): number[] =>
  lines.filter((l) => l[0] === l[2] && l[1] === top && l[3] === bottom).map((l) => l[0]);

describe('the C64’s line view', () => {
  it('is the remaster’s tables, laid into the view eight pixels in, in the view’s one colour', () => {
    expect(C64_LINES.wallX0.slice(0, 5)).toEqual([8, 40, 72, 88, 95]);
    expect(C64_LINES.lDoorX0).toEqual([8, 47, 75, 90]);
    expect(C64_LINES.holeX0).toEqual([57, 74, 86, 92]);
    expect(C64_LINES.ladderX1).toEqual([115, 105, 98, 95]);
    expect(C64_LINES.things).toEqual([
      { x: 72, y: 136, w: 48, h: 48 },
      { x: 80, y: 112, w: 32, h: 32 },
      { x: 88, y: 96, w: 16, h: 16 },
      { x: 92, y: 96, w: 8, h: 8 },
    ]);
    expect(C64_LINES.centre).toEqual({ x: 0x5f, y: 0x60 });
    expect(C64).toMatchObject({
      walls: 'columns',
      edges: 'apart',
      lastColumn: true,
      inks: [0, 15, 15, 15],
      field: 'dots',
      fieldInks: [5, 6, 8, 4],
    });
  });

  it('draws every cell kind at every depth and facing, in the view’s colour and the fields’, inside the view', () => {
    for (const facing of [0, 1, 2, 3])
      for (const [what, cell] of CELL_KINDS)
        for (let depth = 0; depth <= 3; depth++) {
          const v = view(C64, cell, depth, { facing });
          const at = `${what} at ${depth} facing ${facing}`;
          expect(v.lines.length + v.plots.length + v.things.length, at).toBeGreaterThan(0);
          expect(v.inks, at).toEqual([true, false]);
          for (const m of [...v.lines, ...v.plots]) expect([0, 15, 5, 6, 8, 4], at).toContain(m.at(-1));
          for (const l of v.lines) expect(Math.min(l[0], l[2]) >= 8 && Math.max(l[0], l[2]) <= 0xb7, `${at}: ${l.join()}`).toBe(true);
          expect(v.dice, at).toBe(0);
        }
  });

  it('draws nothing in the dark', () => {
    const v = view(C64, 0x10, 1, { light: 0 });
    expect([v.lines.length, v.plots.length, v.things.length]).toEqual([0, 0, 0]);
  });

  it('lights the face ahead on its columns by the facing: even facing north, odd facing east', () => {
    // Inside its edges (the side walls' last columns, the corners, end there too).
    const inside = (xs: number[]): number[] => xs.filter((x) => x > 40 && x < 151);
    const north = inside(columns(view(C64, 0xf0, 1).lines, 40, 151));
    expect(north.length).toBe(55);
    expect(north.every((x) => x % 2 === 0)).toBe(true);
    const east = inside(columns(view(C64, 0xf0, 1, { facing: 2 }).lines, 40, 151));
    expect(east.length).toBe(55);
    expect(east.every((x) => x % 2 === 1)).toBe(true);
  });

  it('slopes a door’s top on its own (draw_wall), not on its bottom’s', () => {
    // Facing north at (3,3): a door beside depth 0 on the left, (2,3). Its far column, x 26, from its top's end (61)
    // to its bottom's (165); on the bottom's slope its top would be 70.
    const v = view(C64, 0x00, 0, { more: [[2, 3, 0xc0]] });
    expect(v.lines).toContainEqual([26, 61, 26, 165, 15]);
  });

  it('draws a face’s last column: the corner where a wall meets an opening beyond', () => {
    // Facing east at (3,3): the wall beside depth 0 on the left lit on even columns, x 8 to 40; beside depth 1, (4,2),
    // an opening, its far face lit on odd ones. Column 40 is the wall's last.
    const v = view(C64, 0x00, 0, { facing: 2, more: [[4, 2, 0x00]] });
    expect(v.lines).toContainEqual([40, 40, 40, 151, 15]);
  });

  it('draws a thing as its tile in the view’s one colour, at the C64’s places and sizes', () => {
    const near = view(C64, 0x40, 0);
    expect(near.things).toEqual([[ONE_COLOUR + 0x3c, 0, 0]]);
    expect(near.scaled).toEqual([[72, 136, 48, 48]]);
    const far = view(C64, 0x40, 3);
    expect(far.scaled).toEqual([[92, 96, 8, 8]]);
    const creature = view(C64, 0x05, 1);
    expect(creature.things[0][0]).toBe(ONE_COLOUR + 0x90 + 4 * 4);
    // The PC's looks keep their tiles.
    expect(view(PC_EGA, 0x40, 0).things).toEqual([[0x3c, 0, 0]]);
    expect(PC_EGA.geometry).toBe(PC_LINES);
  });

  it('draws a thing from its own tile till the C64’s art is made: the art the screen still draws has no one-colour cells', () => {
    oneColour.made = false;
    expect(view(C64, 0x40, 0).things).toEqual([[0x3c, 0, 0]]);
    expect(view(C64, 0x05, 1).things[0][0]).toBe(0x90 + 4 * 4);
  });

  it('lights a field’s cells at random on its odd columns, in the field’s colour, with the view’s own dice', () => {
    for (const [kind, colour] of [
      [0, 5],
      [1, 6],
      [2, 8],
      [3, 4],
    ]) {
      const v = view(C64, 0xa0 + kind, 1);
      expect(v.plots.length).toBeGreaterThan(100);
      expect(v.plots.every(([x, y, c]) => x % 2 === 1 && c === colour && x >= 40 && x <= 151 && y >= 40 && y <= 151)).toBe(true);
      expect(v.dice).toBe(0);
    }
  });
});
