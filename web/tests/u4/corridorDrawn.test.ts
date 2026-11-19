import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useStore } from '../../src/game/keyStore.ts';
import { Colour } from '../../src/ui/colours.ts';
import { EGA_RGBA, HI, HI_WIDTH, type Framebuffer } from '../../src/ui/framebuffer.ts';
import { TONED } from '../../src/ui/originals.ts';
import { OPENING, OUTLINE } from '../../src/ui/standardPictures.ts';
import { drawDungeon } from '../../src/u4/game/dungeonView.ts';
import { DECEIT, inDungeon } from './dungeonHelpers.ts';
import { memoryStore } from './magicHelpers.ts';
import { corridorFramed, testCorridor, wallOf } from './remasteredHelpers.ts';
import { readFileSync } from 'node:fs';
import { picture } from '../../src/data/images.ts';

/**
 * The corridor drawn on a real colour page (the house's way: the page sampled, as remasteredPlaces.test.ts): its walls
 * in the port's stone in each dungeon's light, a door, Ultima V's creature and one it has not, the orb and the altar,
 * the dark - and PC EGA's lines.
 */

beforeEach(memoryStore);
afterEach(() => useStore());

const r = testCorridor();

/** A party at (3,3) facing north in dungeon `loc` (Deceit's file), all wall but `open`; the view drawn on a page. */
function page(open: [number, number, number][], o: { loc?: number; light?: number; ega?: boolean } = {}): Framebuffer {
  const it = inDungeon(DECEIT);
  it.g.s.location = o.loc ?? DECEIT;
  Object.assign(it.g.options, { tileSet: 'standard', tiles: o.ega ? 'pc-ega' : 'modern-pc' });
  it.g.remastered = r;
  const s = it.g.s;
  [s.x, s.y, s.z, s.facing, s.flying] = [3, 3, 0, 1, o.light ?? 50];
  const level = it.g.dungeon!.levels[0];
  level.fill(0xf0);
  level[3 * 8 + 3] = 0;
  for (const [x, y, v] of open) level[y * 8 + x] = v;
  const fb = corridorFramed(it.p);
  drawDungeon(it.g, 0, () => 1);
  return fb;
}

/** The colour page's pixels over EGA box (x1, y1)-(x2, y2), inclusive. */
function box(fb: Framebuffer, x1: number, y1: number, x2: number, y2: number): number[] {
  const out: number[] = [];
  for (let y = y1 * HI; y < (y2 + 1) * HI; y++) for (let x = x1 * HI; x < (x2 + 1) * HI; x++) out.push(fb.hi[0][y * HI_WIDTH + x]);
  return out;
}
const differing = (a: number[], b: number[]): number => a.filter((v, i) => v !== b[i]).length;
const BLACK = 0xff000000;
const abgr = (rgb: number): number => (0xff000000 | ((rgb & 0xff) << 16) | (rgb & 0xff00) | (rgb >> 16)) >>> 0;
const OPEN2: [number, number, number][] = [[3, 2, 0], [3, 1, 0]]; // prettier-ignore

describe('the corridor on a colour page', () => {
  it('draws its walls in the port’s stone, each dungeon’s set in its light', () => {
    const deceit = box(page(OPEN2), 16, 14, 39, 177);
    expect(deceit.filter((v) => v !== BLACK).length).toBeGreaterThan(deceit.length / 2);
    const despise = box(page(OPEN2, { loc: 0x12 }), 16, 14, 39, 177);
    expect(differing(deceit, despise)).toBeGreaterThan(deceit.length / 4);
  });
  it('draws a door ahead other than the wall', () => {
    const wall = box(page([[3, 2, 0], [3, 1, 0xf0]]), 40, 14, 151, 177); // prettier-ignore
    const door = box(page([[3, 2, 0xc0]]), 40, 14, 151, 177);
    expect(differing(wall, door)).toBeGreaterThan(500);
  });
  it('draws Ultima V’s creature, and one it has not from Remastered’s own tile, in Remastered’s colours', () => {
    const empty = box(page(OPEN2), 64, 80, 127, 152);
    const rat = box(page([[3, 2, 0x01], [3, 1, 0]]), 64, 80, 127, 152); // prettier-ignore
    expect(differing(empty, rat)).toBeGreaterThan(100);
    const orc = box(page([[3, 2, 0x0d], [3, 1, 0]]), 64, 80, 127, 152); // prettier-ignore
    const changed = orc.filter((v, i) => v !== empty[i]);
    expect(changed.length).toBeGreaterThan(100);
    const palette = new Set([...TONED, OUTLINE, OPENING].map(abgr));
    expect(changed.every((v) => palette.has(v))).toBe(true);
    // Only within Ultima V's creature's box (72-119 across, 86-151 down), and reaching its foot.
    const at = (open: [number, number, number][], ...b: [number, number, number, number]): number[] => box(page(open), ...b);
    const orcAt: [number, number, number][] = [[3, 2, 0x0d], [3, 1, 0]]; // prettier-ignore
    expect(differing(at(OPEN2, 64, 80, 71, 152), at(orcAt, 64, 80, 71, 152))).toBe(0);
    expect(differing(at(OPEN2, 64, 80, 127, 85), at(orcAt, 64, 80, 127, 85))).toBe(0);
    expect(differing(at(OPEN2, 72, 151, 119, 151), at(orcAt, 72, 151, 119, 151))).toBeGreaterThan(0);
  });
  it('draws the orb and the altar', () => {
    const empty = box(page(OPEN2), 64, 80, 127, 152);
    expect(differing(empty, box(page([[3, 2, 0x70], [3, 1, 0]]), 64, 80, 127, 152))).toBeGreaterThan(50); // prettier-ignore
    expect(differing(empty, box(page([[3, 2, 0xb0], [3, 1, 0]]), 64, 80, 127, 152))).toBeGreaterThan(50); // prettier-ignore
  });
  it('draws a field’s own cell - its sides, the floor and the ceiling to the stone past it - not its crackle on black', () => {
    // The corridor as it would be with the field's cell bare and the wall past it, but for the crackle over it.
    const field = box(page([[3, 2, 0], [3, 1, 0xa1]]), 8, 8, 0xb7, 0xb7); // prettier-ignore
    const bare = box(page(OPEN2), 8, 8, 0xb7, 0xb7);
    const crackle = EGA_RGBA[Colour.blue + 8];
    expect(field.filter((v) => v === crackle).length).toBeGreaterThan(20);
    expect(field.filter((v, i) => v !== crackle && v !== bare[i]).length).toBe(0);
  });
  it('is black in the dark but for a field’s crackle, in its colour', () => {
    const lit = box(page([[3, 2, 0], [3, 1, 0xa1]], { light: 0 }), 8, 8, 0xb7, 0xb7); // prettier-ignore
    expect(lit.filter((v) => v === EGA_RGBA[Colour.blue + 8]).length).toBeGreaterThan(20);
    expect(lit.every((v) => v === BLACK || v === EGA_RGBA[Colour.blue + 8])).toBe(true);
    const none = box(page(OPEN2, { light: 0 }), 8, 8, 0xb7, 0xb7);
    expect(none.every((v) => v === BLACK)).toBe(true);
  });
  it('restyles as the screen does: the helper’s wallOf is screen.ts’s own', () => {
    const body = (src: string): string =>
      /function wallOf\(res: Uint8Array, i: number\): WallOf \| undefined \{([\s\S]*?)\n\}/.exec(src)![1].replace(/\s+/g, ' ');
    const screen = readFileSync(new URL('../../src/ui/screen.ts', import.meta.url), 'utf8');
    const helper = readFileSync(new URL('./remasteredHelpers.ts', import.meta.url), 'utf8');
    expect(body(helper)).toBe(body(screen));
    // And what it gives: a side door's wall plain beside it, a door ahead's, none for a plain wall.
    const res = r.corridor!.files.DNG3;
    expect(wallOf(res, 4)!.plain).toEqual(picture(res, 0));
    expect([wallOf(res, 0xd)!.plain, wallOf(res, 0xd)!.ahead]).toEqual([picture(res, 9), true]);
    expect(wallOf(res, 0)).toBeUndefined();
  });
  it('keeps PC EGA’s lines in PC EGA', () => {
    const v = box(page(OPEN2, { ega: true }), 8, 8, 0xb7, 0xb7);
    expect(v.some((c) => c === EGA_RGBA[Colour.green])).toBe(true);
    expect(v.some((c) => c === EGA_RGBA[Colour.blue])).toBe(true);
    expect(new Set(v).size).toBeLessThanOrEqual(4);
  });
});
