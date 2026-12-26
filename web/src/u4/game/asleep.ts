/**
 * asleep.ts
 *
 * Members put to sleep, and said (the owner's, 2026-12-26): a party that walked through a sleep field turned lavender in
 * the panel with not a word, which looked like a bug. A sleep field's in Britannia, the towns (ground.ts), a dungeon
 * (dungeon.ts) and a fight (combat.ts), and a reaper's or balron's sleep (foes.ts); a foe's shot and a chest's trap
 * said so already. In Enhanced, under any rules; Retro's log is 1985's, which said nothing, its panel's S to show it.
 *
 * And where they lie (the owner's, 2026-12-26): in a town's line in Remastered a member put to sleep lies in their place
 * in it, asleep, till the party's next step, and only then is left out (viewArt.ts lineOf); they were gone at once.
 */

import type { Party } from '../state/party.ts';
import { enhanced } from './enhanced.ts';
import type { U4Game } from './game.ts';

/** Who was put to sleep in a town since the party's last step: the square (`at`) it stands on, and what each was before. */
interface Lying {
  at: string;
  was: Map<number, string>;
}
const lying = new WeakMap<Party, Lying>();
const squareOf = (g: U4Game): string => `${g.s.location}:${g.town?.floor}:${g.s.x},${g.s.y}`;

/** Member `i` asleep; in a town, lying where they are in the line till the party steps (lyingHere). */
export function putToSleep(g: U4Game, i: number): void {
  const m = g.s.members[i];
  if (g.town && !g.battle && m.status !== 'S') {
    const was = lyingHere(g);
    lying.set(g.s, { at: squareOf(g), was: new Map(was).set(i, m.status) });
  }
  m.status = 'S';
}

/** Those put to sleep where the party stands, and still asleep, by what each was before; none once it has stepped. */
export function lyingHere(g: U4Game): ReadonlyMap<number, string> {
  const l = lying.get(g.s);
  if (!l) return new Map();
  if (g.town && l.at === squareOf(g)) return new Map([...l.was].filter(([i]) => g.s.members[i].status === 'S'));
  lying.delete(g.s); // stepped away: nobody lies there if it comes back
  return new Map();
}

/** Members `who` asleep, each said in party order. */
export function fallAsleep(g: U4Game, who: readonly number[], say: (text: string) => void): void {
  for (const i of [...who].sort((a, b) => a - b)) {
    putToSleep(g, i);
    if (enhanced(g)) say(`${g.s.members[i].name} falls asleep!`);
  }
}
