/**
 * autoTorches.ts
 *
 * Auto torches (the owner's, 2027-01-01; Gameplay, off by default, every mode): in the dark below ground with a torch to
 * burn, one is lit at the next prompt - on the way in, as a light runs out, and after the winds - by 1985's Ignite, its
 * words and its sound, and no turn spent. A Light spell's light is light: no torch is used while it lasts. Never on the
 * winds' own square: a turn spent there puts the light straight out again, and Wrong's fifth level, all winds but its
 * ladders, would take a torch a step. Out of torches is said once, till there are some again.
 */

import type { Setting } from '../../game/menu.ts';
import type { Options } from '../../game/settings.ts';
import { here, ignite } from './dungeon.ts';
import type { U4Game } from './game.ts';

export type TorchOptions = Options & { autoTorches?: boolean };

/** The winds' cell (dungeon.ts cellEffect). */
const WINDS = 0x80;
/** The words given once, by name (Game.tipsShown, kept with the save): the tip, and being out of torches. */
const TIP = 'autoTorches';
const NONE = 'noTorches';

/** Whether torches are lit for the player: read afresh each time, so a change takes at once. */
export const autoTorches = (g: U4Game): boolean => (g.options as TorchOptions).autoTorches === true;

/** The Gameplay line (settingsLists.ts u4GameplayLines). */
export function autoTorchesLine(g: U4Game): Setting {
  const on = autoTorches(g);
  return {
    label: `Auto torches: ${on ? 'On' : 'Off'}`,
    note: 'A torch lit for you whenever a dungeon is dark.',
    act: () => void ((g.options as TorchOptions).autoTorches = !on),
  };
}

/** Before a prompt below ground: a torch lit where the party is in the dark and may keep it. Whether anything was said. */
export function keepLit(g: U4Game, say: (text: string) => void): boolean {
  const s = g.s;
  if (s.torches > 0) g.tipsShown.delete(NONE);
  if (!autoTorches(g) || !g.inDungeon || s.flying !== 0 || here(g) === WINDS) return false;
  if (s.torches > 0) {
    ignite(g, say);
    return true;
  }
  if (g.tipsShown.has(NONE)) return false;
  g.tipsShown.add(NONE);
  say('Out of torches!');
  return true;
}

/** Ignite, the player's own: the first torch so lit with Auto torches off points to it, once a game. */
export function igniteByHand(g: U4Game, say: (text: string) => void): void {
  const lit = g.inDungeon && g.s.torches > 0;
  ignite(g, say);
  if (!lit || autoTorches(g) || g.tipsShown.has(TIP)) return;
  g.tipsShown.add(TIP);
  say('Tip: Turn on Auto torches in Gameplay.');
}
