import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { K, Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import type { U4Game } from '../../src/u4/game/game.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { shopAt } from '../../src/u4/game/shops.ts';
import { enter, load } from '../../src/u4/game/town.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import type { FakePlatform } from '../helpers.ts';
import { data, memoryStore, party } from './magicHelpers.ts';

/**
 * Walking into someone in a town talks to them (Ultima V's town.ts bump, the owner's, 2026-11-27): someone with a
 * conversation, or a merchant across a counter - as A's menu offers Talk. Someone with nothing to say is talked to
 * too, as Ultima V's bump talks to anyone (the owner's, 2026-12-06: the castle's children answered "Blocked!"), and
 * answers with what Look sees in Enhanced ("You see a child.", the owner's, 2026-12-07), Talk's "Funny, no response!"
 * in Retro; a beast with nothing to say, and a wall, are "Blocked!". Every interface and every rules mode alike:
 * the way Talk is asked, not a rule.
 */

/** The log's words, its wrapping undone. */
const flat = (text: string): string => text.replace(/\s+/g, ' ');

beforeEach(() => {
  memoryStore();
  useLexicon(u4Lexicon(data));
});
afterEach(() => useStore());

/** The log's rows with anything on (0x0b-0x17, columns 0x18-0x27). */
const log = (p: FakePlatform): string[] =>
  p.rows
    .slice(0x0b, 0x18)
    .map((r) => r.slice(0x18, 0x28).join('').trimEnd())
    .filter((r) => r !== '');

/** Britain, its people standing still; `keys` played, then whatever the conversation asks answered with B. */
async function inBritain(
  keys: number[],
  setUp: (g: U4Game) => number[] | void = () => {},
  passes = 6,
  place = 5,
): Promise<{ g: U4Game; p: FakePlatform }> {
  const { g, p } = party();
  [g.s.x, g.s.y] = g.data.exe.places[place]; // Britain, or the place asked
  enter(g, () => {});
  const n = g.monsters;
  for (let i = 0; i < 32; i++) n.movement[i] = 0;
  g.random = () => 0xfe;
  keys = setUp(g) ?? keys;
  let i = 0;
  let bs = 0;
  p.next = () => (i < keys.length ? keys[i++] : bs++ < passes ? Pad.B : undefined);
  await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
  return { g, p };
}

describe('walking into someone in a town', () => {
  for (const rules of ['classic', 'story'] as const)
    it(`${rules}: talks to someone with a conversation, as Talk does - not Blocked`, async () => {
      const { g, p } = await inBritain([K.Right], (g) => {
        g.options.rules = rules;
        const n = g.monsters;
        const julio = n.talk.indexOf(14);
        [g.s.x, g.s.y] = [n.x[julio] - 1, n.y[julio]];
      });
      expect(log(p).some((r) => r.endsWith('Talk-East'))).toBe(true);
      expect(log(p).some((r) => r.includes('Blocked'))).toBe(false);
      expect(p.log).toMatch(/You meet/);
      expect(g.s.x).toBe(g.monsters.x[g.monsters.talk.indexOf(14)] - 1); // stayed put
    });

  it('talks to a merchant across a counter', async () => {
    const { p } = await inBritain([], (g) => {
      // A merchant (0x52) with a counter (0x60-0x7E) beside them in a shop's row, the party on its far side.
      const t = g.town!;
      const n = g.monsters;
      for (let i = 0; i < 32; i++) {
        if (n.baseTile[i] !== 0x52) continue;
        for (const [dx, dy, key] of [
          [1, 0, K.Left],
          [-1, 0, K.Right],
          [0, 1, K.Up],
          [0, -1, K.Down],
        ] as const) {
          const [cx, cy] = [n.x[i] + dx, n.y[i] + dy];
          const c = t.map[cy * 32 + cx];
          if (c < 0x60 || c > 0x7e || shopAt(g, cy) < 0) continue;
          [g.s.x, g.s.y] = [cx + dx, cy + dy];
          return [key];
        }
      }
      throw new Error('no merchant across a counter in Britain');
    });
    expect(log(p).some((r) => /Talk-(North|South|East|West)$/.test(r))).toBe(true);
    expect(log(p).some((r) => r.includes('Blocked'))).toBe(false);
  });

  it('talks to someone with nothing to say, who answers as Talk does - not Blocked', async () => {
    const { p } = await inBritain([K.Right], (g) => {
      const n = g.monsters;
      const julio = n.talk.indexOf(14);
      n.talk[julio] = 0;
      [g.s.x, g.s.y] = [n.x[julio] - 1, n.y[julio]];
    });
    expect(log(p).some((r) => r.endsWith('Talk-East'))).toBe(true);
    // Enhanced answers with what Look sees (the owner's, 2026-12-07); Retro, 1985's "Funny, no response!".
    expect(flat(p.log)).toMatch(/You see an? [a-z]+\./);
    expect(p.log).not.toMatch(/Funny/);
    expect(log(p).some((r) => r.includes('Blocked'))).toBe(false);
    const retro = await inBritain([K.Right], (g) => {
      g.options.tileSet = 'original';
      const n = g.monsters;
      const julio = n.talk.indexOf(14);
      n.talk[julio] = 0;
      [g.s.x, g.s.y] = [n.x[julio] - 1, n.y[julio]];
    });
    expect(flat(retro.p.log)).toMatch(/Funny, no response!/);
  });

  it('is Blocked by a beast with nothing to say, named in Enhanced - a bull is no one to talk to', async () => {
    const intoBull = (g: U4Game) => {
      const n = g.monsters;
      const bull = n.baseTile.indexOf(0x5c);
      expect(n.talk[bull]).toBe(0);
      [g.s.x, g.s.y] = [n.x[bull] - 1, n.y[bull]];
      return [K.Right];
    };
    const { p } = await inBritain([], intoBull, 6, 9); // Trinsic
    expect(flat(p.log)).toContain('Blocked by a bull!');
    expect(p.log).not.toMatch(/Talk-|no\s+response/);
    const retro = await inBritain([], (g) => ((g.options.tileSet = 'original'), intoBull(g)), 6, 9);
    expect(retro.p.log).toMatch(/Blocked!/);
    expect(retro.p.log).not.toMatch(/Blocked by|Talk-/);
  });

  it("walks onto Paws' silent horses, as 1985 lets a horse's square be (never Talk); the one with a conversation talks", async () => {
    const into = (tile: number, talks: boolean) => (g: U4Game) => {
      const n = g.monsters;
      const horse = [...Array(32).keys()].find((i) => n.baseTile[i] === tile && !!n.talk[i] === talks)!;
      expect(horse).toBeDefined();
      [g.s.x, g.s.y] = [n.x[horse] - 1, n.y[horse]];
      for (let i = 0; i < 32; i++) if (i !== horse && n.x[i] === g.s.x && n.y[i] === g.s.y) n.baseTile[i] = 0;
      return [K.Right];
    };
    const silent = await inBritain([], into(0x15, false), 6, 12); // Paws
    expect(log(silent.p)[0]).toMatch(/East$/);
    expect(silent.p.log).not.toMatch(/Talk-|Blocked|no\s+response/);
    const talking = await inBritain([], into(0x14, true), 6, 12);
    expect(talking.p.log).toMatch(/Talk-East/);
  });

  it("talks to the castle's second-floor children, who have nothing to say - not Blocked", async () => {
    const { p } = await inBritain([], (g) => {
      [g.s.x, g.s.y] = g.data.exe.places[0]; // Lord British's castle
      enter(g, () => {});
      g.town = null;
      g.s.location = 1;
      load(g, 'LCB_2', 2);
      const n = g.monsters;
      for (let i = 0; i < 32; i++) n.movement[i] = 0;
      const silent = [...Array(32).keys()].filter((i) => n.baseTile[i] && n.talk[i] === 0);
      expect(silent.length).toBeGreaterThan(0);
      const kid = silent.find((i) => n.x[i] > 0 && g.town!.map[n.y[i] * 32 + n.x[i] - 1] !== 0x7f) ?? silent[0];
      [g.s.x, g.s.y] = [n.x[kid] - 1, n.y[kid]];
      return [K.Right];
    });
    expect(log(p).some((r) => r.endsWith('Talk-East'))).toBe(true);
    expect(flat(p.log)).toContain('You see a child.');
    expect(log(p).some((r) => r.includes('Blocked'))).toBe(false);
  });
});

/**
 * Walking into a door east or west opens it (Ultima V's town.ts bump, the owner's, 2026-11-27): a locked one says
 * Open's "Can't!", a key or none (the Jimmy command spends it, karmaUx.test.ts). The PC opens sideways only, so north
 * and south are Blocked.
 */
describe('walking into a door in a town', () => {
  /** Britain, nobody about, the party west of a door (`tile`: 0x3B a door, 0x3A locked) with open ground under it. */
  const atDoor = (tile: number, keys: number) => (g: U4Game) => {
    const t = g.town!;
    let at = -1;
    for (let i = 0; i < 32 * 32 && at < 0; i++) if (t.map[i] === 0x3b && i % 32 > 0 && [0x3e, 0x3f, 0x04].includes(t.map[i - 1])) at = i;
    expect(at).toBeGreaterThan(0);
    t.map[at] = tile;
    [g.s.x, g.s.y] = [(at % 32) - 1, Math.floor(at / 32)];
    for (let i = 0; i < 32; i++) g.monsters.baseTile[i] = 0;
    g.s.keys = keys;
    return [K.Right];
  };

  it('opens a door', async () => {
    const { g, p } = await inBritain([], atDoor(0x3b, 0), 1);
    expect(log(p).some((r) => r.endsWith('Open: East'))).toBe(true);
    expect(log(p)).toContain('Opened!');
    expect(g.town!.map[g.s.y * 32 + g.s.x + 1]).toBe(0x3e);
  });

  it('says "Locked!" at a locked door, key or none - the key is Pick lock\'s to spend', async () => {
    for (const keys of [0, 2]) {
      const { g, p } = await inBritain([], atDoor(0x3a, keys), 1);
      expect(log(p).some((r) => r.endsWith('Locked!'))).toBe(true);
      expect(p.log).not.toMatch(/Can't!|Open: East|Blocked/);
      expect(g.town!.map[g.s.y * 32 + g.s.x + 1]).toBe(0x3a);
      expect(g.s.keys).toBe(keys);
    }
  });

  it("offers Pick lock beside a locked door in A's menu, with the keys held; chosen, it spends one", async () => {
    let labels: string[] = [];
    let picked = false;
    const { g, p } = party();
    [g.s.x, g.s.y] = g.data.exe.places[5]; // Britain
    enter(g, () => {});
    for (let i = 0; i < 32; i++) g.monsters.movement[i] = 0;
    atDoor(0x3a, 2)(g);
    let presses = 0;
    p.next = () => {
      const m = g.menuShown;
      if (picked || presses++ > 60) return undefined;
      if (!m) return Pad.A;
      labels = [...m.labels];
      if (m.labels[m.at].startsWith('Pick lock')) {
        picked = true;
        return Pad.A;
      }
      return K.Down;
    };
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(labels[0]).toBe('Pick lock east x2'); // first, the keys held counted (fitLine drops the brackets)
    expect(g.s.keys).toBe(1);
    expect(g.town!.map[g.s.y * 32 + g.s.x + 1]).toBe(0x3b);
    expect(p.log).not.toMatch(/Can't!/);
  });
});

describe('small things a step does (Ultima V’s town.ts, the owner’s, 2026-11-27)', () => {
  it('"Blocked!" lets go the keys typed ahead; a step does not', async () => {
    let flushed = 0;
    const counting = (g: U4Game, wall: boolean) => {
      (g.p as { flushKeys: () => void }).flushKeys = () => void flushed++;
      const t = g.town!;
      for (let i = 0; i < 32; i++) g.monsters.baseTile[i] = 0;
      // A square with a wall east of it (0x7F... any unwalkable), or open ground east.
      for (let at = 33; at < 32 * 31; at++) {
        const [x, y] = [at % 32, Math.floor(at / 32)];
        if (x > 29 || ![0x04, 0x3e, 0x3f].includes(t.map[at])) continue;
        const east = t.map[at + 1];
        if (wall ? east === 0x7f : [0x04, 0x3e, 0x3f].includes(east)) {
          [g.s.x, g.s.y] = [x, y];
          return [K.Right];
        }
      }
      throw new Error('no square');
    };
    flushed = 0;
    const blocked = await inBritain([], (g) => counting(g, true), 0);
    expect(log(blocked.p).some((r) => r.includes('Blocked'))).toBe(true);
    const afterBlocked = flushed;
    flushed = 0;
    await inBritain([], (g) => counting(g, false), 0);
    expect(afterBlocked).toBeGreaterThan(flushed);
  });

  it('a door shutting is heard where it is in view, not across the town', async () => {
    const heard = async (far: boolean): Promise<string[]> => {
      const named: string[] = [];
      await inBritain(
        [],
        (g) => {
          (g.sound as { named?: (n: string) => Promise<void> }).named = async (n) => void named.push(n);
          const t = g.town!;
          for (let i = 0; i < 32; i++) g.monsters.baseTile[i] = 0;
          let at = -1;
          for (let i = 0; i < 32 * 32 && at < 0; i++) if (t.map[i] === 0x3b) at = i;
          const [x, y] = [at % 32, Math.floor(at / 32)];
          t.map[at] = 0x3e;
          t.door = { x, y, turns: 1 };
          // Beside it, or out of the view's eleven squares (more than five away).
          [g.s.x, g.s.y] = far ? [x > 15 ? x - 8 : x + 8, y] : [x, y];
          return [Pad.B];
        },
        0,
      );
      return named;
    };
    expect(await heard(false)).toContain('doorClose');
    expect(await heard(true)).not.toContain('doorClose');
  });
});
