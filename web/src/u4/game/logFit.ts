/**
 * logFit.ts
 *
 * A line for the log's fifteen columns (enhanced.ts LOG_RIGHT, the owner's ruling of 2026-11-22). The log wraps at
 * spaces (ui/text.ts print); a word longer than the log is wide has none, and was cut mid-word with its last letter or
 * mark alone on the next row. 1985's own such words (AVATAR.EXE's poisoned fountain, the ending's first word) are
 * fitted here: broken after the last hyphen that fits, or, where the word fits without its closing marks, said without
 * them. A word with neither is left as it is.
 */

import { LOG_RIGHT } from './enhanced.ts';

/** The log's width: its first column is the screen's 24th (0x18). */
const WIDTH = LOG_RIGHT - 0x18 + 1;

/** One word fitted to WIDTH: its pieces, a line each. */
function fitWord(word: string): string {
  if (word.length <= WIDTH) return word;
  const hyphen = word.lastIndexOf('-', WIDTH - 1);
  if (hyphen > 0) return `${word.slice(0, hyphen + 1)}\n${fitWord(word.slice(hyphen + 1))}`;
  const bare = word.replace(/[!?.]+$/, '');
  return bare.length > 0 && bare.length <= WIDTH ? bare : word;
}

/** `text` with every word longer than the log fitted to it (fitWord); its spaces and lines as they were. */
export function logFit(text: string): string {
  return text
    .split('\n')
    .map((line) => line.split(' ').map(fitWord).join(' '))
    .join('\n');
}
