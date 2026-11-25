/**
 * worldMap.ts
 *
 * Ultima IV's world map (the spec's section 6): Ultima V's map (ui/mapView.ts showWorldMap) over the player's own
 * WORLD.MAP. Britannia's coasts are drawn in ink on paper from it (parchment.ts), Ultima IV's water (tiles 0-2) the
 * sea, and what the party has seen (U4Game.fog) is painted over the paper in the look's own colours. On it the places
 * AVATAR.EXE lists, each by its kind: the castles, townes and villages and the eight moongates from the start, as the
 * map the party set out with would have them; a dungeon or a shrine once seen or entered. A place is named from the
 * player's files once the party has entered it (the journal's), till then by what it looks like ("Towne?"); a gate is
 * only ever a "Moongate", since where an Ultima IV gate leads changes with the moons.
 *
 * No cloth map: EA's (the box's, or GOG's MAP.BMP) is never used. No page for the place the party is in: a dungeon
 * keeps its own map (levelMap.ts), and the map is not offered there, nor in a fight.
 *
 * The one place Ultima IV reaches Ultima V's map module (its import kept here alone).
 */

import { Fog } from '../../game/fog.ts';
import { spread, type Mark, type MarkKind } from '../../ui/mapMarks.ts';
import { showWorldMap, type TileFigures, type WorldMapSource } from '../../ui/mapView.ts';
import { drawParchment } from '../../ui/parchment.ts';
import { remastered } from '../game/enhanced.ts';
import type { U4Game } from '../game/game.ts';
import { padKey } from '../game/keyboardPad.ts';
import { SIZE, UNSEEN } from '../game/view.ts';
import { charsetFont } from './fonts.ts';

/** Ultima IV's water: deep, medium and shallow (tiles 0-2); swamp (3) and everything else is land. */
export const SEA = (t: number): boolean => t <= 2;

/** The Shrine of Spirituality (place 31): reached through the moongate alone, its square in the table Humility's. */
const SPIRITUALITY = 31;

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

/**
 * The keyboard's map key: `#` (every letter is a command of 1985's, `?` the journal's, and `/` `.` `[` `]` buttons of a
 * keyboard read as a controller); on the map it closes it again, as any key the map does not take.
 */
export const MAP_KEY = 0x23;

/** The port's own word for a gate: never where it leads, which changes with the moons. */
const MOONGATE = 'Moongate';

/** The first shrine's place (0x19): a shrine's place less it is its virtue, as the journal keeps the shrines come to. */
const FIRST_SHRINE = 25;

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

/** How far the view reaches from the party's square: the 11 by 11 window (view.ts SIZE) about it. */
const REACH = 5;

/**
 * The land a save from before the map kept it has seen, as its journal says (the spec's ruling): the 11 by 11 about
 * every place entered and every shrine come to (but Spirituality's, which is not on the land) - the rest dark till
 * walked. The castles, townes, villages and gates are on the map from the start whatever is seen.
 */
export function seedFog(g: U4Game): Fog {
  const fog = new Fog();
  const places = g.data.exe.places;
  const locs = [...g.journal.entered, ...g.journal.shrines.map((v) => v + FIRST_SHRINE)];
  for (const loc of locs) {
    if (!Number.isInteger(loc) || loc < 1 || loc > places.length || loc === SPIRITUALITY) continue;
    const [x, y] = places[loc - 1];
    for (let dy = -REACH; dy <= REACH; dy++) for (let dx = -REACH; dx <= REACH; dx++) fog.mark(false, x + dx, y + dy);
  }
  return fog;
}

/**
 * What the view shows of Britannia marked seen (play.ts refresh): `view` the 11 by 11 window about (x, y) as the rays
 * found it (view.ts raycast), UNSEEN where they did not reach.
 */
export function seeWindow(fog: Fog, view: Uint8Array, x: number, y: number): void {
  for (let i = 0; i < view.length; i++) if (view[i] !== UNSEEN) fog.mark(false, x - REACH + (i % SIZE), y - REACH + Math.floor(i / SIZE));
}

/** Whether the party has learnt a place's name (Mark.key "place:<n>"): entered (journal.entered), or a shrine come to. */
export function knowsU4(g: U4Game, key: string): boolean {
  const loc = Number(/^place:(\d+)$/.exec(key)?.[1] ?? NaN);
  if (!Number.isInteger(loc)) return false;
  return loc >= FIRST_SHRINE ? g.journal.shrines.includes(loc - FIRST_SHRINE) : g.journal.entered.includes(loc);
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
 * What Ultima V's map is given for Ultima IV (mapView.ts WorldMapSource): Britannia alone - its paper, what the party
 * has seen of it, its marks, the party at its square (or the square of the place it is in) - the names learnt by the
 * journal, the legend in CHARSET's letters, and the screen's tiles (`tiles`: 16 by 16, four bits a pixel) painted in
 * `art`, the look's figures where it has them. A map square is a byte: 256 tiles.
 */
export function mapSource(g: U4Game, tiles: Uint8Array, art: TileFigures | null, onClose: () => void): WorldMapSource {
  const s = g.s;
  const world = g.data.world;
  const party = s.location === 0 ? { x: s.x, y: s.y } : { x: s.outX, y: s.outY };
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
    // A keyboard read as a controller is one on the map too (keyboardPad.ts): Z names, X the other page, B closes.
    keyOf: (code) => padKey(g, code),
    onClose,
  };
}

/** What the map asks of the screen: the look's art, and the keys pressed meanwhile forgotten when it closes. */
export interface MapScreen {
  readonly standardArt: TileFigures | null;
  flushKeys(): void;
}

/** Ultima IV's world map shown until closed (B, a click), over the screen (`tiles`, its tiles: tiles.ts u4Tiles). */
export function showU4Map(g: U4Game, screen: MapScreen, tiles: Uint8Array): Promise<void> {
  return showWorldMap(mapSource(g, tiles, lookFigures(g, screen.standardArt), () => screen.flushKeys()));
}
