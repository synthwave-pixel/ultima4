import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import { useSaves } from '../../src/game/saveCodec.ts';
import { openChest, trapOf } from '../../src/u4/game/chest.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { ultima4Saves } from '../../src/u4/game/saves.ts';
import { enter } from '../../src/u4/game/town.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { FakePlatform } from '../helpers.ts';
import { rolls } from './fightHelpers.ts';
import { steps, u4Files } from './helpers.ts';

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

const CHEST = 0x3c;

/** A party of `size` in Britannia with a chest (slot 10) underfoot. */
function onChest(size = 1): { g: U4Game; p: FakePlatform; said: string[] } {
  const p = new FakePlatform();
  const g = new U4Game(data, p);
  g.options.input = 'controller';
  g.s.size = size;
  for (let i = 0; i < size; i++) Object.assign(g.s.members[i], { status: 'G', hp: 100, maxHp: 100, dex: 0 });
  g.s.gold = 100;
  const n = g.monsters;
  [n.baseTile[10], n.tile[10], n.x[10], n.y[10]] = [CHEST, CHEST, g.s.x, g.s.y];
  return { g, p, said: [] };
}

describe('chests (C_722F, C_7150, C_70F1)', () => {
  it('opens a chest for 0-99 gold in Classic, 10-96 in Story and Modern', () => {
    const classic = onChest();
    classic.g.options.rules = 'classic';
    rolls(classic.g, [0x80, 99]); // untrapped (the top bit); 99 % 100
    openChest(classic.g, 0, (t) => classic.said.push(t));
    expect(classic.g.s.gold).toBe(199);
    expect(classic.g.monsters.baseTile[10]).toBe(0);
    const modern = onChest();
    rolls(modern.g, [0x80, 79, 7]); // 79 % 80 + 7 & 7 + 10
    openChest(modern.g, 0, (t) => modern.said.push(t));
    expect(modern.g.s.gold).toBe(196);
    const low = onChest();
    low.g.options.rules = 'story';
    rolls(low.g, [0x80, 0, 0]);
    openChest(low.g, 0, () => {});
    expect(low.g.s.gold).toBe(110);
  });

  it('springs each of the four traps at its odds, evaded by the deft', () => {
    const kinds: Record<string, number> = {};
    for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) kinds[trapOf(a, b)] = (kinds[trapOf(a, b)] ?? 0) + 1;
    expect(kinds).toEqual({ acid: 9, sleep: 3, poison: 3, bomb: 1 });
    const sprung = (r1: number, r2: number): U4Game => {
      const c = onChest(2);
      rolls(c.g, [r1, r2, 99, 29, 0, 0, 0, 0]); // trapped (top bit clear); the kind; not evaded (99 >= 25); acid's 29
      openChest(c.g, 0, () => {});
      return c.g;
    };
    expect(sprung(0, 0).s.members[0].hp).toBe(71);
    expect(sprung(1, 1).s.members[0].status).toBe('S');
    expect(sprung(2, 2).s.members[0].status).toBe('P');
    const bomb = onChest(2);
    rolls(bomb.g, [3, 3, 99, 0, 24, 0, 24]); // the bomb: the whole party, each 0-24
    openChest(bomb.g, 0, () => {});
    expect(bomb.g.s.members.slice(0, 2).map((m) => m.hp)).toEqual([76, 76]);
    const deft = onChest();
    deft.g.s.members[0].dex = 50;
    rolls(deft.g, [0, 0, 74]); // 74 < 50 + 25: evaded
    openChest(deft.g, 0, (t) => deft.said.push(t));
    expect(deft.said).toContain('Evaded!');
    expect(deft.g.s.members[0].hp).toBe(100);
  });

  it('lets the bomb hurt but never kill in Story and Modern', () => {
    const at = (rules: 'story' | 'modern' | 'classic'): string[] => {
      const c = onChest(2);
      c.g.options.rules = rules;
      for (let i = 0; i < 2; i++) c.g.s.members[i].hp = 5;
      rolls(c.g, [3, 3, 99, 0, 24, 0, 24]);
      openChest(c.g, 0, () => {});
      return c.g.s.members.slice(0, 2).map((m) => `${m.status}${m.hp}`);
    };
    expect(at('story')).toEqual(['G1', 'G1']);
    expect(at('modern')).toEqual(['G1', 'G1']);
    expect(at('classic')).toEqual(['D0', 'D0']);
  });

  it('takes a town’s own chest at a cost to honesty, justice and honor', () => {
    const p = new FakePlatform();
    const g = new U4Game(data, p);
    g.s.size = 1;
    g.s.karma = Array<number>(8).fill(50);
    [g.s.x, g.s.y] = data.exe.places[4]; // Moonglow: chests on its map
    enter(g, () => {});
    const at = g.town!.map.indexOf(CHEST);
    expect(at).toBeGreaterThanOrEqual(0);
    [g.s.x, g.s.y] = [at % 32, at >> 5];
    rolls(g, [0x80, 0]);
    openChest(g, 0, () => {});
    expect(g.town!.map[at]).toBe(0x3e);
    expect([g.s.karma[0], g.s.karma[3], g.s.karma[5]]).toEqual([49, 49, 49]);
  });

  it('offers a town’s own chest as Steal chest, never Get chest', async () => {
    const p = new FakePlatform();
    const g = new U4Game(data, p);
    g.options.input = 'controller';
    g.s.size = 1;
    Object.assign(g.s.members[0], { status: 'G', hp: 100, maxHp: 100 });
    [g.s.x, g.s.y] = data.exe.places[4]; // Moonglow
    enter(g, () => {});
    for (let i = 0; i < 32; i++) g.monsters.movement[i] = 0;
    const at = g.town!.map.indexOf(CHEST);
    [g.s.x, g.s.y] = [at % 32, at >> 5];
    rolls(g, [0x80, 0], 0x80);
    steps(g, p, [Pad.A, 'Steal chest']);
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(g.town!.map[at]).toBe(0x3e);
  });

  it('opens the chest underfoot by controller alone', async () => {
    const { g, p } = onChest(2);
    rolls(g, [0x80, 50], 0x80);
    steps(g, p, [Pad.A, 'Get chest']); // the opener unasked (fewerQuestions.test.ts)
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(g.monsters.baseTile[10]).toBe(0);
    expect(g.s.gold).toBeGreaterThan(100);
  });
});
