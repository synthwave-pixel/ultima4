/**
 * brand.ultima5.ts
 *
 * Ultima V's brand (src/brand.ts as ultima5 has it), for Ultima V's own tests in this repository: the app is Ultima
 * IV's here, but Ultima V's rules and its tests come down from ultima5 unchanged, and expect its keys, its name and its
 * repository. vite.config.ts puts this in brand.ts's place for every test outside tests/u4.
 */

export const GAME_ID = 'ultima5';
export const GAME_NAME = 'Ultima V';
export const GAME_TITLE = 'ULTIMA V: WARRIORS OF DESTINY';
/** GOG's page for the game (the landing page's link; the README's the same). */
export const STORE = { url: 'https://www.gog.com/en/game/ultima_456' };

/**
 * Where the installer sends a player without a copy: a page of the owner's own, with where to buy it and tips, kept up
 * to date there without a new build here.
 */
export const GET_GAME = 'https://changenode.com/get-ultima';
export const REPO = 'synthwave-pixel/ultima5';
export const storageKey = (rest: string): string => `${GAME_ID}.${rest}`;
export const GAME_ID_PATTERN = GAME_ID.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export const MUSIC_FOLDER = 'music';
export const cacheNameFor = (id: string, name: string): string => (id === 'ultima5' ? name : `${id}-${name}`);
export const cacheName = (name: string): string => cacheNameFor(GAME_ID, name);
