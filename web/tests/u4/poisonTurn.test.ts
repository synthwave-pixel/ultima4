/**
 * Ultima V's 64c9e25 (#40) asked of Ultima IV: there the poisoned at a turn's end were hurt under a flash and a hit
 * the game waited out, so a poisoned party paused every step. Ultima IV's own turn's end (move.ts endTurn, play.ts,
 * dungeon.ts dungeonTurn) deals poison's hurt at once and sounds it without waiting: pinned here with the hit's sound
 * never ending - the party passes on, a turn a B, in Britannia and below ground. Every mode, each by its rule: the
 * Avatar, low, killed in Classic as 1985's, left at 1 in Story and Modern.
 */

import { beforeEach, describe, expect, it } from 'vitest';
import { Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { useSaves } from '../../src/game/saveCodec.ts';
import type { U4Game } from '../../src/u4/game/game.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { ultima4Saves } from '../../src/u4/game/saves.ts';
import type { FakePlatform } from '../helpers.ts';
import { inDungeon } from './dungeonHelpers.ts';
import { party } from './magicHelpers.ts';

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

/** Three Bs passed by `g`'s party, every member poisoned, poison's hit a sound that never ends: how often it was asked. */
async function passPoisoned(g: U4Game): Promise<number> {
  const p = g.p as unknown as FakePlatform;
  for (const m of g.s.members.slice(0, g.s.size)) m.status = 'P';
  let hits = 0;
  p.sound.named = (name) => (name === 'poisoned' ? (hits++, new Promise<void>(() => {})) : Promise.resolve());
  p.keys.push(Pad.B, Pad.B, Pad.B);
  await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
  return hits;
}

describe("poison at a turn's end", () => {
  for (const rules of ['classic', 'story', 'modern'] as const)
    for (const where of ['britannia', 'dungeon'] as const)
      it(`never waits on its hit: ${where}, ${rules}`, async () => {
        const { g } = where === 'dungeon' ? inDungeon(undefined, 2) : party(2);
        g.options.rules = rules;
        const [avatar, companion] = g.s.members;
        avatar.hp = 5;
        const [moves, hp] = [g.s.moves, companion.hp];
        expect(await passPoisoned(g)).toBe(3);
        expect(g.s.moves - moves).toBe(3);
        expect(companion.hp).toBe(hp - 6);
        expect([avatar.hp, avatar.status]).toEqual(rules === 'classic' ? [0, 'D'] : [1, 'P']);
      });
});
