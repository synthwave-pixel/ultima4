/**
 * arms.ts
 *
 * Readying arms and the party's order out of a fight (U4_LOCAT.C CMD_Ready C_7631, CMD_Wear C_7732; U4_Q_N_V.C
 * CMD_NewOrder C_7034), and the one rule of who may ready what (D_2334, by class) that the fight's Ready (combat.ts)
 * and the shop's offer (shops.ts) read too.
 *
 * As Ultima V's port asks (controller first): who by a menu of the party (a party of one straight to the Avatar, as
 * AskChara's "1"), then what from the party's stock by the file's names - its 1985 letter the line's key - a ware the
 * member's class may not ready greyed, the bar resting on it, 1985's refusal (C_75DC: "A Mage may NOT use a Sword") its
 * note. New Order asks the two to exchange, the Avatar never among them (D_21F4: "<name>, You must lead!"). Both 1985
 * versions spent the turn on each, done or not; here a command done spends it, and B at any of its menus none (the
 * port's menus' rule, as Ztats' member menu).
 */

import type { Item } from '../../game/menu.ts';
import { pickMember } from './memberPick.ts';
import { watchWares } from './wareCard.ts';
import { BACK, chooseInPlay, type Back } from './playList.ts';
import type { U4Game } from './game.ts';
import { addStock, stockCap, weaponKind } from './stock.ts';

export type ArmKind = 'weapon' | 'armour';

/** What a command of these needs of the screen: the log, the view (under the menus) and the party's panel again. */
export interface ArmsView {
  say(text: string): void;
  draw(): void;
  panel(): void;
}

const stock = (g: U4Game, kind: ArmKind): number[] => (kind === 'weapon' ? g.s.weapons : g.s.armours);
const names = (g: U4Game, kind: ArmKind): string[] => (kind === 'weapon' ? g.data.exe.weaponNames : g.data.exe.armourNames);
const readied = (g: U4Game, kind: ArmKind, m: number): number => (kind === 'weapon' ? g.s.members[m].weapon : g.s.members[m].armour);

/** D_2334: whether member `m`'s class may ready ware `w` of `kind` (bit 0x80 >> class; Hands and Skin anyone's). */
export function classMay(g: U4Game, kind: ArmKind, m: number, w: number): boolean {
  const masks = kind === 'weapon' ? g.data.exe.weaponClasses : g.data.exe.armourClasses;
  return ((0x80 >> g.s.members[m].cls) & masks[w]) !== 0;
}

/**
 * Ware `w` readied by member `m`: the one put away back in the pack (to its cap, as C_7631 caps it at 99 - stock.ts:
 * a dagger or oil to 999 in Story and Modern), `w` out of it.
 */
export function readyArm(g: U4Game, kind: ArmKind, m: number, w: number): void {
  const held = stock(g, kind);
  const old = readied(g, kind, m);
  if (old !== 0) held[old] = addStock(held[old], 1, stockCap(g.options.rules, kind === 'weapon' ? weaponKind(old) : 'ware'));
  if (w !== 0) held[w]--;
  if (kind === 'weapon') g.s.members[m].weapon = w;
  else g.s.members[m].armour = w;
}

/**
 * What member `m` may ready of `kind`: Hands (or Skin) first, then each ware the party holds with its count, its 1985
 * letter its key; where the class may not, greyed and resting, C_75DC's refusal the note ("a" before a weapon).
 */
export function wareLines(g: U4Game, kind: ArmKind, m: number): (Item & { w: number })[] {
  const t = g.data.exe.arms;
  const held = stock(g, kind);
  const named = names(g, kind);
  const out: (Item & { w: number })[] = [];
  for (let w = 0; w < held.length; w++) {
    if (w !== 0 && held[w] === 0) continue;
    const line: Item & { w: number } = { label: w === 0 ? named[0] : `${named[w]} (${held[w]})`, key: 0x41 + w, w };
    if (!classMay(g, kind, m, w)) {
      const a = kind === 'weapon' ? 'a ' : '';
      Object.assign(line, {
        enabled: false,
        rest: true,
        note: `${t.a}${g.data.exe.classNames[g.s.members[m].cls]}${t.mayNot}${a}${named[w]}`,
      });
    }
    out.push(line);
  }
  return out;
}

/**
 * AskChara ("for:"): a member by menu - their digit the key - or the Avatar alone straight; null on B. `named`, said
 * first, once a member is taken (the command's name, held back till its first question is answered).
 */
async function forWho(g: U4Game, view: ArmsView, start = 0, named = (): void => {}): Promise<number | null> {
  const s = g.s;
  let m = 0;
  if (s.size > 1) {
    m = await pickMember(g, () => view.panel(), 'Who', { start }); // on the party panel (memberPick.ts)
    if (m < 0) return null;
  }
  named();
  view.say(`${g.data.exe.arms.forWho} ${s.members[m].name}`);
  return m;
}

/**
 * CMD_Ready (C_7631) or CMD_Wear (C_7732) out of a fight: who, then what; true once readied, 'held' backed out of - or,
 * asked from a Commands menu (`fromMenu`), BACK: B one level back (playList.ts), from the wares to the member, from the
 * member to that menu, the command named only once its first question is answered.
 */
export function readyCommand(g: U4Game, view: ArmsView, kind: ArmKind): Promise<true | 'held'>;
export function readyCommand(g: U4Game, view: ArmsView, kind: ArmKind, fromMenu: boolean): Promise<true | 'held' | Back>;
export async function readyCommand(g: U4Game, view: ArmsView, kind: ArmKind, fromMenu = false): Promise<true | 'held' | Back> {
  const t = g.data.exe.arms;
  // Asked from a menu, the command is named once its first question is answered, so B there leaves the log as it
  // was: the member - or, for a party of one, the wares, its name and whose then said together as one is taken.
  let named = false;
  const name = (): void => {
    if (!named) view.say(kind === 'weapon' ? t.readyWeapon : t.wearArmour);
    named = true;
  };
  if (!fromMenu) name();
  const late = fromMenu && g.s.size < 2;
  const out = fromMenu ? BACK : 'held';
  for (let m = 0; ; ) {
    const who = late ? 0 : await forWho(g, view, m, name);
    if (who === null) return out;
    m = who;
    const lines = wareLines(g, kind, m);
    // A box low in the view (playList.ts); the bar's ware a card on the panel, weighed against what the member holds
    // (wareCard.ts) - or, where their class may not ready it, why.
    // Titled as the Commands line that opens it, in Ultima V's sentence case (1985's own words stay in the log).
    const title = kind === 'weapon' ? 'Ready weapon' : 'Wear armour';
    const unwatch = watchWares(
      g,
      kind,
      m,
      title,
      lines.map((l) => l.w),
      () => view.panel(),
    );
    let at: number;
    try {
      at = await chooseInPlay(g, title, lines, 0);
    } finally {
      unwatch();
    }
    view.draw();
    if (at < 0) {
      if (g.s.size > 1) continue; // back to the member
      return out;
    }
    if (late) await forWho(g, view, 0, name); // (a party of one: no question, the lines said)
    const w = lines[at].w;
    readyArm(g, kind, m, w);
    view.panel();
    view.say(names(g, kind)[w]);
    return true;
  }
}

/**
 * CMD_NewOrder (C_7034): two of the Avatar's companions exchanged - "Exchange #", then "with #" - by menus of the
 * companions; with fewer than two, 1985's refusal of the only one left to ask ("<name>, You must lead!").
 */
export async function newOrder(g: U4Game, view: ArmsView): Promise<true | 'held'> {
  const t = g.data.exe.arms;
  const s = g.s;
  view.say(t.newOrder);
  if (s.size < 3) {
    view.say(`${s.members[0].name}${t.mustLead}`);
    return true;
  }
  const companions = Array.from({ length: s.size - 1 }, (_, i) => i + 1);
  const ask = async (title: string, among: number[]): Promise<number | null> => {
    const at = await pickMember(g, () => view.panel(), title, { able: (i) => among.includes(i), start: among[0] });
    return at < 0 ? null : at;
  };
  const a = await ask('Exchange', companions);
  if (a === null) return 'held';
  view.say(`${t.exchange}${a + 1}`);
  const b = await ask(
    'With',
    companions.filter((i) => i !== a),
  );
  if (b === null) return 'held';
  view.say(`${t.with.trim()}${b + 1}`);
  // C_6FF9: the two records exchanged whole - name, class, arms - so their looks (kept by class: mirror.ts) go with them.
  [s.members[a], s.members[b]] = [s.members[b], s.members[a]];
  view.draw();
  view.panel();
  return true;
}
