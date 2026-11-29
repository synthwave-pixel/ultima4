import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { K, Pad, TURN_LEFT, TURN_RIGHT } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { dungeonOffers, playDungeon } from '../../src/u4/game/dungeonPlay.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { search, type SearchView } from '../../src/u4/game/search.ts';
import { DECEIT, inDungeon } from './dungeonHelpers.ts';
import { memoryStore } from './magicHelpers.ts';

/**
 * Ultima V's conveniences below (the owner's, 2026-11-27): in the dark the torch leads A's menu, not Klimb (A twice was
 * out of the dungeon just entered); the right stick turns; the Search line names what it does; "Who touches?" and
 * "Who drinks?" start on one able to; "Blocked!" lets go the keys typed ahead.
 */

beforeEach(memoryStore);
afterEach(() => useStore());

/** A party of `size` below on Deceit's level 1 at (3,3), its cell `c`; a screen that records what is said. */
function below(c: number, size = 2) {
  const it = inDungeon(DECEIT, size);
  const g = it.g;
  [g.s.x, g.s.y, g.s.z] = [3, 3, 0];
  g.dungeon!.levels[0][3 * 8 + 3] = c;
  for (let i = 0; i < size; i++) Object.assign(g.s.members[i], { status: 'G', hp: 150, maxHp: 900, name: `M${i}` });
  const view: SearchView = { say: (t: string) => void it.said.push(t), panel: () => {}, draw: () => {} };
  const screen = { say: (t: string) => view.say(t), panel: () => {}, draw: () => {}, idle: () => {}, search: view, magic: view } as never;
  return { ...it, view, screen };
}

const LADDER_UP = 0x10;

describe('A’s menu below, in the dark', () => {
  it('leads with Ignite torch, not Klimb, while nothing is lit and a torch is held', () => {
    const { g, screen } = below(LADDER_UP);
    g.s.torches = 2;
    g.s.flying = 0;
    expect(dungeonOffers(g, screen)[0].label).toMatch(/^Ignite torch/);
    g.s.flying = 30; // lit: the ladder first, as ever
    expect(dungeonOffers(g, screen)[0].label).not.toMatch(/^Ignite torch/);
    g.s.flying = 0;
    g.s.torches = 0; // nothing to light it with: Klimb first, the torch line greyed where it stood
    expect(dungeonOffers(g, screen)[0].label).not.toMatch(/^Ignite torch/);
  });
});

describe('the Search line names the act', () => {
  it('Touch (orb), Drink (fountain)', () => {
    expect(dungeonOffers(below(0x70).g, below(0x70).screen).some((o) => o.label === 'Touch (orb)')).toBe(true);
    const f = below(0x90);
    expect(dungeonOffers(f.g, f.screen).some((o) => o.label === 'Drink (fountain)')).toBe(true);
  });
});

describe('who touches, who drinks', () => {
  /** The member the bar starts on at the question. */
  const startsOn = async (c: number, setUp: (s: ReturnType<typeof below>['g']['s']) => void): Promise<number> => {
    const it = below(c, 3);
    setUp(it.g.s);
    let at = -1;
    it.p.next = () => {
      if (it.g.menuShown && at < 0) at = it.g.menuShown.at;
      return undefined;
    };
    await search(it.g, it.view).catch(() => {});
    return at;
  };

  it('an orb: the hardiest able (it costs hit points)', async () => {
    expect(
      await startsOn(0x70, (s) => {
        s.members[0].status = 'S';
        [s.members[1].hp, s.members[2].hp] = [100, 400];
      }),
    ).toBe(2);
  });

  it('a fountain: one already poisoned, else the hardiest able', async () => {
    expect(
      await startsOn(0x90, (s) => {
        s.members[1].status = 'P';
        s.members[2].hp = 800;
      }),
    ).toBe(1);
    expect(
      await startsOn(0x90, (s) => {
        s.members[0].status = 'D';
        s.members[2].hp = 800;
      }),
    ).toBe(2);
  });
});

describe('moving below', () => {
  it('the right stick turns, as Ultima V’s', async () => {
    const { g, p } = below(0);
    g.s.facing = 0;
    let i = 0;
    const keys = [TURN_RIGHT, TURN_RIGHT, TURN_LEFT];
    p.next = () => (i < keys.length ? keys[i++] : undefined);
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(g.s.facing).toBe(1);
    expect(p.log).not.toMatch(/Bad command/);
  });

  it('"Blocked!" lets go the keys typed ahead', async () => {
    const { g, p } = below(0);
    // Facing rock: every way round (3,3) tried till one is blocked.
    let flushed = 0;
    (p as { flushKeys: () => void }).flushKeys = () => void flushed++;
    g.dungeon!.levels[0][2 * 8 + 3] = 0xf0; // north of the party: rock
    g.s.facing = 0;
    let i = 0;
    const keys = [K.Up, Pad.B];
    p.next = () => (i < keys.length ? keys[i++] : undefined);
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(p.log).toMatch(/Blocked/);
    expect(flushed).toBeGreaterThan(0);
  });
});

// The place maps (Ultima V's #84, the owner's for Ultima IV): the map offered below ground too, on A's menu and `#`,
// a look - no turn - opening on the level the party is on (placeMaps.ts).
describe('the map below ground', () => {
  it('is on A’s menu where the page has one, a look, no turn', async () => {
    const { g, screen, said } = below(0x00);
    const opened: unknown[] = [];
    g.hooks.showMap = async (...a) => void opened.push(a);
    const map = dungeonOffers(g, screen).find((o) => o.label === 'Map');
    expect(map).toBeDefined();
    const moves = g.s.moves;
    expect(await map!.run()).toBe('held');
    expect(opened).toEqual([[false]]);
    expect(said).toContain('Map');
    expect(g.s.moves).toBe(moves);
    delete g.hooks.showMap;
    expect(dungeonOffers(g, screen).some((o) => o.label === 'Map')).toBe(false);
  });

  it('opens on `#`', async () => {
    const { g, p, screen } = below(0x00);
    let opened = 0;
    g.hooks.showMap = async () => void opened++;
    p.keys.push(0x23);
    await playDungeon(g, screen).catch((e: unknown) => {
      if (!(e instanceof Error) || !/ran out of keys/.test(e.message)) throw e;
    });
    expect(opened).toBe(1);
  });
});
