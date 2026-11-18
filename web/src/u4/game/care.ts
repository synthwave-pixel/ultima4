/**
 * care.ts
 *
 * The healers (SHP_healer: curing, healing, resurrection, and the blood they ask of a strong Avatar) and the inns
 * (SHP_inn: a night's rest, and what may come in it), as U4_SHOPS.C has them - their questions menus (shops.ts), the
 * Apple II's design where the two 1985 versions differ (docs/fixing-1985.md, "Shops").
 */

import type { Member } from '../state/party.ts';
import type { U4Game } from './game.ts';
import { ask, letter, pay, say, shopIndex, yesNo, type Shop, type ShopView } from './shops.ts';
import { karmaDown, karmaUp, log } from './talk.ts';

const SACRIFICE = 4;
/** C_DBF5: the hit points an Avatar must have to be asked for blood, and what is given. */
const BLOOD_AT = 400;
const BLOOD = 100;
/** The healers' prices: curing, healing, resurrection. */
const CURE = 100;
const HEAL = 200;
const RAISE = 300;

/** C_DA05: "Who is in need?" - a member's number, or -1 ("No one?"). */
async function whoNeeds(g: U4Game, keeper: string): Promise<number> {
  const l = g.data.exe.shops.healer.lines;
  const s = g.s;
  await say(g, `${keeper}${l.asks}${l.who}`);
  const i = await ask(
    g,
    'Who is in need?',
    s.members.slice(0, s.size).map((m, n) => ({ label: m.name, key: letter('1') + n })),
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

/** C_DAA2, C_DB29, C_DB93: one of the three, for the member chosen. */
async function treat(g: U4Game, view: ShopView | null, keeper: string, what: number): Promise<void> {
  const l = g.data.exe.shops.healer.lines;
  const s = g.s;
  const i = await whoNeeds(g, keeper);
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
    m.status = 'G';
  } else if (what === 1) {
    // C_DB29: hit points made whole; not for the healthy (the Apple II took 200gp for nothing).
    if (m.hp === m.maxHp) return say(g, l.healthy);
    await say(g, l.healCost);
    if (s.gold < HEAL) return say(g, l.purseNo);
    if (!(await willPay(g, view, HEAL))) return;
    m.hp = m.maxHp;
  } else {
    // C_DB93: the dead raised, their hit points as death left them (both 1985 versions).
    if (m.status !== 'D') return say(g, l.notDead);
    await say(g, l.raiseCost);
    if (s.gold < RAISE) return say(g, l.purseNo);
    if (!(await willPay(g, view, RAISE))) return;
    m.status = 'G';
  }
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
  let yes: boolean | null;
  do yes = await yesNo(g);
  while (yes === null);
  if (yes) {
    karmaUp(s, SACRIFICE, 5);
    await say(g, l.greatHelp);
    s.members[0].hp -= BLOOD;
  } else karmaDown(s, SACRIFICE, 5, (t) => log(g, t));
  view?.panel();
}

/** SHP_healer (C_DC4D): "We can perform", round again while help is needed; then the blood, and the goodbye. */
export const healer: Shop = async (g, view) => {
  const t = g.data.exe.shops.healer;
  const l = t.lines;
  const shop = shopIndex(g, t.byPlace);
  const keeper = t.keepers[shop];
  await say(g, `${l.welcome}${t.names[shop]}`);
  await say(g, `${keeper}${l.peace}`);
  while ((await yesNo(g)) === true) {
    // The list's heading; its lines are the menu's.
    await say(g, `${keeper}${l.perform.split('\n')[0]}`);
    const i = await ask(
      g,
      'Your need',
      t.services.map((label, n) => ({ label, key: letter('A') + n })),
    );
    if (i < 0) break;
    await treat(g, view, keeper, i);
    await say(g, `${keeper}${l.more}`);
  }
  if (g.s.members[0].hp >= BLOOD_AT) await blood(g, view);
  view?.panel();
  await say(g, `${keeper}${l.bye}`);
};
