/**
 * karma/tint.ts
 *
 * Story's and Modern's tint (the spec's "What the player sees"): the game's own words for a reply or an act that moved
 * karma, tinted in the log a white just blue for a rise and just red for a fall - the whole of the feedback, no line
 * added. Ultima V's port's own (game/modernKarma.ts lineMark, tint), on Ultima IV's log window: a call site takes the
 * mark before the act's words and tints from it after.
 */

import { Colour } from '../../../ui/colours.ts';
import { enhanced } from '../enhanced.ts';
import type { U4Game } from '../game.ts';

/** The log (talk.ts LOG, play.ts MESSAGES). */
const LOG = 2;

/** The log's row count now (TextWindow.started): what is written after this is "since" it (tintSince). */
export const logMark = (g: U4Game): number => g.text.windows[LOG].started;

/**
 * The log's words since row `since` (logMark) tinted for a karma's move: up (`direction` > 0) blue, down red; nothing
 * for no move. Story and Modern alone, and in the Standard look alone (the PC look's EGA page draws the tint's own
 * white), as Ultima V's.
 */
export function tintSince(g: U4Game, since: number, direction: number): void {
  if (direction === 0 || g.options.rules === 'classic' || !enhanced(g)) return;
  g.text.recolourSince(LOG, since, Colour.brightWhite, direction > 0 ? Colour.virtueUp : Colour.virtueDown);
}
