import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { fight } from '../../src/u4/game/combat.ts';
import { stepFrom } from '../../src/u4/game/dungeon.ts';
import { dungeonOffers } from '../../src/u4/game/dungeonPlay.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { enter } from '../../src/u4/game/town.ts';
import { DECEIT, inDungeon } from './dungeonHelpers.ts';
import { field } from './fightHelpers.ts';
import { memoryStore, party, SP } from './magicHelpers.ts';
import { script } from './menuScript.ts';

/**
 * Cast (Dispel) on A's menu beside a field (the owner's, 2026-12-14): first where it can be cast, grey just above Cast
 * where it cannot; the way to a lone field taken unasked, the ways to several asked, only theirs offered. Britannia, a
 * town, below ground (the field ahead, as Dispel there takes it) and a fight (beside the member whose turn it is).
 */

beforeEach(memoryStore);
afterEach(() => useStore());

const GRASS = 0x04;
const ENERGY = 0x45;
const LINE = 'Cast (Dispel)';

/** A party of one on Britannia's grass, a Dispel mixed (`mixed`), the fields given beside it, [dx, dy] each. */
function beside(fields: [number, number][], mixed = 1) {
  const it = party();
  const { g } = it;
  g.s.mixtures[SP.Dispel] = mixed;
  for (const [dx, dy] of fields) g.world[(g.s.y + dy) * 256 + g.s.x + dx] = ENERGY;
  return it;
}

const tile = (g: ReturnType<typeof party>['g'], dx: number, dy: number): number => g.world[(g.s.y + dy) * 256 + g.s.x + dx];

describe('Cast (Dispel) on the menu in Britannia', () => {
  it('stands first beside a lone field, and dispels it with no way asked', async () => {
    const { g, p } = beside([[1, 0]]);
    const seen = script(g, p, [Pad.A, LINE]);
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(seen[0].labels[0]).toBe(LINE);
    expect(seen[0].enabled[0]).toBe(true);
    expect(seen.some((m) => m.title === 'Dispel')).toBe(false);
    expect(tile(g, 1, 0)).toBe(GRASS);
    expect(g.s.mixtures[SP.Dispel]).toBe(0);
  });

  it('asks the way beside several, offering only the ways to them', async () => {
    const { g, p } = beside([
      [1, 0],
      [0, 1],
    ]);
    const ways = g.data.exe.magic.ways; // North, South, East, West
    const seen = script(g, p, [Pad.A, LINE, ways[1]]);
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(seen.find((m) => m.title === 'Dispel')?.labels).toEqual([ways[2], ways[1]]);
    expect(tile(g, 0, 1)).toBe(GRASS);
    expect(tile(g, 1, 0)).toBe(ENERGY);
  });

  it('stands grey just above Cast where none is mixed', async () => {
    const { g, p } = beside([[1, 0]], 0);
    const seen = script(g, p, [Pad.A]);
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    const at = seen[0].labels.indexOf(LINE);
    expect(at).toBeGreaterThanOrEqual(0);
    expect(seen[0].enabled[at]).toBe(false);
    expect(seen[0].labels[at + 1]).toBe('Cast');
  });

  it('stands grey where no one has the magic for it', async () => {
    const { g, p } = beside([[1, 0]]);
    g.s.members[0].mp = 0;
    const seen = script(g, p, [Pad.A]);
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(seen[0].enabled[seen[0].labels.indexOf(LINE)]).toBe(false);
  });

  it('is not offered with no field beside', async () => {
    const { g, p } = beside([]);
    const seen = script(g, p, [Pad.A]);
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(seen[0].labels).not.toContain(LINE);
  });
});

describe('Cast (Dispel) on the menu elsewhere', () => {
  it('in a town, beside a field on its map', async () => {
    const { g, p } = beside([]);
    [g.s.x, g.s.y] = g.data.exe.places[5];
    enter(g, () => {});
    const town = g.town!;
    town.map[g.s.y * 32 + g.s.x - 1] = ENERGY;
    const seen = script(g, p, [Pad.A, LINE]);
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(seen.find((m) => m.title === 'Commands')?.labels[0]).toBe(LINE);
    expect(town.map[g.s.y * 32 + g.s.x - 1]).not.toBe(ENERGY);
  });

  it('below ground, a field ahead: first, and cast', async () => {
    const it = inDungeon(DECEIT);
    const g = it.g;
    g.s.mixtures[SP.Dispel] = 1;
    g.s.flying = 30; // a light lit: in the dark the torch leads (dungeonPlay.ts)
    const [x, y] = stepFrom(g.s.x, g.s.y, g.s.facing);
    const ahead = (y & 7) * 8 + (x & 7);
    g.dungeon!.levels[g.s.z][ahead] = 0xa1;
    const screen = { say: () => {}, panel: () => {}, draw: () => {}, idle: () => {}, magic: it.view } as never;
    const lines = dungeonOffers(g, screen);
    expect(lines[0].label).toBe(LINE);
    await lines[0].run();
    expect(g.dungeon!.levels[g.s.z][ahead]).toBe(0);
    expect(dungeonOffers(g, screen).map((o) => o.label)).not.toContain(LINE);
  });

  it('in a fight, beside the member whose turn it is: first, and cast that way unasked', async () => {
    const f = field([[9, 9]]);
    Object.assign(f.g.s.members[0], { cls: 0, int: 30, mp: 50 });
    f.g.s.mixtures[SP.Dispel] = 1;
    f.b.field[5 * 11 + 3] = ENERGY; // east of the member at (2, 5)
    const seen = script(f.g, f.p, [Pad.A, LINE]);
    await expect(fight(f.g, f.view)).rejects.toThrow(/ran out of keys/);
    expect(seen.find((m) => m.title === 'Commands')?.labels[0]).toBe(LINE);
    expect(seen.some((m) => m.title === 'Dispel')).toBe(false);
    expect(f.b.field[5 * 11 + 3]).toBe(f.b.field[5 * 11 + 2]);
  });
});
