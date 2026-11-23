/**
 * virtue.ts
 *
 * The eight karmas (PARTY.SAV's, U4.H's tParty +0x146: Honesty, Compassion, Valor, Justice, Sacrifice, Honor,
 * Spirituality, Humility), as `docs/u4-virtue-audit.md` settles them with the owner (its section 8): one karma, the
 * DOS game's, and a table of every deed that moves it (DEEDS) - Classic's column the 1985 Apple II's design with the
 * bugs of both versions fixed, Story's and Modern's the owner's - applied through 1985's own rules for going up and
 * down (karma_inc, karma_dec). What throttles a repeatable deed under Story and Modern is the port's own state
 * (VirtueState), kept in the save beside PARTY.SAV and never in it, so a save carried to DOS still plays.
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

/** karma_inc (U4_UTIL.C): up by `n`, 99 at most; a virtue at 0 (an Eighth attained) stays 0. */
export function karmaUp(p: Party, v: number, n: number): void {
  if (p.karma[v]) p.karma[v] = Math.min(99, p.karma[v] + n);
}

/**
 * karma_dec: down by `n`, 1 at least (the PC's unsigned word wrapped: a bug, fixed); from 0, an Eighth is lost
 * (its line AVATAR.EXE's, shrineText.ts lostEighth) and it is 99 less `n`.
 */
export function karmaDown(g: U4Game, v: number, n: number, say: (text: string) => void): void {
  const p = g.s;
  if (p.karma[v] === 0) {
    p.karma[v] = 99;
    say(g.data.exe.shrine.lines.lostEighth);
  }
  p.karma[v] = Math.max(1, p.karma[v] - n);
}

/** A virtue and what a deed does to it: up, down, or (Classic's valor at a victory) 0 or 1 at random ('coin'). */
type Change = readonly [virtue: number, amount: number | 'coin'];

/** A deed: its changes under each rules, and what throttles it (said, for the record; the sites hold the test). */
export interface Deed {
  classic: readonly Change[];
  story: readonly Change[];
  modern: readonly Change[];
  /** Classic's throttle, then Story's and Modern's (the same where one is given). */
  throttle: readonly [classic: string, eased?: string];
}

const same = (changes: readonly Change[], throttle: string, eased?: string): Deed => ({
  classic: changes,
  story: changes,
  modern: changes,
  throttle: eased === undefined ? [throttle] : [throttle, eased],
});
const each = (virtues: readonly number[], amount: number): Change[] => virtues.map((v) => [v, amount] as const);

/**
 * Every deed of 1985 (the audit's section 1, cited routine by routine there), and the owner's (its section 8):
 * decision 2's throttles under Story and Modern; decision 3's last gold (a bug: every mode); decision 8 under Story and
 * Modern - valor a victory, no sacrifice for a companion's death; decision 6 in Modern alone - harm to the innocent, in
 * a fight the party began (its own Attack, or a town its attack turned on it), never one the creatures began.
 */
export const DEEDS = {
  /** C_A163: a Yes to a humility question (a boast). */
  boast: same([[HUMILITY, -5]], 'none'),
  /** C_A163: a No to it. */
  humble: same([[HUMILITY, 10]], "the 16-move tier (the Apple's timer)", 'each asker once a game'),
  /** TLK_give: gold to a beggar. */
  alms: same([[COMPASSION, 2]], "the 16-move tier (the Apple's timer)", 'each beggar once in a hundred moves'),
  /** TLK_give's last gold (both versions' bug, fixed: the vision's and HINTS.TXT's sacrifice; the Apple gave honor). */
  lastGold: same([[SACRIFICE, 3]], 'none'),
  /** CMD_Attack: anyone in a town, or a creature not evil (the Apple II's 5/3/3). */
  attackInnocent: same(
    [
      [COMPASSION, -5],
      [JUSTICE, -3],
      [HONOR, -3],
    ],
    'none',
  ),
  /** C_722F: a town's own chest. */
  townChest: same(each([HONESTY, JUSTICE, HONOR], -1), 'none'),
  /** C_7962: a member off the field at full hit points, the foe evil. */
  fleeUnhurt: same(each([VALOR, SACRIFICE], -2), "a wandering creature's fight only (MOD_COMBAT)"),
  /** C_837A: all fled, the foe evil ("Battle is lost!"). */
  battleLost: same([[VALOR, -2]], 'none'),
  /** C_837A: all fled, the foe not evil. */
  fledInnocent: same(each([COMPASSION, JUSTICE], 2), 'none', 'none of them harmed, once in a hundred moves'),
  /** C_9C56: a foe not evil flees. */
  foeFlees: same(each([COMPASSION, JUSTICE], 1), 'none'),
  /** C_837A: "Victory!" over an evil foe. */
  victory: { classic: [[VALOR, 'coin']], story: [[VALOR, 1]], modern: [[VALOR, 1]], throttle: ['none'] },
  /** A room of evil foes left with all of them dead (the owner's dungeon decision 6: 1985's rooms never say "Victory!"). */
  roomCleared: {
    classic: [],
    story: [],
    modern: [[VALOR, 1]],
    throttle: ['a room left cleared stays empty for the trip (decision 5)'],
  },
  /** C_96B9: a member killed. */
  memberKilled: { classic: [[SACRIFICE, 1]], story: [], modern: [], throttle: ['none'] },
  /** COM_DoDamage: a creature not evil killed by the party in a fight it began (Modern's: Justice's third vision). */
  killCreature: { classic: [], story: [], modern: [[COMPASSION, -2]], throttle: ['a fight the party began'] },
  /** COM_DoDamage: a townsman killed by the party in a fight it began (Modern's). */
  killTownsman: {
    classic: [],
    story: [],
    modern: [
      [COMPASSION, -5],
      [JUSTICE, -5],
    ],
    throttle: ['a fight the party began'],
  },
  /** SHP_reagent: reagents bought. */
  reagents: same(each([HONESTY, JUSTICE, HONOR], 2), 'none', 'once a visit to the town, never for a short payment'),
  /** SHP_reagent: reagents paid short (the Apple II's 4). */
  reagentsShort: same(each([HONESTY, JUSTICE, HONOR], -4), 'none'),
  /** C_DBF5: blood given. */
  blood: same([[SACRIFICE, 5]], 'none (asked at every goodbye)', 'asked once in a hundred moves'),
  /** C_DBF5: blood refused. */
  bloodRefused: same([[SACRIFICE, -5]], 'none (asked at every goodbye)', 'asked once in a hundred moves'),
  /** SHP_hawkwind's farewell. */
  hawkwind: same([[SPIRITUALITY, 3]], "the shrine's hundred moves (f_1ea)", 'his own hundred moves'),
  /** C_8D4B: "You find...". */
  find: same([[HONOR, 5]], 'each thing once (a reagent once a tier)'),
  /** C_05CE: the skull held aloft. */
  skullAloft: same(each(ALL, -5), 'none'),
  /** C_05CE: the skull cast into the Abyss. */
  skullCast: same(each(ALL, 10), 'once'),
  /** C_E72C: a cycle meditated (3 a cycle). */
  meditation: same([[SPIRITUALITY, 3]], "the shrine's hundred moves (f_1ea)"),
  /** C_E72C: a wrong mantra. */
  wrongMantra: same([[SPIRITUALITY, -3]], 'the hundred moves spent', 'the hundred moves given back'),
} as const satisfies Record<string, Deed>;

export type DeedName = keyof typeof DEEDS;

/** Whether the rules are eased (Story or Modern), whose throttles are the owner's. */
export const easedKarma = (rules: Rules): boolean => rules !== 'classic';

/**
 * A deed done, `times` over (a meditation's cycles): each of its changes under the game's rules, up by karma_inc and
 * down by karma_dec - an Eighth lost said by `say`.
 */
export function deed(g: U4Game, name: DeedName, say: (text: string) => void, times = 1): void {
  const s = g.s;
  for (const [v, amount] of DEEDS[name][g.options.rules]) {
    const n = (amount === 'coin' ? g.random(0, 255) & 1 : amount) * times;
    if (n > 0) karmaUp(s, v, n);
    else if (n < 0) karmaDown(g, v, -n, say);
  }
}

/** The virtues a deed may lower under the game's rules: what may lose an Eighth. */
export function lowers(g: U4Game, name: DeedName): number[] {
  return DEEDS[name][g.options.rules].filter(([, a]) => typeof a === 'number' && a < 0).map(([v]) => v);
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

/** The port's own throttles for Story's and Modern's deeds (decision 2, 7), kept in the save beside PARTY.SAV. */
export interface VirtueState {
  /** Each beggar's last paid hundred moves, by "<place>.<record>". */
  alms: Record<string, number>;
  /** The humility askers whose No has counted, "<place>.<record>". */
  humble: string[];
  /** The hundred moves blood was last asked in (-1: never). */
  blood: number;
  /** Hawkwind's own hundred moves, last paid in (-1: never). */
  hawkwind: number;
  /** The hundred moves fleeing the innocent last paid in (-1: never). */
  fled: number;
  /** Whether this visit to the town has had its reagents paid for in karma (the owner's: once a visit to the town). */
  reagents: boolean;
  /**
   * Story's and Modern's tier (moves & 0xF0) each of nightshade and mandrake was last found in, -1 never (the owner's
   * ruling after 12d: each its own; Classic keeps PARTY.SAV's one, search.ts reagentReady).
   */
  found: [nightshade: number, mandrake: number];
}

export const newVirtueState = (): VirtueState => ({
  alms: {},
  humble: [],
  blood: -1,
  hawkwind: -1,
  fled: -1,
  reagents: false,
  found: [-1, -1],
});

/** A save's virtue state as far as it is sound; a fresh one for what is not (older saves have none). */
export function validVirtueState(d: unknown): VirtueState {
  const v = newVirtueState();
  if (!d || typeof d !== 'object') return v;
  const o = d as Partial<Record<keyof VirtueState, unknown>>;
  const num = (x: unknown): number => (typeof x === 'number' && Number.isInteger(x) ? x : -1);
  if (o.alms && typeof o.alms === 'object')
    for (const [k, n] of Object.entries(o.alms as Record<string, unknown>)) if (typeof n === 'number') v.alms[k] = n;
  if (Array.isArray(o.humble)) v.humble = o.humble.filter((k): k is string => typeof k === 'string');
  v.blood = num(o.blood);
  v.hawkwind = num(o.hawkwind);
  v.fled = num(o.fled);
  v.reagents = o.reagents === true;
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
