import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useStore } from '../../src/game/keyStore.ts';
import { Pad } from '../../src/game/io.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { enter } from '../../src/u4/game/town.ts';
import { memoryStore, party } from './magicHelpers.ts';
import { steps } from './helpers.ts';

beforeEach(memoryStore);
afterEach(() => useStore());

/** A's labels where the party stands, by `input`. */
async function labels(input: 'controller' | 'letters', setUp: (g: ReturnType<typeof party>['g']) => void): Promise<string[]> {
  const { g, p } = party(1);
  g.options.input = input;
  setUp(g);
  p.keys.push(Pad.A);
  await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
  return g.menuShown?.labels ?? [];
}

/** In Britain, a locked door east of the party, a key held. */
function besideLockedDoor(g: ReturnType<typeof party>['g']): void {
  [g.s.x, g.s.y] = g.data.exe.places[5];
  enter(g, () => {});
  [g.s.x, g.s.y] = [10, 10];
  g.town!.map[10 * 32 + 10] = 0x3e;
  g.town!.map[10 * 32 + 11] = 0x3a;
  g.s.keys = 2;
}

describe('the plain names a controller is given (Ultima V’s offers.ts plainName)', () => {
  it('names Jimmy Pick lock and X-it Disembark by controller, 1985’s names with letters', async () => {
    for (const input of ['controller', 'letters'] as const) {
      const plain = input === 'controller';
      expect(await labels(input, besideLockedDoor)).toContain(plain ? 'Pick lock (east)' : 'Jimmy (east)');
      // Aboard ship, and on a balloon landed.
      expect(await labels(input, (g) => void (g.s.transport = 0x10))).toContain(plain ? 'Disembark' : 'X-it');
      expect(await labels(input, (g) => void Object.assign(g.s, { transport: 0x18, flying: 0 }))).toContain(plain ? 'Disembark' : 'X-it');
    }
  });

  it('picks the lock by pad: the door unlocked, a key spent', async () => {
    const { g, p } = party(1);
    besideLockedDoor(g);
    steps(g, p, [Pad.A, 'Pick lock (east)']);
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect([g.town!.map[10 * 32 + 11], g.s.keys]).toEqual([0x3b, 1]);
  });
});
