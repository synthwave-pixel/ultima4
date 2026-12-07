import { describe, expect, it } from 'vitest';
import { FIGURES } from '../../src/game/appearance.ts';
import { hasRegions, labels } from '../../src/ui/avatarRegions.ts';
import { indices } from '../../src/ui/originals.ts';
import { FIGURE_CELLS_AT, figureMask } from '../../src/u4/ui/figures.ts';
import { NEW_FIGURES } from '../../src/u4/ui/newArt.ts';
import { MIRROR_FIGURES } from '../../src/u4/ui/remastered.ts';
import { drawNewTiles } from '../../tools/art/u4newTiles.ts';
import { makeArt, testArt } from './remasteredHelpers.ts';

/**
 * Ultima IV's own mirror figures (figures.ts; the owner's, 2026-12-07): the druid, tinker, paladin and ranger, built
 * from Ultima V's bard, townsman and fighter so they stand and walk as those do; and two women's figures, drawn in the
 * new sheet. All after Ultima V's five.
 */
const sheet = drawNewTiles();
const named = (name: string): number => NEW_FIGURES.findIndex((f) => f.name === name);
const r = testArt();
/** Figure `name`'s frame `f` as the art has it: its EGA pixels and its regions (the mask the mirror dresses it by). */
const cell = (name: string, f: number): Uint8Array => indices(r.tiles, FIGURE_CELLS_AT + 4 * named(name) + f);
const regions = (name: string, f: number): string[] => labels(r.tiles, FIGURE_CELLS_AT + 4 * named(name), f);
const base = (name: string, f: number): Uint8Array => indices(r.tiles, NEW_FIGURES[named(name)].from! + f);
const px = (t: Uint8Array, x: number, y: number): number => t[y * 16 + x];
const DERIVED = ['Druid', 'Tinker', 'Paladin', 'Ranger'];

describe("Ultima IV's six figures", () => {
  it("joins the mirror after Ultima V's five, each its four cells from 0x340", () => {
    expect(FIGURES.slice(0, 5).map((f) => f.name)).toEqual(['Fighter', 'Mage', 'Bard', 'Jester', 'Shepherd']);
    expect(FIGURES.slice(5)).toEqual(
      ['Druid', 'Tinker', 'Paladin', 'Ranger', 'Gown', 'Dress'].map((name, k) => ({ name, base: FIGURE_CELLS_AT + 4 * k })),
    );
    for (const f of FIGURES) expect(f.name.length, f.name).toBeLessThanOrEqual(9);
  });

  it('builds the druid from the bard, the tinker from the townsman, the paladin and the ranger from the fighter', () => {
    expect(DERIVED.map((n) => NEW_FIGURES[named(n)].from)).toEqual([0x144, 0x150, 0x148, 0x148]);
    expect(NEW_FIGURES.filter((f) => f.at !== undefined).map((f) => f.name)).toEqual(['Gown', 'Dress']);
  });

  it('keeps each one’s head and stride: the face and the feet are Ultima V’s', () => {
    for (const name of DERIVED.filter((n) => n !== 'Ranger')) // the ranger's mirrored: his own test
      for (let f = 0; f < 4; f++) {
        const [a, b] = [cell(name, f), base(name, f)];
        for (let x = 5; x <= 10; x++) expect(px(a, x, 2), `${name} ${f} ${x}`).toBe(px(b, x, 2));
        expect(a, `${name} ${f}`).not.toEqual(b);
      }
  });

  it('dresses each in skin and main clothes, black see-through', () => {
    for (const name of [...DERIVED, 'Gown', 'Dress'])
      for (let f = 0; f < 4; f++) {
        const all = regions(name, f).join('');
        for (const g of 'sm') expect(all, `${name} ${f} ${g}`).toContain(g);
        cell(name, f).forEach((v, i) => v === 0 && expect(all[i]).toBe('.'));
      }
  });

  it('closes the druid’s legs in a robe to the ankle, its hem the trim, and leaves the feet', () => {
    for (let f = 0; f < 4; f++) {
      const a = cell('Druid', f);
      for (let y = 10; y <= 14; y++) {
        const xs = [...Array(8).keys()].map((k) => k + 5).filter((x) => px(a, x, y));
        for (let x = xs[0]; x <= xs.at(-1)!; x++) expect(px(a, x, y), `frame ${f} (${x},${y})`).not.toBe(0);
      }
      expect(regions('Druid', f).slice(14 * 16, 15 * 16)).toContain('t');
    }
  });

  it('gives the druid a staff in his right hand with a snake about it, as drawn', () => {
    for (let f = 0; f < 4; f++) {
      const a = cell('Druid', f);
      for (let y = 9; y <= 15; y++) expect(px(a, 14, y), `frame ${f} row ${y}`).not.toBe(0);
      const green = [0, 1, 2, 3, 4, 5, 6].filter((y) => [13, 14, 15].some((x) => px(a, x, y) === 10));
      expect(green.length, `frame ${f}`).toBeGreaterThanOrEqual(3);
      expect(regions('Druid', f)[3 * 16 + 14]).toBe('.');
    }
  });

  it('takes the bard’s lute away: nothing left of it below his left hand', () => {
    for (let f = 0; f < 4; f++) for (let y = 10; y <= 15; y++) for (let x = 0; x <= 3; x++) expect(px(cell('Druid', f), x, y)).toBe(0);
  });

  it('gives the paladin a plain shield, flat on top and pointed below, the trim, in place of the round one', () => {
    const tops = [4, 4, 4, 4];
    for (let f = 0; f < 4; f++) {
      const a = cell('Paladin', f);
      const g = regions('Paladin', f);
      const trim = [...g.keys()].filter((i) => g[i] === 't');
      const ys = trim.map((i) => i >> 4);
      expect(Math.min(...ys), `frame ${f}`).toBe(tops[f]);
      const row = (y: number): number => trim.filter((i) => i >> 4 === y).length;
      expect(row(tops[f]), `frame ${f} top`).toBe(6);
      expect(row(Math.max(...ys)), `frame ${f} point`).toBeLessThanOrEqual(2);
      // No marks: the shield is the grey of plate, nothing else.
      for (const i of trim) expect([7, 8, 15]).toContain(a[i]);
    }
  });

  it('gives the ranger a bow in place of the shield, as drawn, and nothing else, all turned to carry it in his right hand', () => {
    // The fighter mirrored (the owner, 2026-12-07): x on the fighter is 15 - x on the ranger.
    const m = (x: number): number => 15 - x;
    for (let f = 0; f < 4; f++) {
      const g = regions('Ranger', f);
      expect(g, `frame ${f}`).not.toContain('t');
      const bow = [...g.keys()].filter((i) => (i & 15) >= m(3) && cell('Ranger', f)[i] === 6 && g[i] === '.');
      expect(bow.length, `frame ${f}`).toBeGreaterThanOrEqual(6);
      // The sword's gold hilt is gone with it (the belt's buckle, at the middle, stays).
      const hilt = [...cell('Ranger', f).keys()].filter((i) => (i & 15) <= m(11) && cell('Ranger', f)[i] === 14);
      expect(hilt, `frame ${f}`).toEqual([]);
      // His face as the fighter's, mirrored.
      for (let x = 5; x <= 10; x++) expect(px(cell('Ranger', f), m(x), 2), `${f} ${x}`).toBe(px(base('Ranger', f), x, 2));
    }
    for (let y = 0; y <= 3; y++) expect(px(cell('Ranger', 0), m(13), y), `blade up, row ${y}`).toBe(0);
    for (let y = 11; y <= 15; y++) expect(px(cell('Ranger', 2), m(13), y), `blade down, row ${y}`).toBe(0);
    for (let x = 7; x <= 10; x++) expect(px(cell('Ranger', 1), m(x), 8), `blade across, ${x}`).not.toBe(15);
  });

  it('gives the tinker a hammer that he swings as the fighter his sword: up, forward, down, rising', () => {
    const heads = [0, 1, 2, 3].map((f) => {
      const a = cell('Tinker', f);
      const white = [...a.keys()].filter((i) => a[i] === 15);
      for (const i of white) expect(regions('Tinker', f)[i], `frame ${f}`).toBe('.');
      return [...new Set(white.map((i) => i >> 4))];
    });
    expect(heads).toEqual([[5], [9], [13], [6]]);
  });

  it('draws the gown and the dress in the sheet, masked from their colours', () => {
    for (const name of ['Gown', 'Dress']) {
      const k = named(name);
      for (let f = 0; f < 4; f++) {
        const t = sheet.get(NEW_FIGURES[k].at! + f)!;
        expect(t.some((v) => v === 6)).toBe(true);
        const all = figureMask(t, name, f).join('');
        for (const g of 'smt') expect(all, `${name} ${f} ${g}`).toContain(g);
      }
    }
  });

  it('shows the druid, tinker, paladin and ranger (26-2D) in the frames their Ultima V figure’s map tiles do', () => {
    const shown: Record<string, [number, number]> = { Druid: [0, 1], Tinker: [1, 2], Paladin: [2, 3], Ranger: [2, 3] };
    DERIVED.forEach((name, k) => {
      const first = FIGURE_CELLS_AT + 4 * k;
      expect([r.tileOf[0x26 + 2 * k], r.tileOf[0x27 + 2 * k]], name).toEqual(shown[name].map((n) => first + n));
      expect(r.art.figure(r.tileOf[0x26 + 2 * k]).some((v) => v >>> 24 !== 0)).toBe(true);
    });
    for (const f of FIGURES.slice(5)) expect(hasRegions(f.base), f.name).toBe(true);
  });

  it('builds the four from Ultima V’s even without the new sheet; the women’s figures need it', () => {
    const bare = makeArt(true, undefined, false);
    expect(bare.tileOf[0x2a]).toBe(FIGURE_CELLS_AT + 4 * named('Paladin') + 2);
    expect(indices(bare.tiles, FIGURE_CELLS_AT + 4 * named('Paladin') + 2)).toEqual(cell('Paladin', 2));
    expect(bare.women).toEqual([]);
  });

  it("keeps Ultima IV's other cells below the figures', and the bake's mirror list to Ultima V's tiles", () => {
    const others = [...r.tileOf, ...r.ashoreOf, r.redSphere, ...Object.values(r.shots).flat()].filter(
      (c) => c < FIGURE_CELLS_AT || c >= FIGURE_CELLS_AT + 24,
    );
    expect(Math.max(...others)).toBeLessThan(FIGURE_CELLS_AT);
    expect(Math.max(...MIRROR_FIGURES)).toBeLessThan(0x200);
  });
});
