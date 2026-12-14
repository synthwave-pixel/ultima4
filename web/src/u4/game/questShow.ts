/**
 * questShow.ts
 *
 * The quest's moments shown (the owner's, 2026-12-14; docs/u4-polish-gaps.md): a piece of the quest found - a rune, a
 * stone, the Bell, Book, Candle, Skull, Horn or Wheel, the mystic arms - sounded alike, so the sound comes to mean the
 * quest; in Enhanced a rune or a stone flashed in its virtue's colour, the Bell, the Book and the Candle in their
 * principles', the colours of the Codex's finale (codexStars.ts flashFor); and, with the Dialog setting's Play, the
 * find's words in the play area's box, read with A, as a shrine's vision is.
 */

import { playEffect } from '../audio/effects.ts';
import * as speech from '../../game/speech.ts';
import { flashFor } from './codexStars.ts';
import type { U4Game } from './game.ts';
import { colourFlash } from './sounding.ts';
import { boxed, paragraph } from './talk.ts';

/**
 * The colour each of the three flashes, found or used at the mouth: its principle's in the Codex's finale - the Bell
 * Courage's, the Book Truth's, the Candle Love's.
 */
export const PRINCIPLE_FLASH = { book: flashFor(8) as number, candle: flashFor(9) as number, bell: flashFor(10) as number } as const;
/** The Skull's flashes between its shakes, in Enhanced: purple. */
export const SKULL_FLASH = 0xa850ff;

/** What Search finds that is the quest's: everything but the reagents. */
const QUEST = /^(bell|book|candle|skull|horn|wheel|mysticArmour|mysticWeapons|rune\d|stone\d)$/;

/**
 * A line of the quest's: with the Dialog setting's Play, in the play area's box above the party, read with A (as a
 * shrine's vision is, shrine.ts); with Log, the log's, as 1985 printed it. `over` draws a picture the box stands over
 * (a rune found): drawn again where the box would draw the map, which stands still under it.
 */
export async function spoken(g: U4Game, view: { say(text: string): void }, text: string, over?: () => void): Promise<void> {
  if (!speech.speechOn(g)) return view.say(text);
  const words = async (): Promise<void> => {
    speech.speakFrom(g, { dx: 0, dy: 0 });
    try {
      speech.begin(g);
      await boxed(g, [paragraph(text)]);
      g.words.learn(g, text);
      await speech.end(g, true);
    } finally {
      speech.speakFrom(g, null);
    }
  };
  if (!over) return words();
  const still = (): void => {};
  return speech.speakingOver(g, { at: () => ({ dx: 0, dy: 0 }), redraw: over, animate: () => still }, words);
}

/** Whether Search's find `what` (search.ts Found) is a piece of the quest. */
export const questFind = (what: string): boolean => QUEST.test(what);

/** The flash for find `what` in Enhanced: a rune's or stone's virtue colour over the view, a principle's over all. */
function findFlash(what: string): [number | 'dark', boolean] | null {
  const n = /^(?:rune|stone)(\d)$/.exec(what);
  if (n) return [flashFor(Number(n[1])), false];
  if (what === 'bell' || what === 'book' || what === 'candle') return [PRINCIPLE_FLASH[what], true];
  return null;
}

/** Find `what` shown, if the quest's: its sound and (Enhanced) its flash. */
export function findShown(g: U4Game, what: string): void {
  if (!questFind(what)) return;
  void playEffect(g, 'questFind');
  const f = findFlash(what);
  if (f) colourFlash(g, f[0], f[1]);
}
