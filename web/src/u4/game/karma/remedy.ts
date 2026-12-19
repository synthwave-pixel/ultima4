/**
 * karma/remedy.ts
 *
 * A wrong made plain (the owner's, 2026-12-18: wrongs after the cap, with clear remedies): what it cost each virtue as
 * it lands (wrongLine, engine.ts wrong), and what of it is still owed with how to clear it (wrongLines, the journal's
 * Wrongs). The words are the port's own; the names of people and places are the game's (the TLK records', AVATAR.EXE's).
 * It reads only the sources and the game's data - never the engine, which says its lines.
 */

import { readTalk } from '../../data/talk.ts';
import type { U4Game } from '../game.ts';
import { PLACE_FILES } from '../town.ts';
import { WRONGS, type Wrong } from './sources.ts';

const virtueName = (g: U4Game, v: number): string => g.data.exe.names[151 + v];

/** A place as a sentence names it (journalHints.ts placeCalled's): Lord British's castle, "the Lycaeum". */
function placeCalled(g: U4Game, place: number): string {
  const exe = g.data.exe;
  if (place === 1) return `${exe.names[92]}'s castle`;
  return exe.placeNames[place - 1].replace(/!+$/, '').replace(/^The /, 'the ');
}

const talks = new WeakMap<U4Game['data'], Map<number, ReturnType<typeof readTalk>>>();

/** "<Name>, in <place>" for asker "<place>.<record>", named as the journal's hints name them (no closing full stop). */
function who(g: U4Game, id: string): string {
  const [place, record] = id.split('.').map(Number);
  if (!(place >= 1 && place <= PLACE_FILES.length)) return 'the one who asked';
  let byPlace = talks.get(g.data);
  if (!byPlace) talks.set(g.data, (byPlace = new Map<number, ReturnType<typeof readTalk>>()));
  let records = byPlace.get(place);
  if (!records) byPlace.set(place, (records = readTalk(g.data.files.get(`${PLACE_FILES[place - 1]}.TLK`))));
  const name = (records[record - 1]?.name ?? '')
    .replace(/\s*\n\s*/g, ' ')
    .trim()
    .replace(/\.+$/, '');
  return `${name.charAt(0).toUpperCase()}${name.slice(1)}, in ${placeCalled(g, place)}`;
}

/** The reagent seller's place for vendor `shop` (0-3, the shops' order); a town, for a shop of none. */
function sellerIn(g: U4Game, shop: number): string {
  const place = g.data.exe.shops.reagents.byPlace.indexOf(shop + 1) + 1;
  return place > 0 ? placeCalled(g, place) : 'a town';
}

/** The wrong a debt key is of: "lie:13.12" a lie, "townChest" itself. */
const kindOf = (key: string): Wrong => (key.includes(':') ? key.slice(0, key.indexOf(':')) : key) as Wrong;
/** What follows the kind in a key: the asker ("13.12"), the vendor ("2"). */
const whereOf = (key: string): string => key.slice(key.indexOf(':') + 1);

/** "A, B and C". */
const listed = (names: string[]): string => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);

/**
 * How the wrong under `key` is cleared, in the port's words: a lie told truly or a boast answered humbly, a seller
 * repaid - each or atoned - and any other atoned; atoned at virtue `v`'s shrine (each entry is cleared at its own
 * virtue's: the final review's, 2026-12-18), each of its virtues' where none is given. A seller atoned is still owed
 * her gold.
 */
export function remedyOf(g: U4Game, key: string, v?: number): string {
  const kind = kindOf(key);
  const shrine = (x: number): string => `the Shrine of ${virtueName(g, x)}`;
  const shrines = (vs: readonly number[]): string =>
    vs.length === 1 ? shrine(vs[0]) : `the shrines of ${listed(vs.map((x) => virtueName(g, x)))}`;
  const of = WRONGS[kind]?.pays.map(([x]) => x) ?? [];
  const atone = v === undefined ? shrines(of) : shrine(v);
  if (kind === 'lie') return `Tell the truth to ${who(g, whereOf(key))}, or atone at ${shrine(v ?? of[0])}`;
  if (kind === 'boast') return `Reply humbly to ${who(g, whereOf(key))}, or atone at ${shrine(v ?? of[0])}`;
  if (kind === 'vendor')
    return `Repay the reagent seller in ${sellerIn(g, Number(whereOf(key)))}, or atone at ${atone} (her gold stays owed)`;
  return `Atone at ${atone}`;
}

/** What the wrong under `key` was, for the journal's list. */
function whatOf(g: U4Game, key: string): string {
  switch (kindOf(key)) {
    case 'lie':
      return `A lie to ${who(g, whereOf(key))}`;
    case 'boast':
      return `A boast to ${who(g, whereOf(key))}`;
    case 'vendor':
      return `A reagent seller in ${sellerIn(g, Number(whereOf(key)))} paid short`;
    case 'townChest':
      return "A town's chest taken";
    case 'attackInnocent':
      return 'The innocent attacked';
    case 'judeBroken':
      return 'A promise broken';
    case 'killCreature':
      return 'A harmless creature killed';
    case 'killTownsman':
      return 'A townsman killed';
    case 'cheat':
      return 'A cheat';
    case 'fleeUnhurt':
      return 'A flight from a fight, unhurt';
    case 'battleLost':
      return 'A battle lost';
    default:
      return key;
  }
}

/**
 * Wrong `kind` as it lands under `key` (engine.ts wrong says it): "<Virtue> -<n>: <remedy>", a line for each virtue it
 * landed in (an entry under `key`), the lines joined by newlines.
 */
export function wrongLine(g: U4Game, kind: Wrong, key: string): string {
  return WRONGS[kind].pays
    .filter(([v]) => key in g.karma.debt[v])
    .map(([v, points]) => `${virtueName(g, v)} -${-points}: ${remedyOf(g, key, v)}`)
    .join('\n');
}

/** The skull's mark as it lands (engine.ts skullAloft), off every virtue till the skull is cast. */
export const markSaid = (mark: number): string => `The skull's mark -${mark} on every virtue: cast the skull into the Abyss`;

/**
 * Virtue v's wrongs still open (the journal's Wrongs): the skull's mark first while it stands (it keeps every virtue
 * from 99: the final review's, 2026-12-18), each entry of its debt, "<what> (-<left>). <remedy>", and each reagent
 * seller still owed gold whose entry here is gone (atoned), with the gold.
 */
export function wrongLines(g: U4Game, v: number): string[] {
  const rec = g.karma;
  const debt = rec.debt[v] ?? {};
  const out = Object.entries(debt).map(([key, left]) => `${whatOf(g, key)} (-${Math.round(left)}). ${remedyOf(g, key, v)}`);
  if (rec.mark > 0) out.unshift(`The skull's mark (-${rec.mark}). Cast the skull into the Abyss`);
  if (WRONGS.vendor.pays.some(([x]) => x === v))
    rec.vendors.forEach((s, shop) => {
      if (s.owed > 0 && !(`vendor:${shop}` in debt))
        out.push(`The reagent seller in ${sellerIn(g, shop)} is still owed ${s.owed}gp. Repay her`);
    });
  return out;
}
