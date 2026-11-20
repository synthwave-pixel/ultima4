import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useStore } from '../../src/game/keyStore.ts';
import { drawDungeon } from '../../src/u4/game/dungeonView.ts';
import { PC_CGA, PC_EGA, PC_LINES, PC_VGA, type LineLook } from '../../src/u4/game/lineLooks.ts';
import { DECEIT, inDungeon } from './dungeonHelpers.ts';
import { memoryStore } from './magicHelpers.ts';

/**
 * The line view's per-machine table (lineLooks.ts): every look draws every cell kind at every depth, in its own walls,
 * fields and inks, through the look's skin (fx.viewInk) - and a look never spends the game's dice.
 */

beforeEach(memoryStore);
afterEach(() => useStore());

/** Every kind of cell the view draws, by its byte: what and why. */
export const CELL_KINDS: readonly [string, number][] = [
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

const COLUMNS: LineLook = { ...PC_EGA, walls: 'columns' };
const DOTS: LineLook = { ...PC_EGA, field: 'dots', fieldInks: [10, 11, 12, 13] };
const COLOUR: LineLook = { ...PC_EGA, field: 'colour', fieldInks: [10, 11, 12, 13] };
const LOOKS: [string, LineLook][] = [
  ['PC EGA', PC_EGA],
  ['PC CGA', PC_CGA],
  ['Upgrade VGA', PC_VGA],
  ['columns', COLUMNS],
  ['dots', DOTS],
  ['colour', COLOUR],
];

type Mark = number[];

/** The party at (3,3) facing north down an open corridor, `cell` at depth `depth`, lit; drawn in `look`. */
function view(look: LineLook, cell: number, depth: number, light = 50) {
  const it = inDungeon(DECEIT);
  const s = it.g.s;
  [s.x, s.y, s.z, s.facing, s.flying] = [3, 3, 0, 1, light];
  const level = it.g.dungeon!.levels[0];
  level.fill(0xf0);
  for (let y = 0; y <= 3; y++) level[y * 8 + 3] = 0;
  level[(3 - depth) * 8 + 3] = cell;
  const lines: Mark[] = [];
  const fills: Mark[] = [];
  const plots: Mark[] = [];
  const tiles: Mark[] = [];
  const things: Mark[] = [];
  const inks: boolean[] = [];
  const d = it.p.draw;
  d.line = (x1, y1, x2, y2) => void lines.push([x1, y1, x2, y2, d.pen]);
  d.fill = (x1, y1, x2, y2) => void fills.push([x1, y1, x2, y2, d.pen]);
  d.plot = (x, y) => void plots.push([x, y, d.pen]);
  d.tile = (t, x, y) => void tiles.push([t, x, y]);
  it.p.fx.tilePx = (t, x, y) => void things.push([t, x, y]);
  it.p.fx.transferScaled = () => {};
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
  let rolls = 0;
  drawDungeon(
    it.g,
    0,
    () => {
      rolls++;
      return 1;
    },
    look,
  );
  return { ...it, lines, fills, plots, tiles, things, inks, dice, rolls };
}

describe('the line looks', () => {
  it('are the PC’s geometry, its centre where the ladders’ poles stand, in each PC look’s inks', () => {
    expect(PC_LINES.centre).toEqual({ x: 0x5f, y: 0x5f });
    expect(PC_EGA).toMatchObject({ walls: 'solid', field: 'tile', inks: [0, 2, 1, 7] });
    // Gra_18's colours 1-3 as the CGA's own pixel values (CGA_DRV.ASM:68): cyan, magenta, light grey - as EGA numbers
    // shown through the CGA skin's ink.
    expect(PC_CGA).toMatchObject({ geometry: PC_LINES, walls: 'solid', field: 'tile', inks: [0, 3, 5, 7] });
    // EGA.DRV's in the Upgrade's palette (its skin's ink): the Upgrade draws the PC's dungeon.
    expect(PC_VGA).toMatchObject({ geometry: PC_LINES, walls: 'solid', field: 'tile', inks: PC_EGA.inks });
  });

  for (const [name, look] of LOOKS)
    it(`draw every cell kind at every depth: ${name}`, () => {
      for (const [what, cell] of CELL_KINDS)
        for (let depth = 0; depth <= 3; depth++) {
          const v = view(look, cell, depth);
          const drawn = v.lines.length + v.fills.length + v.plots.length + v.tiles.length + v.things.length;
          expect(drawn, `${what} at ${depth}`).toBeGreaterThan(1); // more than the view's clearing
          expect(v.inks, `${what} at ${depth}`).toEqual([true, false]);
          const pens = [...v.lines, ...v.plots].map((m) => m.at(-1)!);
          const allowed = new Set([...look.inks, ...(look.fieldInks ?? [])]);
          expect(
            pens.every((p) => allowed.has(p)),
            `${what} at ${depth}`,
          ).toBe(true);
        }
    });

  it('draw nothing but the clearing in the dark, the skin’s ink off again after', () => {
    const v = view(PC_CGA, 0x10, 1, 0);
    expect([v.lines.length, v.plots.length, v.tiles.length, v.things.length]).toEqual([0, 0, 0, 0]);
    expect(v.fills).toEqual([[8, 8, 0xb7, 0xb7, 0]]);
    expect(v.inks).toEqual([true, false]);
  });

  it('draw a face by column, every other one lit by its ink’s parity, a door whole', () => {
    // Facing north: the wall one ahead, its face in ink 2 (the facing's parity) - its even columns alone.
    const v = view(COLUMNS, 0xf0, 1);
    const faceCols = v.lines.filter((l) => l[0] === l[2] && l[1] === 0x28 && l[3] === 0x97 && l[4] === COLUMNS.inks[2]).map((l) => l[0]);
    expect(faceCols.length).toBe((0x97 - 0x28 + 1) / 2);
    expect(faceCols.every((x) => x % 2 === 0)).toBe(true);
    // A door ahead at depth 1: in ink 3, every column.
    const door = view(COLUMNS, 0xc0, 1);
    const doorCols = door.lines.filter((l) => l[0] === l[2] && l[4] === COLUMNS.inks[3]).map((l) => l[0]);
    expect(doorCols.some((x) => x % 2 === 0) && doorCols.some((x) => x % 2 === 1)).toBe(true);
    // A look's own rule for which columns are lit.
    const own = view({ ...COLUMNS, lit: (x) => x % 4 === 0 }, 0xf0, 1);
    const ownCols = own.lines.filter((l) => l[0] === l[2] && l[1] === 0x28 && l[3] === 0x97).map((l) => l[0]);
    expect(ownCols.every((x) => x % 4 === 0)).toBe(true);
  });

  it('draw a field as dots of its kind’s ink on its kind’s columns, with the view’s own dice', () => {
    for (let kind = 0; kind < 4; kind++) {
      const v = view(DOTS, 0xa0 + kind, 1);
      expect(v.plots.length, `kind ${kind}`).toBeGreaterThan(50);
      expect(v.plots.every(([x, , pen]) => pen === DOTS.fieldInks![kind] && (x & 1) === (kind & 1))).toBe(true);
      // Inside the face's box at depth 1.
      expect(v.plots.every(([x, y]) => x >= 0x28 && x <= 0x97 && y >= 0x28 && y <= 0x97)).toBe(true);
      expect([v.dice, v.rolls]).toEqual([0, 0]); // never the game's
      expect(v.tiles).toEqual([]);
    }
    // New dots each draw.
    const [a, b] = [view(DOTS, 0xa0, 1).plots, view(DOTS, 0xa0, 1).plots];
    expect(a).not.toEqual(b);
  });

  it('draw a field as its kind’s colour filling its box, or a look’s own box, in lines (the skin’s ink, not the EGA’s)', () => {
    // A row at a time in lines: Framebuffer.fill paints the EGA's own colour, its line and plot the skin's (lineInk).
    const rows = (v: ReturnType<typeof view>, pen: number) => v.lines.filter((l) => l[4] === pen && l[1] === l[3]);
    const v = view(COLOUR, 0xa2, 1);
    expect(v.fills.filter((f) => f[4] === 12)).toEqual([]);
    expect(rows(v, 12)).toEqual(Array.from({ length: 0x97 - 0x28 + 1 }, (_, i) => [0x28, 0x28 + i, 0x97, 0x28 + i, 12]));
    const boxed = view({ ...COLOUR, fieldBox: (e) => [10 + e, 20, 30, 40] }, 0xa3, 2);
    expect(rows(boxed, 13)).toEqual(Array.from({ length: 21 }, (_, i) => [12, 20 + i, 30, 20 + i, 13]));
  });

  it('draw a field’s dots on a look’s own columns where it says (dotLit)', () => {
    const v = view({ ...DOTS, dotLit: (x) => x % 4 === 0 }, 0xa1, 1);
    expect(v.plots.length).toBeGreaterThan(20);
    expect(v.plots.every(([x]) => x % 4 === 0)).toBe(true);
  });
});
