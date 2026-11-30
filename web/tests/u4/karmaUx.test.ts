import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { K, Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { payCaption } from '../../src/u4/game/provisions.ts';
import { enter } from '../../src/u4/game/town.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { data, memoryStore, party } from './magicHelpers.ts';

beforeEach(() => {
  memoryStore();
  useLexicon(u4Lexicon(data));
});
afterEach(() => useStore());

describe('payCaption (the reagents\' "You pay" dial)', () => {
  it('says Short! under the price, nothing at or over it', () => {
    expect(payCaption(9, 10, 0)).toBe('Short!');
    expect(payCaption(10, 10, 0)).toBe('');
    expect(payCaption(15, 10, 0)).toBe('');
  });

  it('says Amends over the price with something owed, Square once it is made good', () => {
    expect(payCaption(14, 10, 8)).toBe('Amends');
    expect(payCaption(18, 10, 8)).toBe('Square');
  });
});

describe('walking into a locked door with a key, every mode', () => {
  for (const rules of ['classic', 'story', 'modern'] as const)
    it(`${rules}: leaves the door locked and the key kept`, async () => {
      const { g, p } = party();
      g.options.rules = rules;
      [g.s.x, g.s.y] = g.data.exe.places[5]; // Britain
      enter(g, () => {});
      for (let i = 0; i < 32; i++) {
        g.monsters.movement[i] = 0;
        g.monsters.baseTile[i] = 0;
      }
      g.random = () => 0xfe;
      const t = g.town!;
      let at = -1;
      for (let i = 0; i < 32 * 32 && at < 0; i++) if (t.map[i] === 0x3b && i % 32 > 0 && [0x3e, 0x3f, 0x04].includes(t.map[i - 1])) at = i;
      expect(at).toBeGreaterThan(0);
      t.map[at] = 0x3a;
      [g.s.x, g.s.y] = [(at % 32) - 1, Math.floor(at / 32)];
      g.s.keys = 2;
      const keys = [K.Right];
      let i = 0;
      let bs = 0;
      p.next = () => (i < keys.length ? keys[i++] : bs++ < 1 ? Pad.B : undefined);
      await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
      expect(t.map[at]).toBe(0x3a);
      expect(g.s.keys).toBe(2);
    });
});
