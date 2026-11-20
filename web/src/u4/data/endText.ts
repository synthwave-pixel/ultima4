/**
 * endText.ts
 *
 * The endgame's words and tables, read from the player's own AVATAR.EXE as DOS has it unpacked (exepack.ts), at the
 * one data segment of plan 5c (itemText.ts DS): the Abyss's altars (C_0311 at location 0x18, U4_USE.C: the voice's
 * question D_01D6 and its principles D_0284, the stone asked for D_0221, D_024A, the altar changed D_025C); the Codex
 * (C_31F4, C_310F, U4_END.C: its lines, the eleven questions D_0BDA, the pictures drawn after each D_1620 and
 * D_161A's names); the ending (C_3025: its pages and the CONGRATULATIONS around the moves); and where a failure in the
 * Codex sends the party (C_2F9D's D_0BF0, D_0BFE). The Word, the principles and INFINITY are codexText.ts's.
 *
 * A line's leading and trailing newlines go; the newlines within it are kept, as the scroll breaks them. One fix
 * (docs/u4-endgame-audit.md B2, both versions' slip): Humility's return square is the new game's (0xBA, 0xAB), grass,
 * not 1985's (0xBA, 0xAC), the sea off Magincia.
 */

import { DS } from './itemText.ts';

/** C_31F4's, C_310F's and C_2F9D's lines, by what they say. */
export type CodexLine =
  | 'darkness'
  | 'noKey'
  | 'useKey'
  | 'voice'
  | 'word'
  | 'notPure'
  | 'notGranted'
  | 'notEight'
  | 'notReady'
  | 'granted'
  | 'asks'
  | 'notComplete'
  | 'versed'
  | 'rumbles'
  | 'din'
  | 'whole'
  | 'wholeAgain'
  | 'notUniverse';

export interface EndText {
  /** C_0311 in the Abyss. */
  altar: {
    /** D_01D6: the voice's question on levels 1-7, its principle to follow (its trailing space kept). */
    approach: string;
    /** D_0284: each level's principle; the eighth level's its whole question (D_016E), D_01D6 not before it. */
    of: string[];
    /** D_0221's first line: the right virtue answered. */
    useStone: string;
    /** D_0221's last: the stone asked for. */
    colour: string;
    /** D_024A: a colour not held. */
    none: string;
    /** D_025C: the altar a ladder down. */
    changes: string;
  };
  codex: Record<CodexLine, string>;
  /** D_0BDA: the eleven questions - the eight virtues', then Truth's, Love's and Courage's. */
  questions: string[];
  /** The pictures' names, no extension: D_1620's eight and D_161A's three, then the key's and the stone circle's. */
  pictures: string[];
  /** Gra_17's picture, the infinity symbol C_3025 shows first (D_08C3), no extension. */
  symbol: string;
  /** C_3025's pages: the voice's six, the vertigo, the stone circle's three. */
  ending: string[];
  /** D_102D and D_1087: the last page, before and after the moves. */
  congratulations: [string, string];
  /** D_0BF0, D_0BFE: where C_2F9D sends the party, by what failed (0-7 a virtue, 8-10 a principle, 11 the last, 12 the rest). */
  returns: [number, number][];
}

const CODEX: Record<CodexLine, number> = {
  darkness: 0x116b,
  noKey: 0x11ce,
  useKey: 0x11fb,
  voice: 0x121e,
  word: 0x123d,
  notPure: 0x10c6,
  notGranted: 0xc0b,
  notEight: 0x125c,
  notReady: 0x1298,
  granted: 0x12ae,
  asks: 0x12c4,
  notComplete: 0x12d8,
  versed: 0x1303,
  rumbles: 0x1338,
  din: 0x1360,
  whole: 0x13f9,
  wholeAgain: 0x14ae,
  notUniverse: 0x15e4,
};
/** C_3025's pages, in the order said. */
const ENDING = [0xc25, 0xc76, 0xcbd, 0xd15, 0xd69, 0xdb9, 0xe32, 0xec8, 0xf24, 0xfa7];
/** D_0BFE's Humility row (B2): the new game's start, not the sea. */
const HUMILITY = 7;
const HUMILITY_Y = 0xab;

/** The NUL-ended string at D_`d`, as it is. */
function raw(image: Uint8Array, d: number): string {
  let end = DS + d;
  while (image[end] !== 0) end++;
  return String.fromCharCode(...image.subarray(DS + d, end));
}

/** The line at D_`d`: its leading and trailing newlines gone. */
const line = (image: Uint8Array, d: number): string => raw(image, d).replace(/^\n+|\n+$/g, '');

const word = (image: Uint8Array, d: number): number => image[DS + d] | (image[DS + d + 1] << 8);
const pointed = (image: Uint8Array, table: number, n: number): string[] =>
  Array.from({ length: n }, (_, i) => line(image, word(image, table + 2 * i)));

export function readEndText(image: Uint8Array): EndText {
  const stone = line(image, 0x221).split(/\n+/);
  const returns = Array.from({ length: 13 }, (_, i): [number, number] => [image[DS + 0xbf0 + i], image[DS + 0xbfe + i]]);
  returns[HUMILITY][1] = HUMILITY_Y;
  return {
    altar: {
      approach: raw(image, 0x1d6).replace(/^\n+/, ''),
      of: pointed(image, 0x284, 8),
      useStone: stone[0],
      colour: stone[stone.length - 1],
      none: line(image, 0x24a),
      changes: line(image, 0x25c),
    },
    codex: Object.fromEntries(Object.entries<number>(CODEX).map(([k, d]) => [k, line(image, d)])) as Record<CodexLine, string>,
    questions: pointed(image, 0xbda, 11),
    pictures: [...pointed(image, 0x1620, 8), ...pointed(image, 0x161a, 3), line(image, 0x11c5), line(image, 0xebb)].map((n) =>
      n.replace(/\.(ega|pic)$/, ''),
    ),
    symbol: line(image, 0x8c3).replace(/\.ega$/, ''),
    ending: ENDING.map((d) => line(image, d)),
    congratulations: [line(image, 0x102d), line(image, 0x1087)],
    returns,
  };
}
