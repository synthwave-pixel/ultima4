/**
 * worldMap.ts
 *
 * Ultima IV's world map (the spec's section 6): Ultima V's map (ui/worldMapView.ts showWorldMap) over the player's own
 * WORLD.MAP. Britannia's coasts are drawn in ink on paper from it (parchment.ts), Ultima IV's water (tiles 0-2) the
 * sea, and what the party has seen (U4Game.fog) is painted over the paper in the look's own colours. On it the places
 * AVATAR.EXE lists, each by its kind: the castles, townes and villages and the eight moongates from the start, as the
 * map the party set out with would have them; a dungeon or a shrine once seen or entered. A place is named from the
 * player's files once the party has entered it (the journal's), till then by what it looks like ("Towne?"); a gate is
 * only ever a "Moongate", since where an Ultima IV gate leads changes with the moons.
 *
 * No cloth map: EA's (the box's, or GOG's MAP.BMP) is never used. The places the party goes inside have maps of their
 * own (placeMaps.ts, Ultima V's #84): the town or dungeon the party is in the first page, and A on the mark of one
 * entered opens its map; not in a fight.
 *
 * The one place Ultima IV reaches Ultima V's map module (its import kept here alone: mapKey, the controller's and touch
 * pad's way to the map while it is up, is passed on from here to the page, u4/main.ts). The fog the map shows is the
 * game's (britFog.ts).
 */

import { spread, type Mark, type MarkKind } from '../../ui/worldMarks.ts';
import { mapKey, showWorldMap, type TileFigures, type WorldMapSource } from '../../ui/worldMapView.ts';
import { drawParchment } from '../../ui/parchment.ts';
import { remastered } from '../game/enhanced.ts';
import type { U4Game } from '../game/game.ts';
import { padKey } from '../game/keyboardPad.ts';
import { padKeyAt } from '../../game/keyPlaces.ts';
import { FIRST_SHRINE, SPIRITUALITY } from '../game/britFog.ts';
import { dungeonHeard, shrineHeard } from '../game/journal.ts';
import { charsetFont } from './fonts.ts';
import { herePlace, placeMap } from './placeMaps.ts';

/** Ultima IV's water: deep, medium and shallow (tiles 0-2); swamp (3) and everything else is land. */
export const SEA = (t: number): boolean => t <= 2;

/** What a place is, by its number (AVATAR.EXE's order): 1-4 castles, 5-12 townes, 13-16 villages, 17-24 dungeons, 25-32 shrines. */
function kindOf(loc: number): MarkKind {
  if (loc <= 4) return 'castle';
  if (loc <= 12) return 'towne';
  if (loc <= 16) return 'village';
  if (loc <= 24) return 'dungeon';
  return 'shrine';
}

/** What the map calls a place whose name the party has not learnt: the port's words, by what it looks like. */
const HINTS: Partial<Record<MarkKind, string>> = {
  castle: 'Castle?',
  towne: 'Towne?',
  village: 'Village?',
  dungeon: 'Dungeon?',
  shrine: 'Shrine?',
};

/** The port's own word for a gate: never where it leads, which changes with the moons. */
const MOONGATE = 'Moongate';

/**
 * Every mark on Britannia: the places AVATAR.EXE lists (but the Shrine of Spirituality, not on the land), keyed
 * "place:<n>" by their number (1-32), and the eight moongates at their squares - eased apart where they crowd.
 */
export function u4Marks(g: U4Game): Mark[] {
  const { placeNames, places, moongates } = g.data.exe;
  const marks: Mark[] = [];
  places.forEach(([x, y], i) => {
    const loc = i + 1;
    if (loc === SPIRITUALITY) return;
    const kind = kindOf(loc);
    marks.push({
      x,
      y,
      kind,
      // (The Abyss's "!" left off, as the journal leaves it off: journalPages.ts dungeonLine.)
      name: placeNames[i].replace(/!+$/, ''),
      key: `place:${loc}`,
      hint: HINTS[kind]!,
      onPaper: loc <= 16,
    });
  });
  for (const [x, y] of moongates) marks.push({ x, y, kind: 'moongate', name: MOONGATE, onPaper: true });
  return spread(marks);
}

/** The first dungeon's place (Deceit, 17; the Abyss the eighth). */
const FIRST_DUNGEON = 17;

/**
 * Whether the party has learnt a place's name (Mark.key "place:<n>"): entered (journal.entered), a dungeon heard of
 * (journal.ts dungeonHeard; the owner's, 2026-12-10), or a shrine come to or told of (journal.ts shrineHeard) - drawn in
 * the paper's ink, named, till its square is seen.
 */
export function knowsU4(g: U4Game, key: string): boolean {
  const loc = Number(/^place:(\d+)$/.exec(key)?.[1] ?? NaN);
  if (!Number.isInteger(loc)) return false;
  if (g.journal.entered.includes(loc)) return true;
  if (loc >= FIRST_DUNGEON && loc < FIRST_SHRINE) return dungeonHeard(g, loc - FIRST_DUNGEON) !== null;
  if (loc < FIRST_SHRINE) return false;
  const v = loc - FIRST_SHRINE;
  return g.journal.shrines.includes(v) || shrineHeard(g, v) !== null;
}

/** The paper drawn once for a world (drawParchment takes a moment): the player's WORLD.MAP never changes. */
const papers = new WeakMap<Uint8Array, Uint32Array>();

function paperOf(world: Uint8Array): Uint32Array {
  let paper = papers.get(world);
  if (!paper) papers.set(world, (paper = drawParchment(world, SEA)));
  return paper;
}

/**
 * The look's figures for the map's colours, from the screen's art (`standard`, Screen.standardArt: none where the
 * screen draws Ultima IV's own EGA tiles - Retro's PC EGA, or Remastered chosen in Retro): Remastered's by the numbers
 * it draws Ultima IV's tiles by (U4Remastered.tileOf), a period look's as they are.
 */
export function lookFigures(g: U4Game, standard: TileFigures | null): TileFigures | null {
  const r = remastered(g);
  if (r) return { figure: (t) => (t < r.tileOf.length ? r.art.figure(r.tileOf[t]) : null) };
  return standard;
}

/**
 * What Ultima V's map is given for Ultima IV (worldMapView.ts WorldMapSource): Britannia alone - its paper, what the party
 * has seen of it, its marks, the party at its square (or the square of the place it is in) - the names learnt by the
 * journal, the legend in CHARSET's letters, and the screen's tiles (`tiles`: 16 by 16, four bits a pixel) painted in
 * `art`, the look's figures where it has them. A map square is a byte: 256 tiles.
 */
export function mapSource(g: U4Game, tiles: Uint8Array, art: TileFigures | null, onClose: () => void, focus?: string): WorldMapSource {
  const s = g.s;
  const world = g.data.world;
  const party = s.location === 0 ? { x: s.x, y: s.y } : { x: s.outX, y: s.outY };
  const here = herePlace(g, tiles, art);
  return {
    worlds: [{ tiles: world, paper: paperOf(world), seen: g.fog.of(false), marks: u4Marks(g), party, offered: true }],
    opensOn: 0,
    from: party,
    partyName: s.members[0].name.trim() || 'Avatar',
    knows: (key) => knowsU4(g, key),
    font: charsetFont(g.data.files),
    tiles,
    tileCount: 256,
    art,
    // A keyboard read as a controller is one on the map too (keyboardPad.ts): Z is A, X and Space B (which closes it) -
    // the pad's keys by their place on the keyboard, as the screen reads them (keyPlaces.ts, issue #98: an AZERTY
    // keyboard's Z, where a US W lies, is up).
    keyOf: (code, place) => padKey(g, g.options.input === 'controller' ? padKeyAt(place) || code : code),
    onClose,
    // The journal's View (journalScreen.ts): the map opened on that place ("place:<n>"), chosen and named.
    ...(focus ? { focus } : {}),
    // The town or dungeon the party is in, the first page; a place entered, A on its mark (placeMaps.ts).
    ...(here ? { here } : {}),
    placeMap: (key) => placeMap(g, Number(/^place:(\d+)$/.exec(key)?.[1] ?? NaN), tiles, art),
  };
}

/** What the map asks of the screen: the look's art, and the keys pressed meanwhile forgotten when it closes. */
export interface MapScreen {
  readonly standardArt: TileFigures | null;
  flushKeys(): void;
}

/**
 * Ultima IV's world map shown until closed (B, a click), over the screen (`tiles`, its tiles: tiles.ts u4Tiles), opened
 * on `focus`'s place where the journal's View asks.
 */
export function showU4Map(g: U4Game, screen: MapScreen, tiles: Uint8Array, focus?: string): Promise<void> {
  return showWorldMap(mapSource(g, tiles, lookFigures(g, screen.standardArt), () => screen.flushKeys(), focus));
}

/** A controller's button or the touch pad's for the map while it is up (the page's: pageHooks.ts); false if none is. */
export const worldMapKey = mapKey;
