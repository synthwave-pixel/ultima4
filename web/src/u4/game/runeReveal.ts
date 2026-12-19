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
import { enhanced } from './enhanced.ts';
import { isEighth } from './karma/eighths.ts';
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

/** The Remastered look's fades (ms): the rune in from black, held alone, then the letters in (the owner's, 2026-12-18). */
export const REVEAL_FADES = { runeMs: 1000, holdMs: 3000, lettersMs: 1000 } as const;
/** The view's fade to black, and back to the shrine (ms). */
export const VEIL_MS = 1000;

/** What the screen is told (fx.runeGlow): whether the rune itself glows, and the letters' cells that glow and strobe. */
export interface RuneGlowEvent {
  /** False over the VGA look's Upgrade scene - a whole picture, not a rune on black: the letters glow alone. */
  rune: boolean;
  letters: [number, number, number, number][];
  /** The Remastered look's: the view comes up from black, the rune first and the letters after, then the strobe. */
  reveal?: typeof REVEAL_FADES;
}

/** The shrine's part in the reveal: the rune drawn, the key read, the shrine drawn again; and whether the view is a scene. */
export interface RevealSteps {
  draw(): void;
  key(): Promise<void>;
  redraw(): void;
  /** The VGA look's Upgrade scene in the view, not a rune on black. */
  scene: boolean;
}

/**
 * Virtue `v`'s rune shown at its elevation, till the key. Retro: 1985's picture alone. Enhanced: the word under it (the
 * text layer's, in the Font setting), the glow told the screen, and the strobe played through before the key is read
 * (the owner's: the animation plays, then any key); the word's cells put back after. The Remastered look's fades
 * besides: the shrine to black, the rune and then the letters up from it, and after the key to black and the shrine
 * (drawn again under it) back.
 */
export async function revealRune(g: U4Game, v: number, steps: RevealSteps): Promise<void> {
  if (!enhanced(g)) {
    steps.draw();
    return steps.key();
  }
  const fades = g.options.tiles === 'modern-pc';
  const fx = g.p.fx;
  if (fades) {
    fx.viewVeil?.(1, VEIL_MS);
    await g.p.sleep(VEIL_MS);
  }
  steps.draw();
  const slots = wordSlots(
    EIGHT.map((i) => isEighth(g, i)),
    v,
  );
  const putBack = printWord(g, slots);
  fx.runeGlow?.({ rune: !steps.scene, letters: glowCells(slots), ...(fades ? { reveal: REVEAL_FADES } : {}) });
  const { runeMs, holdMs, lettersMs } = REVEAL_FADES;
  await g.p.sleep((fades ? runeMs + holdMs + lettersMs : 0) + KEY_FLASH_MS);
  await steps.key();
  if (fades) {
    fx.viewVeil?.(1, VEIL_MS);
    await g.p.sleep(VEIL_MS);
  }
  fx.runeGlow?.(null);
  putBack();
  if (fades) {
    steps.redraw();
    fx.viewVeil?.(0, VEIL_MS);
    await g.p.sleep(VEIL_MS);
  }
}

/** The word printed on its row, each letter in its colour; what is returned puts the cells back as they were. */
function printWord(g: U4Game, slots: readonly Slot[]): () => void {
  const t = g.text;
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
  return putBack;
}

const EIGHT = [0, 1, 2, 3, 4, 5, 6, 7];
