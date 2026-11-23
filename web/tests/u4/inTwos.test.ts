import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { K } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { useSaves } from '../../src/game/saveCodec.ts';
import { worldTile } from '../../src/u4/data/maps.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { ultima4Saves } from '../../src/u4/game/saves.ts';
import { FakePlatform } from '../helpers.ts';
import { MockRandom } from '../mockRandom.ts';
import { u4Files } from './helpers.ts';
import { pageHarness } from './pageHarness.ts';

const data = loadU4Data(u4Files());
const PACE = 150;
const SHIP_N = 0x11;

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
afterEach(() => {
  useStore();
  vi.unstubAllGlobals();
});

/** A square of deep water with deep water nine squares round it each way: open sea. */
function openSea(): [number, number] {
  for (let y = 16; y < 240; y++)
    for (let x = 16; x < 240; x++) {
      let open = true;
      for (let dy = -9; dy <= 9 && open; dy++)
        for (let dx = -9; dx <= 9 && open; dx++) open = worldTile(data.world, x + dx, y + dy) === 0x00;
      if (open) return [x, y];
    }
  throw new Error('no open sea');
}

/**
 * Ultima V's issue #40, in Ultima IV: a ship's turn spends the move (move.ts, "Turn East!"), so two ways held in turn -
 * two arrow keys, each repeating at Max input's pace (holds.ts) - only turned it, and it never sailed. 1985's keyboard repeated only the last key held. Ultima V's rule (ui/inTwos.ts): on a ship a held way goes
 * two at a time - turn, then sail.
 */
describe('two ways held aboard ship, in Ultima IV', () => {
  /** A ship facing north on open sea, `up` and `right` pressed and then held, `n` repeats; the log said. */
  async function sail(n: number, [up, right]: [number, number] = [K.Up, K.Right]): Promise<string> {
    const p = new FakePlatform();
    const g = new U4Game(data, p);
    g.options.input = 'controller';
    g.options.tileSet = 'original'; // 1985's words, each sail named (Enhanced says its way alone: logFold.test.ts)
    g.rng = new MockRandom(1);
    const [x, y] = openSea();
    Object.assign(g.s, { x, y, size: 1, transport: SHIP_N, location: 0 });
    g.monsters.tile.fill(0);
    g.monsters.baseTile.fill(0);
    // The keys as the screen gives them (ui/screen.ts push), through the two-at-a-time the page's hooks set.
    const { screen } = await pageHarness(g);
    screen.holds.pace = PACE;
    const twos = screen.inTwos!;
    const keys: [number, boolean][] = [
      [up, false],
      [right, false],
      ...Array.from({ length: n }, (_, i) => [i % 2 ? right : up, true] as [number, boolean]),
    ];
    let at = 0;
    p.next = () => {
      const k = keys.shift();
      return k && twos.take(k[0], k[1], (at += PACE));
    };
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    return p.log;
  }

  it('turns, then sails: up and right held on a ship', async () => {
    const log = await sail(8);
    // Up sails north; Right turns east; then, held, two at a time: sail east, turn north, sail north, ...
    expect(log.match(/(Sail|Turn) (North|East)!/g)).toEqual([
      'Sail North!',
      'Turn East!',
      ...['Sail East!', 'Turn North!', 'Sail North!', 'Turn East!'],
      ...['Sail East!', 'Turn North!', 'Sail North!', 'Turn East!'],
    ]);
  });

  it('turns, then sails: W and D held, the keyboard read as a controller', async () => {
    expect((await sail(8, [0x77, 0x64])).match(/(Sail|Turn) (North|East)!/g)).toEqual((await sail(8)).match(/(Sail|Turn) (North|East)!/g));
    expect((await sail(8, [0x77, 0x64])).match(/(Sail|Turn) (North|East)!/g)).toHaveLength(10);
  });

  it('is a ship in Britannia at its prompt: not on foot, not in a fight', async () => {
    const p = new FakePlatform();
    const g = new U4Game(data, p);
    Object.assign(g.s, { transport: SHIP_N, location: 0 });
    g.inPlay = g.awaitingCommand = true;
    expect(g.aboardShip).toBe(true);
    expect(g.sailsInTwos).toBe(true);
    g.awaitingCommand = false; // a command's own question, a menu
    expect(g.sailsInTwos).toBe(false);
    g.awaitingCommand = true;
    g.inPlay = false; // the title up
    expect(g.sailsInTwos).toBe(false);
    g.inPlay = true;
    for (const t of [0x10, 0x12, 0x13]) {
      g.s.transport = t;
      expect(g.aboardShip, t.toString(16)).toBe(true);
    }
    for (const t of [0x14, 0x15, 0x18, 0x1f]) {
      g.s.transport = t; // a horse, the balloon, on foot
      expect(g.aboardShip, t.toString(16)).toBe(false);
    }
    g.s.transport = SHIP_N;
    g.battle = {} as NonNullable<U4Game['battle']>; // a fight at sea: its keys the members' steps
    expect(g.aboardShip).toBe(false);
    g.battle = null;
    g.s.location = 5; // a town
    expect(g.aboardShip).toBe(false);
  });
});
