/**
 * padWiring.ts
 *
 * What Ultima IV's start-up sets after the page's hooks (u4/main.ts, after ui/pageHooks.ts installPageHooks), for
 * Ultima V's controller features (its #40): the d-pad's pairs on Britannia's map, B held passing again, a ship's two
 * ways held two at a time. The page asks Ultima V's prompt by name - lastCommandPrompt 'outdoors', a commandPrompt
 * out of a fight - which Ultima IV's play never names; so here the game's own rules (U4Game.pairsWays, passRepeats,
 * sailsInTwos) answer it.
 *
 * Once ultima5's game-prompt-seams (its pull request #47) is merged here, the page asks those getters itself and
 * reads W, A, S and D as ways: U4Game's three getters take `override`, and this file and main.ts's call go.
 */

import { InTwos } from '../../ui/inTwos.ts';
import type { U4Game } from '../game/game.ts';
import { padKey } from '../game/keyboardPad.ts';

/** What of the screen is set here: its two-at-a-time, by its holds' pace. */
export interface PadScreen {
  inTwos: InTwos | null;
  readonly holds: { readonly pace: number };
}

/**
 * Two ways held aboard ship go two at a time (ui/inTwos.ts), each key read as the way it stands for first - W, A, S
 * and D in Controller input (keyboardPad.ts padKey), the arrows always - so those held go two at a time as the arrows
 * do; read as ways only after the rule, two held only turned the ship. A key goes on as it came unless the rule puts
 * another way in its place (then as that way), a letter typed a letter still.
 */
class WaysFirst extends InTwos {
  constructor(
    on: () => boolean,
    pace: () => number,
    private readonly wayOf: (k: number) => number,
  ) {
    super(on, pace);
  }

  override take(k: number, held: boolean, now: number): number {
    const way = this.wayOf(k);
    const out = super.take(way, held, now);
    return out === way ? k : out;
  }
}

/** Where a prompt waits, by Ultima V's names for its own: below ground, a castle or town, Britannia. */
const promptOf = (g: U4Game): 'dungeon' | 'town' | 'outdoors' => (g.inDungeon ? 'dungeon' : g.inTown ? 'town' : 'outdoors');

/** The page's questions of `g` answered by Ultima IV's rules, and `screen`'s two-at-a-time set by them. */
export function wirePad(g: U4Game, screen: PadScreen): void {
  // The page's d-pad pairs where the world map's prompt was last asked, B held where a prompt out of a fight waits:
  // each named as the game's rule says. Ultima IV's play writes neither (a write would change nothing).
  Object.defineProperties(g, {
    lastCommandPrompt: { get: () => (g.pairsWays ? 'outdoors' : ''), set: () => undefined, configurable: true },
    commandPrompt: { get: () => (g.passRepeats ? promptOf(g) : ''), set: () => undefined, configurable: true },
  });
  screen.inTwos = new WaysFirst(
    () => g.sailsInTwos,
    () => screen.holds.pace,
    (k) => padKey(g, k),
  );
}
