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

/** Where a player without a copy can get one (the installer's page; the README links the same): the link and its words. */
export const STORE = {
  url: 'https://www.gog.com/en/game/ultima_456',
  /** "No copy yet? GOG sells it in <title>, <after>" */
  title: 'Ultima 4+5+6',
  after: 'with Ultima V and VI.',
};

/** The GitHub repository the releases and issues are on. */
export const REPO = 'synthwave-pixel/ultima4';

/** A storage key of this game's: `${GAME_ID}.${rest}`. */
export const storageKey = (rest: string): string => `${GAME_ID}.${rest}`;

/** GAME_ID as it goes into a regular expression. */
export const GAME_ID_PATTERN = GAME_ID.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
