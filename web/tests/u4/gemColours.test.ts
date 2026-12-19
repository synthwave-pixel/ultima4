import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useStore } from '../../src/game/keyStore.ts';
import type { Tiles } from '../../src/game/settings.ts';
import { dungeonVision } from '../../src/u4/game/peer.ts';
import { DECEIT, inDungeon } from './dungeonHelpers.ts';
import { memoryStore } from './magicHelpers.ts';

beforeEach(memoryStore);
afterEach(() => useStore());

/**
 * Retro's gem below (C_C23B's symbols, playtest F28): each in the colour 1985's charset gives it - in the PC's EGA the
 * party red and an orb blue, the rest grey; in its CGA the party cyan, an orb magenta, the rest white - the looks with no
 * charset of their own (the C64's, the Sharp's) EGA's, the Apple's in its one colour, as the Apple drew.
 */
const PARTY = 0x01;
const ORB = 0x0f;

/** The colour each symbol was printed in, Retro's gem in look `tiles`: the party at (3,3), an orb at (5,3). */
async function gemColours(tiles: Tiles): Promise<{ party: number; orb: number; rest: Set<number>; plain: number }> {
  const { g, p } = inDungeon(DECEIT);
  const s = g.s;
  [s.x, s.y, s.z, s.facing, s.flying] = [3, 3, 0, 2, 50];
  const level = g.dungeon!.levels[0];
  level.fill(0xf0);
  for (let x = 0; x < 8; x++) level[3 * 8 + x] = 0;
  level[3 * 8 + 5] = 0x70; // an orb
  level[3 * 8 + 1] = 0x10; // a ladder up
  Object.assign(g.options, { tileSet: 'original', tiles });
  const plain = g.text.win.fg;
  const printed: [number, number][] = [];
  const print = g.printChar.bind(g);
  g.printChar = (c: number) => (printed.push([c, g.text.win.fg]), print(c));
  p.keys.push(0x20);
  await dungeonVision(g, { draw: () => {} });
  const of = (c: number): number => printed.find(([x]) => x === c)![1];
  const rest = new Set(printed.filter(([c]) => c !== PARTY && c !== ORB && c !== 0x20).map(([, f]) => f));
  return { party: of(PARTY), orb: of(ORB), rest, plain };
}

describe('the gem’s symbols in Retro, in their colours (playtest F28; the owner’s, 2026-12-18)', () => {
  it('PC EGA, and the looks that borrow its symbols: the party red, an orb blue, the rest grey', async () => {
    for (const tiles of ['pc-ega', 'pc-vga', 'c64', 'x68k', 'x68k-original'] as const) {
      const c = await gemColours(tiles);
      expect([c.party, c.orb, [...c.rest]], tiles).toEqual([4, 1, [7]]);
    }
  });

  it('PC CGA: the party cyan, an orb magenta, the rest white', async () => {
    const c = await gemColours('pc-cga');
    expect([c.party, c.orb, [...c.rest]]).toEqual([11, 5, [15]]);
  });

  it('the Apples: every symbol in the one colour, as the Apple drew', async () => {
    for (const tiles of ['apple2', 'apple2e', 'apple2c'] as const) {
      const c = await gemColours(tiles);
      expect([c.party, c.orb, [...c.rest]], tiles).toEqual([c.plain, c.plain, [c.plain]]);
    }
  });
});
