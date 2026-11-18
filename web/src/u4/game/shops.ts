/**
 * shops.ts
 *
 * Talking across a counter (U4_TALK.C C_A686): the merchant behind it keeps the shop its row names - each place's
 * rows in D_2CD4, the ten kinds in D_2D54's order - with Paws' stables and Hawkwind's seat patched in after. Then the
 * shop, as its SHP_ routine has it (U4_SHOPS.C): the arms shops here, the provisions in provisions.ts, the healer and
 * the inn in care.ts, the Seer in hawkwind.ts.
 *
 * As Ultima V's merchants (the port's): what the merchant says is in the speech box beside them with the Dialog
 * setting on Play, in the log else (talk.ts says); every question is a menu - Yes or No, a ware, a member - whose lines
 * carry the letter 1985 asked for, so a keyboard player's letters do as they did; every number is dialled, no higher
 * than the party can pay for and hold.
 */

import { amount, choose, type Item } from '../../game/menu.ts';
import * as speech from '../../game/speech.ts';
import type { ShopKind } from '../data/shopText.ts';
import { SHOP_KINDS } from '../data/shopText.ts';
import type { CombatView } from './combat.ts';
import type { U4Game } from './game.ts';
import { log, says } from './talk.ts';

/** What a member's row of the party panel shows in place of the hit points while a ware is weighed. */
export interface Mark {
  text: string;
  colour: number;
}

/** The play screen, as a shop needs it: the party's panel (a ware weighed on it), and the inn's fight. */
export interface ShopView {
  /** The party's panel drawn again; with `weigh`, each member's row shows its mark in place of the hit points. */
  panel(weigh?: (member: number) => Mark | null): void;
  combat: CombatView;
}

/** A shop's handler: the shop's whole visit. */
export type Shop = (g: U4Game, view: ShopView | null) => Promise<void>;

/** C_A686's patches: Paws' stables on row 0x18, Hawkwind on row 0x19 of Lord British's castle. */
const PAWS = 0x0d;
const STABLES_ROW = 0x18;
const CASTLE = 0x01;
const SEER_ROW = 0x19;
/** Serpent's Hold, and the row its healer's counter is on (D_2CD4 has 0x0C: the remaster's SHPS fix). */
const SERPENTS_HOLD = 0x04;
const SERPENTS_HEALER_ROW = 0x12;
const HEALER = SHOP_KINDS.indexOf('healer');
/** The horse the stables sell (Party._tile = TIL_14). */
const HORSE = 0x14;

/**
 * C_A686: the kind of shop (SHOP_KINDS) whose counter is on `row` of the place the party is in, or -1 for none
 * ("Funny, no response!"). Serpent's Hold's healer is found on the row their counter is on (both 1985 versions had the
 * wrong one, and could not be reached).
 */
export function shopAt(g: U4Game, row: number): number {
  const loc = g.s.location;
  if (loc < 1 || loc > 16 || row === 0) return -1;
  const rows = [...g.data.exe.shops.rows[loc - 1]];
  if (loc === SERPENTS_HOLD) rows[HEALER] = SERPENTS_HEALER_ROW;
  for (let kind = 7; kind >= 0; kind--) if (rows[kind] === row) return kind;
  if (row === STABLES_ROW && loc === PAWS) return SHOP_KINDS.indexOf('horses');
  if (row === SEER_ROW && loc === CASTLE) return SHOP_KINDS.indexOf('hawkwind');
  return -1;
}

/** The shop's number in its kind's tables for the place the party is in (D_9142: the by-place table's, less one). */
export const shopIndex = (g: U4Game, byPlace: number[]): number => byPlace[g.s.location - 1] - 1;

/** What the merchant says. */
export const say = (g: U4Game, text: string): Promise<void> => says(g, text);

/** A menu the merchant puts (talk's, beside them): the index chosen, or -1 for B. */
export async function ask(g: U4Game, title: string, items: Item[], start = 0): Promise<number> {
  await speech.listen(g);
  const i = await choose(g, title, items, start, false, speech.talkMenu(g));
  if (i >= 0) log(g, items[i].label);
  return i;
}

/** AskY_N: Yes or No (Y, N), true or false; null for no answer (B). */
export async function yesNo(g: U4Game): Promise<boolean | null> {
  const i = await ask(g, 'You say', [
    { label: 'Yes', key: 0x59 },
    { label: 'No', key: 0x4e },
  ]);
  return i < 0 ? null : i === 0;
}

/** AskInt: a number dialled, `low` to `high`; null for none (B). */
export async function dial(
  g: U4Game,
  low: number,
  high: number,
  start: number,
  title: string,
  caption?: (n: number) => string,
): Promise<number | null> {
  await speech.listen(g);
  const n = await amount(g, low, Math.max(low, high), start, { title, caption });
  if (n < 0) return null;
  log(g, String(n));
  return n;
}

/** A letter's key code ('A' is 0x41). */
export const letter = (ch: string): number => ch.charCodeAt(0);

/** The party's gold and the panel showing it (dspl_Gold). */
export function pay(g: U4Game, view: ShopView | null, gold: number): void {
  g.s.gold -= gold;
  view?.panel();
}

/** SHP_horse: a horse for 100 gold a member of the party - the party mounted at once. */
export const horses: Shop = async (g, view) => {
  const t = g.data.exe.shops.horses;
  const s = g.s;
  await say(g, t.welcome);
  const want = await yesNo(g);
  if (want !== true) {
    if (want === false) await say(g, t.shame);
    return;
  }
  await say(g, `${t.forOnly}${s.size}${t.best}`);
  const buy = await yesNo(g);
  if (buy !== true) {
    if (buy === false) await say(g, t.shame);
    return;
  }
  if (100 * s.size > s.gold) {
    await say(g, t.notGold);
    return;
  }
  pay(g, view, 100 * s.size);
  await say(g, t.breed);
  s.transport = HORSE;
};

/** The shops built, by kind. */
const SHOPS: Partial<Record<ShopKind, Shop>> = { horses };

/** D_2D54[kind]: the shop's visit. */
export async function openShop(g: U4Game, kind: number, view: ShopView | null): Promise<void> {
  const shop = SHOPS[SHOP_KINDS[kind]];
  speech.begin(g);
  if (shop) await shop(g, view);
  else log(g, 'The shops are not open yet.');
}
