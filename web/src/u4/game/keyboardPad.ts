/**
 * keyboardPad.ts
 *
 * The keyboard read as a controller at Ultima IV's own prompts (the owner's, 2026-11-20): in Controller input a
 * keyboard is a controller everywhere, as Ultima V reads it (game/input.ts asPad) - W A S D the d-pad, Z and Enter A,
 * X, Space and Escape B, Q / C X, E . V Y Y - and any other letter does nothing. Classic input keeps 1985's letters.
 * (Ultima IV's menus read keys through game/menu.ts, which reads them so already.)
 */

import { asPad } from '../../game/input.ts';
import type { U4Game } from './game.ts';

/**
 * A key typed or pressed, as a controller's in Controller input (asPad): a letter that is no button waited past, as if
 * never typed. In Classic input the key as typed. Start, Select, Escape and a lost focus are left as they are (asPad's),
 * for opensPause.
 */
export function padKey(g: U4Game, raw: number): number {
  return g.options.input === 'controller' ? asPad(g, raw) : raw;
}

/** The next key at a prompt (waitKey, `idle` meanwhile), read by padKey: never a letter that is no button. */
export async function promptKey(g: U4Game, idle: () => void): Promise<number> {
  for (;;) {
    const k = padKey(g, await g.p.waitKey(idle));
    if (k !== 0) return k;
  }
}
