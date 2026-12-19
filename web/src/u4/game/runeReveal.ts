/**
 * runeReveal.ts
 *
 * The rune's reveal at an elevation, in Enhanced (docs/superpowers/specs/2026-12-18-u4-rune-reveal-design.md; the
 * owner's, 2026-12-18): the rune glowing in the view as the Codex's strokes glow, and under it, on the view's row 21,
 * the word the runes spell - each virtue's letter in its own place, a space between: those earned before grey, those
 * not yet earned blank, the new one white and strobing as the Codex's lit key does when passage is granted. At the
 * eighth the whole word is lit. The letters are the text layer's, so they read in the Font setting; the glow is the
 * screen's (ui/runeGlow.ts, fx.runeGlow). Retro shows 1985's rune alone, as ever.
 */

import { Win } from '../../game/frame.ts';
import { Colour } from '../../ui/colours.ts';
import { runeLetter } from '../data/codexText.ts';
import { KEY_FLASH_MS } from './codexStars.ts';
import type { U4Game } from './game.ts';

/** The word's row, and its first letter's column (15 cells - eight letters, seven spaces - in the view's 22). */
export const WORD_ROW = 21;
export const WORD_COLUMN = 4;

/** A letter's place: blank (not yet earned), earned before, new (this elevation), or whole (the word complete). */
export type SlotState = 'blank' | 'earned' | 'new' | 'whole';

export interface Slot {
  /** The virtue (0-7), whose rune's letter goes here. */
  v: number;
  /** The screen column of the letter. */
  column: number;
  state: SlotState;
}

/** The word's eight places when virtue `v` is elevated, `elevated` being each virtue's Eighth (v's counted). */
export function wordSlots(elevated: readonly boolean[], v: number): Slot[] {
  const has = (i: number): boolean => i === v || !!elevated[i];
  const whole = [0, 1, 2, 3, 4, 5, 6, 7].every(has);
  return [0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({
    v: i,
    column: WORD_COLUMN + i * 2,
    state: whole ? 'whole' : i === v ? 'new' : has(i) ? 'earned' : 'blank',
  }));
}

/** The letters to glow and strobe - the new one, or the whole word - as their cells in EGA pixels [x, y, w, h]. */
export function glowCells(slots: readonly Slot[]): [number, number, number, number][] {
  return slots.filter((s) => s.state === 'new' || s.state === 'whole').map((s) => [s.column * 8, WORD_ROW * 8, 8, 8]);
}

/** What the screen is told (fx.runeGlow): whether the rune itself glows, and the letters' cells that glow and strobe. */
export interface RuneGlowEvent {
  /** False over the VGA look's Upgrade scene - a whole picture, not a rune on black: the letters glow alone. */
  rune: boolean;
  letters: [number, number, number, number][];
}

/**
 * Enhanced's reveal of virtue `v`'s rune, its picture drawn: the word printed under it (the text layer's, in the Font
 * setting), the glow told the screen, and the strobe played through before the key is read (the owner's: the
 * animation plays, then any key). `scene`, the VGA look's Upgrade scene in the view. What it returns puts the word's
 * cells back and the glow away, once the key is had.
 */
export async function revealWord(g: U4Game, v: number, scene: boolean): Promise<() => void> {
  const t = g.text;
  const slots = wordSlots(
    EIGHT.map((i) => g.s.karma[i] === 0),
    v,
  );
  const last = WORD_COLUMN + 14;
  const putBack = t.keep(WORD_COLUMN, WORD_ROW, last, WORD_ROW);
  const was = t.current;
  t.select(Win.screen);
  const fg = t.win.fg;
  for (let column = WORD_COLUMN; column <= last; column++) {
    const slot = slots.find((s) => s.column === column);
    t.win.fg = slot?.state === 'earned' ? Colour.lightGray : Colour.brightWhite;
    t.moveTo(column, WORD_ROW);
    t.printChar(slot && slot.state !== 'blank' ? runeLetter(g.data.exe.codex, slot.v).charCodeAt(0) : 0x20);
  }
  t.win.fg = fg;
  t.select(was);
  g.p.fx.runeGlow?.({ rune: !scene, letters: glowCells(slots) });
  await g.p.sleep(KEY_FLASH_MS);
  return () => {
    g.p.fx.runeGlow?.(null);
    putBack();
  };
}

const EIGHT = [0, 1, 2, 3, 4, 5, 6, 7];
