import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { vision } from '../../src/u4/game/peer.ts';
import { enter, load } from '../../src/u4/game/town.ts';
import { windowAt } from '../../src/u4/game/wanderers.ts';
import { data, memoryStore, party } from './magicHelpers.ts';

beforeEach(memoryStore);
afterEach(() => useStore());

const MOUNTAINS = 0x08;
const WALLS = new Set([0x7f, 0x39]);
const SECRET_DOOR = 0x49;

function setUp(rules: 'modern' | 'story' | 'classic') {
  const s = party();
  s.g.options.rules = rules;
  s.p.waitKey = async () => Pad.B;
  return s;
}

/** The squares of Britannia's gem window about the party that are `tile`. */
function worldSquares(g: ReturnType<typeof party>['g'], tile: number): [number, number][] {
  const w = windowAt(g.s.x, g.s.y);
  const out: [number, number][] = [];
  for (let y = 0; y < 32; y++)
    for (let x = 0; x < 32; x++) {
      const [wx, wy] = [(w.x * 16 + x) & 0xff, (w.y * 16 + y) & 0xff];
      if (g.world[wy * 256 + wx] === tile) out.push([wx, wy]);
    }
  return out;
}

/** The party moved along the row south of Lord British's castle to where its gem window holds mountains. */
function mountainous(g: ReturnType<typeof party>['g']): void {
  for (let x = 0; x < 256 && worldSquares(g, MOUNTAINS).length === 0; x += 16) g.s.x = (86 + x) & 0xff;
}

describe('a gem keeps the mountains and walls it shows on the map (Modern and Story, as Ultima V’s)', () => {
  it('marks Britannia’s mountains in the gem’s window seen, and nothing else of it', async () => {
    const { g } = setUp('modern');
    mountainous(g);
    const peaks = worldSquares(g, MOUNTAINS);
    expect(peaks.length).toBeGreaterThan(0);
    const grass = worldSquares(g, 0x04).filter(([x, y]) => !g.fog.seen(false, x, y));
    await vision(g, { draw: () => {} });
    expect(peaks.every(([x, y]) => g.fog.seen(false, x, y))).toBe(true);
    expect(grass.some(([x, y]) => g.fog.seen(false, x, y))).toBe(false);
  });

  it('marks a town’s walls on its map, not its floor nor a secret door', async () => {
    const { g } = setUp('story');
    [g.s.x, g.s.y] = data.exe.places[0];
    enter(g, () => {});
    load(g, 'LCB_1', 1);
    [g.s.x, g.s.y] = [15, 30];
    const map = g.town!.map;
    const at = (t: (v: number) => boolean): [number, number][] => [...map.keys()].filter((i) => t(map[i])).map((i) => [i % 32, i >> 5]);
    const walls = at((v) => WALLS.has(v));
    const secret = at((v) => v === SECRET_DOOR);
    const floor = at((v) => v === 0x3e);
    expect(walls.length).toBeGreaterThan(0);
    await vision(g, { draw: () => {} });
    const loc = g.s.location;
    const seen = (x: number, y: number): boolean => (g.fog.placeSeen(loc, 0)?.[y * 32 + x] ?? 0) !== 0;
    expect(walls.every(([x, y]) => seen(x, y))).toBe(true);
    expect(secret.some(([x, y]) => seen(x, y))).toBe(false);
    expect(floor.filter(([x, y]) => Math.abs(x - 15) > 6 || Math.abs(y - 30) > 6).some(([x, y]) => seen(x, y))).toBe(false);
  });

  it('keeps nothing in Classic', async () => {
    const { g } = setUp('classic');
    mountainous(g);
    const peaks = worldSquares(g, MOUNTAINS).filter(([x, y]) => !g.fog.seen(false, x, y));
    await vision(g, { draw: () => {} });
    expect(peaks.some(([x, y]) => g.fog.seen(false, x, y))).toBe(false);
  });
});
