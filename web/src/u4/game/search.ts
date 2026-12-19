/**
 * search.ts
 *
 * Search (U4_SRCH.C): the squares where 1985 hides things (D_2920, read from AVATAR.EXE: the place, the square, what
 * lies there) and what each gives - "You find..." and honor up 5 (C_8D4B), and 400 experience to the Avatar for the
 * bell, horn, wheel, skull, book, candle and mystic arms, 200 for a stone, 100 for a rune (XP_inc); the reagents
 * 2-9 at a time (C_8D6D), mandrake and nightshade, the skull and the black stone only when both moons are new; the
 * mystic arms only for an Avatar of all eight virtues; and the Lycaeum's telescope (C_8FB1), a knob A-P turned to a
 * place's map. Each thing once (the reagents once in sixteen moves).
 *
 * The owner's rules (docs/fixing-1985.md, "Items"): the Apple II's design - Search works from the balloon aloft (the
 * PC said "Drift Only!") - and the bug both versions share fixed: only a reagent found holds the reagents back for the
 * moves' tier (C_8D4B set it for every find, so the bell kept the mandrake back: the remaster's fix). In a dungeon
 * 1985 searches the cell's orb, fountain or altar (U4_SRCH2.C C_B9B2: dungeonSearch).
 */

import { chooseInPlay } from './playList.ts';
import { pickMember } from './memberPick.ts';
import { readTown } from '../data/maps.ts';
import { eased } from '../../game/settings.ts';
import { keepGemView } from './britFog.ts';
import type { U4Game } from './game.ts';
import { showVision, type VisionView } from './peer.ts';
import { deed } from './virtue.ts';
import { PLACE_FILES } from './town.ts';
import { dungeonHarm, here, setCell } from './dungeon.ts';
import { playEffect } from '../audio/effects.ts';
import * as speech from '../../game/speech.ts';
import { findShown, questFind, spoken } from './questShow.ts';
import { drawRune } from './shrine.ts';
import { promptKey } from './keyboardPad.ts';
import { enhanced } from './enhanced.ts';
import { addStock, stockCap } from './stock.ts';
import { logFit } from './logFit.ts';
import { paid } from './karma/engine.ts';
import { logMark } from './karma/tint.ts';
import { isEighth } from './karma/engine.ts';
import { addXp } from './experience.ts';

/** What Search needs of the play screen: the log, the party panel, the view (and Peer's, for the telescope). */
export interface SearchView extends VisionView {
  say(text: string): void;
  panel(): void;
}

/** U4.H's ST_ bits of Party.mItems. */
export const ITEM = { skull: 0, castSkull: 1, candle: 2, book: 3, bell: 4, keyC: 5, keyL: 6, keyT: 7, horn: 8, wheel: 9 } as const;
const BLACK_STONE = 7;
const WHITE_STONE = 6;
const MYSTIC = { armour: 7, weapon: 15 };
/** The mystic arms: eight of each (C_9027, C_9076). */
const MYSTIC_COUNT = 8;

/**
 * Whether the party holds any of a kind of the mystic arms: in its stock (1985's test, U4_SRCH.C:180, 198; the Apple
 * II's towne/SEAR.s:186, 211), or readied by a member - both versions counted the stock alone, so arms readied could
 * be found again, eight more and 400 experience each time (the virtue audit's A7: a bug fixed, every mode).
 */
export function holdsMystic(g: U4Game, kind: 'armour' | 'weapon'): boolean {
  const s = g.s;
  const at = MYSTIC[kind];
  if ((kind === 'armour' ? s.armours : s.weapons)[at]) return true;
  return s.members.slice(0, s.size).some((m) => (kind === 'armour' ? m.armour : m.weapon) === at);
}
const MANDRAKE = 7;
const NIGHTSHADE = 6;

const has = (g: U4Game, bit: number): boolean => (g.s.items & (1 << bit)) !== 0;
/** Both moons new (phase 0). */
const newMoons = (g: U4Game): boolean => (g.s.trammel | g.s.felucca) === 0;
/** An Avatar of all eight: every karma 0. */
const avatar = (g: U4Game): boolean => [0, 1, 2, 3, 4, 5, 6, 7].every((v) => isEighth(g, v));

/**
 * Whether reagent `which` (nightshade or mandrake) may be found now: the new moons, and not yet in this sixteen moves'
 * tier (moves & 0xF0) - 1985's one tier for both (PARTY.SAV's lastFound) in Classic; in Story and Modern each its own
 * (the owner's ruling after 12d), kept beside the save (virtue.ts VirtueState.found).
 */
export function reagentReady(g: U4Game, which: number): boolean {
  return reagentReadyAt(g, which, g.s.moves, g.s);
}

/** reagentReady at move `moves`, the moons at `phases` (camp.ts's Moons Dark, looking ahead). */
export function reagentReadyAt(g: U4Game, which: number, moves: number, phases: { trammel: number; felucca: number }): boolean {
  const last = g.options.rules === 'classic' ? g.s.lastFound : g.virtue.found[which - NIGHTSHADE];
  return (phases.trammel | phases.felucca) === 0 && (moves & 0xf0) !== last;
}

/** The reagent (nightshade or mandrake) whose ground the party stands on, above ground; null for none. */
export function reagentGround(g: U4Game): number | null {
  const s = g.s;
  if (g.inDungeon) return null;
  const row = g.data.exe.items.search.finds.find((f) => f.place === s.location && f.x === s.x && f.y === s.y);
  return row?.what === 'mandrake' ? MANDRAKE : row?.what === 'nightshade' ? NIGHTSHADE : null;
}

/** XP_inc(0, n): the Avatar's experience, to the cap (experience.ts: 6400, the owner's; 1985's 9999). */
function experience(g: U4Game, n: number): void {
  addXp(g.s.members[0], n);
}

/**
 * CMD_Search: "Search...", and what lies on the party's square - or "Nothing Here!". False where the telescope's knob
 * was backed out of (B: nothing done, no turn); true otherwise.
 */
export async function search(g: U4Game, view: SearchView): Promise<boolean> {
  const s = g.s;
  const items = g.data.exe.items;
  const l = items.search.lines;
  const say = (t: string): void => view.say(t);
  say(l.search);
  // A dungeon's square (C_B9B2): plan 7's.
  if (g.inDungeon) {
    const done = await dungeonSearch(g, view);
    view.panel();
    return done;
  }
  const row = items.search.finds.find((f) => f.place === s.location && f.x === s.x && f.y === s.y);
  const nothing = (): true => (say(l.nothingHere), true);
  /** The quest's find, shown once the search is done (questShow.ts): its words the box's in Dialog Play. */
  let shown = null as { what: Found; text: string; boxed: boolean } | null;
  /** C_8D4B: "You find...", honor up 5; in the new model, `what`'s deeds (finding). */
  const found = (line: string, what: Found): void => {
    const since = logMark(g);
    const boxed = questFind(what) && speech.speechOn(g);
    if (!boxed) say(l.youFind);
    deed(g, 'find', say);
    if (!boxed) say(line);
    finding(g, what, say, since);
    shown = { what, text: `${l.youFind} ${line}`, boxed };
  };
  /** One of the bell, horn, wheel, book or candle: its bit, once. */
  const item = (bit: number, line: string, what: Found): true => {
    if (has(g, bit)) return nothing();
    s.items |= 1 << bit;
    found(line, what);
    experience(g, 400);
    return true;
  };
  /**
   * C_8DAA, C_8DE0, C_8D6D: a reagent at the new moons, once in the moves' tier (each its own in Story and Modern:
   * reagentReady), 2-9 of it - what passes the cap dropped (stock.ts: 999, Classic's 99).
   */
  const reagent = (which: number, line: string): true => {
    if (!reagentReady(g, which)) return nothing();
    if (g.options.rules === 'classic') s.lastFound = s.moves & 0xf0;
    else g.virtue.found[which - NIGHTSHADE] = s.moves & 0xf0;
    found(line, which === MANDRAKE ? 'mandrake' : 'nightshade');
    const n = (g.random(0, 255) & 7) + 2;
    const was = s.reagents[which];
    s.reagents[which] = addStock(was, n, stockCap(g.options.rules, 'consumable'));
    if (s.reagents[which] < was + n) {
      say(l.droppedSome);
      void playEffect(g, 'droppedSome');
    }
    return true;
  };
  /** C_8EE8, C_8F21: a stone, once (the black at the new moons). */
  const stone = (bit: number, line: string, moons: boolean): true => {
    if (s.stones & (1 << bit) || (moons && !newMoons(g))) return nothing();
    s.stones |= 1 << bit;
    found(line, `stone${bit}`);
    experience(g, 200);
    return true;
  };
  /** C_9027, C_9076: eight of the mystic arms, for an Avatar who has none (readied ones counted: holdsMystic). */
  const mystic = (kind: 'armour' | 'weapon', line: string): true => {
    if (holdsMystic(g, kind) || !avatar(g)) return nothing();
    (kind === 'armour' ? s.armours : s.weapons)[MYSTIC[kind]] = MYSTIC_COUNT;
    found(line, kind === 'armour' ? 'mysticArmour' : 'mysticWeapons');
    experience(g, 400);
    return true;
  };
  let done = true;
  if (!row) nothing();
  else if (row.what === 'mandrake') reagent(MANDRAKE, l.mandrake);
  else if (row.what === 'nightshade') reagent(NIGHTSHADE, l.nightshade);
  else if (row.what === 'bell') item(ITEM.bell, l.bell, 'bell');
  else if (row.what === 'horn') item(ITEM.horn, l.horn, 'horn');
  else if (row.what === 'wheel') item(ITEM.wheel, l.wheel, 'wheel');
  else if (row.what === 'book') item(ITEM.book, l.book, 'book');
  else if (row.what === 'candle') item(ITEM.candle, l.candle, 'candle');
  // C_8EA8: the skull at the new moons, not had and never cast into the Abyss.
  else if (row.what === 'skull') {
    if (has(g, ITEM.castSkull) || !newMoons(g)) nothing();
    else item(ITEM.skull, l.skull, 'skull');
  } else if (row.what === 'blackStone') stone(BLACK_STONE, l.blackStone, true);
  else if (row.what === 'whiteStone') stone(WHITE_STONE, l.whiteStone, false);
  else if (row.what === 'mysticArmour') mystic('armour', l.mysticArmour);
  else if (row.what === 'mysticWeapons') mystic('weapon', l.mysticWeapons);
  else if (row.what === 'rune') rune(g, found, nothing);
  else done = await telescope(g, view);
  if (shown) {
    findShown(g, shown.what);
    // In Enhanced a rune is shown in the view as at an elevation (shrine.ts drawRune), till its words are read.
    const v = /^rune(\d)$/.exec(shown.what);
    const rune = v && enhanced(g) ? (): void => drawRune(g, Number(v[1])) : undefined;
    rune?.();
    if (shown.boxed) await spoken(g, view, shown.text, rune);
    else if (rune) {
      g.p.flushKeys();
      await promptKey(g, () => {});
    }
    if (rune) view.draw();
  }
  view.panel();
  return done;
}

/** What Search finds, as the new model's finds name it (karma/sources.ts FINDS): the runes and stones by virtue. */
type Found =
  | 'mandrake'
  | 'nightshade'
  | 'bell'
  | 'horn'
  | 'wheel'
  | 'skull'
  | 'book'
  | 'candle'
  | 'mysticArmour'
  | 'mysticWeapons'
  | `rune${number}`
  | `stone${number}`;

/**
 * `what` found, in the new model (karma/engine.ts, every mode): the find's deed (`d:find:<what>`, Honor's), and a
 * rune's, a stone's or a principle's thing's own (`d:rune:<v>`, `d:stone:<v>`, `d:thing:<book|candle|bell>`) - the
 * words said since `since` (logMark) tinted.
 */
function finding(g: U4Game, what: Found, say: (text: string) => void, since: number): void {
  paid(g, `d:find:${what}`, say, since);
  const n = what.slice(-1);
  if (what.startsWith('rune')) paid(g, `d:rune:${n}`, say, since);
  else if (what.startsWith('stone')) paid(g, `d:stone:${n}`, say, since);
  else if (what === 'book' || what === 'candle' || what === 'bell') paid(g, `d:thing:${what}`, say, since);
}

/** C_90C5: the rune of the place's virtue (D_2904's row for the place: its bit, its name D_1E98[151 + row]), once. */
function rune(g: U4Game, found: (line: string, what: Found) => void, nothing: () => void): void {
  const s = g.s;
  const items = g.data.exe.items;
  const i = items.search.runes.findIndex((r) => r.place === s.location);
  if (i < 0 || s.runes & items.search.runes[i].bit) return nothing();
  s.runes |= items.search.runes[i].bit;
  found(`${items.search.lines.runeOf} ${g.data.exe.names[151 + i]}!`, `rune${i}`);
  experience(g, 100);
}

/**
 * Whether Search would find something on the party's square now (the owner's, as Ultima V's port: Search first in the
 * menu there) - the same tests as CMD_Search's: a thing not yet had, at its moons, for the Avatar it needs; a rune not
 * yet learnt; the telescope. Below ground, an orb, a fountain, or an altar's stone not yet had.
 */
export function somethingHere(g: U4Game): boolean {
  const s = g.s;
  if (g.inDungeon) {
    // Below: an orb, a fountain, or an altar's stone not yet found (C_B9B2's cases).
    const kind = here(g) & 0xf0;
    return kind === 0x70 || kind === 0x90 || (kind === 0xb0 && hasStone(g) === false);
  }
  const items = g.data.exe.items;
  const row = items.search.finds.find((f) => f.place === s.location && f.x === s.x && f.y === s.y);
  if (!row) return false;
  const bits: Partial<Record<string, number>> = {
    bell: ITEM.bell,
    horn: ITEM.horn,
    wheel: ITEM.wheel,
    book: ITEM.book,
    candle: ITEM.candle,
  };
  switch (row.what) {
    case 'mandrake':
      return reagentReady(g, MANDRAKE);
    case 'nightshade':
      return reagentReady(g, NIGHTSHADE);
    case 'skull':
      return newMoons(g) && !has(g, ITEM.skull) && !has(g, ITEM.castSkull);
    case 'blackStone':
      return newMoons(g) && !(s.stones & (1 << BLACK_STONE));
    case 'whiteStone':
      return !(s.stones & (1 << WHITE_STONE));
    case 'mysticArmour':
      return avatar(g) && !holdsMystic(g, 'armour');
    case 'mysticWeapons':
      return avatar(g) && !holdsMystic(g, 'weapon');
    case 'rune': {
      const i = items.search.runes.findIndex((r) => r.place === s.location);
      return i >= 0 && !(s.runes & items.search.runes[i].bit);
    }
    default: {
      const bit = bits[row.what];
      return bit === undefined || !has(g, bit); // the telescope, or one of the five not yet had
    }
  }
}

/**
 * C_8FB1: "You see a knob on the Telescope marked A-P", a letter chosen (1985 marks the knob no more than that), and
 * that place's map from above (C_B9EF, no mark on it: the Apple II flashed the party's own square there), its walls
 * kept on the place's map in Story and Modern as a gem keeps them. False where the knob is left (B).
 */
async function telescope(g: U4Game, view: SearchView): Promise<boolean> {
  const l = g.data.exe.items.search.lines;
  view.say(l.knob);
  const letters = PLACE_FILES.map((_, i) => ({ label: String.fromCharCode(0x41 + i), key: 0x41 + i }));
  const i = await chooseInPlay(g, l.select.replace(/:$/, ''), letters, 0);
  view.draw();
  if (i < 0) return false;
  // D_0824: the castle's first floor for A.
  const map = readTown(g.data.files.get(`${i === 0 ? 'LCB_1' : PLACE_FILES[i]}.ULT`)).map;
  // Story and Modern keep the walls it shows on that place's map, as a gem (britFog.ts keepGemView; the owner's,
  // 2026-12-14): the castle's first floor for A.
  if (eased(g.options)) keepGemView(g.fog, map, 0, 0, { location: i + 1, floor: 1 });
  await showVision(g, view, map, null, 'telescope');
  return true;
}

// --- Below ground (U4_SRCH2.C) -------------------------------------------------------------------------------------

/** D_2E6E: an orb's touch in hundreds of hit points, by dungeon (Deceit ... Hythloth; the Abyss has none). */
export const ORB_HUNDREDS = [2, 2, 2, 4, 4, 4, 6, 6];
/** The Apple II's Hythloth (SEAR.s's table: `2,2,2,4,4,4,8,8`): 800, Classic's (decision 2). */
const HYTHLOTH_CLASSIC = 8;
/** D_2E7E: the stats an orb raises by 5, by dungeon - strength, dexterity, intelligence. */
export const ORB_STATS = [
  [0, 0, 5, 0, 5, 5, 5, 0],
  [0, 5, 0, 5, 5, 0, 5, 0],
  [5, 0, 0, 5, 0, 5, 5, 0],
];
/** D_010E: the four stones each altar room's key asks for, as stone bits (Truth, Love, Courage). */
export const KEY_COLOURS = [0x69, 0x5a, 0x74];
const STAT_MOST = 50;
const FIRST_DUNGEON = 0x11;
const HYTHLOTH = 0x17;

/** An orb's touch in hundreds (D_2E6E; Hythloth's 8 in Classic, the Apple II's, and 6 in Story and Modern, the PC's). */
export function orbHundreds(g: U4Game): number {
  const i = g.s.location - FIRST_DUNGEON;
  return i === HYTHLOTH - FIRST_DUNGEON && g.options.rules === 'classic' ? HYTHLOTH_CLASSIC : ORB_HUNDREDS[i];
}

/**
 * What an orb's touch costs, said in Story and Modern (decision 3: there it never kills, and the player is told what it
 * takes): the port's words.
 */
export const orbCost = (g: U4Game): string => `Touch the orb: ${orbHundreds(g) * 100} hit points`;

/** Whether the party already holds this dungeon's stone; null where it has none to give (Hythloth, the Abyss). */
function hasStone(g: U4Game): boolean | null {
  const loc = g.s.location;
  if (loc >= HYTHLOTH) return null;
  return (g.s.stones & (1 << (loc - FIRST_DUNGEON))) !== 0;
}

/** C_B730: member `i` struck for `n` (hitChara) - by dungeonHarm's rule (decision 3: Story and Modern leave 1). */
function struck(g: U4Game, i: number, n: number): void {
  const m = g.s.members[i];
  if (!dungeonHarm(g).kill) m.hp = Math.max(m.hp - n, 1);
  else if (m.hp >= n) m.hp -= n;
  else [m.hp, m.status] = [0, 'D'];
}

/**
 * Who should touch an orb or drink from a fountain ("Who touches?" starts on them; Ultima V's bumpAct.ts, the owner's,
 * 2026-11-27): of those able, the hardiest - an orb's touch costs hit points, a fountain may hurt - but at a fountain
 * one already poisoned, who has least to lose by it.
 */
function toucher(g: U4Game, fountain: boolean): number {
  const s = g.s;
  const able = (i: number): boolean => s.members[i].status === 'G' || s.members[i].status === 'P';
  let best = -1;
  for (let i = 0; i < s.size; i++) {
    if (!able(i)) continue;
    const m = s.members[i];
    const b = best < 0 ? null : s.members[best];
    const rank = (x: typeof m): number => (fountain && x.status === 'P' ? 1 : 0);
    if (!b || rank(m) > rank(b) || (rank(m) === rank(b) && m.hp > b.hp)) best = i;
  }
  return Math.max(0, best);
}

/** AskChara below ("Who touches?", "Who drinks?"): a member by menu (asked only of a party of more than one); null on B. */
async function askMember(g: U4Game, view: SearchView, title: string, start = 0): Promise<number | null> {
  const s = g.s;
  if (s.size < 2) return 0;
  const at = await pickMember(g, () => view.panel(), title.replace(/\?$/, ''), { start }); // on the party panel (memberPick.ts)
  return at < 0 ? null : at;
}

/**
 * C_B9B2: the party's cell searched - an orb (C_B795), a fountain (C_B863), an altar's stone (C_B93F), else "You find
 * Nothing!". False where the member's question was left (B: nothing done, no turn).
 */
async function dungeonSearch(g: U4Game, view: SearchView): Promise<boolean> {
  const s = g.s;
  const w = g.data.exe.dungeon.lines;
  const say = (t: string): void => view.say(t);
  const c = here(g);
  const kind = c & 0xf0;
  if (kind === 0x70 || kind === 0x90) {
    say(kind === 0x70 ? w.orb : w.fountain);
    if (kind === 0x70 && g.options.rules !== 'classic') say(orbCost(g));
    const who = await askMember(g, view, kind === 0x70 ? w.touches : w.drinks, toucher(g, kind === 0x90));
    if (who === null) return false;
    const m = s.members[who];
    if (m.status !== 'G' && m.status !== 'P') {
      say(w.disabled);
      return true;
    }
    if (kind === 0x70) {
      // C_B795: the orb gone, its touch, and its stats though the touch kills (5 each, 50 at most).
      setCell(g, s.z, s.x, s.y, 0);
      void playEffect(g, 'orb'); // C_B730: sound(7) three times
      struck(g, who, orbHundreds(g) * 100);
      const d = s.location - FIRST_DUNGEON;
      const stats = [
        ['str', w.strength],
        ['dex', w.dexterity],
        ['int', w.intelligence],
      ] as const;
      stats.forEach(([k, line], i) => {
        if (!ORB_STATS[i][d]) return;
        m[k] = Math.min(m[k] + 5, STAT_MOST);
        say(line);
      });
      return true;
    }
    // C_B863: water, heal, acid, cure, poison - never used up.
    const kindOf = c & 0x0f;
    if (kindOf === 1 && m.hp !== m.maxHp) {
      say(w.refreshing);
      m.hp = m.maxHp;
    } else if (kindOf === 2) {
      say(w.nasty);
      void playEffect(g, 'foulWater');
      struck(g, who, 100);
    } else if (kindOf === 3 && m.status === 'P') {
      m.status = 'G';
      say(w.delicious);
    } else if (kindOf === 4 && m.status !== 'P') {
      m.status = 'P';
      say(logFit(w.choke)); // one word, wider than the log: broken at a hyphen (logFit.ts)
      void playEffect(g, 'foulWater');
      struck(g, who, 100);
    } else say(w.noEffect);
    return true;
  }
  if (kind === 0xb0 && hasStone(g) === false) {
    // C_B93F: the dungeon's stone (D_0884), once; honor up 5, 200 experience to the Avatar.
    const i = s.location - FIRST_DUNGEON;
    s.stones |= 1 << i;
    const since = logMark(g);
    const line = `${w.findThe} ${g.data.exe.items.stoneColours[i]} ${w.stone}`;
    const boxed = speech.speechOn(g);
    if (!boxed) say(line);
    deed(g, 'find', say);
    finding(g, `stone${i}`, say, since);
    experience(g, 200);
    findShown(g, `stone${i}`);
    if (boxed) await spoken(g, view, line);
    return true;
  }
  say(w.nothing);
  return true;
}
