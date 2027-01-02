/**
 * brand.ts
 *
 * The game's identifiers, in one place: the prefix of every key it keeps in the browser's storage, the tag a saved
 * game carries, the installed files' database, the exported save's file name, and the repository its releases and
 * issues are on, and the game's name as the shared screens say it (the installer, the start-up's notes, the update's
 * boxes, Steam (beta), Manage Saves: GAME_NAME). The game's own prose is not here. A fork for another game (the Ultima
 * IV port) changes these and nothing else, so its saves never meet this game's on a shared origin.
 */

/** What every storage key starts with ("ultima5.settings"), what a save says it is, and the database's name. */
// Typed as a string, not its literal: Ultima V's rules and tests, kept in this repository unreached by the app, type
// their saves' tag by it and are checked against Ultima V's ('ultima5', tests/brand.ultima5.ts).
export const GAME_ID: string = 'ultima4';

/** The game's name in what the player reads on the screens every game on this engine shares. */
export const GAME_NAME = 'Ultima IV';

/** Its full title, as the installer heads its page. */
export const GAME_TITLE = 'ULTIMA IV: QUEST OF THE AVATAR';

/** GOG's page for the game (the landing page's link; the README's the same). */
export const STORE = { url: 'https://www.gog.com/en/game/ultima_456' };

/**
 * Where the installer sends a player without a copy: a page of the owner's own, with where to buy it and tips, kept up
 * to date there without a new build here.
 */
export const GET_GAME = 'https://changenode.com/get-ultima';

/** The GitHub repository the releases and issues are on. */
export const REPO = 'synthwave-pixel/ultima4';

/** A storage key of this game's: `${GAME_ID}.${rest}`. */
export const storageKey = (rest: string): string => `${GAME_ID}.${rest}`;

/** GAME_ID as it goes into a regular expression. */
export const GAME_ID_PATTERN = GAME_ID.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * The folder under web/public/ (and the site) the game's rendered music lies in (its TuneSet's `folder`): each tune
 * fetched the first time it plays, then kept by the service worker (tools/serviceWorker.ts).
 */
export const MUSIC_FOLDER = 'u4music';

/**
 * A cache of the service worker's, as game `id` names it: one Cache Storage holds every game's on a shared origin
 * (github.io), so each game's are its own - Ultima V's the plain names they have always had, so its players' kept
 * music stays kept; any other game's its id before them ("ultima4-music").
 */
export const cacheNameFor = (id: string, name: string): string => (id === 'ultima5' ? name : `${id}-${name}`);

/** A cache of the service worker's, named for this game (cacheNameFor). */
export const cacheName = (name: string): string => cacheNameFor(GAME_ID, name);
