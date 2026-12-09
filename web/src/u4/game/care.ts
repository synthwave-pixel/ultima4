/**
 * care.ts
 *
 * The healers (SHP_healer: curing, healing, resurrection, and the blood they ask of a strong Avatar) and the inns
 * (SHP_inn: a night's rest, and what may come in it), as U4_SHOPS.C has them - their questions menus (shops.ts), the
 * Apple II's design where the two 1985 versions differ (docs/fixing-1985.md, "Shops").
 */

import * as speech from '../../game/speech.ts';
import type { Member } from '../state/party.ts';
import { startFight } from './combat.ts';
import { foesTurn } from './foes.ts';
import type { U4Game } from './game.ts';
import { manaCap, ON_FOOT } from './move.ts';
import { count, pay as earn } from './karma/engine.ts';
import { ask, letter, mark, narrate, pay, say, sayAs, shopIndex, tinted, trade, yesNo, type Shop, type ShopView } from './shops.ts';
import { log } from './talk.ts';
import { deed, easedKarma, hundred, keepsEighth, lowers, marksCost } from './virtue.ts';
import { warble } from './sounding.ts';

/** C_DBF5: the hit points an Avatar must have to be asked for blood, and what is given. */
const BLOOD_AT = 400;
const BLOOD = 100;
/** The healers' prices: curing, healing, resurrection. */
const CURE = 100;
const HEAL = 200;
const RAISE = 300;

/**
 * C_DA05: "Who is in need?" - a member's number, or -1 ("No one?"). For treatment `what` (0 curing, 1 healing, 2
 * resurrection), as Ultima V's healer (shops.ts neediest; the owner's, 2026-12-09): the bar on whom it is for - the first
 * poisoned, the most hurt by share of their hit points, the first dead - and where one alone needs it, no list, their
 * name echoed as a choice is.
 */
async function whoNeeds(g: U4Game, keeper: string, what: number): Promise<number> {
  const l = g.data.exe.shops.healer.lines;
  const s = g.s;
  await sayAs(g, `${keeper}${l.asks}${l.who}`);
  const party = s.members.slice(0, s.size);
  const needs = (m: Member): boolean =>
    what === 0 ? m.status === 'P' : what === 1 ? m.status !== 'D' && m.hp < m.maxHp : m.status === 'D';
  const needy = party.map((_, n) => n).filter((n) => needs(party[n]));
  if (needy.length === 1) {
    log(g, party[needy[0]].name);
    return needy[0];
  }
  if (what === 1) needy.sort((a, b) => party[a].hp / party[a].maxHp - party[b].hp / party[b].maxHp);
  const i = await ask(
    g,
    'Who is in need?',
    party.map((m, n) => ({ label: m.name, key: letter('1') + n })),
    needy[0] ?? 0,
  );
  if (i < 0) await say(g, l.noOne);
  return i;
}

/** C_DA3E: "Wilt thou pay?" - the price taken, or "Then I cannot aid thee." (a No). */
async function willPay(g: U4Game, view: ShopView | null, price: number): Promise<boolean> {
  const l = g.data.exe.shops.healer.lines;
  await say(g, l.wiltPay);
  const yes = await yesNo(g);
  if (yes) pay(g, view, price);
  else if (yes === false) await say(g, l.cannotAid);
  return yes === true;
}

/** A service paid for (`kind`: cure, heal, raise): the place's honest trade, and for a companion the healer's first of it. */
function paidFor(g: U4Game, member: number, kind: string): void {
  trade(g);
  if (member > 0) earn(g, `a:healer:${kind}`, (t) => log(g, t));
}

/** C_DAA2, C_DB29, C_DB93: one of the three, for the member chosen. */
async function treat(g: U4Game, view: ShopView | null, keeper: string, what: number): Promise<void> {
  const l = g.data.exe.shops.healer.lines;
  const s = g.s;
  const i = await whoNeeds(g, keeper, what);
  if (i < 0) return;
  const m: Member = s.members[i];
  if (what === 0) {
    // C_DAA2: the poisoned cured - for nothing where the purse cannot pay.
    if (m.status !== 'P') return say(g, l.notPoison);
    await say(g, l.cureCost);
    if (s.gold < CURE) {
      await say(g, l.purse);
      await say(g, l.free);
    } else if (!(await willPay(g, view, CURE))) return;
    else paidFor(g, i, 'cure');
    m.status = 'G';
  } else if (what === 1) {
    // C_DB29: hit points made whole; not for the healthy (the Apple II took 200gp for nothing).
    if (m.hp === m.maxHp) return say(g, l.healthy);
    await say(g, l.healCost);
    if (s.gold < HEAL) return say(g, l.purseNo);
    if (!(await willPay(g, view, HEAL))) return;
    paidFor(g, i, 'heal');
    m.hp = m.maxHp;
  } else {
    // C_DB93: the dead raised, at 1 hit point in every rule set (the owner's, 2026-12-08; both 1985 versions left the
    // 0 death did), as the spell's.
    if (m.status !== 'D') return say(g, l.notDead);
    await say(g, l.raiseCost);
    if (s.gold < RAISE) return say(g, l.purseNo);
    if (!(await willPay(g, view, RAISE))) return;
    paidFor(g, i, 'raise');
    if (i > 0) earn(g, 'a:raised', (t) => log(g, t));
    m.status = 'G';
    m.hp = Math.max(m.hp, 1);
  }
  await warble(g, 'healed'); // C_DA79: flashed, sound(9, 0xC0)
  view?.panel();
}

/**
 * C_DBF5: 100 of the Avatar's hit points for others, asked of an Avatar of 400 or more - sacrifice up 5 for it, down
 * 5 for a refusal. An answer is had (the Apple II's: Y or N, nothing else).
 */
async function blood(g: U4Game, view: ShopView | null): Promise<void> {
  const l = g.data.exe.shops.healer.lines;
  const s = g.s;
  await say(g, l.blood);
  // Classic's numbers live under Story's or Modern's rules: the No marked as costing (decision 5) and, in Story, asked
  // again where it would lose an Eighth. The new model's refusal costs nothing: a plain No.
  const costs = g.karma.live === 'classic';
  let yes: boolean | null;
  for (;;) {
    do
      yes = await ask(g, 'You say', [
        { label: 'Yes', key: letter('Y') },
        { label: costs && marksCost(g) ? 'No!' : 'No', key: letter('N') },
      ]).then((i) => (i < 0 ? null : i === 0));
    while (yes === null);
    if (yes || !costs || (await keepsEighth(g, lowers(g, 'bloodRefused')))) break;
  }
  if (yes) {
    deed(g, 'blood', (t) => log(g, t));
    const before = mark(g);
    earn(g, 'a:bloodFirst', (t) => log(g, t));
    count(g, 'bloodGiven'); // Sacrifice's card (karma/hints.ts statLines)
    await tinted(g, before, () => say(g, l.greatHelp));
    s.members[0].hp -= BLOOD;
  } else deed(g, 'bloodRefused', (t) => log(g, t));
  view?.panel();
}

/**
 * Whether blood is asked this goodbye: Classic at every one (1985's: +5 a visit, leave and come back; a refusal, asked
 * unasked, -5 each time); Story and Modern once in a hundred moves (decision 2: an asking cadence, kept beside the
 * save in VirtueState).
 */
function asksBlood(g: U4Game): boolean {
  if (!easedKarma(g.options.rules)) return true;
  if (g.virtue.blood === hundred(g.s)) return false;
  g.virtue.blood = hundred(g.s);
  return true;
}

/** SHP_healer (C_DC4D): "We can perform", round again while help is needed; then the blood, and the goodbye. */
export const healer: Shop = async (g, view) => {
  const t = g.data.exe.shops.healer;
  const l = t.lines;
  const shop = shopIndex(g, t.byPlace);
  const keeper = t.keepers[shop];
  await narrate(g, `${l.welcome}${t.names[shop]}`); // the shop's sign
  await sayAs(g, `${keeper}${l.peace}`);
  while ((await yesNo(g)) === true) {
    // The list's heading; its lines are the menu's.
    await sayAs(g, `${keeper}${l.perform.split('\n')[0]}`);
    const i = await ask(
      g,
      'Your need',
      t.services.map((label, n) => ({ label, key: letter('A') + n })),
    );
    if (i < 0) break;
    const before = mark(g);
    await treat(g, view, keeper, i);
    await tinted(g, before, () => sayAs(g, `${keeper}${l.more}`));
  }
  if (g.s.members[0].status !== 'D' && g.s.members[0].hp >= BLOOD_AT && asksBlood(g)) await blood(g, view); // never of the dead
  view?.panel();
  await sayAs(g, `${keeper}${l.bye}`);
};

/** The Wayfarer's Inn (Minoc's, D_5484's 4th): three rooms, 1, 2 and 3 beds. */
const THREE_ROOMS = 3;
/** The Inn of the Spirits (Skara Brae's): haunted. */
const HAUNTED = 5;
/** C_D7A8's foe: rogues (TIL_C8), on the inn's field. */
const ROGUE = 0xc8;
const INN_FIELD = 'INN.CON';
/** Isaac the ghost (TIL_9C), his conversation Skara Brae's 16th (C_D7D6). */
const GHOST = 0x9c;
const ISAAC = 0x10;

/**
 * C_D7D6: the night in the room at (x, y) - the party rested as the Apple II rests it (SHP6.s): those asleep woken
 * (Good: the Apple's 'A' was a bug its remaster fixed), the poisoned left poisoned, each member alive 100-198 hit
 * points better and their magic full (the PC woke and cured all, and gave one point of magic: MP_recover). Then, one
 * night in eight with the Avatar alive, the ambush (C_D7A8); or in Skara Brae, one in four, Isaac the ghost by the
 * bed. False where the party was killed in the night (Lord British's raising has taken it away).
 */
async function night(g: U4Game, view: ShopView | null, shop: number, x: number, y: number): Promise<boolean> {
  const l = g.data.exe.shops.inn.lines;
  const s = g.s;
  [s.x, s.y] = [x, y];
  for (const m of s.members.slice(0, s.size)) {
    if (m.status === 'D') continue;
    if (m.status === 'S' || (m.status === 'P' && g.options.rules !== 'classic')) m.status = 'G'; // Story and Modern cure, as the PC
    m.hp = Math.min(m.maxHp, m.hp + g.random(0, 49) * 2 + 100);
    m.mp = manaCap(m.cls, m.int);
  }
  view?.panel();
  if (s.members[0].status !== 'D' && (g.random(0, 255) & 7) === 0 && view) {
    // C_D7A8: out of the room for a stroll, the whole party (the owner's, plan 4), rogues by their group.
    await narrate(g, l.stroll); // told: the innkeeper's words before it read first
    // The stroll read, and the box put away, before the fight: none of the field under it, nor its words after.
    await speech.end(g, true);
    const how = await startFight(g, view.combat, ROGUE, null, foesTurn, INN_FIELD);
    view.combat.draw();
    view.panel();
    if (how === 'lost') return false;
    speech.begin(g); // the innkeeper's morning in the box again
  } else if (shop === HAUNTED && (g.random(0, 255) & 3) === 0) {
    const n = g.monsters;
    n.tile[0] = n.baseTile[0] = GHOST;
    [n.x[0], n.y[0], n.prevX[0], n.prevY[0]] = [s.x - 1, s.y, s.x - 1, s.y];
    n.movement[0] = 1;
    n.talk[0] = ISAAC;
  }
  await say(g, l.morning);
  return true;
}

/** SHP_inn (C_D8DD): a room for the night - Minoc's three to choose from - paid for, and the night. */
export const inn: Shop = async (g, view) => {
  const t = g.data.exe.shops.inn;
  const l = t.lines;
  const s = g.s;
  if (s.transport !== ON_FOOT) {
    await sayAs(g, l.horse);
    return;
  }
  const shop = shopIndex(g, t.byPlace);
  const keeper = t.keepers[shop];
  await sayAs(g, `${l.welcome}${t.names[shop]}`);
  await say(g, `${l.iAm}${keeper}${l.lodging}`);
  // Anything but Yes is the wrong place (as both 1985 versions).
  if ((await yesNo(g)) !== true) {
    await sayAs(g, `${keeper}${l.wrongPlace}`);
    return;
  }
  await say(g, t.rooms[shop]);
  let room: [number, number, number];
  if (shop === THREE_ROOMS) {
    const i = await ask(
      g,
      'Beds',
      t.threePrices.map((price, n) => ({ label: `${n + 1} bed${n ? 's' : ''} ${price}gp`, key: letter('1') + n })),
    );
    if (i < 0) return;
    room = [t.threeX[i], t.threeY[i], t.threePrices[i]];
  } else {
    await say(g, l.takeIt);
    const take = await yesNo(g);
    if (take !== true) {
      if (take === false) await say(g, l.betterDeal);
      return;
    }
    room = [t.roomX[shop], t.roomY[shop], t.prices[shop]];
  }
  const [x, y, price] = room;
  if (price > s.gold) {
    await say(g, l.cantStay);
    return;
  }
  pay(g, view, price);
  const before = mark(g);
  trade(g);
  await tinted(g, before, () => say(g, l.pleasant));
  if ((g.random(0, 255) & 3) === 0) await say(g, l.rats);
  await night(g, view, shop, x, y);
};
