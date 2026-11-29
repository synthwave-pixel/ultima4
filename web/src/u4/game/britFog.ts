/**
 * britFog.ts
 *
 * What the party has seen of Britannia, for the world map (u4/ui/worldMap.ts): U4Game.fog (game/fog.ts, Ultima V's),
 * marked from the view as it is drawn (play.ts refresh), kept in the save (saves.ts), and for a save from before it was
 * kept, made from the journal (seedFog). Here, on the game's side, so the game and its saves need nothing of the map's
 * own module; and the map's key, which the prompt reads (play.ts).
 */

import { Fog } from '../../game/fog.ts';
import type { U4Game } from './game.ts';
import { SIZE, UNSEEN } from './view.ts';

/**
 * The keyboard's map key: `#` (every letter is a command of 1985's, `?` the journal's, and `/` `.` `[` `]` buttons of a
 * keyboard read as a controller). On the map it closes it again, the map taking it for no key of its own.
 */
export const MAP_KEY = 0x23;

/** The Shrine of Spirituality (place 31): reached through the moongate alone, its square in the table Humility's. */
export const SPIRITUALITY = 31;

/** The first shrine's place (0x19): a shrine's place less it is its virtue, as the journal keeps the shrines come to. */
export const FIRST_SHRINE = 25;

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
 * found it (view.ts raycast), UNSEEN where they did not reach - or, aloft in the balloon, the window whole.
 */
export function seeWindow(fog: Fog, view: Uint8Array, x: number, y: number): void {
  for (let i = 0; i < view.length; i++) if (view[i] !== UNSEEN) fog.mark(false, x - REACH + (i % SIZE), y - REACH + Math.floor(i / SIZE));
}

/**
 * What the view shows of a town marked seen, for its map (u4/ui/placeMaps.ts; Ultima V's revealView): `view` the
 * 11 by 11 window about (x, y) of place `location` (1-16) on `floor` (1, or Lord British's castle's 2: kept apart, as
 * Ultima V's levels), UNSEEN where the rays did not reach. Squares past the town's edge are none of its.
 */
export function seeTown(fog: Fog, view: Uint8Array, location: number, floor: number, x: number, y: number): void {
  for (let i = 0; i < view.length; i++)
    if (view[i] !== UNSEEN) fog.markPlace(location, floor - 1, x - REACH + (i % SIZE), y - REACH + Math.floor(i / SIZE));
}
