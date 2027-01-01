/**
 * combat.ts
 *
 * A fight (U4_COMBA.C, U4_COMBB.C): COM_main's rounds - each living, waking member in turn, then the foes (foes.ts) -
 * till one side is gone. A member steps (C_7AE3: off the field's edge is fleeing, C_7962), attacks a direction (C_61D1:
 * a blow beside, the halberd's two squares away, a dagger thrown when no one is beside, the bow's and the rest's shot
 * down the line, C_60F1), readies another weapon (CMD_Ready), or passes; then the square under them acts (C_5D14,
 * C_9209), as the owner's rules for combat have it: no food eaten, no move counted.
 *
 * Controller first: the d-pad steps, and walks into a foe to strike it (Ultima V's); A opens what can be done (an
 * attack each way a foe is in reach, Ready, Get chest, Pass, and what later plans bring dimmed); B passes; X attacks
 * (the snap target, or a way asked as A's Attack); Y casts. With Controller input a keyboard is that controller
 * (keyboardPad.ts, the owner's): W A S D, Z, X, Q / C, E / V, any other letter nothing. With Classic input a keyboard
 * player's letters do as 1985's: A and a direction, R, G, Space.
 */

import { devMode } from '../../devMode.ts';
import { K, Pad } from '../../game/io.ts';
import { upper } from '../../game/input.ts';
import { promptKey } from './keyboardPad.ts';
import { amount, type Item } from '../../game/menu.ts';
import { creatureName } from '../data/avatarExe.ts';
import { ALTAR_LINKS, beginBattle, beginRoom, type Battle, type FoeFrom, type RoomState } from './battle.ts';
import { foeKilled, giveXp, killXp, memberDamage, memberHits, notEvil, woundWord, burn, creatureIndex } from './blows.ts';
import type { U4Game } from './game.ts';
import { musicForPlace } from './music.ts';
import { DIRS, isShip, slowGround, walkable, type Dir } from './move.ts';
import { deed, easedKarma, keepsEighth, lowers, marksCost } from './virtue.ts';
import { raised } from './death.ts';
import { buildSources } from './karma/sources.ts';
import { atRisk, count, misfortune, movedSince, movesMark, pay, repeat, wrong, type Say } from './karma/engine.ts';
import { logMark, tintSince } from './karma/tint.ts';
import { cycleSnap, markSnap, snapTarget } from './snap.ts';
import { aimedAt, attackAt, crosshair, freeTargets, reachOf } from './freeAim.ts';
import { rangedU5 } from './ranged.ts';
import { AUTO_COMBAT_NAMES, AUTO_COMBAT_NOTES, autoKeys, autoPlays, heedKeys, PACE_MS, setAutoCombat } from './autocombat.ts';
import { AUTO_COMBAT } from '../../game/settings.ts';
import { opensPause } from './pause.ts';
import { fallAsleep } from './asleep.ts';
import { boxTitle, clearBoxTitle, enhanced, logCursor } from './enhanced.ts';
import { classMay, heldAt, readyArm, wareLabel } from './arms.ts';
import { auraIs } from './aura.ts';
import { castInFight, dispelInFightLine, dispelLine, watchMana } from './magic.ts';
import { held, useCommand, type UseView } from './use.ts';
import { dungeonEntered, EAST, here, loadDungeon, NORTH, reached, setCell, SOUTH, stepFrom, WEST } from './dungeon.ts';
import { entered } from './journal.ts';
import { chestInFight } from './chest.ts';
import { watchXp, ztatsCommand, type ZtatsView } from './ztats.ts';
import { plainName } from './plainName.ts';
import type { Mark } from './shops.ts';
import { AFTER_STEP_MS, pauseSounds, soundAfter } from './sounding.ts';
import { layChest, vehicleSlot } from './slots.ts';
import { playEffect } from '../audio/effects.ts';
import { BLOW_MS, clicked, fadeView, fall, fly, HIT_MS, setCrosshair, shownFor, victoryCue, type FightShow } from './fightShow.ts';
import { shotOf } from './shots.ts';
import { BACK, bounced, chooseInPlay, type Back } from './playList.ts';
import { watchWares } from './wareCard.ts';

/** What the fight's screen does for it (U4Play's): the view drawn again, a line said, the map going on, the panel. */
export interface CombatView {
  draw(): void;
  say(text: string): void;
  idle(): void;
  /** The party panel again; with `weigh`, each member's mark in place of the hit points (XP on Ztats: ztats.ts). */
  panel(weigh?: (member: number) => Mark | null): void;
  /** The Pause menu (pause.ts), where the screen has one (its Party order grey in a fight). */
  pause?(): Promise<unknown>;
  /** What the screen draws of a blow, a shot or a spell (fightShow.ts): play.ts's; none in the sims and most tests. */
  show?: FightShow | undefined;
  /** Text said with no line's end after it, a question's answer to follow on its line (else `say`, a line of its own). */
  write?(text: string): void;
}

export type Ending = 'won' | 'fled' | 'lost';
/** The foes' half of a round (foes.ts C_9F7B). */
export type TheirTurn = (g: U4Game, view: CombatView) => Promise<void>;

const STEP: Record<Dir, [number, number]> = { W: [-1, 0], N: [0, -1], E: [1, 0], S: [0, 1] };
const NAMES: Record<Dir, string> = { W: 'West', N: 'North', E: 'East', S: 'South' };
const KEYS: Partial<Record<number, Dir>> = { [K.Up]: 'N', [K.Down]: 'S', [K.Left]: 'W', [K.Right]: 'E' };
const DAGGER = 2;
const OIL = 9;
/** How long a round no member acts in is shown, in ms. */
const ROUND_PAUSE = 250;
const HALBERD = 10;
const MAGIC_AXE = 11;
const MAGIC_WAND = 14;
/** The hit tiles (C_3C54's hit_tile): a blow's or a missile's square, a magic flash, a hit. */
const BLOW_TILE = 0x4d;
const MAGIC_TILE = 0x4e;
const HIT_TILE = 0x4f;
const LORD_BRITISH = 0x5e;
const FIRE = 0x46;
const ABYSS = 0x18;
const PIRATE_SHIP = 0x80;
const SHIP = 0x10;
const CHEST = 0x3c;
/** C_8283: the creatures that leave no chest. */
const NO_CHEST = new Set([0x94, 0xa0, 0xb8, 0xb4, 0xdc]);
/** C_8283 below ground: TIL_94, TIL_B4, TIL_A0 leave none. */
const NO_CHEST_BELOW = new Set([0x94, 0xb4, 0xa0]);
/** A chest's cell below ground. */
const DUNGEON_CHEST = 0x40;
/** The letters a fight has no use for (COM_main's w_NotHere): the turn is spent. */
const NOT_HERE = new Set('BDEFHIJKLMNOPQSTWXY'.split('').map((c) => c.charCodeAt(0)));

const conscious = (g: U4Game, i: number): boolean => ['G', 'P'].includes(g.s.members[i].status);

/** COM_GetFighterId: the foe at (x, y), or -1. */
export function foeAt(b: Battle, x: number, y: number): number {
  return b.foes.findIndex((f) => f !== null && f.x === x && f.y === y);
}

/** The member at (x, y), or -1. */
export function memberAt(b: Battle, x: number, y: number): number {
  return b.party.findIndex((p) => p !== null && p.x === x && p.y === y);
}

/**
 * COM_CheckHitable: a blow or a missile's next square from (x, y), or null where it cannot go - off the field, a
 * wall (0x49), or ground none may stand on (water, the fields, the 0x31-0x34 pieces, and creatures' tiles let it by).
 * 0x49 is a room's secret door, which foes and members may stand in: one standing there is struck, in every rules -
 * 1985 struck no one in it, though the one in it struck out (fixing-1985's Abyss section).
 */
export function nextSquare(b: Battle, x: number, y: number, d: Dir): [number, number] | null {
  return nextStep(b, x, y, STEP[d][0], STEP[d][1]);
}

/** COM_CheckHitable by a step of (dx, dy): a creature's missile flies on the slant too (C_978C). */
export function nextStep(b: Battle, x: number, y: number, dx: number, dy: number): [number, number] | null {
  const [nx, ny] = [x + dx, y + dy];
  if (nx < 0 || ny < 0 || nx > 10 || ny > 10) return null;
  const t = b.field[ny * 11 + nx];
  if (t === 0x49) return foeAt(b, nx, ny) >= 0 || memberAt(b, nx, ny) >= 0 ? [nx, ny] : null;
  if (unstruck(t)) return null;
  return [nx, ny];
}

/**
 * COM_CheckHitable's ground: what no blow, missile or spell enters, nor strikes one standing on it (a mountain, a
 * wall). Not water, the fields, the 0x31-0x34 pieces or creatures' tiles; nor a room's secret door (0x49), where one
 * standing is struck (nextStep).
 */
export function unstruck(t: number): boolean {
  return t !== 0x49 && t <= 0x80 && t > 0x02 && t !== 0x48 && (t < 0x31 || t > 0x34) && !walkable(t);
}

/**
 * Story and Modern (the owner's ruling after 12d): every foe left on the field stands on ground nothing strikes (a
 * zorn on a mountain) - a stalemate, which the party leaves free: no valor or sacrifice for fleeing unhurt, no "Battle
 * is lost!", and Story's keep-an-Eighth question not put. Judged at each member's flight, from where the foes stand
 * then. (A serpent in water is struck by missiles and spells: not such ground. Tremor reaches anywhere, but the test is
 * the ground, as the owner has it.)
 */
export function beyondReach(g: U4Game): boolean {
  const b = g.battle!;
  if (!easedKarma(g.options.rules)) return false;
  const foes = b.foes.filter((f) => f !== null);
  return foes.length > 0 && foes.every((f) => unstruck(b.field[f.y * 11 + f.x]));
}

/**
 * Ultima V's Story and Modern easing: the party's last dagger or flask of oil kept - struck at arm's length, never
 * thrown away.
 */
export function keepsLast(g: U4Game, i: number): boolean {
  const w = g.s.members[i].weapon;
  return g.options.rules !== 'classic' && (w === DAGGER || w === OIL) && g.s.weapons[w] === 0;
}

/** Which foe member `i`'s weapon reaches `d` (C_61D1's path without the throw), or -1: what A offers and snap aims at. */
export function reachFoe(g: U4Game, i: number, d: Dir): number {
  const b = g.battle!;
  const at = b.party[i]!;
  const w = g.s.members[i].weapon;
  const kept = keepsLast(g, i);
  const ranged = g.data.exe.weaponRanged[w] !== 0 && !kept;
  let [x, y] = [at.x, at.y];
  if (!ranged) {
    if (w === HALBERD) [x, y] = [x + STEP[d][0], y + STEP[d][1]];
    const n = nextSquare(b, x, y, d);
    if (!n) return -1;
    const f = foeAt(b, n[0], n[1]);
    if (f >= 0 || w !== DAGGER || kept) return f;
    [x, y] = n;
  }
  for (let r = 0; r < 11; r++) {
    const n = nextSquare(b, x, y, d);
    if (!n) return -1;
    [x, y] = n;
    const f = foeAt(b, x, y);
    if (f >= 0) return f;
  }
  return -1;
}

/** COM_DoDamage: the foe struck for `damage` - killed (the experience to the party, task 1's giveXp), or how hurt. */
export function strikeFoe(g: U4Game, view: CombatView, foe: number, killer: number, damage: number): void {
  const b = g.battle!;
  const f = b.foes[foe]!;
  const name = creatureName(g.data.exe, f.tile);
  soundAfter(g, 'foeHit'); // target_hit's sound(6), and a spell's, a field's, Jinx's
  if (killer >= 0) b.harmed = true;
  if (f.base !== LORD_BRITISH && foeKilled(f.hp, damage)) {
    const since = logMark(g);
    const before = movesMark(g);
    view.say(`${name} Killed!`);
    if (killer >= 0 && notEvil(f.base)) innocentKilled(g, b, f.base, (t) => view.say(t));
    tintSince(g, since, movedSince(g, before));
    if (killer >= 0) {
      const xp = killXp(g.data.exe.monsterHp[creatureIndex(f.base)]);
      giveXp(g.s, killer, xp, g.options.rules);
      view.say(`Exp. ${xp}`);
    }
    b.foes[foe] = null;
    return;
  }
  if (f.base !== LORD_BRITISH) f.hp -= damage;
  view.say(`${name} ${woundWord(f.hp, g.data.exe.monsterHp[creatureIndex(f.base)])}`);
}

/**
 * A foe not evil killed by the party in a fight it began (Battle.provoked: its Attack, or a town it turned on itself) -
 * never one it fought off, nor an evil creature's harmless partner (its group, 1985's: the owner's, 2026-12-04):
 * counted in every mode (the record's question 6.9); Modern alone charges it (the spec's "Modes"), a townsman or a
 * creature.
 */
function innocentKilled(g: U4Game, b: Battle, base: number, say: Say): void {
  // An evil creature's fight: its harmless partners are its group (1985's: C_7DFE, C_837A), no innocent chosen.
  if (!b.provoked || (b.room === null && !notEvil(b.foe))) return;
  count(g, 'innocentKills');
  const kind = base < 0x80 ? 'killTownsman' : 'killCreature';
  if (g.options.rules === 'modern') wrong(g, kind, kind, say);
}

/**
 * strikeFoe as the screen shows it (fightShow.ts): `tile` laid on the foe while the blow's sounds play (TryDamage's
 * hit_tile, C_6466's bolt, CheckJinx's and Tremor's 0x4F; 0 none, as a field's burn), the view afresh - and one killed,
 * in sight under its hit till then, falls (Enhanced's burst, blue for `magic`).
 */
export async function strikeShown(
  g: U4Game,
  view: CombatView,
  foe: number,
  killer: number,
  damage: number,
  tile: number,
  magic: boolean,
): Promise<void> {
  const b = g.battle!;
  const { x, y } = b.foes[foe]!;
  const show = view.show;
  if (tile) show?.tile(x, y, tile);
  strikeFoe(g, view, foe, killer, damage);
  if (!show) return;
  await shownFor(g, view, HIT_MS);
  if (b.foes[foe]) return show.clear();
  show.view();
  await fall(g, view, x, y, magic);
}

/** w_missed: "Missed!" - and oil sets the ground where it fell alight; what was flown taken off the view. */
export function missed(g: U4Game, view: CombatView, i: number, x: number, y: number): void {
  view.say('Missed!');
  const b = g.battle!;
  if (g.s.members[i].weapon === OIL && b.field[y * 11 + x] >= 0x03) b.field[y * 11 + x] = FIRE;
  view.show?.clear();
}

/**
 * TryDamage: member `i`'s blow on `foe` - missed (the Abyss's lesser weapons always), or struck for its damage. `sure`:
 * the roll to hit already made (Ranged: Ultima V's shot, freeAim.ts attackAt).
 */
export async function tryDamage(g: U4Game, view: CombatView, i: number, foe: number, sure = false): Promise<void> {
  const m = g.s.members[i];
  const b = g.battle!;
  const f = b.foes[foe]!;
  if (g.s.location === ABYSS && m.weapon < MAGIC_AXE) return missed(g, view, i, f.x, f.y);
  if (!sure && !memberHits(m.dex, g.random(0, 255))) return missed(g, view, i, f.x, f.y);
  if (m.weapon === OIL && b.field[f.y * 11 + f.x] >= 0x03) b.field[f.y * 11 + f.x] = FIRE;
  const damage = memberDamage(m.str, g.data.exe.weaponValues[m.weapon], () => g.random(0, 255));
  await strikeShown(g, view, foe, i, damage, m.weapon === MAGIC_WAND ? MAGIC_TILE : HIT_TILE, false);
  if (b.foes[foe]) b.snap = foe; // kept as the snap target while it stands (snap.ts)
}

/**
 * DrawBlow: the magic axe thrown two squares or more comes back - 0x4D drawn from (x, y), where it ended, `flown`
 * squares toward member `i` (the last on their own square), then taken off the view.
 */
export async function axeBack(g: U4Game, view: CombatView, i: number, x: number, y: number, flown: number): Promise<void> {
  const at = g.battle!.party[i];
  if (!view.show || !at || g.s.members[i].weapon !== MAGIC_AXE || flown < 2) return;
  const [dx, dy] = [Math.sign(at.x - x), Math.sign(at.y - y)];
  const from = [x, y] as const;
  const back: [number, number][] = [];
  for (let k = 0; k < flown; k++) {
    [x, y] = nextStep(g.battle!, x, y, dx, dy) ?? [x, y];
    back.push([x, y]);
  }
  await fly(g, view, back, BLOW_TILE, 'axe', from);
  view.show.clear();
}

/** C_60F1: a missile or a thrown weapon from (x, y) down `d` - oil as far as the range asked; a dagger or oil spent. */
async function shoot(g: U4Game, view: CombatView, i: number, x: number, y: number, d: Dir): Promise<void> {
  const m = g.s.members[i];
  // Enhanced's shot by the weapon (shots.ts), taken before the last dagger or oil leaves the hand; flown from here.
  const shot = shotOf(m.weapon);
  const from = [x, y] as const;
  let range = 11;
  if (m.weapon === OIL) {
    // C_60F1's "Range:" 0-9; 0 left its square uncounted (a fault), so the dial offers 1-9.
    range = await amount(g, 1, 9, 9, { title: 'Range' });
    if (range <= 0) return;
  }
  if (m.weapon === DAGGER || m.weapon === OIL) {
    if (g.s.weapons[m.weapon] === 0) {
      m.weapon = 0;
      view.say('Last one!');
    } else g.s.weapons[m.weapon]--;
  }
  const b = g.battle!;
  // Flown square by square in 0x4D, the magic wand's 0x4E (C_60F1's hit_tile), the axe coming back after (DrawBlow).
  const tile = m.weapon === MAGIC_WAND ? MAGIC_TILE : BLOW_TILE;
  let flown = 0;
  for (; range > 0; range--) {
    const n = nextSquare(b, x, y, d);
    if (!n) break;
    [x, y] = n;
    flown++;
    await fly(g, view, [n], tile, shot, from);
    const f = foeAt(b, x, y);
    if (f >= 0) {
      await tryDamage(g, view, i, f);
      return axeBack(g, view, i, x, y, flown);
    }
  }
  missed(g, view, i, x, y);
  await axeBack(g, view, i, x, y, flown);
}

/** C_61D1: member `i` attacks `d` (the last dagger or oil kept, keepsLast: at arm's length alone). */
export async function attackDir(g: U4Game, view: CombatView, i: number, d: Dir): Promise<void> {
  soundAfter(g, 'partyAttack'); // sound(4): a blow, a shot, or a swing at nothing
  const b = g.battle!;
  const at = b.party[i]!;
  const w = g.s.members[i].weapon;
  const kept = keepsLast(g, i);
  if (kept && w === OIL) view.say(`Last ${g.data.exe.weaponNames[w]} kept`);
  if (g.data.exe.weaponRanged[w] && !kept) return shoot(g, view, i, at.x, at.y, d);
  let [x, y] = [at.x, at.y];
  if (w === HALBERD) [x, y] = [x + STEP[d][0], y + STEP[d][1]];
  const n = nextSquare(b, x, y, d);
  if (n) {
    // C_61D1: the blow's square drawn (0x4D) before the hit or the miss.
    view.show?.blow(n[0], n[1]);
    if (view.show) await g.p.sleep(BLOW_MS);
    const f = foeAt(b, n[0], n[1]);
    if (f >= 0) return tryDamage(g, view, i, f);
    if (w === DAGGER && kept) view.say(`Last ${g.data.exe.weaponNames[w]} kept`);
    else if (w === DAGGER) return shoot(g, view, i, n[0], n[1], d);
  }
  missed(g, view, i, n ? n[0] : x, n ? n[1] : y);
}

/**
 * Whether member `i` fleeing now costs karma (C_7962: Classic's valor and sacrifice, the new model's valor): unhurt, from an evil foe, in a wandering
 * creature's fight - never a night's ambush (U4_COMBB.C:101's CurMode == MOD_COMBAT, the Apple II's
 * mode_combat_wandering; the port took it in every fight, a bug fixed); never from foes beyond reach (beyondReach).
 */
export function fleeCosts(g: U4Game, i: number): boolean {
  const b = g.battle!;
  const m = g.s.members[i];
  return !b.ambush && !b.room && !notEvil(b.enemy) && m.hp === m.maxHp && !beyondReach(g);
}

/**
 * The virtues member `i` stepping off the field now would lose an Eighth of, by the live system: for fleeing unhurt
 * (fleeCosts) valor and sacrifice in Classic, valor alone in the new model; and valor for "Battle is lost!" where they
 * are the last on the field and the foe evil (C_837A) - neither where every foe is beyond reach (beyondReach).
 */
export function fleeRisk(g: U4Game, i: number): number[] {
  const b = g.battle!;
  // The live system's: Classic's column, or the new model's wrong as it would land (karma/engine.ts atRisk).
  const risk = (kind: 'fleeUnhurt' | 'battleLost'): number[] => (g.options.rules === 'classic' ? lowers(g, kind) : atRisk(g, kind, kind));
  const out = fleeCosts(g, i) ? risk('fleeUnhurt') : [];
  const last = b.party.every((p, j) => j === i || p === null);
  if (last && !b.room && !notEvil(b.foe) && !beyondReach(g)) out.push(...risk('battleLost'));
  return out;
}

/** Whether member `i`'s step `d` takes them off the field (C_7AE3: fleeing). */
const offField = (b: Battle, i: number, d: Dir): boolean => {
  const at = b.party[i]!;
  const [x, y] = [at.x + STEP[d][0], at.y + STEP[d][1]];
  return x < 0 || y < 0 || x > 10 || y > 10;
};

/**
 * Member `i`'s step `d`, Story's question first where it would flee and lose an Eighth (virtue.ts keepsEighth): false
 * where the question was answered No (no turn spent). A flight's words, said from `since` (logMark: the way stepped),
 * tinted for the karma it moved. "Blocked!" spends no turn in Story and Modern (the owner's, 2026-12-10) - but auto
 * combat's step (`auto`), which must not be asked again for the same; Classic's spends it, as 1985's C_7AE3.
 */
async function stepAsked(g: U4Game, view: CombatView, i: number, d: Dir, since: number, auto = false): Promise<boolean> {
  if (offField(g.battle!, i, d) && !(await keepsEighth(g, fleeRisk(g, i)))) {
    view.draw();
    return false;
  }
  const before = movesMark(g);
  const changed: [number, number][] = [];
  const step = stepMember(g, view, i, d, changed);
  if (changed.length && g.options.rules !== 'classic') await clicked(g, view, changed);
  if (step === 'foe') await attackDir(g, view, i, d);
  else if (step === 'fled') tintSince(g, since, movedSince(g, before));
  else if (step === 'stuck' && !auto && g.options.rules !== 'classic') return false;
  return true;
}

/**
 * C_7962: member `i` off the field - fled; valor and sacrifice down for fleeing an evil foe unhurt (fleeCosts), and
 * the new model's Valor alone (the spec drops the Sacrifice part); the first flight from an evil foe (none from a
 * room, nor from foes beyond reach) a misfortune that pays. Solo's member out of a room beaten and looted takes the
 * party with them.
 */
function flee(g: U4Game, view: CombatView, i: number): void {
  const b = g.battle!;
  const say = (t: string): void => view.say(t);
  const costs = fleeCosts(g, i);
  const fromEvil = !b.room && !notEvil(b.enemy) && !beyondReach(g);
  soundAfter(g, 'flees');
  b.party[i] = null;
  // Solo's member walking out of a room beaten - no foe standing - takes every member still in it out the same side,
  // asleep or not (Ultima V's leaveArena; the owner's, 2026-12-10): the room is left at once, not walked out of one by
  // one. A chest still on its floor is left there, its gold no reason to walk eight out (playtest F13; the owner's,
  // 2026-12-18). Else the one alone gone, the others fight on.
  if (b.solo === i && b.room && b.foes.every((f) => f === null)) b.party.fill(null);
  if (b.solo === i) b.solo = null;
  if (costs) {
    deed(g, 'fleeUnhurt', say);
    wrong(g, 'fleeUnhurt', 'fleeUnhurt', say);
  }
  if (fromEvil) misfortune(g, 'a:fled', say);
}

/**
 * C_7AE3: member `i` steps `d` - fled past the edge, blocked by what cannot be stood on or by another ('stuck': "Blocked!"),
 * slowed by the ground or kept to a room's one exit ('blocked'); or, walking into a foe, 'foe' (the caller strikes it,
 * Ultima V's way). Into a member asleep, Story and Modern shake them awake, the turn spent and the stepper staying
 * ('woke': the owner's, 2026-12-11) - Awaken kept for one out of reach; Classic's is "Blocked!", as 1985. The squares a
 * room's trigger there made other than they were are added to `changed`.
 */
export function stepMember(
  g: U4Game,
  view: CombatView,
  i: number,
  d: Dir,
  changed: [number, number][] = [],
): 'moved' | 'blocked' | 'stuck' | 'fled' | 'foe' | 'woke' {
  const b = g.battle!;
  const at = b.party[i]!;
  const [x, y] = [at.x + STEP[d][0], at.y + STEP[d][1]];
  if (x < 0 || y < 0 || x > 10 || y > 10) {
    if (b.room && !sameExit(g, view, x, y)) return 'blocked';
    flee(g, view, i);
    return 'fled';
  }
  if (foeAt(b, x, y) >= 0) return 'foe';
  const t = b.field[y * 11 + x];
  const other = memberAt(b, x, y);
  if (other >= 0 && g.s.members[other].status === 'S' && g.options.rules !== 'classic') {
    wake(g, other);
    view.say(`${g.s.members[other].name} wakes!`);
    return 'woke';
  }
  if (other >= 0 || !walkable(t)) {
    view.say('Blocked!');
    soundAfter(g, 'blocked');
    return 'stuck';
  }
  if (slowGround(t, (mask) => g.random(0, 255) & mask)) {
    view.say('Slow progress!');
    return 'blocked';
  }
  [at.prevX, at.prevY, at.x, at.y] = [at.x, at.y, x, y];
  soundAfter(g, 'fightStep');
  if (b.room) changed.push(...trigger(b, x, y));
  return 'moved';
}

/**
 * Member `i`, raised (the Full restore cheat), stood on the field again: on the free square nearest the first member
 * still on it - ground they may stand on, no one there - the rings round them outward. False where no one stands on
 * the field to stand beside, or no square is free.
 */
export function standAgain(g: U4Game, i: number): boolean {
  const b = g.battle;
  const by = b?.party.find((p) => p !== null);
  if (!b || !by || b.party[i]) return false;
  for (let r = 1; r <= 10; r++)
    for (let y = by.y - r; y <= by.y + r; y++)
      for (let x = by.x - r; x <= by.x + r; x++) {
        if (Math.max(Math.abs(x - by.x), Math.abs(y - by.y)) !== r || x < 0 || y < 0 || x > 10 || y > 10) continue;
        if (!walkable(b.field[y * 11 + x]) || memberAt(b, x, y) >= 0 || foeAt(b, x, y) >= 0) continue;
        b.party[i] = { x, y, prevX: x, prevY: y };
        return true;
      }
  return false;
}

/**
 * C_79C9: in a room, once one member has left by a side the rest must use it ("All must use same exit!", the turn
 * spent); the first sets it (D_96EE west or east, else D_96F4). True where the step off at (x, y) may be taken. But
 * where no one still in the room can reach that side - a room's trigger walled it up behind the first out (Deceit's
 * level 2), or they never could - the rule would hold them there, so the side taken now becomes the party's (a fault of
 * 1985's, fixed in every mode).
 */
function sameExit(g: U4Game, view: CombatView, x: number, y: number): boolean {
  const room = g.battle!.room!;
  const dx = x < 0 ? -1 : x > 10 ? 1 : 0;
  const dy = y < 0 ? -1 : y > 10 ? 1 : 0;
  if (room.exitX || room.exitY) {
    if (dx === room.exitX && dy === room.exitY) return true;
    if (!exitOpen(g.battle!, room)) {
      [room.exitX, room.exitY] = [dx, dy];
      return true;
    }
    view.say(g.data.exe.dungeon.lines.sameExit);
    soundAfter(g, 'blocked');
    return false;
  }
  [room.exitX, room.exitY] = [dx, dy];
  return true;
}

/**
 * Whether any member still in the room has a way to the side the first left by: over ground they may stand on, the
 * others and the foes in the way let be (they move), the field as it is now.
 */
function exitOpen(b: Battle, room: RoomState): boolean {
  const at = (x: number, y: number): boolean => (room.exitX ? x === (room.exitX < 0 ? 0 : 10) : y === (room.exitY < 0 ? 0 : 10));
  const queue = b.party.flatMap((p) => (p ? [[p.x, p.y] as const] : []));
  const seen = new Set(queue.map(([x, y]) => y * 11 + x));
  for (const [x, y] of queue) {
    if (at(x, y)) return true;
    for (const d of DIRS) {
      const [nx, ny] = [x + STEP[d][0], y + STEP[d][1]];
      const n = ny * 11 + nx;
      if (nx < 0 || ny < 0 || nx > 10 || ny > 10 || seen.has(n) || !walkable(b.field[n])) continue;
      seen.add(n);
      queue.push([nx, ny]);
    }
  }
  return false;
}

/**
 * C_7A15: a member stepped onto (x, y) of a room - each trigger there puts its tile at its one or two places (none at 0,0),
 * each time. Gives the squares that are not as they were.
 */
function trigger(b: Battle, x: number, y: number): [number, number][] {
  const was = b.field.slice();
  const put = b.room!.triggers.filter((t) => t.tile && t.at[0] === x && t.at[1] === y);
  for (const t of put) for (const [px, py] of [t.to1, t.to2]) if (px | py) b.field[py * 11 + px] = t.tile;
  const at = new Set(put.flatMap((t) => [t.to1, t.to2].map(([px, py]) => py * 11 + px)));
  return [...at].filter((n) => b.field[n] !== was[n]).map((n) => [n % 11, Math.floor(n / 11)]);
}

/**
 * CMD_Ready in a fight: another weapon for member `i` - those the party has, a class's own allowed (D_2334, arms.ts).
 * False where B left the list - or, asked from the Commands menu (`fromMenu`), BACK: that menu again.
 */
async function ready(g: U4Game, view: CombatView, i: number): Promise<boolean>;
async function ready(g: U4Game, view: CombatView, i: number, fromMenu: boolean): Promise<boolean | Back>;
async function ready(g: U4Game, view: CombatView, i: number, fromMenu = false): Promise<boolean | Back> {
  const s = g.s;
  const t = g.data.exe;
  const lines: (Item & { w: number })[] = [];
  for (let w = 0; w < 16; w++) {
    // Hands, the pack's weapons and the one in hand (arms.ts wareLabel).
    const label = wareLabel(g, 'weapon', i, w);
    if (label === null) continue;
    const allowed = classMay(g, 'weapon', i, w);
    // (A ware the class may not ready greyed, the bar resting on it, its card saying why: wareCard.ts.)
    lines.push({ label, enabled: allowed, rest: true, w });
  }
  // The bar's weapon a card on the panel, weighed against the one in hand (wareCard.ts).
  const unwatch = watchWares(
    g,
    'weapon',
    i,
    'Ready weapon',
    lines.map((l) => l.w),
    () => view.panel(),
  );
  let at: number;
  try {
    // The bar on the weapon in hand (discussion #28): A, A, A from the Commands menu readies what is held, not Hands.
    at = await chooseInPlay(g, 'Ready weapon', lines, heldAt(g, 'weapon', i, lines));
  } finally {
    unwatch();
  }
  if (at < 0) return fromMenu ? BACK : false;
  const w = lines[at].w;
  // The weapon in hand taken again: said, the turn kept, in every rule set (the owner's, 2026-12-18).
  if (w === s.members[i].weapon) {
    view.say(t.weaponNames[w]);
    return false;
  }
  readyArm(g, 'weapon', i, w); // the one put away back in the pack (to its cap, stock.ts), as out of a fight
  view.say(t.weaponNames[w]);
  return true;
}

/** AskDir: a direction from the arrows (the d-pad); B, Escape or Space none. `key`: where the keys come from. */
async function askDir(key: () => Promise<number>): Promise<Dir | null> {
  for (;;) {
    const k = await key();
    if (KEYS[k]) return KEYS[k];
    if (k === Pad.B || k === K.Escape || k === K.Space) return null;
  }
}

/**
 * A's menu in a fight: an attack each way a foe is in reach, Cast (magic.ts), Use (use.ts, where anything is held),
 * Ready, Auto combat, Solo (Ultima V's, by controller, for a party of more than one), Get chest (on one), Ztats
 * (ztats.ts). Ready below Cast and Use, and with no foe in reach a greyed Attack above Auto combat (discussion #28, the
 * owner's 2026-12-18): A, A, A with nothing to strike never readies Hands nor turns auto combat on.
 */
function offers(g: U4Game, i: number): (Item & { act: string; d?: Dir })[] {
  const out: (Item & { act: string; d?: Dir })[] = [];
  const b = g.battle!;
  // C_73B8: a chest in reach (a room's, or a chest cell's field) - underfoot, or in Story and Modern beside - first of
  // all (the owner's, 2026-12-10); with none, greyed in its place below.
  const chests = chestsInReach(g, i);
  const chest = chests.under || chests.ways.length > 0;
  if (chest) out.push({ label: 'Get chest', act: 'chest' });
  // Ranged: Ultima V (ranged.ts): one Attack, its crosshair on any foe in reach (freeAim.ts), where one is.
  if (rangedU5(g)) {
    // Modern: an innocent in reach, in a fight the party began, and Attack! (decision 5's marks), as Ultima IV's lines.
    const reach = freeTargets(g, i);
    const word = reach.some((j) => innocent(g, j)) ? 'Attack!' : 'Attack';
    if (reach.length) out.push({ label: word, act: 'aim' });
  } else
    for (const d of DIRS) {
      const foe = reachFoe(g, i, d);
      // Modern: killing the innocent in a fight the party began costs (decision 6), so striking one is Attack!
      // (decision 5's marks).
      const word = foe >= 0 && g.options.rules === 'modern' && b.provoked && notEvil(b.foes[foe]!.base) ? 'Attack!' : 'Attack';
      if (foe >= 0) out.push({ label: `${word} (${NAMES[d].toLowerCase()})`, act: 'attack', d });
    }
  // Story and Modern: a flee that costs karma, marked (decision 5) - offered where the member stands at the edge.
  if (marksCost(g) && fleeCosts(g, i))
    for (const d of DIRS) if (offField(b, i, d)) out.push({ label: `Flee! (${NAMES[d].toLowerCase()})`, act: 'flee', d });
  const strikes = out.some((l) => l.act === 'aim' || l.act === 'attack');
  // A field beside the member (magic.ts dispelLine; the owner's, 2026-12-14): Cast (Dispel) first, or grey just above Cast.
  const dl = dispelLine(g, i);
  if (dl) {
    const line = { label: dl.label, act: 'dispel', enabled: dl.enabled, ...(dl.note ? { note: dl.note } : {}) };
    if (dl.enabled) out.unshift(line);
    else out.push(line);
  }
  out.push({ label: 'Cast', act: 'cast' });
  out.push({ label: 'Use', act: 'use', enabled: held(g).length > 0 });
  out.push({ label: 'Ready weapon', act: 'ready' });
  // No foe in reach: Attack greyed, the bar resting on it and A there nothing, its note why.
  if (!strikes) out.push({ label: 'Attack', act: 'none', enabled: false, note: 'No foe in reach.' });
  // Auto combat (Ultima V's Pause line, on Ultima IV's Pause menu too: plan 4b): a press goes round Off, Allies, All.
  const auto = g.options.autoCombat;
  out.push({ label: `Auto combat: ${AUTO_COMBAT_NAMES[auto]}`, act: 'auto', note: AUTO_COMBAT_NOTES[auto] });
  const solo = b.solo;
  if (solo === i) out.push({ label: 'Cancel solo', act: 'solo' });
  else if (g.options.input === 'controller' && g.s.size > 1) out.push({ label: 'Solo', act: 'solo' });
  if (!chest) out.push({ label: 'Get chest', act: 'chest', enabled: false });
  out.push({ label: plainName(g, 'Ztats'), act: 'ztats' });
  // No Pass: B passes the member's turn (the owner's, 2026-12-01).
  return out;
}

/**
 * The member's line standing in the log, while the same member's turn is taken again (memberTurn): where the log's
 * cursor stood once they were named, and whether anything has been said since.
 */
interface Named {
  at: string | null;
  said: boolean;
  /** The member named last, or -1. */
  who: number;
}

/** `text` with its answer to follow on the same line, where the screen can (CombatView.write). */
const ask = (view: CombatView, text: string): void => (view.write ? view.write(text) : view.say(text));

/**
 * COM_main's member half: member `i`'s turn. False for a key that is no command (the same member again). `named`, where
 * the log's cursor stood once the member was named: their turn taken again with nothing said since (a menu backed out
 * of, a Pause, a look) leaves that line standing rather than naming them again, as the prompt stands (play.ts).
 */
async function memberTurn(g: U4Game, shown: CombatView, i: number, named: Named): Promise<boolean> {
  // What the turn says noted, for the next time round (a log of the screen's own may not move: the tests').
  const view: CombatView = Object.create(shown, {
    say: { value: (text: string) => ((named.said = true), shown.say(text)) },
    write: { value: shown.write && ((text: string) => ((named.said = true), shown.write!(text))) },
  }) as CombatView;
  const m = g.s.members[i];
  const b = g.battle!;
  // Auto combat's keys first (autocombat.ts), the player's after - worked out before the member is named: a step or a
  // Pass auto combat plays says nothing at all (Ultima V's, discussions #79 and #81: with a party and many foes the
  // log ran by too fast to follow), anything else under the member's name as ever.
  const auto: number[] = [];
  if (autoPlays(g, i)) {
    b.auto = true; // the fight no longer the player's own, for the karma of it (endFight)
    // An auto turn is played as a command waited on: a lost focus meanwhile opens the Pause menu (Auto Pause).
    g.awaitingCommand = true;
    await g.p.sleep(PACE_MS).finally(() => (g.awaitingCommand = false));
    auto.push(...autoKeys(g, i, (t) => view.say(t)));
  }
  const quiet = auto.length === 1 && (auto[0] === K.Space || KEYS[auto[0]] !== undefined);
  if (!quiet && (named.at === null || named.said || named.who !== i || logCursor(g) !== named.at)) {
    // Another member than the one named last: their name a turn of the log's of its own (ui/text.ts endTurn), so that
    // nothing of theirs folds into the move of the member before (two members stepping North: "North (x2)" on the
    // first's line, the second's name under it, till the next name came).
    if (named.who !== i) g.text.endTurn();
    view.say(`${m.name} with ${g.data.exe.weaponNames[m.weapon]}`);
    // Story and Modern: at the field's edge, a flee that would cost karma is said (decision 5's marks).
    if (marksCost(g) && fleeCosts(g, i) && DIRS.some((d) => offField(b, i, d))) view.say('Fleeing now costs valor!');
    // The member's command a turn of the log's, begun after the member is named, as at Ultima V's prompt in a fight
    // (combat.ts, frame.ts commandPrompt): the same member named again, the turn before - with this name under it -
    // is the one it may fold into, so their name folds with the move made again before it, as Ultima V's.
    g.text.endTurn();
    named.at = logCursor(g);
    named.said = false;
    named.who = i;
  }
  view.draw();
  markSnap(g, i);
  // The player's keys read by promptKey (a keyboard read as a controller, in Controller input); auto combat's as they are.
  const key = (): Promise<number> => (auto.length ? Promise.resolve(auto.shift()!) : promptKey(g, () => view.idle()));
  // The member's command waited for (a lost focus opens the Pause menu: Auto Pause, ui/pageHooks.ts).
  g.awaitingCommand = auto.length === 0;
  const played = auto.length > 0; // auto combat's turn, not the player's
  const raw = await key().finally(() => (g.awaitingCommand = false));
  // Start, Select, a lost focus - and Escape by controller (with letters 1985's pass): the Pause menu, the turn kept -
  // auto combat's own Start too (autocombat.ts), the turn then its again or the player's as the menu left it.
  if (view.pause && opensPause(g, raw, true)) {
    await view.pause();
    return false;
  }
  // Snap attacks (Ultima V's): X strikes the target; LB and RB go round the others, no turn spent.
  if (raw === Pad.X && g.options.autoAim) {
    const t = snapTarget(g, i);
    if (!t) {
      view.say('Out of reach!');
      return false;
    }
    if (!t.d) {
      // Ranged: Ultima V: at the foe's square, its name said (freeAim.ts).
      const f = g.battle!.foes[t.foe]!;
      view.say(`Attack: ${aimedAt(g, f.x, f.y)}`);
      await attackAt(g, view, i, f.x, f.y);
      return true;
    }
    view.say(`Attack: ${NAMES[t.d]}`); // the way struck said, as Britannia's Attack says it
    await attackDir(g, view, i, t.d);
    return true;
  }
  if (raw === Pad.LB || raw === Pad.RB) {
    cycleSnap(g, i, raw === Pad.RB ? 1 : -1);
    view.draw();
    markSnap(g, i);
    return false;
  }
  const d = KEYS[raw];
  if (d) {
    const since = logMark(g);
    if (!quiet) {
      g.text.moving = true; // a move: said again, it folds with a count (ui/text.ts), as Ultima V's movePlayer
      view.say(NAMES[d]);
    }
    return stepAsked(g, view, i, d, since, played);
  }
  // Y: Cast (the owner's), as C; X without snap attacks: Attack, asking which way, as A (Ultima V's).
  const k = raw === Pad.Y ? 0x43 : raw === Pad.X ? 0x41 : upper(raw);
  if (k === Pad.A || k === K.Enter) {
    // B one level back (playList.ts BACK): a command's first question backed out of opens the menu again, its bar
    // where it was.
    for (let start = 0; ; ) {
      const lines = offers(g, i);
      // The bar on Ztats: the members' experience on the panel (ztats.ts watchXp, Enhanced).
      const unwatch = watchXp(g, ztatsView(view), (bar) => lines[bar]?.act === 'ztats');
      // And on Cast, the party's magic (magic.ts watchMana).
      const unmana = watchMana(
        g,
        (w) => view.panel(w),
        (bar) => lines[bar]?.act === 'cast',
      );
      let at: number;
      try {
        at = await chooseInPlay(g, 'Commands', lines, start, () => view.panel()); // a box, clear of the member (playList.ts)
      } finally {
        unmana();
        unwatch();
      }
      if (at < 0) return false;
      const done = await commandLine(g, view, i, lines[at], key);
      if (done !== BACK) return done;
      start = at;
    }
  }
  if (bounced(g, k)) return false; // the B that just backed out of a menu, come twice (playList.ts): nothing
  if (k === K.Space || k === Pad.B || k === K.Escape) {
    if (!quiet) {
      g.text.moving = true;
      view.say('Pass');
    }
    return true;
  }
  return lettered(g, view, i, k, raw, key);
}

/**
 * Ranged: Ultima V's Attack for member `i` (freeAim.ts): "Attack: " and the crosshair, from the snap target (else the
 * nearest foe in reach, else the member); the square chosen named and struck. False where it was backed out of: the
 * line ended, nothing struck, the turn kept.
 */
async function aimAttack(g: U4Game, view: CombatView, i: number, key: () => Promise<number>): Promise<boolean> {
  ask(view, 'Attack: ');
  const t = snapTarget(g, i);
  const f = t && g.battle!.foes[t.foe];
  // Modern: Attack! on the party box's border while the crosshair rests on an innocent (Enhanced's), as its menu line.
  let titled = false;
  const rest = (x: number, y: number): void => {
    if (!enhanced(g)) return;
    const j = foeAt(g.battle!, x, y);
    const warn = j >= 0 && innocent(g, j);
    if (warn) boxTitle(g, 'Attack!');
    else if (titled) clearBoxTitle(g);
    titled = warn;
  };
  const at = await crosshair(g, view, i, reachOf(g, i), key, f ? [f.x, f.y] : null, undefined, rest);
  if (titled) clearBoxTitle(g);
  if (!at) {
    view.say('');
    return false;
  }
  view.say(aimedAt(g, at[0], at[1]));
  await attackAt(g, view, i, at[0], at[1]);
  return true;
}

/** Whether striking foe `j` costs karma: Modern, a fight the party began, the foe not evil (decision 6). */
function innocent(g: U4Game, j: number): boolean {
  const b = g.battle!;
  const f = b.foes[j];
  return !!f && g.options.rules === 'modern' && b.provoked && notEvil(f.base);
}

/** A line of the fight's Commands menu done for member `i`, as memberTurn answers - or BACK, that menu again. */
async function commandLine(
  g: U4Game,
  view: CombatView,
  i: number,
  line: Item & { act: string; d?: Dir },
  key: () => Promise<number>,
): Promise<boolean | Back> {
  const m = g.s.members[i];
  if (line.act === 'aim') {
    // B out of the crosshair: Commands again, the turn kept.
    if (!(await aimAttack(g, view, i, key))) return BACK;
  } else if (line.act === 'attack') {
    view.say(`Attack: ${NAMES[line.d!]}`);
    await attackDir(g, view, i, line.d!);
  } else if (line.act === 'flee') {
    const since = logMark(g);
    g.text.moving = true; // a step, as the d-pad's
    view.say(NAMES[line.d!]);
    return stepAsked(g, view, i, line.d!, since);
  } else if (line.act === 'none')
    return BACK; // (a greyed line is never chosen: its menu again, were it)
  else if (line.act === 'ready') return ready(g, view, i, true);
  else if (line.act === 'chest') {
    // B at the arrows: Commands again, the turn kept.
    if (!(await getChest(g, view, i, key))) return BACK;
  } else if (line.act === 'cast') return castInFight(g, view, i, true);
  else if (line.act === 'dispel') return dispelInFightLine(g, view, i);
  else if (line.act === 'use') return useCommand(g, useView(view), true);
  else if (line.act === 'ztats')
    return (await ztatsCommand(g, ztatsView(view)), false); // a look: the turn kept
  else if (line.act === 'auto') {
    setAutoCombat(g, AUTO_COMBAT[(AUTO_COMBAT.indexOf(g.options.autoCombat) + 1) % AUTO_COMBAT.length]);
    view.say(`Auto combat: ${AUTO_COMBAT_NAMES[g.options.autoCombat]}`);
    return false;
  } else if (line.act === 'solo') {
    const b = g.battle!;
    b.solo = b.solo === i ? null : i;
    view.say(b.solo === null ? 'Solo over' : `${m.name} alone!`);
    return false;
  } else {
    g.text.moving = true; // passed again, it folds with a count as a move does (Ultima V's combat.ts)
    view.say('Pass');
  }
  return true;
}

/** The fight's other keys for member `i`: Classic input's letters (1985's), and X's and Y's (as A and C). */
async function lettered(g: U4Game, view: CombatView, i: number, k: number, raw: number, key: () => Promise<number>): Promise<boolean> {
  if (k === 0x41 && rangedU5(g)) {
    // Ranged: Ultima V: the crosshair; backed out of, the turn kept (Ultima V's).
    return aimAttack(g, view, i, key);
  }
  if (k === 0x41) {
    // "Attack: " and the way on one line, as Britannia's (play.ts askDir); backed out of, the line ends there.
    ask(view, 'Attack: ');
    const dir = await askDir(key);
    // Backed out of: 1985's A spent the turn; X's attack keeps it, as Ultima V's (g.cancelled).
    if (!dir) {
      view.say('');
      return raw !== Pad.X;
    }
    view.say(NAMES[dir]);
    await attackDir(g, view, i, dir);
    return true;
  }
  if (k === 0x52) return ready(g, view, i);
  if (k === 0x47) return getChest(g, view, i, key);
  if (k === 0x43) return castInFight(g, view, i); // C, or Y (the owner's)
  if (k === 0x55) return useCommand(g, useView(view)); // U: B leaves the list, the turn not spent
  if (k === 0x5a) return (await ztatsCommand(g, ztatsView(view)), false); // Z: the turn's member's page, the turn kept
  if (NOT_HERE.has(k)) {
    view.say('Not Here!');
    return true;
  }
  view.say('Bad command');
  soundAfter(g, 'badCommand');
  return false;
}

/**
 * The chests member `i` can reach: underfoot (C_73B8's own), and in Story and Modern each way beside them (the
 * owner's, 2026-12-10); Classic's underfoot alone, as 1985.
 */
function chestsInReach(g: U4Game, i: number): { under: boolean; ways: Dir[] } {
  const b = g.battle!;
  const at = b.party[i];
  if (!at) return { under: false, ways: [] };
  const chest = (x: number, y: number): boolean => x >= 0 && y >= 0 && x <= 10 && y <= 10 && b.field[y * 11 + x] === CHEST;
  const ways = g.options.rules === 'classic' ? [] : DIRS.filter((d) => chest(at.x + STEP[d][0], at.y + STEP[d][1]));
  return { under: chest(at.x, at.y), ways };
}

/**
 * C_73B8: "Get Chest!", and the chest member `i` takes (chest.ts chestInFight): the only one in reach at once; of more
 * than one, the way asked - arrows round the member (in Enhanced) and "Which way?" (by controller), as Britannia's
 * (play.ts askDir), the d-pad a way with one, A the one underfoot - B none, the turn kept (false).
 */
async function getChest(g: U4Game, view: CombatView, i: number, key: () => Promise<number>): Promise<boolean> {
  const { under, ways } = chestsInReach(g, i);
  const at = g.battle!.party[i]!;
  const beside = (d: Dir): [number, number] => [at.x + STEP[d][0], at.y + STEP[d][1]];
  view.say(g.data.exe.dungeon.lines.getChest);
  let square: [number, number] | undefined = ways.length === 1 && !under ? beside(ways[0]) : undefined;
  if (ways.length > (under ? 0 : 1)) {
    const shown = enhanced(g);
    if (shown) setCrosshair(g, [at.x, at.y], 'direction');
    if (shown && g.options.input === 'controller') boxTitle(g, 'Which way?');
    view.draw();
    try {
      for (;;) {
        const k = await key();
        if ((k === Pad.A || k === K.Enter) && under) break;
        if (k === Pad.B || k === K.Escape || k === K.Space) {
          view.say('');
          return false;
        }
        const d = KEYS[k];
        if (d && ways.includes(d)) {
          view.say(NAMES[d]);
          square = beside(d);
          break;
        }
      }
    } finally {
      setCrosshair(g, null);
      if (shown && g.options.input === 'controller') clearBoxTitle(g);
      view.draw();
    }
  }
  if (chestInFight(g, i, (t) => view.say(t), square)) view.draw();
  view.panel();
  return true;
}

/** Ztats' part of a fight's screen (ztats.ts). */
const ztatsView = (view: CombatView): ZtatsView => ({
  say: (t) => view.say(t),
  panel: (weigh) => view.panel(weigh),
  draw: () => view.draw(),
  idle: () => view.idle(),
});

/** Use's part of a fight's screen (use.ts). */
const useView = (view: CombatView): UseView => ({ say: (t) => view.say(t), panel: () => view.panel(), draw: () => view.draw() });

/** Something landed on a member: Solo is over (Ultima V's soloHurt). */
export function struck(g: U4Game): void {
  if (g.battle) g.battle.solo = null;
}

/**
 * C_09D9's mark and hitChara: member `i` takes `n`, dead at 0 short (their place on the field gone). A blow ends Solo
 * (struck); the ground's harm - lava, fire - never (`ground`: playtest F14, the owner's, 2026-12-18).
 */
export function hurtMember(g: U4Game, i: number, n: number, ground = false): boolean {
  if (!ground) struck(g);
  const m = g.s.members[i];
  if (m.hp >= n) {
    m.hp -= n;
    return false;
  }
  m.hp = 0;
  m.status = 'D';
  if (g.battle) g.battle.party[i] = null;
  return true;
}

/**
 * Member `i` wakes. In a fight under Story and Modern they keep their next turn: no foe's sleep takes them till their
 * slot has come (`sleepable`; the owner's ruling, "Sleep in a fight"). Classic is 1985's: they may be slept again first.
 */
export function wake(g: U4Game, i: number): void {
  g.s.members[i].status = 'G';
  const at = g.battle?.party[i];
  if (at && g.options.rules !== 'classic') at.woke = true;
}

/**
 * Whether a foe's sleep may take member `i`: Good, and - in Story and Modern - not woken with their slot still to come
 * (`wake`). Classic asks only Good, as 1985 (the rules changed mid-fight, a mark left from Modern counts for nothing).
 */
export function sleepable(g: U4Game, i: number): boolean {
  return g.s.members[i].status === 'G' && (g.options.rules === 'classic' || !g.battle?.party[i]?.woke);
}

/**
 * C_5D14 (and C_9209's fight half): after member `i`'s turn the square under them - swamp and poison poison the
 * Good, sleep sleeps, fire and lava burn (the Apple II's 0-29); Quickness half the time another turn; a sleeper
 * waking one time in eight (`wake`). True for another turn. No food: the owner's rules.
 */
async function afterTurn(g: U4Game, view: CombatView, i: number): Promise<boolean> {
  const b = g.battle!;
  const at = b.party[i];
  if (!at) return false;
  const m = g.s.members[i];
  if (conscious(g, i)) {
    // Their slot come, acted or passed: a foe's sleep may take them again. Before the square acts, so a sleep field
    // under them sleeps as 1985's - it acts only after their turn, never on one still to have it.
    at.woke = false;
    const t = b.field[at.y * 11 + at.x];
    if ((t === 0x03 || t === 0x44 || t === 0x47) && m.status === 'G') soundAfter(g, 'poisonField');
    if (t === FIRE || t === 0x4c) {
      pauseSounds(g, AFTER_STEP_MS); // after their step's sound, not lost under it (sounding.ts)
      soundAfter(g, 'burning');
    }
    if ((t === 0x03 || t === 0x44) && m.status === 'G') m.status = 'P';
    else if (t === 0x47) fallAsleep(g, [i], (text) => view.say(text));
    else if (
      (t === FIRE || t === 0x4c) &&
      hurtMember(
        g,
        i,
        burn(() => g.random(0, 255)),
        true,
      )
    ) {
      view.say(`${m.name} is Killed!`);
      soundAfter(g, 'death', m.sex.charCodeAt(0));
      await fall(g, view, at.x, at.y, false); // burnt to death: they fall (fightShow.ts)
    }
    view.panel();
  }
  if (m.status === 'D') return false;
  if (conscious(g, i) && auraIs(g, 'Q') && g.random(0, 255) & 1) return true;
  if (m.status === 'S' && (g.random(0, 255) & 7) === 0) wake(g, i);
  return false;
}

/**
 * Whether no member on the field can act - every one there asleep (a sleeper is alive, not conscious: C_0E82): the
 * fight then runs on with no command asked, as 1985's COM_main (the Modern full run's sleep lock).
 */
export function noneCanAct(g: U4Game, b: Battle): boolean {
  return b.party.every((at, i) => !at || !conscious(g, i));
}

/** IsCombatEnded: no member left on the field, or no foe - but a room ends only when every member has left it. */
export function ended(b: Battle): boolean {
  return b.party.every((p) => p === null) || (!b.room && b.foes.every((f) => f === null));
}

/** How it ended: every member dead, the foes all gone, or the party fled. */
function ending(g: U4Game, b: Battle): Ending {
  if (g.s.members.slice(0, g.s.size).every((m) => m.status === 'D')) return 'lost';
  return b.foes.every((f) => f === null) ? 'won' : 'fled';
}

/**
 * The development cheats' Slay every foe and Auto kill (cheats.ts): every foe on the field gone at once - none can stand
 * against it, Lord British too - for no experience, the fight marked won by a cheat (no valor for it: endFight,
 * roomLeft). How many fell.
 */
export function slayFoes(g: U4Game): number {
  const b = g.battle!;
  let slain = 0;
  b.foes.forEach((f, i) => {
    if (!f) return;
    b.foes[i] = null;
    slain++;
  });
  if (slain) b.cheated = true;
  return slain;
}

/** COM_main: round after round - each member able, then the foes - till the fight is over. */
export async function fight(g: U4Game, view: CombatView, theirTurn: TheirTurn = async () => {}): Promise<Ending> {
  const b = g.battle!;
  const named: Named = { at: null, said: false, who: -1 };
  while (!ended(b)) {
    let acted = false;
    for (let i = 0; i < g.s.size && !ended(b); i++) {
      // Auto kill (a development cheat, cheats.ts): the foes fall as each member's turn comes.
      if (g.autoKill && devMode()) slayFoes(g);
      if (ended(b)) break;
      // The member whose turn it is (Use's altar room reads it; the Enhanced panel bars them): none between turns.
      b.turn = -1;
      // Solo over when the one alone can no longer act (fled, dead or asleep): else none would ever act again.
      if (b.solo !== null && (!b.party[b.solo] || !conscious(g, b.solo))) b.solo = null;
      // Solo (task 8): the others pass.
      if (b.party[i] && conscious(g, i) && (b.solo === null || b.solo === i)) {
        b.turn = i;
        view.panel();
        acted = true;
        if (!(await memberTurn(g, view, i, named))) {
          i--;
          continue;
        }
        named.at = null;
        // Their turn over (COM_main's Gra_11 again, and dspl_Stats): no member's row barred, nor marked on the field,
        // while the square under them acts and the foes take theirs.
        b.turn = -1;
        view.draw();
        view.panel();
      }
      if (await afterTurn(g, view, i)) i--;
      await g.sounding; // the turn's sounds, each after the last (sounding.ts)
      // The keys pressed meanwhile, where auto combat plays every turn: heard now (autocombat.ts heedKeys) - but not on
      // a field the turn has won or lost, which no Pause or B twice is for.
      if (!ended(b)) await heedKeys(g, view);
    }
    b.turn = -1; // the foes' half: no member's turn
    // No one could act (all asleep): the round is waited through as a command is, so a lost focus opens the Pause
    // menu between its turns (Auto Pause: ui/pageHooks.ts; heedKeys), as it would at a member's prompt.
    g.awaitingCommand = !acted;
    try {
      if (!ended(b)) await theirTurn(g, view);
      // And after the foes' half, its last foe's turn (foes.ts heeds after each foe's).
      if (!ended(b)) await heedKeys(g, view);
      view.draw();
      view.panel();
      // The round shown before the next, not run on unseen - and its keys heeded after.
      if (!acted) {
        await g.p.sleep(ROUND_PAUSE);
        if (!ended(b)) await heedKeys(g, view);
      }
    } finally {
      g.awaitingCommand = false;
    }
  }
  return ending(g, b);
}

/**
 * C_8283: what the foe leaves where it stood - a pirate's ship, or a chest (not from the creatures that carry none).
 * 1985's C_8228 put either in any of 8-31, over another thing with them full; now the ship goes among the vehicles and
 * the chest among the chests (slots.ts).
 */
function leftBehind(g: U4Game, b: Battle): void {
  // Below ground (D_95CC MOD_DUNGEON, a corridor's fight or a camp's): a chest in the party's cell if it is bare
  // corridor, but not from a bat, insects or slime.
  if (g.inDungeon) {
    if (!NO_CHEST_BELOW.has(b.foe) && here(g) === 0) setCell(g, g.s.z, g.s.x, g.s.y, DUNGEON_CHEST);
    return;
  }
  const from = b.from;
  if (!from) return;
  const n = g.monsters;
  const { x, y } = from;
  const t = b.foe;
  if (t === PIRATE_SHIP) {
    const i = vehicleSlot(n, g.s.x, g.s.y);
    g.prizes.set(i, square(x, y)); // a pirate's ship, taken (shipBoarded)
    [n.tile[i], n.baseTile[i], n.x[i], n.y[i], n.prevX[i], n.prevY[i], n.movement[i], n.talk[i]] = [SHIP, SHIP, x, y, x, y, 0, 0];
    return;
  }
  const carries = t >= 0x90 || (t >= 0x20 && t <= 0x2e) || (t >= 0x50 && t <= 0x5e);
  if (carries && !NO_CHEST.has(t) && walkable(from.ground)) layChest(n, x, y, g.s);
}

/** A square of Britannia as one number (U4Game.prizes). */
const square = (x: number, y: number): number => (y << 8) | x;

/**
 * A ship boarded from slot `slot` (move.ts board, -1 none found; its words begun at `since`, logMark): the first ship
 * boarded, and - one a beaten pirate left in Britannia (leftBehind's prize) - the first pirate ship taken; the words
 * tinted for what moved.
 */
export function shipBoarded(g: U4Game, slot: number, say: Say, since: number): void {
  const prize = !g.town && slot >= 0 && g.prizes.get(slot) === square(g.s.x, g.s.y);
  if (!g.town) g.prizes.delete(slot);
  const before = movesMark(g);
  pay(g, 'a:boarded', say);
  if (prize) pay(g, 'a:pirateShip', say);
  tintSince(g, since, movedSince(g, before));
}

/** The towns and castles (places 1-16) whose gate is within 8 squares of the party on Britannia's surface. */
function placesNear(g: U4Game): number[] {
  const s = g.s;
  if (s.location !== 0 || g.town || g.inDungeon) return [];
  const off = (a: number, b: number): number => Math.abs(((a - b + 128) & 0xff) - 128);
  const near: number[] = [];
  g.data.exe.places.slice(0, 16).forEach(([x, y], i) => {
    if (Math.max(off(s.x, x), off(s.y, y)) <= 8) near.push(i + 1);
  });
  return near;
}

/** The kinds a fight's foes were of (Battle.kinds) - a pirate's by its ship, what came at the party, not its crew. */
const kindsOf = (b: Battle): number[] => (b.foe === PIRATE_SHIP ? [PIRATE_SHIP, ...b.kinds.filter((k) => k !== b.enemy)] : b.kinds);

/** The kinds' firsts a win or a room cleared pays: the strongest, the outlaws, the undead (unknown ids pay nothing). */
function kindsBeaten(g: U4Game, kinds: readonly number[], say: Say): void {
  for (const k of kinds) for (const what of ['strong', 'outlaw', 'undead']) pay(g, `a:${what}:${k}`, say);
}

/**
 * The new model's victory over an evil foe (the spec's "Action sources"): Valor; Honor where no member fled; Justice
 * for a thief caught (none for sparing a fleeing evil foe: the owner's, 2026-12-04 - 1985 has none, and it went
 * against the grain); the firsts - against more foes than members, at sea, of
 * each strong, outlaw and undead kind, near each town and castle - and, a companion dead, a misfortune that pays.
 */
function victory(g: U4Game, b: Battle, say: Say): void {
  const s = g.s;
  repeat(g, 'victory', say);
  const fled = b.party.some((p, i) => p === null && i < s.size && s.members[i].status !== 'D');
  if (!fled) repeat(g, 'noneFled', say);
  if (b.thief) repeat(g, 'thiefCaught', say);
  if (b.startFoes > b.startMembers) pay(g, 'a:outnumbered', say);
  if (s.location === 0 && !g.town && isShip(s.transport)) pay(g, 'a:seaWin', say);
  kindsBeaten(g, kindsOf(b), say);
  // Outlaws brought to justice: each fight won against them (the kinds' first is kindsBeaten's).
  const outlaws = buildSources(g.data).byId;
  if (kindsOf(b).some((k) => outlaws.has(`a:outlaw:${k}`))) repeat(g, 'outlawBeaten', say);
  for (const place of placesNear(g)) pay(g, `a:patrol:${place}`, say);
  if (s.members.slice(1, s.size).some((m) => m.status === 'D')) misfortune(g, 'a:wonWithDead', say);
}

/**
 * C_837A: the fight's end - fled (the members all gone from the field): compassion and justice up 2 for a foe not
 * evil, "Battle is lost!" and valor down 2 for an evil one; won (the foes gone, fled or killed): "Victory!", valor up 0
 * or 1 for an evil foe, and what it leaves (C_8283). Beside Classic's deeds, the new model's (victory, fledInnocent
 * where none was harmed, battleLost), the words tinted for what moved.
 */
export function endFight(g: U4Game, view: CombatView, how: Ending): void {
  const b = g.battle!;
  const say = (t: string): void => view.say(t);
  if (how === 'lost') return;
  // Story and Modern: the sleepers woken as the field is left, however it ends (the owner's, 2026-12-09). 1985 woke
  // none (COM_main ends; one move in eight after, U4_MAIN.C), as Classic keeps.
  if (g.options.rules !== 'classic') for (const m of g.s.members.slice(0, g.s.size)) if (m.status === 'S') m.status = 'G';
  if (b.room) return leaveRoom(g, view);
  // The daemons driven off by the horn (hornRout.ts): no fight won, so no Victory, no karma, nothing left behind.
  if (b.routed) return;
  const since = logMark(g);
  const before = movesMark(g);
  if (how === 'fled') {
    // Every foe beyond reach (Story and Modern): left free, no deed (the foes have had no turn since the last flight).
    if (beyondReach(g)) {
      say('The foe stands beyond reach!');
      return;
    }
    // Classic's numbers, in every mode: fleeing the innocent pays every fight, harmed or not (1985's); the new
    // model's only where none of them was harmed.
    if (notEvil(b.foe)) {
      deed(g, 'fledInnocent', say);
      // The new model's: once, by hand (auto combat or a quick fight played none of it); counted each time.
      if (!b.harmed) {
        count(g, 'fledInnocent');
        if (!b.auto) pay(g, 'a:fledInnocent', say);
      }
    } else {
      say('Battle is lost!');
      deed(g, 'battleLost', say);
      wrong(g, 'battleLost', 'battleLost', say);
    }
    tintSince(g, since, movedSince(g, before));
    return;
  }
  say('Victory!');
  if (!notEvil(b.foe) && !b.cheated) {
    deed(g, 'victory', say); // Classic's, 1985's: the skull's fight too
    // The new model's: none for a fight the skull ended (2026-12-18).
    if (!b.skulled) victory(g, b, say);
  }
  tintSince(g, since, movedSince(g, before));
  leftBehind(g, b);
}

/**
 * A room left (the port's, `docs/u4-dungeon-audit.md` decision 5): one begun with foes and left with none of them on the
 * field - killed or fled - is kept cleared for the trip under Story and Modern (roomFoes leaves it empty till the party
 * leaves the dungeon), so a room of foes not evil wounded till they flee (C_9C56's compassion and justice) is not
 * farmed again.
 */
export function roomLeft(g: U4Game, b: Battle, say: Say = () => {}): void {
  const r = b.room!;
  if (g.options.rules === 'classic') return;
  // A room of chests alone, every chest taken (playtest F20): kept emptied as a room cleared, none laid again (battle.ts
  // roomField) - no valor nor kinds, no foe beaten in it.
  if (r.began.length === 0) {
    const laid = g.dungeon!.file.rooms[r.number]?.map.includes(CHEST);
    if (laid && !b.field.includes(CHEST)) g.dungeon!.cleared.add(r.number);
    return;
  }
  if (b.foes.some((f) => f !== null)) return;
  g.dungeon!.cleared.add(r.number);
  // The new model's (Story and Modern, once a trip as the room stays cleared): Valor for a room of evil foes cleared,
  // none fled (decision 6), and the kinds beaten in it - none for a room a cheat won or the skull emptied.
  if (b.cheated || b.skulled) return;
  if (!r.fled && r.began.every((t) => !notEvil(t))) repeat(g, 'roomCleared', say);
  kindsBeaten(g, b.kinds, say);
}

/** What an altar room's crossing into another dungeon says (the owner's, 2026-12-11), its view faded first. */
export const DISORIENTED = 'You feel... disoriented...';

/** The way the party faces leaving a room: the side its first member walked off by (RoomState exitX, exitY). */
function exitFacing(room: RoomState): number | null {
  if (room.exitX) return room.exitX < 0 ? WEST : EAST;
  if (room.exitY) return room.exitY < 0 ? NORTH : SOUTH;
  return null;
}

/**
 * The dungeon an altar room left now carries the party into (D_261A, by the side it went by), where it is another than
 * this one; null for any other room, or Hythloth's south side into Hythloth again.
 */
export function crossesTo(g: U4Game): number | null {
  const room = g.battle?.room;
  const facing = room && room.altar >= 0 ? exitFacing(room) : null;
  if (facing === null) return null;
  const to = ALTAR_LINKS[room!.altar][(facing - 1) & 3];
  return to === g.s.location ? null : to;
}

/**
 * C_837A's room: "Leave Room!" - never "Victory!", no chest, nothing for fleeing - the party facing the way it
 * left; out of an altar room's side into the dungeon it leads to (D_261A: "into Dungeon", its name, its map afresh as
 * C_3E94 reads it, its square the way out); and one cell on (C_87E2's loop takes it into the next room, if one).
 */
function leaveRoom(g: U4Game, view: CombatView): void {
  const s = g.s;
  const b = g.battle!;
  const room = b.room!;
  const w = g.data.exe.dungeon.lines;
  const since = logMark(g);
  const before = movesMark(g);
  roomLeft(g, b, (t) => view.say(t));
  view.say(w.leaveRoom);
  tintSince(g, since, movedSince(g, before));
  const crossing = crossesTo(g) !== null;
  s.facing = exitFacing(room) ?? s.facing;
  if (room.altar >= 0) {
    s.location = ALTAR_LINKS[room.altar][(s.facing - 1) & 3];
    [s.outX, s.outY] = g.data.exe.places[s.location - 1];
    const into = logMark(g);
    const was = movesMark(g);
    const say = (t: string): void => view.say(t);
    if (crossing) say(DISORIENTED);
    say(w.intoDungeon);
    say(g.data.exe.placeNames[s.location - 1]);
    loadDungeon(g, g.dungeon!.trip); // the rooms left cleared this trip kept (playtest F21)
    entered(g, s.location);
    // The new model's (karma/engine.ts): the dungeon led into first entered, and its level first reached there.
    dungeonEntered(g);
    reached(g, say, into);
    tintSince(g, into, movedSince(g, was));
  }
  [s.x, s.y] = stepFrom(s.x, s.y, s.facing);
}

/**
 * C_7FFD, COM_main and C_837A: the room of the party's cell fought - begun, fought till every member has left or the
 * party is lost (Lord British's raising), and left. No "**** Combat ****": a room is entered, not met.
 */
export async function fightRoom(g: U4Game, view: CombatView, theirTurn: TheirTurn): Promise<Ending> {
  beginRoom(g, (t) => view.say(t));
  musicForPlace(g); // the fight's tune (music.ts)
  view.draw();
  try {
    const how = await fight(g, view, theirTurn);
    // An altar room's side into another dungeon: the room's view faded to black before the crossing is told.
    if (how !== 'lost' && crossesTo(g) !== null) await fadeView(g);
    endFight(g, view, how);
    g.battle = null;
    if (how === 'lost') raised(g, (t) => view.say(t));
    musicForPlace(g); // the music back to the set piece or the place (music.ts)
    return how;
  } finally {
    g.battle = null;
  }
}

/**
 * C_7DFE, C_7DBC, C_7FD7: a fight with `foeTile` begun ("**** Combat ****"), fought, ended (C_837A) and the battle
 * put away; a party killed is raised by Lord British (C_10FD, C_0EB1). `camp` is a night's ambush's field (C_7D92):
 * the inn's leaves nothing behind (from nowhere on the map); a camp's in Britannia, given where it stood, its chest.
 * `provoked`: the party began it (Battle.provoked).
 */
export async function startFight(
  g: U4Game,
  view: CombatView,
  foeTile: number,
  from: FoeFrom | null,
  theirTurn: TheirTurn,
  camp?: string,
  provoked = false,
): Promise<Ending> {
  // C_7DBC's sixteen letters, a star fewer each side to fit the log (LOG_RIGHT), between blank lines; Enhanced on a
  // line of its own, none blank about it, as Ultima V's "*** CONFLICT ***" (combat.ts prepareCombat).
  if (!enhanced(g)) view.say('\n*** Combat ***\n');
  else view.say(`${g.text.windows[2].x !== 0 ? '\n' : ''}*** Combat ***`); // (window 2: the log)
  void playEffect(g, 'combatStart');
  beginBattle(g, foeTile, from, camp).provoked = provoked;
  musicForPlace(g); // the fight's tune (music.ts)
  view.draw();
  try {
    const how = await fight(g, view, theirTurn);
    endFight(g, view, how);
    if (how === 'won' && !g.battle?.routed) await victoryCue(g, view); // Enhanced's, on the field still (fightShow.ts)
    g.battle = null;
    if (how === 'lost') raised(g, (t) => view.say(t));
    musicForPlace(g); // the music back to the set piece or the place (music.ts)
    return how;
  } finally {
    g.battle = null;
  }
}
