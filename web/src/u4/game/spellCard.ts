/**
 * spellCard.ts
 *
 * Magic at a glance (the port's, as Ultima V's magicPanel.ts): while a spell list is open, the spell the bar is on is
 * shown on the party panel as its card - its name; the mixtures made and its cost in magic points, grey where the
 * caster has not the magic (or, mixing, where no one of the party could ever hold so much: MP_recover's cap); and its
 * reagents with the party's stock of each, grey where there is none. Ultima IV has no circles and no words of power:
 * the cost is the only bar to a spell. Everything on it is read from the player's AVATAR.EXE (the names, the costs,
 * D_277E's recipes).
 *
 * The list itself (chooseSpell) is the 26 spells by their letters, as 1985's "Spell:" and "For Spell:" asked.
 */

import type { Item } from '../../game/menu.ts';
import { chooseInPlay } from './playList.ts';
import { Colour } from '../../ui/colours.ts';
import { enhanced } from './enhanced.ts';
import type { U4Game } from './game.ts';
import { manaCap } from './move.ts';
import type { Mark } from './shops.ts';
import type { Window } from './wanderers.ts';
import type { FightShow } from './fightShow.ts';
import { room, stockCap } from './stock.ts';

/** The play screen, as magic needs it (U4Play's, or a fight's). */
export interface MagicView {
  say(text: string): void;
  /** The party panel again; with `weigh`, each member's mark in place of the hit points (their magic). */
  panel(weigh?: (member: number) => Mark | null): void;
  /** The view drawn again. */
  draw(): void;
  /** While a key is waited for (the map going on). */
  idle?(): void;
  /** Britannia's window about the party (Blink's reach: D_959C). */
  window?(): Window;
  /** The wind set (Winds: WIND_NAMES' order). */
  setWind?(wind: number): void;
  /** The party moved by magic: the window read again about it (C_26B6). */
  leapt?(): void;
  /** View's map (peer.ts vision: C_C403), till a key is pressed. */
  vision?(): Promise<void>;
  /** In a fight, what the screen draws of a bolt (fightShow.ts): the fight's own (combat.ts castInFight). */
  show?: FightShow | undefined;
}

/**
 * The panel's first column, and its width in letters: 1985's sixteen, or the Enhanced screen's fifteen - its sixteenth
 * column is the frame (enhanced.ts), which nothing draws again.
 */
const LEFT = 0x18;
const width = (g: U4Game): number => (enhanced(g) ? 15 : 16);

/** D_277E: a spell's reagents, by their number (0 Sulfur Ash .. 7 Mandrake). */
export function recipe(g: U4Game, spell: number): number[] {
  const mask = g.data.exe.magic.recipes[spell];
  return [...Array(8).keys()].filter((r) => (mask & (0x80 >> r)) !== 0);
}

/** How many of `spell` the party's reagents make, within what a mixture holds (stock.ts: 999, Classic's 99). */
export function makeable(g: U4Game, spell: number): number {
  const s = g.s;
  const most = Math.min(...recipe(g, spell).map((r) => s.reagents[r]));
  return Math.max(0, Math.min(most, room(s.mixtures[spell], stockCap(g.options.rules, 'consumable'))));
}

/** Whether anyone of the party alive could ever hold `cost` magic points (MP_recover's cap by class). */
function reachable(g: U4Game, cost: number): boolean {
  return g.s.members.slice(0, g.s.size).some((m) => m.status !== 'D' && manaCap(m.cls, m.int) >= cost);
}

/**
 * The spell's card on the party panel's rows 1-8: its name; "Mixed n" and its cost; its reagents (Resurrect's six
 * the most). `caster` is who would cast it, the cost grey where their magic is short; -1 mixing.
 */
export function drawSpellCard(g: U4Game, spell: number, caster: number): void {
  const s = g.s;
  const t = g.text;
  const exe = g.data.exe;
  const was = t.current;
  t.select(0);
  const fg = t.win.fg;
  const put = (x: number, row: number, text: string, colour: number): void => {
    t.moveTo(LEFT + x, row);
    t.win.fg = colour;
    g.print(text);
  };
  const W = width(g);
  t.clearArea(LEFT, 1, LEFT + W - 1, 8);
  const name = exe.spellNames[spell];
  put((W - name.length) >> 1, 1, name, Colour.brightWhite);
  const mixed = s.mixtures[spell];
  put(0, 2, `Mixed ${mixed}`, mixed ? Colour.brightWhite : Colour.darkGray);
  const cost = exe.spellMp[spell];
  const enough = caster >= 0 ? s.members[caster].mp >= cost : reachable(g, cost);
  const mp = `${cost}MP`;
  put(W - mp.length, 2, mp, enough ? Colour.brightWhite : Colour.darkGray);
  recipe(g, spell).forEach((r, i) => {
    const stock = s.reagents[r];
    put(0, 3 + i, `${exe.reagentNames[r].padEnd(W - 3)}${String(stock).padStart(3)}`, stock ? Colour.brightWhite : Colour.darkGray);
  });
  t.win.fg = fg;
  t.select(was);
}

/**
 * The spell list ("Spell:", "For Spell:"): the 26 by their letters, each with its mixtures; the bar's spell shown as
 * its card (drawSpellCard). Casting (`caster` 0 up), greyed where none is mixed or the caster's magic is short - the
 * bar may rest there, the card saying why - so no mixture is lost to "M.P. too low!"; mixing (`caster` -1) by
 * controller, greyed where the reagents make none; by the keyboard, any as 1985's but one whose mixtures are at the cap
 * (1985 spent the reagents and capped the count: paid for what the cap threw away, as the shops' row). The spell, or -1
 * for none (B).
 */
export async function chooseSpell(g: U4Game, view: MagicView, caster: number, start = -1): Promise<number> {
  const s = g.s;
  const exe = g.data.exe;
  const mixing = caster < 0;
  const byPad = g.options.input === 'controller';
  const items: Item[] = exe.spellNames.map((name, i) => ({
    label: `${name} x${s.mixtures[i]}`,
    key: 0x41 + i,
    enabled: mixing
      ? byPad
        ? makeable(g, i) > 0
        : room(s.mixtures[i], stockCap(g.options.rules, 'consumable')) > 0
      : s.mixtures[i] > 0 && s.members[caster].mp >= exe.spellMp[i],
    rest: true,
  }));
  const first = items.findIndex((it) => it.enabled);
  const at = start >= 0 && items[start].enabled ? start : Math.max(0, first);
  const watch = g.choiceWatch;
  g.choiceWatch = (bar, title) => {
    if (title === 'Spells') drawSpellCard(g, bar, caster);
  };
  try {
    return await chooseInPlay(g, 'Spells', items, at); // a box low in the view (playList.ts)
  } finally {
    g.choiceWatch = watch;
    view.draw();
    view.panel();
  }
}
