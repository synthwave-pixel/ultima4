/**
 * virtue.ts
 *
 * The eight karmas (PARTY.SAV's, U4.H's tParty +0x146: Honesty, Compassion, Valor, Justice, Sacrifice, Honor,
 * Spirituality, Humility). Two systems run side by side in every mode (the modern karma's spec, "Two systems"):
 * Classic's - 1985's numbers, moved by the table of every deed (DEEDS: the 1985 Apple II's design with the bugs of
 * both versions fixed, `docs/u4-virtue-audit.md`) through 1985's own rules for going up and down (karma_inc,
 * karma_dec), each deed throttled as Classic throttles it - and the new model's (karma/engine.ts), which Story and
 * Modern read. g.s.karma holds the live system's numbers; the record (karma/record.ts) the other's.
 */

import { choose } from '../../game/menu.ts';
import type { Rules } from '../../game/settings.ts';
import type { Party } from '../state/party.ts';
import { U4_OWN } from '../ui/fonts.ts';
import type { U4Game } from './game.ts';

export const HONESTY = 0;
export const COMPASSION = 1;
export const VALOR = 2;
export const JUSTICE = 3;
export const SACRIFICE = 4;
export const HONOR = 5;
export const SPIRITUALITY = 6;
export const HUMILITY = 7;
const ALL = [HONESTY, COMPASSION, VALOR, JUSTICE, SACRIFICE, HONOR, SPIRITUALITY, HUMILITY];

/** karma_inc (U4_UTIL.C): virtue v of `karma` (Classic's eight) up by `n`, 99 at most; one at 0 (an Eighth) stays 0. */
export function karmaUp(karma: number[], v: number, n: number): void {
  if (karma[v]) karma[v] = Math.min(99, karma[v] + n);
}

/**
 * karma_dec: virtue v of `karma` (Classic's eight, live in g.s.karma) down by `n`, 1 at least (the PC's unsigned word
 * wrapped: a bug, fixed); from 0, an Eighth is lost (its line AVATAR.EXE's, shrineText.ts lostEighth, and the record's
 * shared Eighth with it) and it is 99 less `n`.
 */
export function karmaDown(g: U4Game, karma: number[], v: number, n: number, say: (text: string) => void): void {
  if (karma[v] === 0) {
    karma[v] = 99;
    g.karma.elevated[v] = false;
    say(g.data.exe.shrine.lines.lostEighth);
  }
  karma[v] = Math.max(1, karma[v] - n);
}

/** A virtue and what a deed does to it: up, down, or (Classic's valor at a victory) 0 or 1 at random ('coin'). */
type Change = readonly [virtue: number, amount: number | 'coin'];

/** A deed: its changes to Classic's numbers, and what throttles it (said, for the record; the sites hold the test). */
export interface Deed {
  classic: readonly Change[];
  throttle: string;
}

const deedOf = (classic: readonly Change[], throttle: string): Deed => ({ classic, throttle });
const each = (virtues: readonly number[], amount: number): Change[] => virtues.map((v) => [v, amount] as const);

/**
 * Every deed of 1985 (the audit's section 1, cited routine by routine there): Classic's column, applied in every mode
 * (Story's and Modern's karma is the new model's, karma/engine.ts).
 */
export const DEEDS = {
  /** C_A163: a Yes to a humility question (a boast). */
  boast: deedOf([[HUMILITY, -5]], 'none'),
  /** C_A163: a No to it. */
  humble: deedOf([[HUMILITY, 10]], "the 16-move tier (the Apple's timer)"),
  /** TLK_give: gold to a beggar. */
  alms: deedOf([[COMPASSION, 2]], "the 16-move tier (the Apple's timer)"),
  /** TLK_give's last gold (both versions' bug, fixed: the vision's and HINTS.TXT's sacrifice; the Apple gave honor). */
  lastGold: deedOf([[SACRIFICE, 3]], 'none'),
  /** CMD_Attack: anyone in a town, or a creature not evil (the Apple II's 5/3/3). */
  attackInnocent: deedOf(
    [
      [COMPASSION, -5],
      [JUSTICE, -3],
      [HONOR, -3],
    ],
    'none',
  ),
  /** C_722F: a town's own chest. */
  townChest: deedOf(each([HONESTY, JUSTICE, HONOR], -1), 'none'),
  /** C_7962: a member off the field at full hit points, the foe evil. */
  fleeUnhurt: deedOf(each([VALOR, SACRIFICE], -2), "a wandering creature's fight only (MOD_COMBAT)"),
  /** C_837A: all fled, the foe evil ("Battle is lost!"). */
  battleLost: deedOf([[VALOR, -2]], 'none'),
  /** C_837A: all fled, the foe not evil. */
  fledInnocent: deedOf(each([COMPASSION, JUSTICE], 2), 'none'),
  /** C_9C56: a foe not evil flees. */
  foeFlees: deedOf(each([COMPASSION, JUSTICE], 1), 'none'),
  /** C_837A: "Victory!" over an evil foe. */
  victory: deedOf([[VALOR, 'coin']], 'none'),
  /** C_96B9: a member killed. */
  memberKilled: deedOf([[SACRIFICE, 1]], 'none'),
  /** SHP_reagent: reagents bought. */
  reagents: deedOf(each([HONESTY, JUSTICE, HONOR], 2), 'none'),
  /** SHP_reagent: reagents paid short (the Apple II's 4). */
  reagentsShort: deedOf(each([HONESTY, JUSTICE, HONOR], -4), 'none'),
  /** C_DBF5: blood given. */
  blood: deedOf([[SACRIFICE, 5]], 'none (asked at every goodbye)'),
  /** C_DBF5: blood refused. */
  bloodRefused: deedOf([[SACRIFICE, -5]], 'none (asked at every goodbye)'),
  /** SHP_hawkwind's farewell. */
  hawkwind: deedOf([[SPIRITUALITY, 3]], "the shrine's hundred moves (f_1ea)"),
  /** C_8D4B: "You find...". */
  find: deedOf([[HONOR, 5]], 'each thing once (a reagent once a tier)'),
  /** C_05CE: the skull held aloft. */
  skullAloft: deedOf(each(ALL, -5), 'none'),
  /** C_05CE: the skull cast into the Abyss. */
  skullCast: deedOf(each(ALL, 10), 'once'),
  /** C_E72C: a cycle meditated (3 a cycle). */
  meditation: deedOf([[SPIRITUALITY, 3]], "the shrine's hundred moves (f_1ea)"),
  /** C_E72C: a wrong mantra. */
  wrongMantra: deedOf([[SPIRITUALITY, -3]], 'the hundred moves spent'),
} as const satisfies Record<string, Deed>;

export type DeedName = keyof typeof DEEDS;

/** Whether the rules are eased (Story or Modern): the owner's game rules (their karma is the new model's). */
export const easedKarma = (rules: Rules): boolean => rules !== 'classic';

/**
 * A deed done, `times` over (a meditation's cycles): Classic's column, in every mode, to Classic's numbers - g.s.karma
 * while Classic is live, else the record's - up by karma_inc and down by karma_dec, an Eighth lost said by `say`. Not
 * live, Classic's numbers leave an Eighth alone (only the live system loses one). Every site calls it as Classic would,
 * with Classic's throttles, whatever the rules.
 */
export function deed(g: U4Game, name: DeedName, say: (text: string) => void, times = 1): void {
  const live = g.karma.live === 'classic';
  const karma = live ? g.s.karma : g.karma.classic;
  for (const [v, amount] of DEEDS[name].classic) {
    const n = (amount === 'coin' ? g.random(0, 255) & 1 : amount) * times;
    if (n > 0) karmaUp(karma, v, n);
    else if (n < 0 && (live || karma[v] !== 0)) karmaDown(g, karma, v, -n, say);
  }
}

/** The virtues a deed may lower (Classic's column): what may lose an Eighth. */
export function lowers(_g: U4Game, name: DeedName): number[] {
  return DEEDS[name].classic.filter(([, a]) => typeof a === 'number' && a < 0).map(([v]) => v);
}

/** Whether an act lowering `virtues` would lose an Eighth: one of them is 0 (karma_dec's "Thou hast lost an Eighth!"). */
export const eighthAtRisk = (g: U4Game, virtues: readonly number[]): boolean => virtues.some((v) => g.s.karma[v] === 0);

/**
 * Story's question before an act that would lose an Eighth (decision 5, the port's words): "Lose an Eighth?", No first
 * (B is No too), each virtue at stake named. True to go on: always in Classic and Modern, and where nothing is at
 * stake. Never asked of what 1985 hides (a mantra's rightness).
 */
export async function keepsEighth(g: U4Game, virtues: readonly number[]): Promise<boolean> {
  if (g.options.rules !== 'story' || !eighthAtRisk(g, virtues)) return true;
  const names = virtues.filter((v) => g.s.karma[v] === 0).map((v) => g.data.exe.names[151 + v]);
  const note = `${names.join(', ')}: thine Eighth of Avatarhood would be lost.`;
  const i = await choose(g, 'Lose an Eighth?', [
    { label: 'No', note },
    { label: 'Yes, lose it', note },
  ]);
  return i === 1;
}

/** Story's and Modern's mark on an act that costs karma (decision 5: as the port's Attack!, Steal chest, Skull!). */
export const marksCost = (g: U4Game): boolean => easedKarma(g.options.rules);

/** The hundred moves now (the shrines' and Hawkwind's tier, `moves / 100` as f_1ea holds it). */
export const hundred = (s: Party): number => Math.floor(s.moves / 100) & 0xffff;

/** The port's own state of the virtues' rules, kept in the save beside PARTY.SAV. */
export interface VirtueState {
  /**
   * Classic's Hawkwind farewell: the hundred moves it last paid in (-1: never), under Story and Modern. Classic's
   * throttle is f_1ea, the shrine's, which the farewell sets; Story and Modern keep f_1ea the shrine's alone (decision
   * 7: his farewell never leaves a party "still weary"), so Classic's column keeps its own part of it here.
   */
  hawkwind: number;
  /**
   * The hundred moves the healer last asked for blood in, under Story and Modern (-1: never): they ask once in a
   * hundred moves (decision 2's asking cadence, not a karma limit); Classic at every goodbye, as 1985.
   */
  blood: number;
  /**
   * Story's and Modern's tier (moves & 0xF0) each of nightshade and mandrake was last found in, -1 never (the owner's
   * ruling after 12d: each its own; Classic keeps PARTY.SAV's one, search.ts reagentReady).
   */
  found: [nightshade: number, mandrake: number];
}

export const newVirtueState = (): VirtueState => ({ hawkwind: -1, blood: -1, found: [-1, -1] });

/**
 * A save's virtue state as far as it is sound; a fresh one for what is not (older saves have none). An older save's
 * throttles of Story's and Modern's deeds (alms, humble, fled, reagents: retired with those columns) are passed
 * over.
 */
export function validVirtueState(d: unknown): VirtueState {
  const v = newVirtueState();
  if (!d || typeof d !== 'object') return v;
  const o = d as Partial<Record<keyof VirtueState, unknown>>;
  const num = (x: unknown): number => (typeof x === 'number' && Number.isInteger(x) ? x : -1);
  v.hawkwind = num(o.hawkwind);
  v.blood = num(o.blood);
  if (Array.isArray(o.found)) v.found = [num(o.found[0]), num(o.found[1])];
  return v;
}

/**
 * A virtue's band, as Hawkwind's counsel reads it (SHP_hawkwind: under 20, 40, 60, 99, and 99), in a word of the
 * port's (decision 4: Ready at 99, the shrine's three cycles' mark); null for an Eighth (the ankh). No number: 1985
 * never showed one (its debug readout aside), and the port shows them only to the dev cheats.
 */
export function bandWord(karma: number): string | null {
  if (karma === 0) return null;
  return ['Astray', 'Wavering', 'Seeking', 'Steadfast', 'Ready'][karma < 20 ? 0 : karma < 40 ? 1 : karma < 60 ? 2 : karma < 99 ? 3 : 4];
}

/** Ultima IV's own ankh (CHARSET's 0, in U4_OWN: the font the moons and the prompt are drawn in). */
const ANKH = 0x00;
/** The view's text cells (8 pixels each, inside the frame). */
const VIEW = { left: 1, top: 1, right: 22, bottom: 22 };
/**
 * Each virtue's name at column 2 and its band under it, indented: the longest name and band side by side
 * ("Spirituality", "Steadfast") would be the view's whole width, run together and onto the frame.
 */
const NAME_AT = 2;
const WORD_AT = 4;
const TITLE_ROW = 2;
const FIRST_ROW = 4;

/**
 * The Virtues (the port's, decision 4: from A's menu, every mode, no turn): the eight in the view, each with its band
 * word or the ankh of an Eighth, till a key is pressed; then the view again.
 */
export async function showVirtues(g: U4Game, view: { draw(): void; idle?(): void }): Promise<void> {
  const t = g.text;
  const was = t.current;
  t.select(0);
  t.clearArea(VIEW.left, VIEW.top, VIEW.right, VIEW.bottom);
  const title = 'Virtues';
  t.moveTo(VIEW.left + ((VIEW.right - VIEW.left + 1 - title.length) >> 1), TITLE_ROW);
  g.print(title);
  ALL.forEach((v) => {
    const row = FIRST_ROW + v * 2;
    t.moveTo(NAME_AT, row);
    g.print(g.data.exe.names[151 + v]);
    t.moveTo(WORD_AT, row + 1);
    const word = bandWord(g.s.karma[v]);
    if (word !== null) g.print(word);
    else {
      t.font = U4_OWN;
      g.printChar(ANKH);
      t.font = 0;
    }
  });
  t.select(was);
  g.p.flushKeys();
  await g.p.waitKey(() => view.idle?.());
  view.draw();
}
