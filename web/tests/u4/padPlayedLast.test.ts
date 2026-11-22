/**
 * Ultima V's ed5c8c7 (#40), reaching Ultima IV through the shared page (ui/pads.ts Played, ui/gamepad.ts): only the
 * pad played last is read. A Bluetooth pad dropped and listed again in a new place leaves its old place frozen as it
 * was, a way held; read with the others it held that way for good, the party walking on in Britannia after the player
 * let go. By the pad alone, through the page's own hooks at Ultima IV's prompt.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { K } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { useSaves } from '../../src/game/saveCodec.ts';
import { ultima4Saves } from '../../src/u4/game/saves.ts';
import { party } from './magicHelpers.ts';
import { PAD, pageHarness } from './pageHarness.ts';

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

/** A pad in the browser's list at `index`, the buttons `down` (PAD's) held. */
const pad = (index: number, down: () => number[]): Gamepad =>
  ({
    index,
    id: 'pad',
    connected: true,
    mapping: 'standard',
    axes: [0, 0, 0, 0],
    get buttons() {
      return Array.from({ length: 17 }, (_, i) => ({ pressed: down().includes(i) }));
    },
  }) as unknown as Gamepad;

describe('a pad left frozen in the list, Up held', () => {
  it("holds nothing once the player's own pad, listed again after it, is let go at Britannia's prompt", async () => {
    const { g } = party();
    g.inPlay = g.awaitingCommand = true;
    const run = await pageHarness(g);
    let mine: number[] = [];
    // The old place frozen with Up down, listed first; the player's pad listed again in a new place.
    vi.stubGlobal('navigator', { getGamepads: () => [pad(0, () => [PAD.Up]), pad(1, () => mine)] });
    mine = [PAD.Up];
    const walked = run.hold([], 0, 600).map((p) => p.code);
    expect(walked.length).toBeGreaterThan(1);
    expect(new Set(walked)).toEqual(new Set([K.Up]));
    mine = [];
    run.hold([], 616, 700); // let go: the slack of the last repeat
    expect(run.hold([], 716, 3000)).toEqual([]);
  });
});
