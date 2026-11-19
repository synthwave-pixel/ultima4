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
 * 1985 searches the square's orb, fountain or altar (U4_SRCH2.C C_B9B2): plan 7.
 */

import { choose } from '../../game/menu.ts';
import { readTown } from '../data/maps.ts';
import type { U4Game } from './game.ts';
import { showVision, type VisionView } from './peer.ts';
import { deed } from './virtue.ts';
import { PLACE_FILES } from './town.ts';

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
function holdsMystic(g: U4Game, kind: 'armour' | 'weapon'): boolean {
  const s = g.s;
  const at = MYSTIC[kind];
  if ((kind === 'armour' ? s.armours : s.weapons)[at]) return true;
  return s.members.slice(0, s.size).some((m) => (kind === 'armour' ? m.armour : m.weapon) === at);
}
const MANDRAKE = 7;
const NIGHTSHADE = 6;
const MOST = 99;
const MOST_XP = 9999;

const has = (g: U4Game, bit: number): boolean => (g.s.items & (1 << bit)) !== 0;
/** Both moons new (phase 0). */
const newMoons = (g: U4Game): boolean => (g.s.trammel | g.s.felucca) === 0;
/** An Avatar of all eight: every karma 0. */
const avatar = (g: U4Game): boolean => g.s.karma.every((k) => k === 0);

/** XP_inc(0, n): the Avatar's experience, 9999 at most. */
function experience(g: U4Game, n: number): void {
  const m = g.s.members[0];
  m.xp = Math.min(MOST_XP, m.xp + n);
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
  if (g.inDungeon) return dungeonSearch(g, say);
  const row = items.search.finds.find((f) => f.place === s.location && f.x === s.x && f.y === s.y);
  const nothing = (): true => (say(l.nothingHere), true);
  /** C_8D4B: "You find...", honor up 5. */
  const found = (line: string): void => {
    say(l.youFind);
    deed(g, 'find', say);
    say(line);
  };
  /** One of the bell, horn, wheel, book or candle: its bit, once. */
  const item = (bit: number, line: string): true => {
    if (has(g, bit)) return nothing();
    s.items |= 1 << bit;
    found(line);
    experience(g, 400);
    return true;
  };
  /** C_8DAA, C_8DE0, C_8D6D: a reagent at the new moons, once in the moves' tier, 2-9 of it (99 at most). */
  const reagent = (which: number, line: string): true => {
    if (!newMoons(g) || (s.moves & 0xf0) === s.lastFound) return nothing();
    s.lastFound = s.moves & 0xf0;
    found(line);
    s.reagents[which] += (g.random(0, 255) & 7) + 2;
    if (s.reagents[which] > MOST) {
      s.reagents[which] = MOST;
      say(l.droppedSome);
    }
    return true;
  };
  /** C_8EE8, C_8F21: a stone, once (the black at the new moons). */
  const stone = (bit: number, line: string, moons: boolean): true => {
    if (s.stones & (1 << bit) || (moons && !newMoons(g))) return nothing();
    s.stones |= 1 << bit;
    found(line);
    experience(g, 200);
    return true;
  };
  /** C_9027, C_9076: eight of the mystic arms, for an Avatar who has none (readied ones counted: holdsMystic). */
  const mystic = (kind: 'armour' | 'weapon', line: string): true => {
    if (holdsMystic(g, kind) || !avatar(g)) return nothing();
    (kind === 'armour' ? s.armours : s.weapons)[MYSTIC[kind]] = MYSTIC_COUNT;
    found(line);
    experience(g, 400);
    return true;
  };
  let done = true;
  if (!row) nothing();
  else if (row.what === 'mandrake') reagent(MANDRAKE, l.mandrake);
  else if (row.what === 'nightshade') reagent(NIGHTSHADE, l.nightshade);
  else if (row.what === 'bell') item(ITEM.bell, l.bell);
  else if (row.what === 'horn') item(ITEM.horn, l.horn);
  else if (row.what === 'wheel') item(ITEM.wheel, l.wheel);
  else if (row.what === 'book') item(ITEM.book, l.book);
  else if (row.what === 'candle') item(ITEM.candle, l.candle);
  // C_8EA8: the skull at the new moons, not had and never cast into the Abyss.
  else if (row.what === 'skull') {
    if (has(g, ITEM.castSkull) || !newMoons(g)) nothing();
    else item(ITEM.skull, l.skull);
  } else if (row.what === 'blackStone') stone(BLACK_STONE, l.blackStone, true);
  else if (row.what === 'whiteStone') stone(WHITE_STONE, l.whiteStone, false);
  else if (row.what === 'mysticArmour') mystic('armour', l.mysticArmour);
  else if (row.what === 'mysticWeapons') mystic('weapon', l.mysticWeapons);
  else if (row.what === 'rune') rune(g, found, nothing);
  else done = await telescope(g, view);
  view.panel();
  return done;
}

/** C_90C5: the rune of the place's virtue (D_2904's row for the place: its bit, its name D_1E98[151 + row]), once. */
function rune(g: U4Game, found: (line: string) => void, nothing: () => void): void {
  const s = g.s;
  const items = g.data.exe.items;
  const i = items.search.runes.findIndex((r) => r.place === s.location);
  if (i < 0 || s.runes & items.search.runes[i].bit) return nothing();
  s.runes |= items.search.runes[i].bit;
  found(`${items.search.lines.runeOf} ${g.data.exe.names[151 + i]}!`);
  experience(g, 100);
}

/**
 * Whether Search would find something on the party's square now (the owner's, as Ultima V's port: Search first in the
 * menu there) - the same tests as CMD_Search's: a thing not yet had, at its moons, for the Avatar it needs; a rune not
 * yet learnt; the telescope. Never in a dungeon (plan 7).
 */
export function somethingHere(g: U4Game): boolean {
  const s = g.s;
  if (g.inDungeon) return false;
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
    case 'nightshade':
      return newMoons(g) && (s.moves & 0xf0) !== s.lastFound;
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
 * that place's map from above (C_B9EF, no mark on it: the Apple II flashed the party's own square there). False where
 * the knob is left (B).
 */
async function telescope(g: U4Game, view: SearchView): Promise<boolean> {
  const l = g.data.exe.items.search.lines;
  view.say(l.knob);
  const letters = PLACE_FILES.map((_, i) => ({ label: String.fromCharCode(0x41 + i), key: 0x41 + i }));
  const i = await choose(g, l.select.replace(/:$/, ''), letters, 0);
  view.draw();
  if (i < 0) return false;
  // D_0824: the castle's first floor for A.
  const map = readTown(g.data.files.get(`${i === 0 ? 'LCB_1' : PLACE_FILES[i]}.ULT`)).map;
  await showVision(g, view, map, null);
  return true;
}

/** C_B9B2: a dungeon's square searched - the orb, the fountains, the altars' stones (U4_SRCH2.C): plan 7's. */
function dungeonSearch(g: U4Game, say: (text: string) => void): boolean {
  say(g.data.exe.items.search.lines.nothingHere);
  return true;
}
