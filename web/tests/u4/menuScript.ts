/**
 * A test's keys by menu line (Ultima IV's pad tests): each step a key as it is, or a line of the menu up chosen by its
 * label - the bar moved there from where it stands, counting only the lines it lands on (helpers.ts steps counts the
 * greyed ones too). Each menu seen is kept as first shown.
 */

import { K, Pad } from '../../src/game/io.ts';
import type { U4Game } from '../../src/u4/game/game.ts';
import type { FakePlatform } from '../helpers.ts';

export interface Shown {
  title: string;
  labels: string[];
  enabled: boolean[];
  at: number;
}

/**
 * Keys for the platform: each a key as it is, or a line of the menu up chosen by its label (the bar moved there from
 * where it stands, counting only the lines it lands on). Each menu seen is kept as first shown.
 */
export function script(g: U4Game, p: FakePlatform, keys: (string | number)[]): Shown[] {
  const seen: Shown[] = [];
  const queue: number[] = [];
  let i = 0;
  p.next = () => {
    const m = g.menuShown;
    if (m && (seen.at(-1)?.title !== m.title || seen.at(-1)?.labels.join() !== m.labels.join()))
      seen.push({ title: m.title, labels: [...m.labels], enabled: [...m.enabled], at: m.at });
    if (queue.length) return queue.shift();
    const k = keys[i++];
    if (typeof k !== 'string') return k;
    if (!m) throw new Error(`no menu for ${k}`);
    const to = m.labels.indexOf(k);
    if (to < 0) throw new Error(`no line ${k} in ${JSON.stringify(m.labels)}`);
    const landing = m.labels.map((_, j) => j).filter((j) => m.enabled[j] !== false);
    const downs = landing.indexOf(to) - landing.indexOf(m.at);
    if (downs < 0) throw new Error(`${k} above the bar`);
    queue.push(...Array<number>(downs).fill(K.Down), Pad.A);
    return queue.shift();
  };
  return seen;
}
