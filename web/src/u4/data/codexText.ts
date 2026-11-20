/**
 * codexText.ts
 *
 * The Codex's words (U4_END.C, C_31F4), read from the player's own AVATAR.EXE as DOS has it unpacked (exepack.ts), at
 * the one data segment of plan 5c (itemText.ts DS): the Word of Passage the voice asks for (D_1233), the three
 * principles its last questions are answered by (D_161A's pointers: truth, love, courage) and the one thing that
 * encompasses them (D_147B, "infinity"). The journal (plan 6b) shows the Word a syllable at a time as each is heard,
 * and each virtue's rune by its letter of INFINITY (C_E6DF's RUNE_n, D_8362: I N F I N I T Y in the virtues' order);
 * the Codex itself is plan 9d's (codex.ts), the rest of the endgame's words endText.ts's.
 */

import { DS } from './itemText.ts';

export interface CodexText {
  /** D_1233: the Word of Passage. */
  passage: string;
  /** D_161A: the principles, Truth, Love and Courage, as the voice's last questions want them. */
  principles: string[];
  /** D_147B: what encompasses all three. */
  infinity: string;
}

/** The NUL-ended string at image offset `at`. */
function text(image: Uint8Array, at: number): string {
  let end = at;
  while (image[end] !== 0) end++;
  return String.fromCharCode(...image.subarray(at, end));
}

const word = (image: Uint8Array, d: number): number => image[DS + d] | (image[DS + d + 1] << 8);

export function readCodex(image: Uint8Array): CodexText {
  return {
    passage: text(image, DS + 0x1233),
    principles: [0, 1, 2].map((i) => text(image, DS + word(image, 0x161a + 2 * i))),
    infinity: text(image, DS + 0x147b),
  };
}

/**
 * The Word of Passage's three syllables, under the principles in their order: its thirds (a fact of the files - the
 * three lords who keep them, of the Lycaeum, Empath Abbey and Serpent's Hold, each say one: codexText.test).
 */
export function syllables(passage: string): string[] {
  const n = passage.length / 3;
  return [0, 1, 2].map((i) => passage.slice(i * n, (i + 1) * n));
}

/** The letter of virtue `v`'s rune (0-7, Honesty's first): INFINITY's, in the virtues' order (C_E6DF's RUNE_n). */
export const runeLetter = (c: CodexText, v: number): string => c.infinity.charAt(v).toUpperCase();
