/**
 * memberPick.ts
 *
 * A member picked on the party panel (the port's, as Ultima V's input.ts selectMember): the bar on the member's own
 * line there - one bar in Enhanced (enhanced.ts memberLine), the row inverted in Retro (play.ts panel), as each marks
 * a fight's turn - rather than a page of their names over the map. Up and left go to the one before who may be
 * chosen, down and right to the one after (no further than the ends); A takes them, a member's digit at once (1985's
 * AskChara), B none. In Enhanced the party box's border says "Select:", as Ultima V's.
 *
 * Told to whoever reads the menus (g.menuShown: the pad tests, the bot) as a menu of the members' names under the
 * question it answers ("Who", "Stats for", "Player"), and its bar's moves to the menu's watcher (g.choiceWatch).
 */

import { K, Pad } from '../../game/io.ts';
import { menuKey, PAUSED } from '../../game/input.ts';
import { menuSound } from '../../game/menu.ts';
import { boxTitle, clearBoxTitle, enhanced } from './enhanced.ts';
import type { U4Game } from './game.ts';
import type { Mark } from './shops.ts';

/** What a pick may be given: where the bar starts, who may be chosen, the marks on the panel meanwhile, 0 offered. */
export interface PickOptions {
  start?: number;
  able?: (m: number) => boolean;
  /** The marks in the hit points' place while the pick is up (Cast's: each member's magic). */
  weigh?: ((m: number) => Mark | null) | undefined;
  /** 0 is an answer (Ztats: the party's weapons): -2. */
  zero?: boolean;
  /**
   * Who could answer at all (Ultima V's whoActs: one able is taken without asking): where exactly one who may be chosen
   * is so, they are the answer and nothing is asked (the owner's, 2026-12-09).
   */
  alone?: (m: number) => boolean;
}

/** The title on the party box's border while a member is picked (Ultima V's "Select:"). */
const SELECT = 'Select:';

/**
 * The member picked on the panel (`panel` draws it, with `weigh`'s marks), the question `title`: their number, -1 for
 * B (or where no one may be chosen), -2 for 0 where `zero` offers it.
 */
export async function pickMember(
  g: U4Game,
  panel: (weigh?: (m: number) => Mark | null) => void,
  title: string,
  opts: PickOptions = {},
): Promise<number> {
  const s = g.s;
  const able = opts.able ?? (() => true);
  const can = (m: number): boolean => m >= 0 && m < s.size && able(m);
  /** The next member who may be chosen from `m` in `by`'s direction, or `m` where there is none. */
  const step = (m: number, by: number): number => {
    for (let i = m + by; i >= 0 && i < s.size; i += by) if (can(i)) return i;
    return m;
  };
  if (opts.alone) {
    const only = Array.from({ length: s.size }, (_, i) => i).filter((i) => can(i) && opts.alone!(i));
    if (only.length === 1) return only[0];
  }
  let at = opts.start !== undefined && can(opts.start) ? opts.start : can(0) ? 0 : step(0, 1);
  if (!can(at)) return -1;
  const names = s.members.slice(0, s.size).map((m) => m.name);
  const answer = await pick();
  g.menuShown = null; // (as choose leaves it: still up where the pick never ended - a test's keys run out)
  return answer;

  async function pick(): Promise<number> {
    try {
      return await asked();
    } finally {
      g.picked = -1;
      if (enhanced(g)) clearBoxTitle(g);
      panel();
    }
  }

  async function asked(): Promise<number> {
    for (;;) {
      g.picked = at;
      panel(opts.weigh);
      if (enhanced(g)) boxTitle(g, SELECT);
      const was = g.text.current;
      g.choiceWatch?.(at, title);
      g.text.select(was);
      g.menuShown = { title, labels: names, enabled: names.map((_, i) => can(i)), dim: names.map(() => false), at };
      const k = await menuKey(g, [], g.play.animating?.());
      if (k === PAUSED) continue; // the Pause menu was over it: the panel drawn again
      if (k === K.Up || k === K.Left || k === K.Down || k === K.Right) {
        const next = step(at, k === K.Up || k === K.Left ? -1 : 1);
        if (next !== at) menuSound(g, 'move');
        at = next;
      } else if (k === K.Enter || k === Pad.A || (k === Pad.Y && g.casting)) return at;
      else if (k > 0x30 && k <= 0x38) {
        if (can(k - 0x31)) return k - 0x31;
      } else if (k === 0x30 && opts.zero) return -2;
      else if (k === K.Escape || k === Pad.B || k === K.Space) {
        menuSound(g, 'back');
        return -1;
      }
    }
  }
}
