/**
 * pageHarness.ts
 *
 * The page's hooks run in Node (tests/pageHarness.ts, Ultima V's and the shared page's), with what Ultima IV's tests
 * press besides: Select and Start, and a button pressed and let go. Ultima IV's start-up sets nothing after the hooks
 * (u4/main.ts): the page asks U4Game's pairsWays, passRepeats and sailsInTwos itself (ultima5#47).
 */

import type { GameCore } from '../../src/game/gameCore.ts';
import { PAD as SHARED_PAD, pageHarness as sharedHarness, type PageRun as SharedRun } from '../pageHarness.ts';

export { anything, type Pushed } from '../pageHarness.ts';

/** The standard mapping's d-pad buttons, A and B, Select and Start (gamepad.ts BUTTONS, DPAD). */
export const PAD = { ...SHARED_PAD, Select: 8, Start: 9 } as const;

export interface PageRun extends SharedRun {
  /** Each button in turn pressed and let go (a tenth of a second each, then as long up); the keys pushed, as codes. */
  press(...buttons: number[]): number[];
}

/** The shared harness for `g` (`waiting`, whether the game waits for a key, true by default), and press. */
export async function pageHarness(g: GameCore, waiting: () => boolean = () => true): Promise<PageRun> {
  const run = await sharedHarness(g, waiting);
  let pressAt = 0;
  return {
    ...run,
    press(...buttons) {
      const out: number[] = [];
      for (const b of buttons) {
        out.push(...run.hold([b], pressAt, pressAt + 100).map((p) => p.code));
        run.hold([], pressAt + 116, pressAt + 216);
        pressAt += 232;
      }
      return out;
    },
  };
}
