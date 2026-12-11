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

/**
 * The mark on an answer the party knows (the owner's, 2026-12-11: the Codex's Word, the Abyss's altars): the ink of a
 * deed that raised the karma, in Story and Modern and the Standard look; undefined elsewhere.
 */
export function knownInk(g: U4Game): number | undefined {
  return inkFor(g, 1) ?? undefined;
}

/** The log (talk.ts LOG, play.ts MESSAGES). */
const LOG = 2;

/** The log's row count now (TextWindow.started): what is written after this is "since" it (tintSince). */
export const logMark = (g: U4Game): number => g.text.windows[LOG].started;

/**
 * The ink a karma's move tints the game's words in: up (`direction` > 0) blue, down red; null for no move. Story and
 * Modern alone, and in the Standard look alone (the PC look's EGA page draws the tint's own white), as Ultima V's.
 */
function inkFor(g: U4Game, direction: number): number | null {
  if (direction === 0 || g.options.rules === 'classic' || !enhanced(g)) return null;
  return direction > 0 ? Colour.virtueUp : Colour.virtueDown;
}

/** The log's words since row `since` (logMark) tinted for a karma's move (inkFor): recoloured where they stand. */
export function tintSince(g: U4Game, since: number, direction: number): void {
  const ink = inkFor(g, direction);
  if (ink !== null) g.text.recolourSince(LOG, since, Colour.brightWhite, ink);
}

/**
 * `write` run with what it writes in the window written in now tinted for a karma's move already made (inkFor): the
 * words written in the ink, in whichever window shows them - the log, or the Dialog setting's speech window, whose
 * words are drawn into its box page by page as they are written (so a recolouring after would miss a page shown). The
 * window's own ink back after, so what the game writes next (its "Journal updated") is its own.
 */
export async function inTint<T>(g: U4Game, direction: number, write: () => Promise<T>): Promise<T> {
  const ink = inkFor(g, direction);
  const w = g.text.win;
  if (ink === null || w.fg !== Colour.brightWhite) return write();
  w.fg = ink;
  try {
    return await write();
  } finally {
    w.fg = Colour.brightWhite;
  }
}

/**
 * The tint `inTint` has set on the window written in now, or null: for words held to be written later (a merchant's,
 * merchantSpeech.ts, written for the speech box only when the party is next asked), so they keep the ink they were
 * said in.
 */
export function heldInk(g: U4Game): number | null {
  const fg = g.text.win.fg;
  return fg === Colour.virtueUp || fg === Colour.virtueDown ? fg : null;
}

/**
 * `say` run with the log's ink the tint of a karma's move (inkFor): the words it says to the log written in it, rather
 * than recoloured after from a mark - a mark taken while the log folds a step said again ("West (x2)", ui/text.ts) is
 * the row that step is put back on, and would tint the act's words with the line's. The log's own ink back after.
 */
export function sayInTint(g: U4Game, direction: number, say: () => void): void {
  const ink = inkFor(g, direction);
  const w = g.text.windows[LOG];
  if (ink === null || w.fg !== Colour.brightWhite) return say();
  w.fg = ink;
  try {
    say();
  } finally {
    w.fg = Colour.brightWhite;
  }
}
