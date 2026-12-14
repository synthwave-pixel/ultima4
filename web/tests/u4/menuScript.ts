/**
 * A test's keys by menu line (Ultima IV's pad tests): each step a key as it is, or a line of the menu up chosen by its
 * label - the bar moved there from where it stands, counting only the lines it lands on (helpers.ts steps counts the
 * greyed ones too). Each menu seen is kept as first shown.
 */

import { K, Pad } from '../../src/game/io.ts';
import { waitsToGoOn } from '../../src/u4/game/codex.ts';
import type { U4Game } from '../../src/u4/game/game.ts';
import type { FakePlatform } from '../helpers.ts';

export interface Shown {
  title: string;
  labels: string[];
  enabled: boolean[];
  at: number;
}

/**
 * Keys for the platform: each a key as it is, or a line of the menu up chosen by its label - the bar moved down a line
 * at a time till it stands there (whatever lines it lands on: a grey one it rests on too; in two columns across to its
 * column, then down a row at a time), then A. Each menu seen is kept as first shown.
 */
export function script(g: U4Game, p: FakePlatform, keys: (string | number)[]): Shown[] {
  const seen: Shown[] = [];
  let i = 0;
  /** The line being walked to, in the menu of that title; null when none. */
  let walking: { title: string; to: number; downs: number } | null = null;
  p.next = () => {
    // The Codex's chamber waiting to go on (codex.ts goOn): A, the script's keys kept for what is asked.
    if (waitsToGoOn(g)) return Pad.A;
    const m = g.menuShown;
    if (m && (seen.at(-1)?.title !== m.title || seen.at(-1)?.labels.join() !== m.labels.join()))
      seen.push({ title: m.title, labels: [...m.labels], enabled: [...m.enabled], at: m.at });
    if (walking && m?.title === walking.title) {
      if (m.at === walking.to) {
        walking = null;
        return Pad.A;
      }
      if (++walking.downs > m.labels.length) throw new Error(`the bar never reaches line ${walking.to} of ${m.title}`);
      return step(m, walking.to);
    }
    walking = null;
    const k = keys[i++];
    if (typeof k !== 'string') return k;
    if (!m) throw new Error(`no menu for ${k}`);
    const to = m.labels.findIndex((l) => l === k || l.replace(/ {2,}/g, ' ') === k); // (a price column's spaces one: shops.ts priced)
    if (to < 0) throw new Error(`no line ${k} in ${JSON.stringify(m.labels)}`);
    if (to < m.at && !m.columns) throw new Error(`${k} above the bar`);
    if (to === m.at) return Pad.A;
    walking = { title: m.title, to, downs: 1 };
    return step(m, to);
  };
  return seen;
}

/** The letter picker's keys by pad (menu.ts letterPicker: four rows of letters, then Space, Del, Done, Cancel), Done last. */
export function pickerKeys(word: string): number[] {
  const rows = ['ABCDEFGHIJK', 'LMNOPQRSTUV', 'WXYZ0123456', '789.,!?-\'"*', '0123'];
  const out: number[] = [];
  let [r, c] = [0, 0];
  const go = (row: number, col: number): void => {
    while (r !== row) {
      out.push(K.Down);
      r = (r + 1) % rows.length;
      c = Math.min(c, rows[r].length - 1);
    }
    while (c !== col) {
      out.push(K.Right);
      c = (c + 1) % rows[r].length;
    }
    out.push(Pad.A);
  };
  for (const ch of word) {
    const row = rows.findIndex((x, i) => i < 4 && x.includes(ch));
    go(row, rows[row].indexOf(ch));
  }
  go(4, 2); // Done
  return out;
}

/** The key that takes the bar toward line `to`: down a line - or, in two columns, across to its column, then down a row. */
const step = (m: { at: number; columns?: number }, to: number): number => (m.columns === 2 && (m.at ^ to) & 1 ? K.Right : K.Down);
