/**
 * Auto torches (the owner's, 2027-01-01): a torch lit for the player whenever the party is in the dark below ground,
 * never on the winds' own square. The dungeon is Wrong, its fifth level all winds but its two ladders.
 */

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { K, Pad } from '../../src/game/io.ts';
import type { Rules } from '../../src/game/settings.ts';
import { useStore } from '../../src/game/keyStore.ts';
import type { TorchOptions } from '../../src/u4/game/autoTorches.ts';
import type { U4Game } from '../../src/u4/game/game.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { inDungeon } from './dungeonHelpers.ts';
import { memoryStore } from './magicHelpers.ts';

beforeEach(memoryStore);
afterEach(() => useStore());

const WRONG = 0x14;
const I = 0x49;
const TIP = 'Tip: Turn on Auto torches in Gameplay.';

interface Below {
  g: U4Game;
  play: (...keys: number[]) => Promise<string>;
}

/** A party of two below ground in Wrong, at (x, y) of level `z`, facing west; the keys played as letters, the log given. */
function below(
  on: boolean,
  at: { z: number; x: number; y: number },
  more: { torches?: number; light?: number; rules?: Rules } = {},
): Below {
  const { g, p } = inDungeon(WRONG, 2);
  Object.assign(g.s, { ...at, facing: 0, flying: more.light ?? 0, torches: more.torches ?? 5 });
  g.options.rules = more.rules ?? 'modern';
  g.options.input = 'letters';
  (g.options as TorchOptions).autoTorches = on;
  g.random = () => 1;
  let log = '';
  const print = g.print.bind(g);
  g.print = (t: string) => ((log += t), print(t));
  return {
    g,
    play: async (...keys) => {
      log = '';
      g.monsters.tile.fill(0);
      p.keys.push(...keys);
      await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
      return log.replace(/\s+/g, ' ');
    },
  };
}
const TOP = { z: 0, x: 1, y: 1 };
const LADDER = { z: 4, x: 3, y: 5 };
const times = (log: string, words: string): number => log.split(words).length - 1;

describe('Auto torches', () => {
  for (const rules of ['story', 'modern', 'classic'] as const)
    it(`lights one in the dark, no turn spent: ${rules}`, async () => {
      const { g, play } = below(true, TOP, { rules });
      const moves = g.s.moves;
      expect(times(await play(), 'Ignite Torch!')).toBe(1);
      expect([g.s.torches, g.s.flying, g.s.moves]).toEqual([4, 100, moves]);
    });

  it('lights none when off', async () => {
    const { g, play } = below(false, TOP);
    expect(await play(K.Space)).not.toContain('Ignite Torch!');
    expect([g.s.torches, g.s.flying]).toEqual([5, 0]);
  });

  it('lights the next as the light runs out, not before', async () => {
    const { g, play } = below(true, TOP, { light: 2 });
    expect(await play(K.Space)).not.toContain('Ignite Torch!');
    expect(await play(K.Space)).toMatch(/It's Dark!.*Ignite Torch!/);
    expect([g.s.torches, g.s.flying]).toEqual([4, 100]);
  });

  it('never lights on the winds: Wrong’s fifth level crossed from ladder to ladder on the one torch', async () => {
    const { g, play } = below(true, LADDER, { light: 100 });
    // West along the winds, a pass on the way, and back: dark all along, no torch spent.
    const log = await play(K.Up, K.Up, K.Space, K.Down);
    expect(times(log, 'Winds!')).toBe(4);
    expect(log).not.toContain('Ignite Torch!');
    expect([g.s.torches, g.s.flying]).toEqual([5, 0]);
    // Off them, on the ladder: lit.
    expect(times(await play(K.Down), 'Ignite Torch!')).toBe(1);
    expect([g.s.x, g.s.y, g.s.torches, g.s.flying]).toEqual([3, 5, 4, 100]);
  });

  it('says it is out of torches once, and again only after there were some', async () => {
    const { g, play } = below(true, TOP, { torches: 0 });
    expect(times(await play(K.Space, K.Space), 'Out of torches!')).toBe(1);
    expect(await play(K.Space)).not.toContain('Out of torches!');
    g.s.torches = 1;
    expect(await play()).toContain('Ignite Torch!');
    g.s.flying = 0;
    expect(times(await play(K.Space), 'Out of torches!')).toBe(1);
  });

  it('is tipped by the first torch lit by hand, once, and not when on', async () => {
    const off = below(false, TOP);
    expect(times(await off.play(I, I), TIP)).toBe(1);
    expect(await off.play(I)).not.toContain(TIP);
    expect(await below(false, TOP, { torches: 0 }).play(I)).not.toContain(TIP);
    expect(await below(true, TOP, { light: 50 }).play(I)).not.toContain(TIP);
  });

  it('takes at once when turned on below ground in the Pause menu', async () => {
    const { g, play } = below(false, TOP);
    g.options.input = 'controller';
    (g.options as TorchOptions).autoTorches = false;
    // Start; Gameplay, its fifth line; back out.
    const log = await play(Pad.Start, K.Down, K.Down, K.Down, Pad.A, K.Down, K.Down, K.Down, K.Down, Pad.A, Pad.B, Pad.B);
    expect((g.options as TorchOptions).autoTorches).toBe(true);
    expect(times(log, 'Ignite Torch!')).toBe(1);
  });
});
