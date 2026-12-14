/**
 * shops.ts
 *
 * Talking across a counter (U4_TALK.C C_A686): the merchant behind it keeps the shop its row names - each place's
 * rows in D_2CD4, the ten kinds in D_2D54's order - with Paws' stables and Hawkwind's seat patched in after. Then the
 * shop, as its SHP_ routine has it (U4_SHOPS.C): the arms shops here, the provisions in provisions.ts, the healer and
 * the inn in care.ts, the Seer in hawkwind.ts.
 *
 * As Ultima V's merchants (the port's): what the merchant says is in the speech box beside them, in quotation marks,
 * with the Dialog setting on Play - the shop's sign, who speaks and the party's answers in the log - and every line in
 * the log as 1985 printed it else (merchantSpeech.ts: say, sayAs, narrate); every question is a menu - Yes or No, a
 * ware, a member - whose lines carry the letter 1985 asked for, so with Classic input a keyboard player's letters do as
 * they did (with Controller input the keyboard is a controller: keyboardPad.ts); every number is dialled, no higher
 * than the party can pay for and hold.
 */

import { amount, choose, restoreView, type Item } from '../../game/menu.ts';
import * as speech from '../../game/speech.ts';
import { Colour } from '../../ui/colours.ts';
import type { ArmsShop, ShopKind } from '../data/shopText.ts';
import { SHOP_KINDS } from '../data/shopText.ts';
import type { CombatView } from './combat.ts';
import type { U4Game } from './game.ts';
import { playSetPiece } from './music.ts';
import { healer, inn } from './care.ts';
import { hawkwind } from './hawkwind.ts';
import { food, guild, pub, reagents } from './provisions.ts';
import { classMay, readyArm, type ArmKind } from './arms.ts';
import { movedSince, movesMark, pay as earn } from './karma/engine.ts';
import { inTint } from './karma/tint.ts';
import { log } from './talk.ts';
import { asked, narrate, say, sayAs, visitDropped, visitEnds } from './merchantSpeech.ts';
import { addStock, room, stockCap, weaponKind } from './stock.ts';
import { listWidth } from './playList.ts';
import { boxTitle, clearBoxTitle, enhanced, mirrorOffered } from './enhanced.ts';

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

/** The party panel's first column. */
const PANEL_LEFT = 0x18;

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

/** What the merchant says, a line begun with who says it, and what is told (merchantSpeech.ts). */
export { narrate, say, sayAs };

/** A menu the merchant puts (talk's, beside them): the index chosen, or -1 for B. */
export async function ask(g: U4Game, title: string, items: Item[], start = 0): Promise<number> {
  await asked(g);
  const i = await choose(g, title, items, start, false, speech.talkMenu(g));
  // The view put back under it (play.ts restore): the next menu, smaller, is not drawn beside what is left of this one.
  await restoreView(g);
  // The choice echoed by its word, its price left off ("Daggers 2gp": "Daggers"), as Ultima V's shops echo theirs.
  if (i >= 0) log(g, items[i].label.replace(/\s+\d+gp$/, '').replace(/ {2,}/g, ' '));
  return i;
}

/**
 * A shop's wares with their prices in a column (the port's, as Ultima V's lists): each name padded to the longest, each
 * price right-aligned after it ("Daggers      2gp"). Where the column would not fit the menu's box (playList.ts
 * listWidth), each line as before, its price after a space.
 */
export function priced(g: U4Game, rows: [name: string, price: number][], lettered: boolean): string[] {
  const nameW = Math.max(...rows.map(([n]) => n.length));
  const priceW = Math.max(...rows.map(([, p]) => String(p).length));
  const column = rows.map(([n, p]) => `${n.padEnd(nameW)} ${String(p).padStart(priceW)}gp`);
  return column.every((l) => l.length <= listWidth(g, lettered)) ? column : rows.map(([n, p]) => `${n} ${p}gp`);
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
  await asked(g);
  const n = await amount(g, low, Math.max(low, high), start, { title, caption });
  if (n < 0) return null;
  log(g, String(n));
  return n;
}

/**
 * A dial's caption for a stock bought or sold (the port's, as Ultima V's reagentsDialled and sellMany): what `k` comes
 * to at `price` each, and how many the party holds now and after (`sign` -1 for a sale).
 */
export const heldCaption =
  (held: number, price: number, sign: 1 | -1 = 1) =>
  (k: number): string =>
    `${k * price}gp\nHeld: ${held} -> ${held + sign * k}`;

/** A letter's key code ('A' is 0x41). */
export const letter = (ch: string): number => ch.charCodeAt(0);

/** The party's gold and the panel showing it (dspl_Gold). */
export function pay(g: U4Game, view: ShopView | null, gold: number): void {
  g.s.gold -= gold;
  view?.panel();
}

/** An honest trade made here (`a:trade:<place>`, Honesty +1 once a place): the karma kept, nothing said. */
export function trade(g: U4Game): void {
  earn(g, `a:trade:${g.s.location}`, (t) => log(g, t));
}

/**
 * `words` said in the tint of what karma moved since `before` (movesMark): the merchant's words after a deed that paid
 * (or cost) karma, blue or red in whichever window shows them; untinted where nothing moved, and in Classic.
 */
export const tinted = <T>(g: U4Game, before: { up: number; down: number }, words: () => Promise<T>): Promise<T> =>
  inTint(g, movedSince(g, before), words);

/** The karma's moves so far, for tinted (karma/engine.ts movesMark). */
export const mark = (g: U4Game): { up: number; down: number } => movesMark(g);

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
  const before = mark(g);
  trade(g);
  await tinted(g, before, () => say(g, t.breed));
  s.transport = HORSE;
};

/** The most a dial of the food shops and the pub goes to: packs, plates, gold paid (1985's; stock.ts holds the stocks'). */
export const MOST = 99;
/** The most gold (the sale's clamp, C_CEBE). */
export const MOST_GOLD = 9999;

/** Where a dial starts: 1 for a controller's up and down, 0 for the keyboard's digits to be typed into. */
export const dialStart = (g: U4Game): number => (g.options.input === 'letters' ? 0 : 1);

/** An armoury: the weaponsmith's or the armourer's tables, and what the party has of them. */
export interface Arms {
  shop: ArmsShop;
  /** The wares' names (D_1E98[37...] or [53...]). */
  names: string[];
  /** How the wares are named in a list of them: the weapons plural (1985's 's'). */
  plural: (name: string) => string;
  held: number[];
  /** What each member has readied, and its worth (weapons' blows, armour's defence). */
  readied: (member: number) => number;
  values: number[];
  /** Which arms these are (arms.ts: who may ready what, and the readying). */
  kind: ArmKind;
  /** The Apple II's armourer ends the visit where the party cannot pay for one (SHP1.s:183-188). */
  cantPayEnds: boolean;
}

function weaponArms(g: U4Game): Arms {
  const t = g.data.exe;
  return {
    shop: t.shops.weapons,
    names: t.weaponNames,
    plural: (n) => `${n}s`,
    held: g.s.weapons,
    readied: (m) => g.s.members[m].weapon,
    kind: 'weapon',
    values: t.weaponValues,
    cantPayEnds: false,
  };
}

/** The weaponsmith's or the armourer's arms by their kind (Ready's card weighs a ware as the shop does: wareCard.ts). */
export const armsOf = (g: U4Game, kind: ArmKind): Arms => (kind === 'weapon' ? weaponArms(g) : armourArms(g));

function armourArms(g: U4Game): Arms {
  const t = g.data.exe;
  return {
    shop: t.shops.armour,
    names: t.armourNames,
    plural: (n) => n,
    held: g.s.armours,
    readied: (m) => g.s.members[m].armour,
    kind: 'armour',
    values: t.armourValues,
    cantPayEnds: true,
  };
}

/**
 * A ware weighed for each member (the port's, as Ultima V's shopCard): its worth less what the member has readied -
 * green where it is better, red where worse, white the same - or grey where the member's class may not ready it
 * (CMD_Ready's and CMD_Wear's D_2334). Null past the party.
 */
export function weigh(g: U4Game, a: Arms, ware: number): (member: number) => Mark | null {
  return (m) => {
    if (m >= g.s.size) return null;
    if (!classMay(g, a.kind, m, ware)) return { text: '--', colour: Colour.darkGray };
    const d = a.values[ware] - a.values[a.readied(m)];
    if (d === 0) return { text: '=', colour: Colour.brightWhite };
    return d > 0 ? { text: `+${d}`, colour: Colour.brightGreen } : { text: String(d), colour: Colour.brightRed };
  };
}

/**
 * The panel weighing ware `ware` (weigh) - and in Enhanced its box titled with what is weighed, "Damage" or "Defence"
 * (the port's words, as Cast's "Mana": magic.ts watchMana), that the marks say what they are.
 */
function weighing(g: U4Game, view: ShopView | null, a: Arms, ware: number): void {
  if (!view) return;
  view.panel(weigh(g, a, ware));
  if (enhanced(g)) boxTitle(g, a.kind === 'weapon' ? 'Damage' : 'Defence');
  heldOnPanel(g, a.held[ware]);
}

/**
 * How many of the ware weighed the party holds (the port's, as Ultima V's ware card says what is in the pack): "Held:"
 * in the food's place under the members (an armoury has no use for the food), the gold left beside it - red at none.
 * Enhanced's row 9, at its start; Retro's row 10, over the food's figures (and the spell's sign, at three). The panel
 * drawn again after the weighing (weighed) puts the food back.
 */
function heldOnPanel(g: U4Game, held: number): void {
  const t = g.text;
  const was = t.current;
  t.select(0);
  const fg = t.win.fg;
  const row = enhanced(g) ? 9 : 10;
  t.clearArea(PANEL_LEFT, row, PANEL_LEFT + (enhanced(g) ? 7 : 6), row);
  t.moveTo(PANEL_LEFT, row);
  g.print('Held:');
  t.win.fg = held === 0 ? Colour.brightRed : fg;
  g.print(String(held));
  t.win.fg = fg;
  t.select(was);
}

/** The panel as it was before the weighing, its box's title gone with it. */
function weighed(g: U4Game, view: ShopView | null): void {
  if (!view) return;
  view.panel();
  if (enhanced(g)) clearBoxTitle(g);
}

/** C_CD80 and C_D1D0: the wares offered, one bought in what number the party can pay for and hold. */
async function buyArms(g: U4Game, view: ShopView | null, a: Arms, shop: number, keeper: string): Promise<void> {
  const l = a.shop.lines;
  const s = g.s;
  await say(g, l.opening);
  for (;;) {
    await say(g, l.wares);
    const wares = a.shop.wares[shop].filter((w) => w !== 0);
    const labels = priced(
      g,
      wares.map((w) => [a.plural(a.names[w]), a.shop.prices[w]]),
      true,
    );
    const items: Item[] = wares.map((w, i) => ({
      label: labels[i],
      key: letter('A') + w,
      enabled: a.held[w] < cap(g, a, w),
    }));
    const was = g.choiceWatch;
    g.choiceWatch = (at) => weighing(g, view, a, wares[at]);
    let i: number;
    try {
      i = await ask(g, 'Wares', items);
    } finally {
      g.choiceWatch = was;
      weighed(g, view);
    }
    if (i < 0) return;
    const ware = wares[i];
    const price = a.shop.prices[ware];
    if (price > s.gold) {
      await say(g, l.cantPay);
      if (a.cantPayEnds) return;
    } else {
      await say(g, a.shop.describe[ware - 1]);
      await say(g, l.howMany);
      const most = Math.min(room(a.held[ware], cap(g, a, ware)), Math.floor(s.gold / price));
      const n = await dial(g, 0, most, dialStart(g), 'How many?', heldCaption(a.held[ware], price));
      if (n === 0) await say(g, l.tooBad);
      else if (n !== null) {
        // C_CD1D and C_D16D: paid in whole numbers (the PC's 16-bit total wrapped), no more than the cap held.
        pay(g, view, price * n);
        const before = mark(g);
        trade(g);
        a.held[ware] = addStock(a.held[ware], n, cap(g, a, ware));
        await tinted(g, before, () => sayAs(g, `${keeper}${l.fine}`));
        await offerReady(g, view, a, ware);
      }
    }
    await say(g, l.anythingElse);
    if ((await yesNo(g)) !== true) return;
  }
}

/** The most of ware `w` the party may hold (stock.ts): the daggers and oil consumable, the rest wares. */
const cap = (g: U4Game, a: Arms, w: number): number => stockCap(g.options.rules, a.kind === 'weapon' ? weaponKind(w) : 'ware');

/** Whether member `m` may ready the ware: alive, and of a class D_2334 allows it (CMD_Ready's, CMD_Wear's). */
const mayReady = (g: U4Game, a: Arms, m: number, ware: number): boolean => g.s.members[m].status !== 'D' && classMay(g, a.kind, m, ware);

/**
 * A ware just bought readied on the spot, by whom the player names (Ultima V's shops.ts offerReady, the port's): Keep
 * it packed first, then each member with what they would put away for it - greyed where the member is dead or their
 * class may not ready it; the panel weighing the ware meanwhile. Asked only where someone may; in every mode.
 */
async function offerReady(g: U4Game, view: ShopView | null, a: Arms, ware: number): Promise<void> {
  const s = g.s;
  const party = Array.from({ length: s.size }, (_, m) => m);
  if (!party.some((m) => mayReady(g, a, m, ware))) return;
  const items: Item[] = [
    { label: 'Keep it packed' },
    ...party.map((m) => {
      // What they would put away named in full where the line has room ("Iolo (Leather)"), else cut short.
      const who = s.members[m].name.slice(0, 8);
      return {
        label: `${who} (${a.names[a.readied(m)].slice(0, 16 - who.length)})`,
        key: letter('1') + m,
        enabled: mayReady(g, a, m, ware),
      };
    }),
  ];
  const was = g.choiceWatch;
  g.choiceWatch = () => weighing(g, view, a, ware);
  let at: number;
  try {
    // A box titled as Ultima V's asks it (shops.ts offerReady), not the talk's untitled menu: the question is the
    // port's, no line of the merchant's.
    await asked(g);
    at = await choose(g, 'Ready it?', items, 0, true);
    await restoreView(g);
    if (at >= 0) log(g, items[at].label);
  } finally {
    g.choiceWatch = was;
    weighed(g, view);
  }
  if (at <= 0) return;
  const m = at - 1;
  // The one put away back in the pack (to its cap, as CMD_Ready's: stock.ts), the ware taken out of it (arms.ts readyArm).
  readyArm(g, a.kind, m, ware);
  view?.panel();
  log(g, `${s.members[m].name} readies it.`);
}

/** The port's words where the party's gold can take nothing more (sellArms). */
const PURSE_FULL = 'Thy purse can hold no more gold!';

/** C_CEBE and C_D2F8: what the party has bought back, each piece at half its price (the Apple II's, floored apiece). */
async function sellArms(g: U4Game, view: ShopView | null, a: Arms): Promise<void> {
  const l = a.shop.lines;
  const s = g.s;
  await say(g, l.whichSell);
  for (;;) {
    const owned = a.held.map((n, w) => (w > 0 && n > 0 ? w : -1)).filter((w) => w > 0);
    if (owned.length === 0) return;
    const items: Item[] = owned.map((w) => ({ label: `${a.names[w]} (${a.held[w]})`, key: letter('A') + w }));
    const i = await ask(g, 'You sell', items);
    if (i < 0) return;
    const ware = owned[i];
    const half = a.shop.prices[ware] >> 1;
    // The port's (Ultima V's sellMany, in every rule set): no more sold than the gold can take below MOST_GOLD - 1985's
    // C_CEBE took the ware and clamped the gold, the rest lost.
    const most = half === 0 ? a.held[ware] : Math.min(a.held[ware], Math.floor((MOST_GOLD - s.gold) / half));
    if (most === 0) {
      await say(g, PURSE_FULL);
      continue;
    }
    let n = 1;
    if (most > 1) {
      await say(g, `${l.howManyOf}${a.names[ware]}${l.sellHowMany}`);
      const k = await dial(g, 0, most, dialStart(g), 'How many?', heldCaption(a.held[ware], half, -1));
      if (!k) {
        if (k === 0) await say(g, l.tooBad);
        return;
      }
      n = k;
      await say(g, `${l.give}${n * half}${l.gpFor}${n > 1 ? l.them : l.it}`);
    } else await say(g, `${l.giveOne}${half}${l.gpForThat}${a.names[ware]}`);
    await say(g, l.deal);
    const deal = await yesNo(g);
    if (deal === null) return;
    if (!deal) {
      await say(g, l.refused);
      continue;
    }
    a.held[ware] -= n;
    s.gold = Math.min(MOST_GOLD, s.gold + n * half);
    view?.panel();
    await say(g, l.sold);
  }
}

/** SHP_weapon and SHP_armor: Buy or Sell, and the keeper's goodbye. */
async function armsShop(g: U4Game, view: ShopView | null, a: Arms): Promise<void> {
  const l = a.shop.lines;
  const shop = shopIndex(g, a.shop.byPlace);
  const keeper = a.shop.keepers[shop];
  view?.panel();
  await narrate(g, `${l.welcome}${a.shop.names[shop]}`); // the shop's sign
  await sayAs(g, `${keeper}${l.buyOrSell}`);
  // The armourer's fitting, in Remastered: the party's looks changed, free, as the Pause menu's Party looks change them
  // (mirror.ts; the owner's, 2026-12-14) - Ultima IV having no mirror in its world, the place clothes are had.
  const fitting = a.kind === 'armour' && mirrorOffered(g);
  const i = await ask(g, 'Buy or Sell', [
    { label: 'Buy', key: letter('B') },
    { label: 'Sell', key: letter('S') },
    ...(fitting ? [{ label: 'Change looks', key: letter('C') }] : []),
  ]);
  if (i === 0) await buyArms(g, view, a, shop, keeper);
  else if (i === 1) await sellArms(g, view, a);
  else if (i === 2) {
    const { atMirror } = await import('./mirror.ts');
    await atMirror(g);
  }
  view?.panel();
  await sayAs(g, `${keeper}${l.bye}`);
}

/** SHP_weapon (C_D085). */
export const weapons: Shop = (g, view) => armsShop(g, view, weaponArms(g));

/** SHP_armor (C_D4AE). */
export const armour: Shop = (g, view) => armsShop(g, view, armourArms(g));

/** D_2D54[kind]: the shop's visit. */
export async function openShop(g: U4Game, kind: number, view: ShopView | null): Promise<void> {
  // (Looked up here, not at load: provisions.ts, care.ts and hawkwind.ts import this module.)
  const shops: Record<ShopKind, Shop> = { weapons, armour, food, pub, reagents, healer, inn, guild, horses, hawkwind };
  playSetPiece(g, 'shop'); // the shops' tune, Hawkwind's too (music.ts)
  speech.begin(g);
  try {
    await shops[SHOP_KINDS[kind]](g, view);
    await visitEnds(g);
  } finally {
    visitDropped(g);
  }
}
