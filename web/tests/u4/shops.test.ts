import { beforeAll, beforeEach, afterEach, describe, expect, it } from 'vitest';
import { K, Pad } from '../../src/game/io.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { useSaves } from '../../src/game/saveCodec.ts';
import { SHOP_KINDS } from '../../src/u4/data/shopText.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { ultima4Saves } from '../../src/u4/game/saves.ts';
import { shopAt } from '../../src/u4/game/shops.ts';
import { talkTo } from '../../src/u4/game/talk.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { steps, u4Files } from './helpers.ts';
import { atShop, counters, fakeView, FLOORS, inPlace, said } from './shopHelpers.ts';

const data = loadU4Data(u4Files());
beforeAll(() => useLexicon(u4Lexicon(data)));

/** The shops each place's merchants keep, as reached from the floor in front of their counters. */
const KEPT: Record<number, string[]> = {
  1: ['hawkwind', 'healer'],
  2: ['healer'],
  3: ['healer'],
  4: ['healer'],
  5: ['food', 'healer', 'inn', 'reagents'],
  6: ['armour', 'food', 'healer', 'inn', 'pub', 'weapons'],
  7: ['armour', 'healer', 'inn', 'pub', 'weapons'],
  8: ['food', 'healer'],
  9: ['inn', 'weapons'],
  10: ['armour', 'inn', 'pub', 'weapons'],
  11: ['food', 'healer', 'inn', 'reagents'],
  12: [],
  13: ['armour', 'food', 'horses', 'pub', 'reagents'],
  14: ['armour', 'guild', 'pub', 'reagents', 'weapons'],
  15: ['guild', 'inn', 'pub', 'weapons'],
  16: ['healer'],
};

describe('the counter (C_A686)', () => {
  it('opens the shop of every merchant behind a counter in the sixteen places', () => {
    for (let loc = 1; loc <= 16; loc++) {
      const { g } = inPlace(data, loc);
      // The castle's second floor has no shops; Hawkwind sits on the first, as the healer does.
      const reached = counters(g).filter((c) => FLOORS.includes(c.floor));
      expect(
        reached.every((c) => c.kind >= 0),
        `place ${loc}`,
      ).toBe(true);
      expect([...new Set(reached.map((c) => SHOP_KINDS[c.kind]))].sort(), `place ${loc}`).toEqual(KEPT[loc]);
    }
  });

  it('opens Serpent’s Hold’s healer, which 1985 could not', () => {
    const { g } = inPlace(data, 4);
    expect(data.exe.shops.rows[3][5]).toBe(0x0c); // the file's row: no counter there
    expect(shopAt(g, 0x12)).toBe(SHOP_KINDS.indexOf('healer'));
    expect(shopAt(g, 0x0c)).toBe(-1);
  });

  it('says Funny, no response! across a counter with no merchant', async () => {
    const { g, p, dir } = atShop(data, 13, 'horses');
    const n = g.monsters;
    for (let i = 0; i < 32; i++) if (n.baseTile[i] === 0x52) n.baseTile[i] = n.tile[i] = 0;
    await talkTo(g, dir, fakeView());
    expect(said(p)).toMatch(/Funny, no response!/);
  });
});

describe('the stables (SHP_horse)', () => {
  it('sells a horse for 100 a member, and not without the gold', async () => {
    const rich = atShop(data, 13, 'horses');
    rich.g.s.size = 2;
    rich.g.s.gold = 250;
    steps(rich.g, rich.p, ['Yes', 'Yes']);
    await talkTo(rich.g, rich.dir, fakeView());
    expect(said(rich.p)).toMatch(/For only 200g\.p\./);
    expect(said(rich.p)).toMatch(/Here, a better breed/);
    expect([rich.g.s.gold, rich.g.s.transport]).toEqual([50, 0x14]);
    const poor = atShop(data, 13, 'horses');
    poor.g.s.size = 3;
    poor.g.s.gold = 299;
    steps(poor.g, poor.p, ['Yes', 'Yes']);
    await talkTo(poor.g, poor.dir, fakeView());
    expect(said(poor.p)).toMatch(/not gold enough to pay!/);
    expect([poor.g.s.gold, poor.g.s.transport]).toEqual([299, 0x1f]);
    const no = atShop(data, 13, 'horses');
    steps(no.g, no.p, ['No']);
    await talkTo(no.g, no.dir, fakeView());
    expect(said(no.p)).toMatch(/A shame, thou looks like thou could use a good horse!/);
  });

  it('answers the stables with Y and N in Keyboard input', async () => {
    const { g, p, dir } = atShop(data, 13, 'horses');
    g.options.input = 'letters';
    g.s.gold = 1000;
    p.keys.push(0x79, 0x59); // y, Y
    await talkTo(g, dir, fakeView());
    expect(g.s.transport).toBe(0x14);
  });
});

describe('a shop, by controller alone', () => {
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

  it('buys a horse: Talk across the counter from A, Yes, Yes', async () => {
    const { g, p } = atShop(data, 13, 'horses');
    g.s.size = 1;
    g.s.gold = 500;
    g.random = () => 0xfe;
    const menus: string[][] = [];
    const keys = [Pad.A, Pad.A, Pad.A, Pad.A];
    let k = 0;
    p.next = () => {
      menus.push([...(g.menuShown?.labels ?? [])]);
      return keys[k++];
    };
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(menus[1][0]).toBe('Talk (south)');
    expect(menus[2]).toEqual(['Yes', 'No']);
    expect([g.s.gold, g.s.transport]).toEqual([400, 0x14]);
    void K;
  });
});
