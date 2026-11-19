/**
 * ztats.ts
 *
 * CMD_Ztats (U4_Z.C): the party's pages - one for each member, then the party's weapons, armour, equipment, items,
 * reagents and mixtures (D_19C0's order). Retro draws them as the PC drew them (ztatsRetro.ts), Enhanced in Ultima V's
 * Enhanced layout (ztatsEnhanced.ts).
 *
 * Driven as Ultima V's Ztats is (game/zstats.ts ztats, listPage): the member asked by a menu (Ultima IV's port asks a
 * member so, as Cast's "Player"), a party of one straight to the Avatar (AskChara's "1"), in a fight the member whose
 * turn it is; the pages turned by the d-pad - right and down on, left and up back, and A by controller - in 1985's
 * order (C_4CC1: after the last member the weapons, before the weapons the last member); B, Escape or Space leaving;
 * 1-8 a member's page, 0 the weapons (1985's KBD_0); any other key nothing (1985 left on any - Ultima V's keys). On an
 * Enhanced list longer than its box, up and down are the list's (listPage); Retro's pages are 1985's whole, so up and
 * down turn them there.
 */

import { K, Pad } from '../../game/io.ts';
import { choose, LEFT_FOR_HOOK } from '../../game/menu.ts';
import { clearBoxTitle, enhanced } from './enhanced.ts';
import type { U4Game } from './game.ts';
import type { Mark } from './shops.ts';
import { drawEnhancedPage, LIST_ROWS, listLines } from './ztatsEnhanced.ts';
import { drawRetroPage, retroDone } from './ztatsRetro.ts';

/** D_19C0's pages after the members' (0-7). */
export const WEAPONS = 8;
export const ARMOUR = 9;
export const EQUIPMENT = 10;
export const ITEMS = 11;
export const REAGENTS = 12;
export const MIXTURES = 13;
export const PAGES = 14;

/** The play screen as Ztats needs it: the log, the panel again after (a ware's marks on it: XP), the view, the map going on. */
export interface ZtatsView {
  say(text: string): void;
  panel(weigh?: (member: number) => Mark | null): void;
  draw(): void;
  idle?(): void;
}

/** C_4CC1's arrows: the page after (`by` 1) or before (-1) `page`, for a party of `size`. */
export function turnPage(page: number, size: number, by: 1 | -1): number {
  if (by > 0) {
    const next = (page + 1) % PAGES;
    return next === size ? WEAPONS : next;
  }
  return page === WEAPONS ? size - 1 : (page + PAGES - 1) % PAGES;
}

/** C_4CC1: the pages from `first` till one is left; the panel and its border put back after. */
export async function showZtats(g: U4Game, view: ZtatsView, first: number): Promise<void> {
  const size = g.s.size;
  const byPad = g.options.input === 'controller';
  let page = first;
  let top = 0;
  for (;;) {
    const lines = enhanced(g) ? listLines(g, page) : null;
    if (enhanced(g)) drawEnhancedPage(g, page, top);
    else drawRetroPage(g, page);
    const k = await g.p.waitKey(() => view.idle?.());
    if (k === Pad.B || k === K.Escape || k === K.Space) break;
    let next = page;
    if (lines && (k === K.Up || k === K.Down)) {
      // An Enhanced list's own: a line on where it goes on, else nothing (listPage).
      if (k === K.Up && top > 0) top--;
      if (k === K.Down && top + LIST_ROWS < lines.length) top++;
      continue;
    }
    if (k === K.Right || k === K.Down || k === Pad.A || (k === K.Enter && byPad)) next = turnPage(page, size, 1);
    else if (k === K.Left || k === K.Up) next = turnPage(page, size, -1);
    else if (k >= 0x31 && k <= 0x38 && k - 0x31 < size) next = k - 0x31;
    else if (k === 0x30) next = WEAPONS;
    if (next !== page) [page, top] = [next, 0];
  }
  if (enhanced(g)) clearBoxTitle(g);
  else retroDone(g);
  view.panel();
}

/**
 * CMD_Ztats: in a fight "Ztats" and the page of the member whose turn it is; else whose ("Ztats for", asked of a party
 * of more than one; the keyboard's 0 the party's weapons), and the pages. True: a turn passes, as 1985's; 'held', B at
 * the menu (the port's menus spend none).
 */
export async function ztatsCommand(g: U4Game, view: ZtatsView): Promise<true | 'held'> {
  const s = g.s;
  const z = g.data.exe.ztats;
  if (g.battle) {
    view.say(z.ztats);
    await showZtats(g, view, Math.max(0, g.battle.turn));
    return true;
  }
  let first = 0;
  if (s.size > 1) {
    const hook = g.choiceKey;
    g.choiceKey = (k, at, title) => (k === 0x30 ? 'leave' : (hook?.(k, at, title) ?? false));
    let at: number;
    try {
      at = await choose(
        g,
        z.ztatsFor.replace(/:$/, ''),
        s.members.slice(0, s.size).map((m, i) => ({ label: m.name, key: 0x31 + i })),
        0,
      );
    } finally {
      g.choiceKey = hook;
    }
    view.draw();
    if (at === LEFT_FOR_HOOK) first = WEAPONS;
    else if (at < 0) return 'held';
    else first = at;
  }
  view.say(`${z.ztatsFor} ${first === WEAPONS ? '0' : s.members[first].name}`);
  await showZtats(g, view, first);
  return true;
}
