import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { K, Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import type { U4Game } from '../../src/u4/game/game.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { shopAt } from '../../src/u4/game/shops.ts';
import { enter } from '../../src/u4/game/town.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import type { FakePlatform } from '../helpers.ts';
import { data, memoryStore, party } from './magicHelpers.ts';

/**
 * Walking into someone in a town talks to them (Ultima V's town.ts bump, the owner's, 2026-11-27): someone with a
 * conversation, or a merchant across a counter - as A's menu offers Talk. Someone with nothing to say, and a wall,
 * are "Blocked!" as ever. Every interface and every rules mode alike: the way Talk is asked, not a rule.
 */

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
async function inBritain(keys: number[], setUp: (g: U4Game) => number[] | void = () => {}): Promise<{ g: U4Game; p: FakePlatform }> {
  const { g, p } = party();
  [g.s.x, g.s.y] = g.data.exe.places[5]; // Britain
  enter(g, () => {});
  const n = g.monsters;
  for (let i = 0; i < 32; i++) n.movement[i] = 0;
  g.random = () => 0xfe;
  keys = setUp(g) ?? keys;
  let i = 0;
  let bs = 0;
  p.next = () => (i < keys.length ? keys[i++] : bs++ < 6 ? Pad.B : undefined);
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

  it('is Blocked by someone with nothing to say', async () => {
    const { p } = await inBritain([K.Right], (g) => {
      const n = g.monsters;
      const julio = n.talk.indexOf(14);
      n.talk[julio] = 0;
      [g.s.x, g.s.y] = [n.x[julio] - 1, n.y[julio]];
    });
    expect(log(p).some((r) => r.includes('Blocked'))).toBe(true);
    expect(log(p).some((r) => r.includes('Talk-'))).toBe(false);
  });
});
