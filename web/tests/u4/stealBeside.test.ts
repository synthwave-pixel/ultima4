import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { useStore } from '../../src/game/keyStore.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import { Pad } from '../../src/game/io.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { enter } from '../../src/u4/game/town.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { FakePlatform } from '../helpers.ts';
import { steps, u4Files } from './helpers.ts';
import { memoryStore } from './magicHelpers.ts';

const data = loadU4Data(u4Files());
beforeAll(() => {
  useLexicon(u4Lexicon(data));
  memoryStore();
});
afterAll(() => useStore());

/** Moonglow (its chests at 28-30,1-2 and 8,6), the party on (x, y), everyone standing still. */
function inMoonglow(x: number, y: number): { g: U4Game; p: FakePlatform } {
  const p = new FakePlatform();
  const g = new U4Game(data, p);
  g.options.input = 'controller';
  g.options.rules = 'classic';
  g.s.size = 1;
  [g.s.x, g.s.y] = data.exe.places[4];
  enter(g, () => {});
  for (let i = 0; i < 32; i++) g.monsters.movement[i] = 0;
  [g.s.x, g.s.y] = [x, y];
  return { g, p };
}

describe('Steal chest beside the party (the owner’s, 2026-12-08)', () => {
  it('offers a town’s chest the party stands beside, and takes it where it stands, the party staying put', async () => {
    const { g, p } = inMoonglow(7, 6);
    expect(g.town!.map[6 * 32 + 8]).toBe(0x3c);
    const gold = g.s.gold;
    steps(g, p, [Pad.A, 'Steal chest']);
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(g.town!.map[6 * 32 + 8]).toBe(0x3e);
    expect([g.s.x, g.s.y]).toEqual([7, 6]);
    expect(g.s.gold).toBeGreaterThanOrEqual(gold);
    expect(p.log).toMatch(/Get Chest!/);
  });

  it('offers none with no chest beside or underfoot', async () => {
    const { g, p } = inMoonglow(12, 12);
    const menus: string[][] = [];
    let n = 0;
    p.next = () => {
      if (g.menuShown) menus.push([...g.menuShown.labels]);
      return n++ === 0 ? Pad.A : undefined;
    };
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(menus.flat()).not.toContain('Steal chest');
  });
});

describe('a chest first on the menu, on it or beside it (playtest F31)', () => {
  it('offers a creature’s chest beside the party in Britannia as Get chest, first, taken from where it lies', async () => {
    const p = new FakePlatform();
    const g = new U4Game(data, p);
    g.options.input = 'controller';
    g.s.size = 1;
    const n = g.monsters;
    for (let i = 0; i < 32; i++) [n.tile[i], n.baseTile[i]] = [0, 0];
    [n.tile[4], n.baseTile[4], n.x[4], n.y[4], n.movement[4]] = [0x3c, 0x3c, g.s.x + 1, g.s.y, 0];
    const at = [g.s.x, g.s.y];
    let first: string | undefined;
    steps(g, p, [Pad.A, 'Get chest']);
    const next = p.next!;
    p.next = () => {
      first ??= g.menuShown?.labels[0];
      return next();
    };
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(first).toBe('Get chest');
    expect(n.baseTile[4]).toBe(0);
    expect([g.s.x, g.s.y]).toEqual(at);
    expect(p.log).toMatch(/Get Chest!/);
  });

  it('leads with a town’s chest beside, above a field’s Cast (Dispel)', async () => {
    const { g, p } = inMoonglow(7, 6);
    g.town!.map[7 * 32 + 7] = 0x44; // a poison field south
    g.s.mixtures[3] = 1;
    g.s.members[0].mp = 50;
    let labels: string[] = [];
    let n = 0;
    p.next = () => {
      if (g.menuShown && !labels.length) labels = [...g.menuShown.labels];
      return n++ === 0 ? Pad.A : undefined;
    };
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(labels.slice(0, 2)).toEqual(['Steal chest', 'Cast (Dispel)']);
  });
});
