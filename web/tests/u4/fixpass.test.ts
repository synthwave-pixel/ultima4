import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { K } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import { useSaves } from '../../src/game/saveCodec.ts';
import { readTown, worldTile } from '../../src/u4/data/maps.ts';
import { fight } from '../../src/u4/game/combat.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { ultima4Saves } from '../../src/u4/game/saves.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { hazards, wanderersTurn, windowAt } from '../../src/u4/game/wanderers.ts';
import { FakePlatform } from '../helpers.ts';
import { field } from './fightHelpers.ts';
import { u4Files } from './helpers.ts';

const data = loadU4Data(u4Files());
beforeAll(() => useLexicon(u4Lexicon(data)));
beforeEach(() => {
  const m = new Map<string, string>();
  useStore({
    get length() {
      return m.size;
    },
    key: (i) => [...m.keys()][i] ?? null,
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => void m.set(k, String(v)),
    removeItem: (k) => void m.delete(k),
    clear: () => m.clear(),
  });
  useSaves(ultima4Saves);
});
afterEach(() => useStore());

const SHIP_N = 0x11;
/** A square of open water with water all about it. */
function sea(): [number, number] {
  for (let y = 20; y < 230; y++)
    for (let x = 20; x < 230; x++) {
      let all = true;
      for (let d = -4; d <= 4 && all; d++) all = worldTile(data.world, x + d, y) === 0 && worldTile(data.world, x, y + d) === 0;
      if (all) return [x, y];
    }
  throw new Error('no sea');
}
const grass = (): [number, number] => {
  for (let y = 20; y < 230; y++)
    for (let x = 20; x < 230; x++)
      if ([-1, 0, 1].every((d) => worldTile(data.world, x + d, y) === 4 && worldTile(data.world, x, y + d) === 4)) return [x, y];
  throw new Error('no grass');
};
function afloat(hull: number): U4Game {
  const g = new U4Game(data, new FakePlatform());
  g.s.size = 2;
  for (let i = 0; i < 2; i++) Object.assign(g.s.members[i], { status: 'G', hp: 100, maxHp: 100 });
  [g.s.x, g.s.y] = sea();
  [g.s.transport, g.s.hull] = [SHIP_N, hull];
  g.random = () => 1;
  return g;
}
const put = (g: U4Game, slot: number, tile: number, x: number, y: number, shown = tile): void => {
  const n = g.monsters;
  [n.baseTile[slot], n.tile[slot], n.x[slot], n.y[slot], n.prevX[slot], n.prevY[slot]] = [tile, shown, x, y, x, y];
};

describe('the final review’s fixes', () => {
  it('ends Solo when the one alone flees, and the others fight on', async () => {
    const { g, p, b, view, said } = field([[8, 9]], 2);
    b.solo = 0;
    b.party[0] = { x: 0, y: 5, prevX: 0, prevY: 5 };
    p.keys.push(K.Left); // the one alone flees west
    await expect(fight(g, view)).rejects.toThrow(/ran out of keys/);
    expect(said.filter((t) => t.startsWith(`${g.s.members[1].name} with`)).length).toBe(1);
  });

  it('keeps Solo through the ground’s harm: lava and fire burn the one alone, Solo stays (playtest F14; the owner’s, 2026-12-18)', async () => {
    for (const ground of [0x4c, 0x46]) {
      const { g, p, b, view } = field([[8, 9]], 2);
      b.solo = 0;
      b.field[5 * 11 + 2] = ground; // under member 0
      p.keys.push(K.Space); // the one alone passes, on the burning ground
      await expect(fight(g, view)).rejects.toThrow(/ran out of keys/);
      expect(g.s.members[0].hp).toBeLessThan(100);
      expect([ground, b.solo]).toEqual([ground, 0]);
    }
  });

  it('leaves the raised party afoot in the castle when the whirlpool sinks its ship', () => {
    const g = afloat(5);
    g.options.rules = 'classic'; // Story and Modern never sink her in a whirlpool
    put(g, 0, 0x8c, g.s.x, g.s.y);
    hazards(g, () => {});
    expect([g.s.location, g.s.transport]).toEqual([1, 0x1f]);
  });

  it('leaves the castle’s people be when a broadside sinks the ship mid-turn', () => {
    const g = afloat(5);
    g.options.rules = 'classic'; // Story and Modern never sink her by the hull (the owner's, after 12e)
    put(g, 7, 0x80, g.s.x, g.s.y - 2, 0x82); // a pirate due north, broadside on
    for (let i = 0; i < 6; i++) put(g, i, 0x84, g.s.x + 40, g.s.y + i); // gone from the window: let go (C_56D3)
    wanderersTurn(g, windowAt(g.s.x, g.s.y), () => {});
    expect(g.s.location).toBe(1);
    const castle = readTown(data.files.get('LCB_2.ULT')).npcs;
    expect([...g.monsters.baseTile]).toEqual([...castle.baseTile]);
    expect([...g.monsters.x]).toEqual([...castle.x]);
  });

  it('spares the hull in a twister, as the Apple II does, and hurts the crew (Classic)', () => {
    const g = afloat(50);
    g.options.rules = 'classic'; // Story and Modern: the hull the crew's armour, 10 a blow (wanderers.test)
    put(g, 0, 0x8e, g.s.x, g.s.y);
    g.random = () => 24; // each blow lands (24 & 0x80 clear): 24
    hazards(g, () => {});
    expect(g.s.hull).toBe(50);
    expect(g.s.members[0].hp).toBe(4);
  });

  it('raises a party killed on the march by a twister at once, and fights no one', async () => {
    const p = new FakePlatform();
    const g = new U4Game(data, p);
    g.s.size = 1;
    g.options.rules = 'classic'; // Story and Modern: a twister never kills
    Object.assign(g.s.members[0], { status: 'G', hp: 20, maxHp: 100 });
    [g.s.x, g.s.y] = grass();
    put(g, 0, 0x8e, g.s.x, g.s.y);
    put(g, 1, 0xc0, g.s.x + 1, g.s.y);
    g.random = () => 24;
    p.keys.push(K.Space);
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(g.s.location).toBe(1);
    expect(p.log).not.toMatch(/Combat/);
  });
});
