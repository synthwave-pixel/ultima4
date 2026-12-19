/**
 * autocombat.ts
 *
 * Ultima V's auto combat (game/autocombat.ts) for Ultima IV's fights: a member's turn played for the player as the
 * keys the fight reads like any other - A and a way to strike the foe their weapon reaches (snap.ts, the nearest and
 * the weaker first), else the first step of the shortest way to a square they would strike from, round what is in
 * between and over nothing that burns, poisons or sleeps where another way is open; else the turn passed. A dagger only
 * at arm's length, and oil not at all (unless the last flask, kept): thrown, they are the party's stock spent, the
 * player's to choose - their turn is theirs, as is a halberd's with a foe beside (it reaches two squares, not one). All plays every
 * member; Allies every one but the Avatar (the first). B twice in quick succession turns it off; any other key pressed
 * meanwhile is let go. A fight going nowhere - thirty turns, or twelve rounds, with no foe hurt or down - is handed back,
 * at once where only foes that never move (a mimic, a reaper) are left and no member can reach one; a dungeon room
 * with no foe left is handed back at once for the rest of its fight, the way out being the player's.
 * It plays as the Avatar would (the owner's, 2026-12-04: "assume that the player wants to be the Avatar"), in every
 * mode: the innocent (a townsman, a creature not evil) are never struck. An evil foe fleeing is struck down as any
 * (the owner's, the same day: 1985's karma asks nothing for sparing one, and a kill's experience is had only by the
 * kill). An evil creature's harmless partners (a nixie's seahorses) are its group, struck as it is: 1985 makes the
 * fight the creature's that began it (C_7DFE, C_837A), and their deaths cost nothing. In a fight the party began with
 * an innocent, theirs is the player's choice, as killing one costs karma in Modern: with only they left, it is handed
 * back. A dungeon room's are struck as any: its fight is never the party's own, and they cost nothing. A fight one of them began
 * is left - each member by the shortest way off the field, fleeing the innocent being no wrong (combat.ts fleeCosts) -
 * but never while a member on the field sleeps, who would be left to it.
 */

import { K, LOST_FOCUS, Pad } from '../../game/io.ts';
import { saveOptions, type AutoCombat } from '../../game/settings.ts';
import { standable, type Battle } from './battle.ts';
import { notEvil } from './blows.ts';
import { foeAt, memberAt, noneCanAct, type CombatView } from './combat.ts';
import type { U4Game } from './game.ts';
import { padKey } from './keyboardPad.ts';
import { opensPause } from './pause.ts';
import { DIRS, type Dir } from './move.ts';
import { snapTargets, type SnapTarget } from './snap.ts';
import { distance, rangedU5 } from './ranged.ts';

/** How long each turn played waits, that the fight can be followed (ms). */
export const PACE_MS = 120;
/**
 * Turns played with no foe hurt nor down before the fight is handed back: thirty (Ultima V's), or twelve rounds for a
 * party so large that thirty turns would not see it across the field.
 */
const MAX_IDLE = 30;
const MAX_IDLE_ROUNDS = 12;
/** How soon a second B turns auto combat off (ms): a double press. */
const BACK_TWICE_MS = 400;
const DAGGER = 2;
const OIL = 9;
/** The foes that never move (foes.ts foeTurn): a mimic, a reaper. */
const ROOTED = new Set([0xac, 0xb0]);
/** What burns, poisons or sleeps whoever ends a turn on it (combat.ts afterTurn). */
const HARMFUL = new Set([0x03, 0x44, 0x46, 0x47, 0x4c]);
const DIR_KEY: Record<Dir, number> = { N: K.Up, E: K.Right, S: K.Down, W: K.Left };
const STEP: Record<Dir, [number, number]> = { W: [-1, 0], N: [0, -1], E: [1, 0], S: [0, 1] };

/**
 * A fight's auto play: the foes' standing at the last turn that lowered it, the idle turns since, held for Allies;
 * `cleared`, a room left with no foe, whose way out is the player's for the rest of the fight.
 */
interface Watch {
  progress: number;
  idle: number;
  held: boolean;
  backAt: number;
  cleared: boolean;
}
const watches = new WeakMap<Battle, Watch>();
const watch = (b: Battle): Watch => {
  let w = watches.get(b);
  if (!w) watches.set(b, (w = { progress: Infinity, idle: 0, held: false, backAt: -Infinity, cleared: false }));
  return w;
};

/** The Auto combat setting's names and what each does (Ultima V's Pause menu's). */
export const AUTO_COMBAT_NAMES: Record<AutoCombat, string> = { off: 'Off', allies: 'Allies', all: 'All' };
export const AUTO_COMBAT_NOTES: Record<AutoCombat, string> = {
  off: 'Off: you play every turn of the party.',
  allies: 'Allies: Play the Avatar only. Press Pass twice to cancel.',
  all: 'All: Game plays everyone. Press Pass twice to cancel.',
};

/** Auto combat set to `mode`, and saved; Solo, if on, over (Ultima V's setAutoCombat). */
export function setAutoCombat(g: U4Game, mode: AutoCombat): void {
  const was = g.options.autoCombat;
  g.options.autoCombat = mode;
  saveOptions(g.options);
  if (mode === was || !g.battle) return;
  g.battle.solo = null;
  watches.delete(g.battle); // chosen anew: Allies held no longer, the idle turns counted afresh
}

/** Whether member `i`'s turn is played for the player now. */
export function autoPlays(g: U4Game, i: number): boolean {
  const mode = g.options.autoCombat;
  if (mode === 'off' || !g.battle || watch(g.battle).cleared) return false;
  return mode === 'all' || (i !== 0 && !watch(g.battle).held);
}

/**
 * Whether "Auto" is on the frame (enhanced.ts enhancedBorders): auto combat plays the turn in hand - or, in the foes'
 * half, plays any of the party on the field - as Ultima V's autoTitle shows it while it plays.
 */
export function autoShown(g: U4Game): boolean {
  const b = g.battle;
  if (!b) return false;
  if (b.turn >= 0) return autoPlays(g, b.turn);
  return b.party.some((at, i) => at !== null && autoPlays(g, i));
}

/**
 * An evil creature's fight out of a room: its harmless partners (battle.ts leaderOf: a nixie's seahorses) are its group,
 * as 1985 has it (the fight the creature's that began it: C_7DFE, C_837A).
 */
const evilsFight = (b: Battle): boolean => b.room === null && !notEvil(b.foe);
/**
 * Whether auto combat never strikes foe `f`: the innocent, but for an evil creature's partners - and but in a dungeon
 * room, a fight never the party's own, where they cost nothing (combat.ts innocentKilled) and fight on (the owner's,
 * 2026-12-10).
 */
const letBe = (b: Battle, f: { base: number }): boolean => notEvil(f.base) && !evilsFight(b) && b.room === null;
/** Whether auto combat hands the fight back for foe `f`: one it lets be, in a fight the party began. */
const spared = (b: Battle, f: { base: number }): boolean => b.provoked && letBe(b, f);

/**
 * The foes member `i` would strike from where they stand: snap.ts's, a dagger or oil at arm's length alone, the
 * innocent spared.
 */
function strikes(g: U4Game, i: number): SnapTarget[] {
  const b = g.battle!;
  const at = b.party[i]!;
  const w = g.s.members[i].weapon;
  const near = w === DAGGER || w === OIL;
  return snapTargets(g, i)
    .filter((t) => !letBe(b, b.foes[t.foe]!))
    .filter((t) => !near || beside(g, at, b.foes[t.foe]!));
}

/** Whether `f` stands beside `at`: a step away (Ranged: Ultima IV), or on any of the eight sides (Ultima V: ranged.ts). */
const beside = (g: U4Game, at: { x: number; y: number }, f: { x: number; y: number }): boolean =>
  rangedU5(g) ? distance(at.x, at.y, f.x, f.y) <= 1 : Math.abs(f.x - at.x) + Math.abs(f.y - at.y) === 1;

/**
 * A breadth-first search of the field from member `i`'s square, over those they can step onto (and, unless `harm`,
 * not onto what hurts), to one they would strike a foe from: the first step of the shortest such way, or null.
 */
function firstStep(g: U4Game, i: number, harm: boolean): Dir | null {
  const b = g.battle!;
  const at = b.party[i]!;
  const [x0, y0] = [at.x, at.y];
  const first = new Map<number, Dir>();
  const queue: [number, number][] = [[x0, y0]];
  const seen = new Set([y0 * 11 + x0]);
  try {
    for (let q = 0; q < queue.length; q++) {
      const [x, y] = queue[q];
      for (const d of DIRS) {
        const [nx, ny] = [x + STEP[d][0], y + STEP[d][1]];
        const n = ny * 11 + nx;
        if (nx < 0 || ny < 0 || nx > 10 || ny > 10 || seen.has(n)) continue;
        seen.add(n);
        const t = b.field[n];
        if (foeAt(b, nx, ny) >= 0 || memberAt(b, nx, ny) >= 0 || !standable(b, t) || (!harm && HARMFUL.has(t))) continue;
        const step = first.get(y * 11 + x) ?? d;
        first.set(n, step);
        [at.x, at.y] = [nx, ny];
        const from = strikes(g, i).length > 0;
        [at.x, at.y] = [x0, y0];
        if (from) return step;
        queue.push([nx, ny]);
      }
    }
  } finally {
    [at.x, at.y] = [x0, y0];
  }
  return null;
}

/**
 * The first step of member `i`'s shortest way off the field (a fight left: fleeing), over what they can step onto and,
 * where another way is open, nothing that hurts; null where none is open.
 */
function wayOff(g: U4Game, i: number, harm: boolean): Dir | null {
  const b = g.battle!;
  const at = b.party[i]!;
  const first = new Map<number, Dir>();
  const queue: [number, number][] = [[at.x, at.y]];
  const seen = new Set([at.y * 11 + at.x]);
  for (let q = 0; q < queue.length; q++) {
    const [x, y] = queue[q];
    for (const d of DIRS) {
      const [nx, ny] = [x + STEP[d][0], y + STEP[d][1]];
      const step = first.get(y * 11 + x) ?? d;
      if (nx < 0 || ny < 0 || nx > 10 || ny > 10) return step;
      const n = ny * 11 + nx;
      if (seen.has(n)) continue;
      seen.add(n);
      const t = b.field[n];
      if (foeAt(b, nx, ny) >= 0 || memberAt(b, nx, ny) >= 0 || !standable(b, t) || (!harm && HARMFUL.has(t))) continue;
      first.set(n, step);
      queue.push([nx, ny]);
    }
  }
  return null;
}

/** Whether member `j` can act (not asleep, not dead): one who cannot is no hope of reaching a foe. */
const awake = (g: U4Game, j: number): boolean => ['G', 'P'].includes(g.s.members[j].status);

/** Whether member `j` has a way, over anything they may step onto, to a square they would strike a foe from. */
const reaches = (g: U4Game, j: number): boolean => firstStep(g, j, true) !== null;

/**
 * The keys pressed while auto combat played: B twice in quick succession turns it off ('off'); Start, Select, Escape or
 * a lost focus asks for the Pause menu there ('pause': Ultima V's autoTurnKey, in either input), where Auto combat can
 * be changed. Null for neither.
 */
function turnedOff(g: U4Game, w: Watch, say: (text: string) => void): 'off' | 'pause' | null {
  for (let key = g.p.pollKey(); key !== 0; key = g.p.pollKey()) {
    if (key === Pad.Start || key === Pad.Select || key === K.Escape || key === LOST_FOCUS) {
      while (g.p.pollKey() !== 0); // the rest of the presses let go, not taken for the player's commands
      return 'pause';
    }
    if (padKey(g, key) !== Pad.B) continue; // B, or a keyboard's read as a controller's (Space, X)
    // When it was pressed, not read (Platform.pressedAt, Ultima V's fa6b085): a B waiting through the foes' half is
    // timed by its press, so two pressed together either side of it are twice, and two a second apart are not.
    const now = g.p.pressedAt?.() ?? g.p.now?.() ?? 0;
    if (now - w.backAt < BACK_TWICE_MS) {
      w.backAt = -Infinity;
      setAutoCombat(g, 'off');
      while (g.p.pollKey() !== 0); // the rest of the presses let go, not taken for the player's commands
      say('Auto combat off');
      return 'off';
    }
    w.backAt = now;
  }
  return null;
}

/**
 * The player's keys heeded between turns (combat.ts fight after each member's, foes.ts foesTurn after each foe's: Ultima
 * V's fa6b085 heedKeys), where auto combat plays every turn on the party's side - All, or Allies with the Avatar dead
 * or off the field - so a Pause, or B twice, acts as soon as the turn in progress ends, not at the party's next turn, a
 * field of foes later. With Allies and the Avatar standing (or Allies handed back) the keys are left waiting, for the
 * Avatar's own turn - unless every member on the field sleeps, when no turn is the player's: then, in any setting,
 * Start, Select, a lost focus (and Escape by controller) open the Pause menu, and other keys are let go.
 */
export async function heedKeys(g: U4Game, view: CombatView): Promise<void> {
  const b = g.battle;
  if (!b) return;
  const mode = g.options.autoCombat;
  // (A room cleared: every turn the player's, the keys theirs.)
  const standing = b.party[0] !== null && g.s.members[0].status !== 'D';
  const plays = mode === 'all' || (mode === 'allies' && !standing && !watch(b).held);
  if (plays && !watch(b).cleared) {
    if (turnedOff(g, watch(b), (t) => view.say(t)) === 'pause') await view.pause?.();
    return;
  }
  // Every member on the field asleep (the Modern full run's sleep lock): the fight runs on with no command asked, as
  // 1985's COM_main, so the Pause menu is had here, between turns, whatever the setting. Any other key is let go:
  // pressed while no one could act, it is no one's command.
  if (noneCanAct(g, b)) {
    for (let key = g.p.pollKey(); key !== 0; key = g.p.pollKey())
      if (opensPause(g, key, true)) {
        while (g.p.pollKey() !== 0); // the rest let go
        // The menu's prompt ends as any does (no command waited for): the round's waiting as before, after it.
        const waiting = g.awaitingCommand;
        await view.pause?.();
        g.awaitingCommand = waiting;
        return;
      }
  }
}

/** The fight handed back: All off (saved so), Allies held for the rest of this fight. */
function handBack(g: U4Game, w: Watch, say: (text: string) => void): void {
  if (g.options.autoCombat === 'allies') w.held = true;
  else setAutoCombat(g, 'off');
  say('Auto combat off');
}

/**
 * The keys auto combat presses for member `i`'s turn: A and a way, a step, or Space to pass; none where the turn is
 * the player's after all (turned off, or the fight handed back).
 */
export function autoKeys(g: U4Game, i: number, say: (text: string) => void = () => {}): number[] {
  const b = g.battle!;
  const w = watch(b);
  const pressed = turnedOff(g, w, say);
  if (pressed === 'off') return [];
  // The Pause menu asked for: Start, which the member's turn opens it on (combat.ts), the turn then asked again.
  if (pressed === 'pause') return [Pad.Start];
  // A dungeon room with no foe left (its fight goes on till the party walks out: combat.ts ended): which side it
  // leaves by is the player's, handed back at once for the rest of the fight - the setting kept, nothing to fight.
  if (b.room && !b.foes.some(Boolean)) {
    w.cleared = true;
    say('Room cleared');
    return [];
  }
  // Only the innocent left, in a fight the party began: theirs is the player's choice.
  if (b.foes.some(Boolean) && b.foes.every((f) => !f || spared(b, f))) {
    say('Auto combat spares the innocent');
    handBack(g, w, say);
    return [];
  }
  const left = b.foes.reduce((n, f) => n + (f ? 1000 + f.hp : 0), 0);
  if (left < w.progress) [w.progress, w.idle] = [left, 0];
  else if (++w.idle > Math.max(MAX_IDLE, MAX_IDLE_ROUNDS * b.party.filter(Boolean).length)) {
    [w.idle, w.progress] = [0, Infinity];
    handBack(g, w, say);
    return [];
  }
  // Only foes that never move left, and none of the party able to strike one or step towards one (walled in): a
  // fight going nowhere, handed back now rather than thirty turns on.
  if (
    b.foes.every((f) => !f || spared(b, f) || ROOTED.has(f.base)) &&
    !b.party.some((p, j) => p && awake(g, j) && (strikes(g, j).length || reaches(g, j)))
  ) {
    [w.idle, w.progress] = [0, Infinity];
    handBack(g, w, say);
    return [];
  }
  // Nothing left to strike - the innocent alone, who began it: the fight left, each member by the shortest way off the field, while none on it sleeps (who would be left to it). The
  // idle turns are not counted while the party goes.
  if (b.foes.some(Boolean) && b.foes.every((f) => !f || letBe(b, f))) {
    if (b.party.some((p, j) => p && g.s.members[j].status === 'S')) return [K.Space];
    const off = wayOff(g, i, false) ?? wayOff(g, i, true);
    if (!off) return [K.Space];
    w.idle = 0;
    return [DIR_KEY[off]];
  }
  // Oil is thrown (a range asked, a flask spent) unless it is the last one kept (combat.ts keepsLast): the player's turn.
  const m = g.s.members[i];
  if (m.weapon === OIL && !(g.options.rules !== 'classic' && g.s.weapons[OIL] === 0)) return [];
  const ways = strikes(g, i);
  if (ways.length) {
    const d = ways[0].d;
    if (d) return [0x41, DIR_KEY[d]];
    // Ranged: Ultima V: A's crosshair opens on the snap target, Enter strikes it (combat.ts aimAttack).
    b.snap = ways[0].foe;
    return [0x41, K.Enter];
  }
  // A foe beside and none to strike (a halberd reaches two squares, not one): backing away, it would only follow.
  const at = g.battle!.party[i]!;
  if (b.foes.some((f) => f && !letBe(b, f) && beside(g, at, f))) return [];
  const step = firstStep(g, i, false) ?? firstStep(g, i, true);
  return step ? [DIR_KEY[step]] : [K.Space];
}
