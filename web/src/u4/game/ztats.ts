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
 * order (C_4CC1: after the last member the weapons, before the weapons the last member); B, Escape or Space leaving
 * (and with Controller input a keyboard read as the controller: keyboardPad.ts - Z on, X out, W A S D the d-pad);
 * 1-8 a member's page, 0 the weapons (1985's KBD_0); any other key nothing (1985 left on any - Ultima V's keys). On an
 * Enhanced list longer than its box, up and down are the list's (listPage); Retro's pages are 1985's whole, so up and
 * down turn them there.
 */

import { K, Pad } from '../../game/io.ts';
import { pickMember } from './memberPick.ts';
import { BACK, type Back } from './playList.ts';
import { Colour } from '../../ui/colours.ts';
import { boxTitle, clearBoxTitle, enhanced } from './enhanced.ts';
import { levelFor, TOP_LEVEL } from './lordBritish.ts';
import type { U4Game } from './game.ts';
import type { Mark } from './shops.ts';
import { drawEnhancedPage, LIST_ROWS, listLines } from './ztatsEnhanced.ts';
import { drawRetroPage, retroDone } from './ztatsRetro.ts';
import { promptKey } from './keyboardPad.ts';
import { plainWord } from './plainName.ts';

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
    const k = await promptKey(g, () => view.idle?.(), false); // a page: no cursor
    // Start or Select: the Pause menu over the page, as over any menu in play (game/input.ts menuKey asks g.play.pause,
    // U4Play's pauseOverMenu: saving grey, a command part done); the page drawn again after.
    if ((k === Pad.Start || k === Pad.Select) && g.inPlay && !g.paused && g.play.pause) {
      await g.play.pause();
      continue;
    }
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
 * of more than one; the keyboard's 0 the party's weapons), and the pages. Always 'held': a look costs no turn, in a
 * fight or out (the owner's; 1985 spent one) - the member keeps theirs, as Ultima V's port's Ztats does.
 */
export function ztatsCommand(g: U4Game, view: ZtatsView): Promise<'held'>;
export function ztatsCommand(g: U4Game, view: ZtatsView, fromMenu: boolean): Promise<'held' | Back>;
export async function ztatsCommand(g: U4Game, view: ZtatsView, fromMenu = false): Promise<'held' | Back> {
  const s = g.s;
  const z = g.data.exe.ztats;
  if (g.battle) {
    view.say(plainWord(z.ztats));
    await showZtats(g, view, Math.max(0, g.battle.turn));
    return 'held';
  }
  let first = 0;
  if (s.size > 1) {
    // On the party panel (memberPick.ts); 0 the party's weapons, as 1985's KBD_0.
    const at = await pickMember(g, (w) => view.panel(w), plainWord(z.ztatsFor).replace(/:$/, ''), { zero: true });
    if (at === -2) first = WEAPONS;
    else if (at < 0)
      return fromMenu ? BACK : 'held'; // B: a Commands menu it was asked from again (playList.ts)
    else first = at;
  }
  // Named as Ultima V's: the command, then whose ("Player: Iolo", Cast's own word), a line each - "Stats for: Iolo" ran
  // past the log's fifteen columns, the name wrapped under it.
  view.say(plainWord(z.ztats));
  view.say(first === WEAPONS ? z.weapons : `${g.data.exe.magic.lines.player} ${s.members[first].name}`);
  await showZtats(g, view, first);
  return 'held';
}

/** Experience as the panel has room for it (Ultima V's frame.ts thousands): whole under a thousand, else to a tenth. */
function thousands(n: number, tenths = true): string {
  if (n < 1000) return String(n);
  if (n >= 10000 || !tenths) return `${Math.floor(n / 1000)}k`;
  return `${(Math.floor(n / 100) / 10).toFixed(1)}k`;
}

/**
 * Each member's experience over the next level's (Ultima V's frame.ts xpNumbers), as a mark for the Enhanced panel:
 * the level 1985's page shows (maxHp / 100), the next at 100 doubled each level (C_E4C3); shortened by Ultima V's steps
 * to the room the name leaves - and at the top level, the experience and MAX, shortened too where Ultima V's would run
 * onto the frame. Bright white, Ultima V's level blue where Lord British would raise them (levelFor), grey dead.
 */
export function xpMarks(g: U4Game): (member: number) => Mark | null {
  return (i) => {
    const m = g.s.members[i];
    const level = Math.max(1, Math.floor(m.maxHp / 100));
    // The line's fifteen cells less the name and the space kept before the numbers (enhanced.ts memberLine).
    const room = 14 - Math.min(8, m.name.length);
    const colour = m.status === 'D' ? Colour.lightGray : levelFor(m.xp) > level ? Colour.levelBlue : Colour.brightWhite;
    const fits = (s: string): boolean => s.length <= room;
    if (level >= TOP_LEVEL) {
      const forms = [`${thousands(m.xp)} MAX`, `${thousands(m.xp, false)} MAX`, 'MAX'];
      return { text: forms.find(fits) ?? 'MAX', colour };
    }
    const next = `/${thousands(100 << (level - 1))}`;
    // Under a thousand against a next level in thousands, in tenths of a thousand as the next is (".8/1.6k").
    const tenth = m.xp < 1000 && next.endsWith('k') ? (Math.floor(m.xp / 100) / 10).toFixed(1).replace(/^0/, '') : '';
    const nows = [thousands(m.xp), thousands(m.xp).replace('k', ''), thousands(m.xp, false).replace('k', ''), tenth];
    const now = nows.find((n) => n && fits(n + next));
    // Where none fits with the next level's, the experience alone (an eight-letter name under a level of hundreds).
    if (now === undefined) return { text: [thousands(m.xp), thousands(m.xp, false)].find(fits) ?? thousands(m.xp, false), colour };
    return { text: now + next, colour };
  };
}

/**
 * While A's menu ('Commands') is up in Enhanced, its bar on the line `isZtats` names: the panel shows each member's
 * experience (xpMarks) and the box's top border says XP, as Ultima V's command menu does on Ztats (offers.ts); off it,
 * the hit points again. Chains the menu's earlier watcher; the function given back ends it, the panel put back.
 */
export function watchXp(g: U4Game, view: Pick<ZtatsView, 'panel'>, isZtats: (at: number) => boolean): () => void {
  const was = g.choiceWatch;
  let shown = false;
  g.choiceWatch = (at, title) => {
    was?.(at, title);
    if (title !== 'Commands' || !enhanced(g)) return;
    const on = isZtats(at);
    // On Ztats the experience is drawn each time the menu is: what drew the panel meanwhile (the Pause menu over the
    // menu, pause.ts) drew it as play has it.
    if (on === shown && !on) return;
    shown = on;
    view.panel(on ? xpMarks(g) : undefined);
    if (on) boxTitle(g, 'XP');
    else clearBoxTitle(g);
  };
  return () => {
    g.choiceWatch = was;
    if (!shown) return;
    shown = false;
    view.panel();
    clearBoxTitle(g);
  };
}
