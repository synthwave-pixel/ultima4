/**
 * quickFights.ts
 *
 * Quick fights for Ultima IV (the owner's, 2026-12-04: "a quick fights implementation like Ultima V"; Ultima V's
 * game/quickFights.ts, Gameplay's Quick fights, off by default): a wandering creature's fight - one that came at the
 * party, or an evil one walked into, out in Britannia on foot or horseback, or one met in a dungeon's corridor - played
 * out at once, unseen, where it would only be a chore. The game is copied into a second U4Game of its own (trialGame),
 * on a platform with no screen, no sound and no time (Unseen), and there the fight is played by auto combat as All plays it - as the Avatar would
 * (autocombat.ts): a fleeing foe let go, a fight a creature not evil began left in peace - to its end.
 *
 * Its result is kept only where the party came out of it whole: every foe gone (or, from a creature not evil, the field
 * left to it), no member fallen nor brought below a quarter of their hit points, auto combat never handing the fight
 * back, and all within a bound of waits so a fight going nowhere ends. Kept, the copy's party, karma, journal and
 * creatures become the real game's, and the log says what was fought, the XP, and what the fight's end said - its
 * Victory! and karma, as a fight on the screen says them. Turned down, the copy is thrown away, nothing of it kept, and
 * the fight begins on the combat screen as it always has.
 *
 * Never the player's Attack (a walk into an evil creature is a bump, play.ts), a fight in a town, at sea or aboard
 * ship, aloft, a dungeon room, a night's ambush (camp.ts, care.ts) nor the trolls' toll: the callers ask for one only
 * where it may be.
 */

import { saveOptions } from '../../game/settings.ts';
import type { Draw, Effects, Platform, Sound } from '../../game/io.ts';
import { Text } from '../../ui/text.ts';
import { creatureName } from '../data/avatarExe.ts';
import { playEffect } from '../audio/effects.ts';
import { beginBattle, type FoeFrom } from './battle.ts';
import { notEvil } from './blows.ts';
import { endFight, fight, type CombatView, type Ending } from './combat.ts';
import { foesTurn } from './foes.ts';
import { U4Game } from './game.ts';
import { HORSE_W, ON_FOOT } from './move.ts';

/** How many waits (a key asked, a pause, a poll for keys) a trial may take before it is given up (Ultima V's). */
export const QUICK_BOUND = 20_000;
/** A horse facing east (move.ts HORSE_W's other). */
const HORSE_E = HORSE_W + 1;

/** A trial given up: the copy thrown away (quickFight). */
class GivenUp extends Error {}

/**
 * The platform a trial is played on (Ultima V's): nothing drawn, nothing sounded, no time taken, no key ever pressed -
 * a key asked for is the fight handed back, or a question only the player can answer: the trial given up.
 */
class Unseen implements Platform {
  readonly text = new Text({ glyph: () => {}, clearCells: () => {}, scrollCells: () => {} });
  private waits = 0;
  draw: Draw = {
    pen: 15,
    fill: () => {},
    line: () => {},
    plot: () => {},
    invert: () => {},
    tile: () => {},
    revealStep: () => {},
    moongate: () => {},
    scroll: () => {},
    savePage: () => {},
    restorePage: () => {},
  };
  fx: Effects = {
    page: () => {},
    image: () => {},
    bitImage: () => {},
    transfer: () => {},
    reveal: async () => 0,
    originLogo: async () => false,
    showWD: async () => {},
    nextWDFrame: () => {},
    tilePx: () => {},
    moongatePx: () => {},
    revealPx: () => {},
  };
  sound: Sound = {
    pulse: async () => {},
    noise: async () => {},
    setHeld: () => {},
    tone: async () => {},
    sweep: async () => {},
    music: () => {},
  };

  constructor(private readonly bound: number) {}

  /** One more wait: past the bound, the trial is given up. */
  private wait(): void {
    if (++this.waits > this.bound) throw new GivenUp('bound');
  }

  animateTiles(): void {}
  setClock(): void {}
  pollKey(): number {
    this.wait();
    return 0;
  }
  flushKeys(): void {}
  async sleep(): Promise<void> {
    this.wait();
    await Promise.resolve();
  }
  async waitKey(): Promise<number> {
    this.wait();
    throw new GivenUp('asked');
  }
}

/**
 * Whether a wandering creature's fight about to begin may be a quick one, by the setting and the place: out in
 * Britannia on foot or horseback (not aboard, not aloft, not in a town), or in a dungeon's corridor (not a room: the
 * callers' own; a room is no wanderer's).
 */
export function mayFightQuickly(g: U4Game): boolean {
  if (!g.options.quickFights || g.battle) return false;
  const s = g.s;
  if (g.inDungeon) return true;
  return g.outdoors && !g.town && !s.flying && [ON_FOOT, HORSE_W, HORSE_E].includes(s.transport);
}

/**
 * Why the last fight asked for was not a quick one (the trial's refusal: 'a member fell', 'a member badly hurt',
 * 'lost', 'given up: asked' ...), 'not tried' where it was not a place for one, or null where it was kept. For the
 * tests and the development build's measures, never said to the player.
 */
export let lastQuickWhy: string | null = null;

/** The members' state the trial is judged by, and the summary made from. */
export interface Before {
  xp: number[];
  dead: boolean[];
  hp: number[];
}
export const before = (g: U4Game): Before => {
  const m = g.s.members.slice(0, g.s.size);
  return { xp: m.map((p) => p.xp), dead: m.map((p) => p.status === 'D'), hp: m.map((p) => p.hp) };
};

/** Why the trial's fight is turned down, or null to keep it: the rule at the head of this file. */
export function judged(h: U4Game, how: Ending, foe: number, was: Before): string | null {
  if (how === 'lost') return 'lost';
  if (how === 'fled' && !notEvil(foe)) return 'fled';
  for (let m = 0; m < h.s.size; m++) {
    const p = h.s.members[m];
    if (p.status === 'D') return was.dead[m] ? 'fallen' : 'a member fell';
    // Brought below a quarter by this fight: one already so low, and no lower for it, does not hold every fight back.
    if (p.hp * 4 < p.maxHp && p.hp < (was.hp[m] ?? 0)) return 'a member badly hurt';
  }
  return null;
}

/** The XP the fight earned: "40 XP each" (or "40 XP" for one), else each member's that earned any. */
function xpEarned(g: U4Game, was: Before): string {
  const s = g.s;
  const gains = was.xp.map((xp, m) => s.members[m].xp - xp);
  if (gains.every((n) => n === gains[0])) return gains[0] > 0 ? `${gains[0]} XP${gains.length > 1 ? ' each' : ''}.` : '';
  const each = gains.flatMap((n, m) => (n > 0 ? [`${s.members[m].name.trim()} ${n}`] : []));
  return each.length ? `XP: ${each.join(', ')}.` : '';
}

/**
 * The copy a trial is fought in: the game's own state as it stands, copied whole - the party, the creatures about it
 * and Britannia's, the dungeon as it now stands, the karma, the virtues' state, the journal, what is seen below and
 * above, the words, the aura, the spells last cast, the karma's moves, Britannia's squares a spell changed - and its
 * settings, on the Unseen platform, with auto combat All and no sound. Copied, not taken up as a save (saves.ts
 * restoreU4), which would put the karma to the rules again: the copy is the game as it is. The dice are the real game's.
 */
function trialGame(g: U4Game, unseen: Unseen): U4Game {
  const h = new U4Game(g.data, unseen, structuredClone(g.s));
  h.options = { ...g.options, autoCombat: 'all' };
  h.monsters = structuredClone(g.monsters);
  h.outMonsters = g.outMonsters === g.monsters ? h.monsters : structuredClone(g.outMonsters);
  if (g.dungeon) {
    const trip = new Map([...g.dungeon.trip].map(([loc, set]) => [loc, new Set(set)]));
    const cleared = trip.get(g.s.location) ?? new Set(g.dungeon.cleared);
    h.dungeon = { levels: g.dungeon.levels.map((l) => l.slice()), file: g.dungeon.file, cleared, trip };
  }
  h.karma = structuredClone(g.karma);
  h.virtue = structuredClone(g.virtue);
  h.journal = structuredClone(g.journal);
  h.mapped = structuredClone(g.mapped);
  h.words = g.words;
  h.aura = structuredClone(g.aura);
  h.lastSpell = new Map(g.lastSpell);
  h.karmaMoves = { ...g.karmaMoves };
  for (const i of g.worldEdits) {
    h.world[i] = g.world[i];
    h.worldEdits.add(i);
  }
  h.random = (low, high) => g.random(low, high);
  h.soundOff = true;
  h.inPlay = false;
  h.text.windows.forEach((w, i) => Object.assign(w, g.text.windows[i]));
  h.text.current = g.text.current;
  return h;
}

/**
 * The trial's game made the real one: what a fight changes - the party, the
 * creatures (a chest left), the dungeon (a chest in the cell), the karma and the virtues' state, the journal, the aura -
 * but never what it cannot (the words heard, the maps seen, the tips: one the copy gave was never seen).
 */
function commit(g: U4Game, h: U4Game): void {
  g.s = h.s;
  g.monsters = h.monsters;
  if (g.dungeon && h.dungeon) {
    g.dungeon.levels = h.dungeon.levels;
    // The trip's rooms with them, the trial's cleared its own: one record still, as an altar room's side reloads it.
    g.dungeon.cleared = h.dungeon.cleared;
    g.dungeon.trip = h.dungeon.trip;
  }
  g.karma = h.karma;
  g.virtue = h.virtue;
  g.journal = h.journal;
  g.karmaMoves = h.karmaMoves;
  g.aura = h.aura;
}

/** 1985's hit tile (combat.ts HIT_TILE), and the frames of a quick fight won shown on the creature's square: hit, it, hit. */
const HIT_TILE = 0x4f;
/** A pirate ship, any way she faces (battle.ts PIRATE). */
const PIRATE = 0x80;
export const QUICK_FLASH: readonly ('hit' | 'foe')[] = ['hit', 'foe', 'hit'];
/** How long each frame is held (ms). */
const FLASH_MS = 90;

/** What the screen gives a quick fight: the log, and where it can, the creature's square shown (play.ts fightShow). */
export interface QuickView {
  say(text: string): void;
  /** The view with Ultima IV's `tile` on view square (x, y), 0-10 about the party at (5, 5); null, the view as it is. */
  square?: (x: number, y: number, tile: number | null) => void;
}

/**
 * A quick fight won, shown before the creature is gone (Ultima V's showWon): a blow's sound and the hit's, and out in
 * Britannia the creature's square flashed - 1985's hit tile, the creature, the hit tile (QUICK_FLASH). A creature not
 * evil left in peace (`how` fled) was never struck (the owner's, 2026-12-09): the flee sound, and the creature alone
 * shown, no hit tile - the fight's frames held as long.
 */
async function showWon(g: U4Game, view: QuickView, foe: number, from: FoeFrom, how: Ending): Promise<void> {
  const fled = how === 'fled';
  if (fled) void playEffect(g, 'flees');
  else {
    void playEffect(g, 'partyAttack');
    void playEffect(g, 'foeHit');
  }
  const square = view.square;
  if (!square || g.inDungeon) return;
  const s = g.s;
  const [x, y] = [((from.x - s.x + 5 + 0x80) & 0xff) - 0x80, ((from.y - s.y + 5 + 0x80) & 0xff) - 0x80];
  if (x < 0 || x > 10 || y < 0 || y > 10) return;
  try {
    if (fled) {
      square(x, y, foe);
      await g.p.sleep(FLASH_MS * QUICK_FLASH.length);
    } else
      for (const frame of QUICK_FLASH) {
        square(x, y, frame === 'hit' ? HIT_TILE : foe);
        await g.p.sleep(FLASH_MS);
      }
  } finally {
    square(x, y, null);
  }
}

/**
 * The fight with `foe` (from `from`, taken off the map already) played in a copy of the game, unseen, and its result
 * kept where the party came out of it whole (the head of this file): its ending, the real game now as the copy left it
 * and the log told; or null, the real game untouched and the fight still to be fought. `bound`, the waits the trial may
 * take (QUICK_BOUND).
 */
export async function quickFight(
  g: U4Game,
  foe: number,
  from: FoeFrom,
  view: QuickView,
  provoked = false,
  bound = QUICK_BOUND,
): Promise<Ending | null> {
  // Never a pirate ship (the owner's, 2026-12-09): the fight for her, and her taking, is always on the field.
  if (!mayFightQuickly(g) || (foe & ~3) === PIRATE) {
    lastQuickWhy = 'not tried';
    return null;
  }
  const unseen = new Unseen(bound);
  const was = before(g);
  let said: string[] = [];
  let why: string | null;
  let how: Ending = 'lost';
  let h: U4Game | null = null;
  let many = 1;
  try {
    h = trialGame(g, unseen);
    const lines: string[] = [];
    const shown: CombatView = { draw: () => {}, say: (t) => void lines.push(t), idle: () => {}, panel: () => {} };
    const b = beginBattle(h, foe, from);
    b.provoked = provoked;
    many = b.startFoes;
    how = await fight(h, shown, foesTurn);
    // What the fight's end says - Victory! and its karma, or the flight's - kept to be said in the real log.
    const end = lines.length;
    endFight(h, shown, how);
    said = lines.slice(end);
    h.battle = null;
    why = judged(h, how, foe, was);
  } catch (e) {
    // Given up (Unseen) - or anything else gone wrong in the copy, which is no reason to stop the real game: the fight
    // is the player's, as ever.
    why = `given up: ${e instanceof GivenUp ? e.message : (e as Error).message}`;
  } finally {
    // The copy's auto combat may have saved its settings (autocombat.ts setAutoCombat, handing a fight back): the
    // player's are kept as they are.
    saveOptions(g.options);
  }
  lastQuickWhy = why;
  if (why !== null || !h) return null;
  await showWon(g, view, foe, from, how);
  commit(g, h);
  const say = (line: string): void => void (line && view.say(line));
  const name = creatureName(g.data.exe, foe);
  const fought = `${name}${many > 1 ? ` x${many}` : ''}`;
  say(how === 'fled' ? `Quick fight: ${fought}, left in peace.` : `Quick fight: ${fought}.`);
  say(xpEarned(g, was));
  for (const line of said) say(line);
  return how;
}
