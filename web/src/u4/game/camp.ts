/**
 * camp.ts
 *
 * Hole up & Camp (U4_HOLE.C): in Britannia, on foot ("Not Here!" in a place, "Only on foot!"), the party lies down on
 * CAMP.CON's field - each member alive asleep at their place - and rests ("Resting..."). One time in eight it is
 * ambushed (C_8A5A: "Ambushed!", one of D_26B8's eight creatures, those Good put to sleep, a fight on the camp's field);
 * else, once in each hundred moves (Party.f_1e6), each member alive is woken and healed and their magic made full
 * ("Players Healed!") - and in the same hundred moves, "No effect.". Both 1985 versions alike, but for the night's
 * hit points, the Apple II's (docs/fixing-1985.md, "Items"): 99 and a roll of BCD 0x77 (0-77 by its digits), the PC
 * having read the Apple's 0x77 as binary (0-119). The poisoned stay poisoned, the dead dead (both).
 *
 * After an ambush won, both 1985 versions leave a chest where the camp was, from a ground byte the camp never set
 * (C_8283's D_946C; the Apple's pre_combat_tile): the port judges the camp's own square, for a creature that carries
 * one. In a dungeon 1985 camps on CAMP.DNG (plan 7).
 */

import { K, Pad } from '../../game/io.ts';
import type { Item } from '../../game/menu.ts';
import { starvation } from '../../game/settings.ts';
import { readCombatMap } from '../data/combatMaps.ts';
import { auraTurn } from './aura.ts';
import { underParty } from './battle.ts';
import { startFight, type CombatView } from './combat.ts';
import { foesTurn } from './foes.ts';
import type { U4Game } from './game.ts';
import { paid } from './karma/engine.ts';
import { logMark } from './karma/tint.ts';
import { padKey } from './keyboardPad.ts';
import { GATE_OPEN, type Moons } from './moons.ts';
import { reagentGround, reagentReady, reagentReadyAt } from './search.ts';

/** Mandrake's reagent (search.ts). */
const MANDRAKE = 7;
import { playSetPiece } from './music.ts';
import { endTurn, manaCap, ON_FOOT } from './move.ts';
import { chooseInPlay } from './playList.ts';
import { easedKarma } from './virtue.ts';

/** What the camp needs of the play screen: the log, the panel, a still view in place of the map, a fight's screen. */
export interface CampView {
  say(text: string): void;
  panel(): void;
  /** The view shows `tiles` (11x11) till it is given back (null); `ground` the field under its sleepers. */
  show(tiles: Uint8Array | null, ground?: Uint8Array): void;
  combat: CombatView;
  /** Britannia's moons (play.ts), for the gate's lines; none below. */
  moons?(): Moons | null;
  /** The clock's turn as a wait passes it: the wind and the moons above (play.ts tick), the light below. */
  clock?(): void;
  /** A party camped on an open gate, through it once its wait is over (move.ts throughGate). */
  throughGate?(): Promise<void>;
}

/**
 * Whether a camp now would mend anyone (Ultima V's targets.ts campWanted; the owner's, 2026-11-27): where one may be
 * made - Britannia or below, on foot, out of a fight - a new hundred moves since the last (a camp within the same says
 * "No effect."), and someone hurt, short of magic, or asleep. A's menu then leads with Hole up.
 */
export function campWanted(g: U4Game): boolean {
  const s = g.s;
  if (g.battle !== null || (!g.inDungeon && s.location !== 0) || s.transport !== ON_FOOT) return false;
  if (!campRested(g)) return false;
  for (let i = 0; i < s.size; i++) {
    const m = s.members[i];
    if (!alive(m.status)) continue;
    if (m.status === 'S' || m.hp < m.maxHp || m.mp < manaCap(m.cls, m.int)) return true;
  }
  return false;
}

/** Whether a camp now would be a rest at all: a new hundred moves since the last (else "No effect."). */
export const campRested = (g: U4Game): boolean => hundred(g.s.moves) !== g.s.lastCamp;

/** A's menu's note on Hole up where a camp now would heal nothing (the rest taken this hundred moves). */
export const NO_REST_YET = 'Rested lately: a camp now would heal no one.';

/**
 * A's menu's note on Hole up, where a camp now would not heal at once: Classic's, none to be had; Story's and Modern's,
 * when Until Rested's wait would (the timed camp). None where it would heal now.
 */
export function restNote(g: U4Game): string | undefined {
  if (campRested(g)) return undefined;
  return easedKarma(g.options.rules) ? `Rested lately: heals in ${untilRested(g)} turns.` : NO_REST_YET;
}

/** TIL_38: a member asleep. */
const SLEEPER = 0x38;
/** How long "Resting..." is shown, in ms (u_delay; the Apple's 0x4B passes of the view). */
const REST_MS = 1000;
/** The Apple's mask on the night's roll, read as BCD (HOLE.s increase_hp). */
const NIGHT_MASK = 0x77;
const NIGHT = 99;

const alive = (status: string): boolean => status === 'G' || status === 'P' || status === 'S';
/** A BCD byte's value (the Apple's sums). */
const bcd = (b: number): number => (b >> 4) * 10 + (b & 15);
/** Party.f_1e6: the hundred of the moves the party last rested in (a 16-bit field). */
const hundred = (moves: number): number => Math.floor(moves / 100) & 0xffff;

/** What a timed camp waits for (the owner's, 2026-12-09: docs/superpowers/specs/2026-12-09-u4-timed-camp-design.md). */
export type WaitKind = 'rested' | 'short' | 'long' | 'phase' | 'gate' | 'dark';

/** A line of the camp's list: what it waits for, its turns, the line as shown, its card. */
export interface CampWait {
  kind: WaitKind;
  name: string;
  /** The turns the wait passes before the camp's own (0: Until Rested, the rest had at once). */
  turns: number;
  label: string;
  note: string;
  /** Grey, still to be chosen: Next Phase where the gate closes first. */
  dim: boolean;
}

/** A Short Wait's turns, and a Long Wait's. */
const SHORT = 20;
const LONG = 100;
/** The longest a gate is waited for: Trammel's round, eight phases of 64 turns. */
const ROUND = 512;
/** How long a turn of a wait is shown, in ms. */
const TURN_MS = 20;
/** A line's name and its turns, in a column at the list's right. */
const COLUMN = 13;

/** The turns till the hundred after this one (a rest's), or 0 where a new hundred has come since the last camp. */
function untilRested(g: U4Game): number {
  const s = g.s;
  return campRested(g) ? 0 : 100 - (s.moves % 100);
}

/** The moongate site (0-7) the party stands on or beside, above ground; -1 for none. */
function gateSite(g: U4Game): number {
  const s = g.s;
  if (g.inDungeon || s.location !== 0) return -1;
  const near = (a: number, b: number): boolean => {
    const d = (a - b) & 0xff;
    return d <= 1 || d === 0xff;
  };
  return g.data.exe.moongates.findIndex(([x, y]) => near(s.x, x) && near(s.y, y));
}

const openAt = (m: Moons, [x, y]: readonly [number, number]): boolean => m.gateTile === GATE_OPEN && m.gateX === x && m.gateY === y;

/** The phases a copy of the moons is stepped with: none of the party's. */
const scratch = (): { trammel: number; felucca: number } => ({ trammel: 0, felucca: 0 });

/** The turns till Felucca's next phase, and whether the gate at `site` is gone before it (its last). */
function untilPhase(g: U4Game, m: Moons, site: readonly [number, number]): { turns: number; closes: boolean } {
  const c = m.copy();
  const p = scratch();
  const from = c.feluccaPhase;
  let closes = false;
  for (let n = 1; n <= ROUND; n++) {
    c.step(p, g.data.exe.moongates);
    if (!openAt(c, site)) closes = true;
    if (c.feluccaPhase !== from) return { turns: n, closes };
  }
  return { turns: ROUND, closes: true };
}

/** The turns till the gate at `site` stands open. */
function untilOpen(g: U4Game, m: Moons, site: readonly [number, number]): number {
  const c = m.copy();
  const p = scratch();
  for (let n = 1; n <= ROUND + 8; n++) {
    c.step(p, g.data.exe.moongates);
    if (openAt(c, site)) return n;
  }
  return ROUND;
}

/**
 * The turns to wait on reagent `which`'s ground till it is there to be found (search.ts reagentReadyAt: both moons new,
 * its tier not yet searched) after the camp's own turn - the wait's last turn and the camp's both passed, the search
 * the next; null where none comes within two of Trammel's rounds.
 */
function untilDark(g: U4Game, m: Moons, which: number): number | null {
  const c = m.copy();
  const p = scratch();
  for (let n = 1; n <= 2 * ROUND; n++) {
    c.step(p, g.data.exe.moongates);
    if (reagentReadyAt(g, which, g.s.moves + n, p)) return n - 1;
  }
  return null;
}

/**
 * The turns into a wait of `turns` from `moves` at which another ambush is rolled: each hundred it reaches after the
 * first (the owner's: today's 1 in 8 as the camp begins, one more for each further hundred).
 */
export function furtherHundreds(moves: number, turns: number): number[] {
  const out: number[] = [];
  let first = true;
  for (let n = 1; n <= turns; n++)
    if ((moves + n) % 100 === 0) {
      if (!first) out.push(n);
      first = false;
    }
  return out;
}

/** What a wait of `turns` comes to, for its card: the heal, the food, poison. */
function waitNote(g: U4Game, turns: number, extra: string[] = []): string {
  const s = g.s;
  const out = [...extra];
  const heal = untilRested(g);
  if (heal === 0) out.push('Heals now.');
  else if (heal <= turns) out.push(`Heals in ${heal} turns.`);
  const out1 = foodOut(g);
  if (out1 <= turns) out.push(`Food runs out in ${out1} turns.`);
  else out.push(`Food after: ${Math.floor((s.food - s.size * turns) / 100)}.`);
  if (s.members.slice(0, s.size).some((m) => m.status === 'P')) out.push('Poisoned: 2 a turn.');
  return out.join(' ');
}

/** The turn the food runs out on (move.ts endTurn: the party's size eaten a turn, in hundredths). */
function foodOut(g: U4Game): number {
  const s = g.s;
  return Math.floor(s.food / Math.max(1, s.size)) + 1;
}

/** The timed camp's lines (Story and Modern), as they stand now. */
export function campWaits(g: U4Game, view: CampView): CampWait[] {
  const line = (kind: WaitKind, name: string, turns: number, extra: string[] = [], dim = false): CampWait => ({
    kind,
    name,
    turns,
    label: name.padEnd(COLUMN) + (turns === 0 ? 'Now' : String(turns)).padStart(3),
    note: waitNote(g, turns, extra),
    dim,
  });
  const out = [line('rested', 'Until Rested', untilRested(g)), line('short', 'Short Wait', SHORT), line('long', 'Long Wait', LONG)];
  const m = view.moons?.() ?? null;
  const site = m ? gateSite(g) : -1;
  if (m && site >= 0) {
    const at = g.data.exe.moongates[site];
    if (openAt(m, at)) {
      const { turns, closes } = untilPhase(g, m, at);
      out.push(line('phase', 'Next Phase', turns, closes ? ['This gate closes first.'] : [], closes));
    } else if (g.journal.gates.includes(site)) out.push(line('gate', 'Gate Opens', untilOpen(g, m, at)));
  }
  // On nightshade's or mandrake's ground, not there to be found now: the wait till the moons are both dark (playtest
  // F35; the owner's, 2026-12-18) - the reagent's search the turn after the camp.
  const which = m ? reagentGround(g) : null;
  const dark = m && which !== null && !reagentReady(g, which) ? untilDark(g, m, which) : null;
  if (dark !== null) out.push(line('dark', 'Moons Dark', dark, [`Then search for the ${which === MANDRAKE ? 'mandrake' : 'nightshade'}.`]));
  return out;
}

/**
 * The timed camp's question (Story and Modern): what to wait for, and where hunger would hurt (Modern) and the food run
 * out, whether to camp all the same. Null for none (B): no camp made.
 */
async function waitAsked(g: U4Game, view: CampView): Promise<CampWait | null> {
  const panel = (): void => view.panel();
  for (;;) {
    const waits = campWaits(g, view);
    const items: Item[] = waits.map((w) => ({ label: w.label, note: w.note, dim: w.dim }));
    const gate = waits.findIndex((w) => w.kind === 'phase' || w.kind === 'gate' || w.kind === 'dark');
    const i = await chooseInPlay(g, 'Camp', items, Math.max(0, gate), panel);
    if (i < 0) return null;
    const w = waits[i];
    const out = foodOut(g);
    if (starvation(g.options) === 'damage' && out <= w.turns) {
      const note = `Food runs out in ${out} turns.`;
      const yes = await chooseInPlay(
        g,
        'Food runs out',
        [
          { label: 'No', note },
          { label: 'Camp anyway', note },
        ],
        0,
        panel,
      );
      if (yes !== 1) continue;
    }
    return w;
  }
}

/** Whether B (or Escape) was pressed while the party slept: woken. */
function woken(g: U4Game): boolean {
  let woke = false;
  for (let k = g.p.pollKey(); k !== 0; k = g.p.pollKey()) if (k === K.Escape || padKey(g, k) === Pad.B) woke = true;
  return woke;
}

/**
 * CMD_HoleUp: the camp - its rest, or its ambush. In Story and Modern a wait first (waitAsked): its turns passed one by
 * one as Pass passes them, the creatures still, the rest at each new hundred, an ambush rolled again at each further
 * one; on the gate it waited for, the party through it. False where B backed out of the question: no turn spent.
 */
export async function holeUp(g: U4Game, view: CampView): Promise<boolean> {
  const s = g.s;
  const t = g.data.exe.items;
  const l = t.camp.lines;
  const say = (text: string): void => view.say(text);
  say(l.holeUp);
  if (!g.inDungeon && s.location !== 0) return (say(t.common.notHere), true);
  if (s.transport !== ON_FOOT) return (say(t.common.onlyOnFoot), true);
  const wait = easedKarma(g.options.rules) ? await waitAsked(g, view) : null;
  if (easedKarma(g.options.rules) && wait === null) return false;
  if (wait) say(wait.name);
  // CAMP.DNG in a dungeon: plan 7's.
  const field = g.inDungeon ? t.camp.fields.dungeon : t.camp.fields.outdoors;
  const con = readCombatMap(g.data.files.get(field));
  const tiles = con.map.slice();
  for (let i = 0; i < s.size; i++) if (alive(s.members[i].status)) tiles[con.partyY[i] * 11 + con.partyX[i]] = SLEEPER;
  view.show(tiles, con.map);
  playSetPiece(g, 'camp'); // silent while camped (music.ts)
  view.panel();
  say(l.resting);
  await g.p.sleep(REST_MS);
  if ((g.random(0, 255) & 7) === 0) return (await ambush(g, view, field), true);
  // A long wait rests at each new hundred, said the first time only (the log not filled with it).
  let healed = false;
  const heal = (): void => {
    rest(g, healed ? () => {} : say);
    healed = true;
  };
  if (hundred(s.moves) !== s.lastCamp) heal();
  else if (!wait) say(l.noEffect);
  if (wait) {
    const rolls = furtherHundreds(s.moves, wait.turns);
    for (let n = 1; n <= wait.turns; n++) {
      campTurn(g, view);
      await g.p.sleep(TURN_MS);
      if (rolls.includes(n) && (g.random(0, 255) & 7) === 0) return (await ambush(g, view, field), true);
      if (hundred(s.moves) !== s.lastCamp) heal();
      if (woken(g)) break;
    }
  }
  view.show(null);
  view.panel();
  const m = view.moons?.();
  if (wait && (wait.kind === 'phase' || wait.kind === 'gate') && m && m.gateTile === GATE_OPEN && m.gateX === s.x && m.gateY === s.y)
    await view.throughGate?.();
  return true;
}

/** A night's rest (CMD_HoleUp's): each member alive woken, healed and their magic made full - once in a hundred moves. */
function rest(g: U4Game, say: (text: string) => void): void {
  const s = g.s;
  s.lastCamp = hundred(s.moves);
  for (let i = s.size - 1; i >= 0; i--) {
    const m = s.members[i];
    if (!alive(m.status)) continue;
    if (m.status === 'S') m.status = 'G';
    // The Apple's BCD roll in Classic; the PC's binary one (0-119) in Story and Modern (the owner's).
    const roll = g.random(0, 255) & NIGHT_MASK;
    m.hp = Math.min(m.maxHp, m.hp + (g.options.rules === 'classic' ? bcd(roll) : roll) + NIGHT);
    m.mp = manaCap(m.cls, m.int);
  }
  const since = logMark(g);
  say(g.data.exe.items.camp.lines.healed);
  paid(g, 'a:camp', say, since); // the first camp that rested the party (karma/engine.ts)
}

/**
 * A turn of a wait, as Pass passes one (move.ts endTurn; dungeon.ts dungeonTurn below), the creatures' steps left out:
 * sleepers waking, poison, food ("Starving!!!"), magic back, the moves; the spell's count; the clock's (CampView.clock).
 */
function campTurn(g: U4Game, view: CampView): void {
  const { starved } = endTurn(g.s, (m) => g.random(0, 255) & m, g.options.rules, !g.inDungeon);
  if (starved) view.say('Starving!!!');
  auraTurn(g);
  view.clock?.();
  view.panel();
}

/**
 * C_8A5A: "Ambushed!", a creature of D_26B8's eight, those Good asleep, and the fight on the camp's field (C_7FD7) -
 * won, a chest left at the camp for a creature that carries one (C_8283); lost, Lord British's raising.
 */
async function ambush(g: U4Game, view: CampView, field: string): Promise<void> {
  const s = g.s;
  const t = g.data.exe.items.camp;
  view.say(t.lines.ambushed);
  const foe = t.ambushers[g.random(0, 255) & 7];
  for (let i = s.size - 1; i >= 0; i--) if (s.members[i].status === 'G') s.members[i].status = 'S';
  view.panel();
  view.show(null);
  await startFight(g, view.combat, foe, { slot: -1, x: s.x, y: s.y, ground: underParty(g) }, foesTurn, field);
  view.combat.draw();
  view.panel();
}
