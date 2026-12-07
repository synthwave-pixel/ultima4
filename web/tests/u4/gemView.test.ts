import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { Colour } from '../../src/ui/colours.ts';
import { showVision, vision, type Vision } from '../../src/u4/game/peer.ts';
import { windowAt } from '../../src/u4/game/wanderers.ts';
import type { FakePlatform } from '../helpers.ts';
import { memoryStore, party } from './magicHelpers.ts';
import { testArt } from './remasteredHelpers.ts';

beforeEach(memoryStore);
afterEach(() => useStore());

/** A square's top left in EGA pixels on the gem's picture (the 32 cells in the middle of the view). */
const at = (square: number): number => (square + 8) * 4;
const GRASS = 0x04;
const TOWN = 0x0a;
/** A creature's tile (an orc's first frame) and a ship's. */
const ORC = 0x90;
const SHIP = 0x10;

/** What the gem's picture draws: the icons (tile, x, y, size), the fills with their pen, the lines, the inversions. */
interface Drawn {
  icons: [number, number, number, number][];
  fills: [number, number, number, number, number][];
  lines: number;
  inverted: number;
  dots: number;
}

/** The platform drawing recorded; `art` gives it icons (the Standard look's art), else it has none (the EGA look). */
function record(p: FakePlatform, art: boolean): Drawn {
  const c: Drawn = { icons: [], fills: [], lines: 0, inverted: 0, dots: 0 };
  p.draw.fill = (x1, y1, x2, y2) => void c.fills.push([x1, y1, x2, y2, p.draw.pen]);
  p.draw.line = () => void c.lines++;
  p.draw.invert = () => void c.inverted++;
  p.draw.plot = () => void c.dots++;
  if (art) p.draw.icon = (tile, x, y, size) => (c.icons.push([tile, x, y, size]), true);
  else delete p.draw.icon;
  return c;
}

/** A party set up in a look and rules: Remastered (Enhanced, its art) or the EGA look in Enhanced or Retro. */
function setUp(look: 'remastered' | 'ega' | 'retro', rules: 'modern' | 'classic' = 'modern') {
  const s = party();
  Object.assign(s.g.options, {
    tileSet: look === 'retro' ? 'original' : 'standard',
    tiles: look === 'remastered' ? 'modern-pc' : 'pc-ega',
    rules,
  });
  if (look === 'remastered') s.g.remastered = testArt();
  const c = record(s.p, look === 'remastered');
  // Eight idles, then a key: the party's square flashed twice over.
  s.p.waitKey = (async (idle: () => void | Promise<void>) => {
    for (let i = 0; i < 8; i++) await idle();
    return Pad.B;
  }) as unknown as FakePlatform['waitKey'];
  return { ...s, c };
}

const art = (t: number): number => testArt().tileOf[t];
/** The icons drawn at square (x, y), their art's tiles, in order. */
const iconsAt = (c: Drawn, x: number, y: number): number[] => c.icons.filter(([, px, py]) => px === at(x) && py === at(y)).map(([t]) => t);

describe('the gem’s picture in Remastered’s tiles (Ultima V’s viewGem)', () => {
  it('draws each square as its own tile, four pixels a side, the ground laid under what stands on it', async () => {
    const { g, c } = setUp('remastered');
    const map = new Uint8Array(1024).fill(GRASS);
    map[5 * 32 + 5] = TOWN;
    await showVision(g, { draw: () => {} }, map, null);
    expect(c.dots).toBe(0); // no 1985 dots
    expect(c.icons.every(([, , , size]) => size === 4)).toBe(true);
    expect(iconsAt(c, 0, 0)).toEqual([art(GRASS)]);
    expect(iconsAt(c, 31, 31)).toEqual([art(GRASS)]);
    expect(iconsAt(c, 5, 5)).toEqual([art(GRASS), art(TOWN)]); // the grass round the towne under it
  });

  it('draws the party as its own figure, blinking on its square, not inverted', async () => {
    const { g, c } = setUp('remastered');
    const map = new Uint8Array(1024).fill(GRASS);
    await showVision(g, { draw: () => {} }, map, [2, 3]);
    expect(c.inverted).toBe(0);
    // The picture's grass, then at once the square again with the party, without it at the fourth idle, with at the eighth.
    const [G, P] = [art(GRASS), art(g.s.transport)];
    expect(iconsAt(c, 2, 3)).toEqual([G, G, P, G, G, P]);
  });

  it('falls back to 1985’s dots where the look draws no art', async () => {
    const { g, p, c } = setUp('remastered');
    p.draw.icon = () => false;
    await showVision(g, { draw: () => {} }, new Uint8Array(1024).fill(GRASS), [2, 3]);
    expect(c.dots).toBeGreaterThan(0);
    expect(c.inverted).toBeGreaterThan(0);
  });

  it('keeps 1985’s dots in the EGA look', async () => {
    const { g, c } = setUp('ega');
    const map = new Uint8Array(1024).fill(GRASS);
    await showVision(g, { draw: () => {} }, map, [2, 3]);
    expect(c.icons).toEqual([]);
    expect(c.dots).toBeGreaterThan(0);
    expect(c.inverted).toBeGreaterThan(0);
  });
});

describe('who stands in the gem’s window (Modern and Story)', () => {
  /** A creature two squares east of the party and a ship two west, in Britannia; their squares on the picture. */
  function company(g: ReturnType<typeof setUp>['g']): { orc: [number, number]; ship: [number, number] } {
    const s = g.s;
    const m = g.monsters;
    [m.tile[0], m.baseTile[0], m.x[0], m.y[0]] = [ORC, ORC, s.x + 2, s.y];
    [m.tile[1], m.baseTile[1], m.x[1], m.y[1]] = [SHIP, SHIP, s.x - 2, s.y];
    const w = windowAt(s.x, s.y);
    const sq = (x: number, y: number): [number, number] => [x - w.x * 16, y - w.y * 16];
    return { orc: sq(s.x + 2, s.y), ship: sq(s.x - 2, s.y) };
  }

  it('draws the creatures, townsfolk and craft over their squares in Modern', async () => {
    const { g, c } = setUp('remastered');
    const { orc, ship } = company(g);
    await vision(g, { draw: () => {} });
    expect(iconsAt(c, ...orc).at(-1)).toBe(art(ORC));
    expect(iconsAt(c, ...ship).at(-1)).toBe(art(SHIP));
  });

  it('shows the ground alone in Classic, as 1985 did', async () => {
    const { g, c } = setUp('remastered', 'classic');
    const { orc, ship } = company(g);
    await vision(g, { draw: () => {} });
    expect(iconsAt(c, ...orc)).not.toContain(art(ORC));
    expect(iconsAt(c, ...ship)).not.toContain(art(SHIP));
  });

  it('marks them with a yellow dot where the look has no tiles', async () => {
    const yellow = (c: Drawn, [x, y]: [number, number]): boolean =>
      c.fills.some(([x1, y1, , , pen]) => pen === Colour.brightYellow && x1 === at(x) + 1 && y1 === at(y) + 1);
    const modern = setUp('ega');
    const m = company(modern.g);
    await vision(modern.g, { draw: () => {} });
    expect(yellow(modern.c, m.orc)).toBe(true);
    expect(yellow(modern.c, m.ship)).toBe(true);
    const classic = setUp('ega', 'classic');
    const k = company(classic.g);
    await vision(classic.g, { draw: () => {} });
    expect(yellow(classic.c, k.orc)).toBe(false);
  });
});

describe('the gem’s frame and its name (Modern and Story)', () => {
  const caption = (p: FakePlatform): string => p.rows[21].slice(1, 23).join('').trim();

  it('frames the picture and names what showed it', async () => {
    for (const [how, name] of [
      ['gem', 'Gem'],
      ['spell', 'View spell'],
      ['telescope', 'Telescope'],
    ] as [Vision, string][]) {
      const { g, p, c } = setUp('remastered');
      await showVision(g, { draw: () => {} }, new Uint8Array(1024).fill(GRASS), null, how);
      expect(caption(p)).toBe(name);
      expect(c.lines).toBe(4);
    }
  });

  it('frames and names it in Modern on the Retro screen too (Ultima V’s: by the rules)', async () => {
    const { g, p, c } = setUp('retro');
    await showVision(g, { draw: () => {} }, new Uint8Array(1024).fill(GRASS), [2, 3], 'spell');
    expect(caption(p)).toBe('View spell');
    expect(c.lines).toBe(4);
  });

  it('keeps 1985’s bare picture in Classic, on either screen', async () => {
    for (const look of ['remastered', 'retro'] as const) {
      const { g, p, c } = setUp(look, 'classic');
      await showVision(g, { draw: () => {} }, new Uint8Array(1024).fill(GRASS), [2, 3], 'gem');
      expect(caption(p)).toBe('');
      expect(c.lines).toBe(0);
    }
  });
});
