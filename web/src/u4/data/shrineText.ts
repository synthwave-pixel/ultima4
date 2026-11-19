/**
 * shrineText.ts
 *
 * The shrines' words (U4_SHRIN.C) and karma_dec's lost Eighth (U4_UTIL.C), read from the player's own AVATAR.EXE as DOS has it unpacked (exepack.ts), at the
 * one data segment of plan 5c (itemText.ts DS): every line C_E72C says, the eight mantras (D_8322), the three visions
 * of each virtue (D_8332, by the cycles meditated) and the pictures of the runes C_E6DF shows an Avatar elevated
 * (D_8362's names, RUNE_n with the look's ".ega"). The pointer tables are followed as the game follows them. The
 * PC's cursor bytes round a question (\x12, \b) are left out; newlines are kept where they part a line from the next.
 */

import { DS } from './itemText.ts';

type ShrineLine =
  | 'noRune'
  | 'enter'
  | 'howMany'
  | 'cycles'
  | 'unable'
  | 'weary'
  | 'begin'
  | 'mantra'
  | 'wrongMantra'
  | 'pure'
  | 'partial'
  | 'vision'
  | 'shrineOf'
  | 'lostEighth';

export interface ShrineText {
  lines: Record<ShrineLine, string>;
  /** D_8322: the mantras, in the virtues' order (Honesty's first). */
  mantras: string[];
  /** D_8332: each virtue's three visions, by the cycles meditated (1, 2, 3). */
  visions: string[][];
  /** D_8362: the picture of each virtue's rune (its letter of INFINITY), its file's name without the look's ending. */
  runes: string[];
}

/** U4_SHRIN.C's lines (and CMD_Enter's "the Shrine of", D_179D) by their D_ addresses. */
const LINES: Record<ShrineLine, number> = {
  noRune: 0x8372,
  enter: 0x83c5,
  howMany: 0x8425,
  cycles: 0x8434,
  unable: 0x8445,
  weary: 0x847e,
  begin: 0x84b2,
  mantra: 0x84c4,
  wrongMantra: 0x84ce,
  pure: 0x850a,
  partial: 0x853e,
  vision: 0x8577,
  shrineOf: 0x179d,
  /** karma_dec's (U4_UTIL.C:77; the decompile names no D_ for it): "\n Thou hast lost\n  an Eighth!\n". */
  lostEighth: 0x4d0,
};

/** The string at image offset `at`: its control bytes (but newlines) gone, its first newlines and its last newlines and spaces too. */
function text(image: Uint8Array, at: number): string {
  let end = at;
  while (image[end] !== 0) end++;
  return [...image.subarray(at, end)]
    .filter((c) => c === 0x0a || c >= 0x20)
    .map((c) => String.fromCharCode(c))
    .join('')
    .replace(/^\n+|[\n ]+$/g, '');
}

const word = (image: Uint8Array, d: number): number => image[DS + d] | (image[DS + d + 1] << 8);
/** The string a pointer at D_`d` names. */
const pointed = (image: Uint8Array, d: number): string => text(image, DS + word(image, d));

export function readShrine(image: Uint8Array): ShrineText {
  const lines = Object.fromEntries(Object.entries<number>(LINES).map(([k, d]) => [k, text(image, DS + d)])) as Record<ShrineLine, string>;
  // The PC's breaks for its status area (txt 31,10): one line in the log.
  lines.lostEighth = lines.lostEighth.replace(/\s+/g, ' ').trim();
  return {
    lines,
    mantras: Array.from({ length: 8 }, (_, v) => pointed(image, 0x8322 + 2 * v)),
    visions: Array.from({ length: 8 }, (_, v) => Array.from({ length: 3 }, (_, c) => pointed(image, 0x8332 + 2 * (v * 3 + c)))),
    runes: Array.from({ length: 8 }, (_, v) => pointed(image, 0x8362 + 2 * v)),
  };
}
