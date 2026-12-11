import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useStore } from '../../src/game/keyStore.ts';
import { unpackExe } from '../../src/u4/data/exepack.ts';
import { DS } from '../../src/u4/data/itemText.ts';
import { drawDungeon, PC_EGA, PC_LINES, shownCells, shownCreatures, sightedCreature } from '../../src/u4/game/dungeonView.ts';
import { FOUND, levelRecord, SEEN } from '../../src/u4/game/levelMap.ts';
import { DECEIT, inDungeon } from './dungeonHelpers.ts';
import { u4Files } from './helpers.ts';
import { testArt, testCorridor } from './remasteredHelpers.ts';
import { memoryStore } from './magicHelpers.ts';

beforeEach(memoryStore);
afterEach(() => useStore());

const GREEN = 2;
const BLUE = 1;
const GREY = 7;

type Line = [number, number, number, number, number];

/**
 * A party at (3,3) of a level all wall but what `open` says (cells by [x, y, value]), facing `facing`, with light; the
 * view drawn, and what was drawn kept: each line with its pen, each tile, each scaled thing.
 */
function view(facing: number, open: [number, number, number][], light = 50, remastered: boolean | 'corridor' = false) {
  const it = inDungeon(DECEIT);
  if (remastered) {
    Object.assign(it.g.options, { tileSet: 'standard', tiles: 'modern-pc' });
    it.g.remastered = remastered === 'corridor' ? testCorridor() : testArt();
  }
  const s = it.g.s;
  [s.x, s.y, s.z, s.facing, s.flying] = [3, 3, 0, facing, light];
  const level = it.g.dungeon!.levels[0];
  level.fill(0xf0);
  level[3 * 8 + 3] = 0;
  for (const [x, y, v] of open) level[y * 8 + x] = v;
  const lines: Line[] = [];
  const fills: Line[] = [];
  const tiles: [number, number, number][] = [];
  const scaled: number[][] = [];
  const things: number[][] = [];
  const d = it.p.draw;
  d.line = (x1, y1, x2, y2) => void lines.push([x1, y1, x2, y2, d.pen]);
  d.fill = (x1, y1, x2, y2) => void fills.push([x1, y1, x2, y2, d.pen]);
  d.tile = (t, x, y) => void tiles.push([t, x, y]);
  it.p.fx.tilePx = (t, x, y, ground) => void things.push(ground === undefined ? [t, x, y] : [t, x, y, ground]);
  it.p.fx.transferScaled = (...a: number[]) => void scaled.push(a);
  drawDungeon(it.g, 0, () => 1);
  /** The vertical line drawn at column x (the last), as [top, bottom, pen]. */
  const column = (x: number): [number, number, number] | undefined => {
    const l = lines.filter((c) => c[0] === x && c[2] === x).at(-1);
    return l && [Math.min(l[1], l[3]), Math.max(l[1], l[3]), l[4]];
  };
  return { ...it, lines, fills, tiles, scaled, things, column };
}

describe('the view below (U4_3D.C) in PC EGA', () => {
  it('pins the geometry against AVATAR.EXE’s D_2D74 to D_2DEB, and the inks', () => {
    const image = unpackExe(u4Files().get('AVATAR.EXE'));
    const g = PC_LINES;
    const all = [
      g.wallX0, g.wallX1, g.wallY0, g.wallY1, g.lDoorX0, g.lDoorX1, g.rDoorX0, g.rDoorX1, g.doorY0, g.doorY0p, g.doorY1,
      g.doorY1p, g.holeTopY0, g.holeTopY1, g.holeBotY0, g.holeBotY1, g.holeX0, g.holeX0p, g.holeX1, g.holeX1p, g.ladderX0,
      g.ladderX1, ...g.upRungs, ...g.downRungs,
    ].flat(); // prettier-ignore
    expect(all).toEqual([...image.subarray(DS + 0x2d74, DS + 0x2d74 + all.length)]);
    expect(all.length).toBe(0x2dec - 0x2d74);
    // EGA.DRV's table at 0x1F3 (Gra_18 and Gra_dot_OR read it): black, green, blue, light grey.
    expect(PC_EGA.inks).toEqual([0, GREEN, BLUE, GREY]);
    expect([...u4Files().get('EGA.DRV').subarray(0x1f3, 0x1f7)]).toEqual([0, 2, 1, 7]);
  });
  it('draws a wall ahead at each depth in the facing’s ink, and the far wall at depth 4', () => {
    // Facing north: the wall one ahead (3,2), the faces ahead blue, the sides beside the party green.
    const one = view(1, []);
    for (let x = 0x28; x <= 0x97; x++) expect(one.column(x), `x ${x}`).toEqual([0x28, 0x97, BLUE]);
    expect(one.column(0x98)).toEqual([0x27, 0x98, GREEN]); // the right side, its last column
    // The left side at depth 0: from (8: 8-0xB7) to (0x27: 0x27-0x98), a pixel in each column.
    expect(one.column(8)).toEqual([8, 0xb7, GREEN]);
    expect(one.column(0x27)).toEqual([0x27, 0x98, GREEN]);
    // Facing east: the faces ahead green.
    expect(view(2, []).column(0x40)).toEqual([0x28, 0x97, GREEN]);
    // Three bare cells north of the party's and the wall at depth 4: two columns, two rows.
    const far = view(1, [[3, 2, 0], [3, 1, 0], [3, 0, 0]]); // prettier-ignore
    expect([far.column(0x5f), far.column(0x60)]).toEqual([
      [0x5f, 0x60, BLUE],
      [0x5f, 0x60, BLUE],
    ]);
  });
  it('draws the side walls as faces or as the corridor’s side, by what is beside each depth', () => {
    // Open west of the party (facing north: its left): the face across that side passage, a rectangle.
    const v = view(1, [[2, 3, 0]]);
    expect(v.column(8)).toEqual([0x28, 0x97, BLUE]);
    expect(v.column(0x27)).toEqual([0x28, 0x97, BLUE]);
    expect(v.column(0xb7)).toEqual([8, 0xb7, GREEN]); // the right still a wall beside
  });
  it('draws a door ahead in light grey and stops; a doorway underfoot black, the walk on', () => {
    const door = view(1, [[3, 2, 0xc0], [3, 1, 0]]); // prettier-ignore
    expect(door.column(0x48)).toEqual([0x48, 0x97, GREY]);
    expect(door.column(0x40)).toEqual([0x28, 0x97, BLUE]); // the wall round it
    expect(door.lines.some((l) => l[0] === 0x5f && l[1] === 0x5f && l[4] === BLUE && l[3] === 0x60)).toBe(false); // nothing beyond
    // Standing in a doorway: the whole face, a black doorway cut in it; then the cell beyond, its wall at depth 1.
    const under = view(1, [[3, 3, 0xc0]]);
    expect(under.column(8)).toEqual([8, 0xb7, BLUE]);
    expect(under.lines.filter((l) => l[0] === 0x30).map((l) => l[4])).toEqual([BLUE, 0, BLUE]);
  });
  it('draws a ladder’s stiles and rungs, head-on a pole, and the holes', () => {
    const across = view(2, [[3, 3, 0x10]]); // facing east on a ladder up
    const has = (v: ReturnType<typeof view>, l: Line): boolean => v.lines.some((m) => m.every((n, i) => n === l[i]));
    expect(has(across, [0x48, 8, 0x48, 0x5e, GREY])).toBe(true);
    expect(has(across, [0x77, 8, 0x77, 0x5e, GREY])).toBe(true);
    expect(has(across, [0x48, 0x10, 0x77, 0x10, GREY])).toBe(true); // a rung
    expect(has(across, [0x35, 8, 0x3c, 0x18, GREY])).toBe(true); // the hole above
    const ahead = view(1, [[3, 3, 0x20]]); // facing north on a ladder down: the pole
    expect(has(ahead, [0x5f, 0xb7, 0x5f, 0x5f, GREY])).toBe(true);
    expect(has(ahead, [0x60, 0xb7, 0x60, 0x5f, GREY])).toBe(true);
  });
  it('fills a field’s face with its tile, and stops', () => {
    const v = view(1, [[3, 2, 0xa2], [3, 1, 0]]); // prettier-ignore
    const face = v.tiles.filter(([t]) => t === 0x46);
    expect(face.length).toBe(49); // 7 by 7 cells at depth 1
    expect(face[0].slice(1)).toEqual([2, 2]);
    expect(v.column(0x5f)).toBeUndefined(); // nothing beyond it: no far wall
  });
  it('draws a chest, an orb, a fountain, an altar and a creature as their tiles, scaled by depth', () => {
    const chest = view(1, [[3, 2, 0x40], [3, 1, 0]]); // prettier-ignore
    expect(chest.things.at(-1)![0]).toBe(0x3c);
    expect(chest.scaled.at(-1)!.slice(6)).toEqual([0x50, 0x68, 32, 32]);
    const orb = view(1, [[3, 3, 0x70]]);
    expect([orb.things.at(-1)![0], orb.scaled.at(-1)!.slice(6)]).toEqual([0x4e, [0x50, 0x70, 32, 48]]);
    const fountain = view(1, [[3, 2, 0], [3, 1, 0x90], [3, 0, 0]]); // prettier-ignore
    expect(fountain.things.at(-1)).toEqual([0x02, 0x58, 0x60]); // depth 2: the tile as it is
    const altar = view(1, [[3, 2, 0], [3, 1, 0], [3, 0, 0xb0], [3, 7, 0]]); // prettier-ignore
    expect([altar.things.at(-1)![0], altar.scaled.at(-1)!.slice(6)]).toEqual([0x4a, [0x58, 0x60, 16, 8]]);
    const rat = view(1, [[3, 2, 0x01]]);
    expect(rat.things.at(-1)![0]).toBe(0x90); // a rat, frame 0
    // What stands behind the first thing is not drawn.
    const two = view(1, [[3, 2, 0x40], [3, 1, 0x70]]); // prettier-ignore
    expect(two.things.map(([t]) => t)).toEqual([0x3c]);
  });
  it('draws nothing in the dark', () => {
    const v = view(1, [], 0);
    expect([v.lines, v.tiles, v.things]).toEqual([[], [], []]);
    expect(v.fills).toEqual([[8, 8, 0xb7, 0xb7, 0]]);
  });
});

describe('what the view shows, kept for the map (decision 7)', () => {
  const sorted = (cells: [number, number][]): string[] => cells.map(([x, y]) => `${x},${y}`).sort();
  it('keeps the cells C_B4DF draws: each depth’s cell, its sides, the wall that ends it', () => {
    // Facing north from (3,3): two bare cells, then the wall at (3,0).
    const it = view(1, [[3, 2, 0], [3, 1, 0]]); // prettier-ignore
    const shown = ['3,3', '2,3', '4,3', '3,2', '2,2', '4,2', '3,1', '2,1', '4,1', '3,0'];
    expect(sorted(shownCells(it.g))).toEqual(shown.sort());
    const rec = levelRecord(it.g);
    const marked = [...rec.keys()].filter((i) => rec[i]).map((i) => `${i & 7},${i >> 3}`);
    // With the eight round the party (the owner's, 2026-12-11): here the three behind it.
    expect(marked.sort()).toEqual([...shown, '2,4', '3,4', '4,4'].sort());
    expect(rec[3 * 8 + 3]).toBe(SEEN);
    // Four bare cells and the wall beyond at depth 4 (wrapping to (3,7)); an open cell there is not drawn, not kept.
    const far = view(1, [[3, 2, 0], [3, 1, 0], [3, 0, 0]]); // prettier-ignore
    expect(shownCells(far.g)).toContainEqual([3, 7]);
    // A door ahead past the party's cell ends the walk at its face: nothing beside it, nothing beyond.
    const door = view(1, [[3, 2, 0], [3, 1, 0xc0], [3, 0, 0], [2, 1, 0], [4, 1, 0]]); // prettier-ignore
    expect(sorted(shownCells(door.g))).toEqual(['3,3', '2,3', '4,3', '3,2', '2,2', '4,2', '3,1'].sort());
    const open = view(1, [[3, 2, 0], [3, 1, 0], [3, 0, 0], [3, 7, 0]]); // prettier-ignore
    expect(shownCells(open.g)).not.toContainEqual([3, 6]);
    expect(shownCells(open.g)).not.toContainEqual([3, 7]);
  });
  it("keeps the eight round the party with light, the diagonals too (the owner's, 2026-12-11)", () => {
    const it = view(1, [[3, 2, 0]]);
    const rec = levelRecord(it.g);
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) expect(rec[((3 + dy) & 7) * 8 + ((3 + dx) & 7)], `${dx},${dy}`).toBe(SEEN);
    // At the level's edge they wrap.
    const edge = view(1, [], 50);
    edge.g.s.x = 0;
    edge.g.s.y = 0;
    drawDungeon(edge.g, 0, () => 0);
    expect(levelRecord(edge.g)[7 * 8 + 7]).toBe(SEEN);
  });
  it('keeps nothing in the dark; a trap seen is not a trap found', () => {
    const dark = view(1, [[3, 2, 0]], 0);
    expect(shownCells(dark.g)).toEqual([]);
    expect(levelRecord(dark.g).every((c) => c === 0)).toBe(true);
    const trap = view(1, [[3, 2, 0x88]]);
    expect(levelRecord(trap.g)[2 * 8 + 3]).toBe(SEEN);
    expect(levelRecord(trap.g)[2 * 8 + 3] & FOUND).toBe(0);
  });
  it('sees the first creature down the line (C_ADEF), none behind a thing or in the dark', () => {
    const it = view(1, [
      [3, 2, 0],
      [3, 1, 0x03],
    ]); // a creature's mark (3: 0x98) two ahead
    expect(sightedCreature(it.g)).toEqual({ x: 3, y: 1, tile: 0x98 });
    const behind = view(1, [
      [3, 2, 0x70],
      [3, 1, 0x03],
    ]); // an orb in front of it
    expect(sightedCreature(behind.g)).toBeNull();
    expect(sightedCreature(view(1, [[3, 2, 0x03]], 0).g)).toBeNull();
  });
});

describe('the view below in Remastered, till its corridor (plan 8e)', () => {
  const art = (t: number): number => testArt().tileOf[t];
  it('keeps the PC line view, its things drawn in Remastered’s art over black', () => {
    const chest = view(1, [[3, 2, 0x40], [3, 1, 0]], 50, true); // prettier-ignore
    expect(chest.things.at(-1)).toEqual([art(0x3c), 0, 0, art(0x7e)]);
    expect(chest.scaled.at(-1)!.slice(6)).toEqual([0x50, 0x68, 32, 32]);
    const rat = view(1, [[3, 2, 0x01]], 50, true);
    expect(rat.things.at(-1)![0]).toBe(art(0x90));
    expect(chest.lines.length).toBeGreaterThan(0); // the walls in lines, as PC EGA
  });
  it('fills a field’s face with its Remastered tile', () => {
    const v = view(1, [[3, 2, 0xa2], [3, 1, 0]], 50, true); // prettier-ignore
    expect(v.tiles.filter(([t]) => t === art(0x46)).length).toBe(49);
  });
});

describe('what the corridor shows, kept for the map (plan 8e)', () => {
  const corridor = (open: [number, number, number][], light = 50) => view(1, open, light, 'corridor');
  it('sees every creature down the corridor, nearest first, behind a thing too, none in the party’s cell', () => {
    // A chest at depth 1, a rat at 2: the corridor draws the rat; the line view stops at the chest.
    const open: [number, number, number][] = [[3, 2, 0x40], [3, 1, 0x01]]; // prettier-ignore
    expect(shownCreatures(corridor(open).g)).toEqual([{ x: 3, y: 1, tile: 0x90 }]);
    expect(shownCreatures(view(1, open).g)).toEqual([]);
    // A bat at 1 and an orc at 3: both, the bat first.
    const two = corridor([[3, 2, 0x02], [3, 1, 0], [3, 0, 0x0d]]); // prettier-ignore
    expect(shownCreatures(two.g)).toEqual([
      { x: 3, y: 2, tile: 0x94 },
      { x: 3, y: 0, tile: 0xc0 },
    ]);
    expect(sightedCreature(two.g)).toEqual({ x: 3, y: 2, tile: 0x94 });
    // In the party's own cell: none (the corridor draws none there).
    expect(shownCreatures(corridor([[3, 3, 0x01]]).g)).toEqual([]);
  });
  it('sees none behind a field, a door ahead or in the dark', () => {
    expect(shownCreatures(corridor([[3, 2, 0xa0], [3, 1, 0x01]]).g)).toEqual([]); // prettier-ignore
    expect(shownCreatures(corridor([[3, 2, 0xc0], [3, 1, 0x01]]).g)).toEqual([]); // prettier-ignore
    expect(shownCreatures(corridor([[3, 2, 0x01]], 0).g)).toEqual([]);
    // A door underfoot: the creature beyond it seen.
    expect(shownCreatures(corridor([[3, 3, 0xc0], [3, 2, 0x01]]).g)).toEqual([{ x: 3, y: 2, tile: 0x90 }]); // prettier-ignore
  });
  it('keeps no wall beyond at depth 4 - the corridor draws none', () => {
    const open: [number, number, number][] = [[3, 2, 0], [3, 1, 0], [3, 0, 0]]; // prettier-ignore
    expect(shownCells(corridor(open).g)).not.toContainEqual([3, 7]);
    expect(shownCells(corridor(open).g)).toContainEqual([3, 0]);
    expect(shownCells(view(1, open).g)).toContainEqual([3, 7]);
  });
});
