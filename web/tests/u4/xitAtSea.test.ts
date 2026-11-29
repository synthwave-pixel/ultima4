/**
 * X-it from a ship (the owner's, 2026-11-29: a contextual line as the others): greyed on A's menu where nothing beside
 * the ship can be stepped onto - 1985 left the party on foot in the sea, its only way on to Board again - lit beside
 * land, or another craft (stepping across to a fresh ship, as the guides and the pilot do). The keyboard's X as 1985.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { memoryStore, party } from './magicHelpers.ts';

beforeEach(memoryStore);
afterEach(() => useStore());

const SHIP = 0x10;

/** A square of open sea: it and the four beside it deep water (0x00), none of Britannia's things on them. */
function openSea(g: ReturnType<typeof party>['g']): [number, number] {
  const at = (x: number, y: number) => g.world[(y & 0xff) * 256 + (x & 0xff)];
  for (let y = 20; y < 236; y++)
    for (let x = 20; x < 236; x++)
      if ([at(x, y), at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1)].every((t) => t === 0)) return [x, y];
  throw new Error('no open sea');
}

/** A's menu aboard a ship at (x, y) after `setUp`: each line's label, whether lit, and its note. */
async function menuAt(setUp: (g: ReturnType<typeof party>['g']) => void) {
  const { g, p } = party(1);
  // Britannia's things (in g.monsters while the party is in Britannia) none but what `setUp` puts.
  g.monsters.tile.fill(0);
  g.monsters.baseTile.fill(0);
  setUp(g);
  p.keys.push(Pad.A);
  await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
  const m = g.menuShown!;
  return { g, lines: m.labels.map((label, i) => ({ label, enabled: m.enabled[i] })), shown: p };
}

describe('X-it from a ship', () => {
  it('is greyed at open sea, nothing beside to step onto', async () => {
    const { lines } = await menuAt((g) => {
      [g.s.x, g.s.y] = openSea(g);
      g.s.transport = SHIP;
    });
    const xit = lines.find((l) => l.label === 'Disembark')!;
    expect(xit).toBeDefined();
    expect(xit.enabled).toBe(false);
  });

  it('is lit beside another ship (stepped across to)', async () => {
    const { lines } = await menuAt((g) => {
      const [x, y] = openSea(g);
      [g.s.x, g.s.y] = [x, y];
      g.s.transport = SHIP;
      const n = g.monsters;
      [n.tile[20], n.baseTile[20], n.x[20], n.y[20]] = [SHIP, SHIP, x + 1, y];
    });
    expect(lines.find((l) => l.label === 'Disembark')!.enabled).toBe(true);
  });

  it('is lit beside land (below Lord British’s castle, the shore)', async () => {
    const { lines } = await menuAt((g) => {
      const at = (x: number, y: number) => g.world[y * 256 + x];
      // A square of water with grass to its north.
      for (let y = 20; y < 236; y++)
        for (let x = 20; x < 236; x++)
          if (at(x, y) <= 1 && at(x, y - 1) === 0x04) {
            [g.s.x, g.s.y] = [x, y];
            g.s.transport = SHIP;
            return;
          }
    });
    expect(lines.find((l) => l.label === 'Disembark')!.enabled).toBe(true);
  });
});
