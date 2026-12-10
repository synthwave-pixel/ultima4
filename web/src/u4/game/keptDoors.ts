/**
 * Jhelom's locked doors, kept by its housekeeper (the owner's, 2026-12-09; Story and Modern): Max, asked about the
 * strange room at the end, says he has their keys and leaves them unbarred - Lord Robert's room, the way to Valor's rune
 * (its fields still want Dispel), and Geoffrey's. The only virtue whose rune wanted a key; the Lycaeum's book and Empath
 * Abbey's mystic armour keep theirs. Kept by his answer heard (the Vocabulary's, saved with the game), so they stay open
 * on every visit after; Classic's stay locked, as 1985.
 */
import { heardBy } from '../data/talk.ts';
import type { U4Game } from './game.ts';

/** Jhelom, whose doors they are. */
export const KEPT_PLACE = 7;
const JHELOM = KEPT_PLACE;
/** Max's record, and the topic of his that keeps the doors: ROOM, his second keyword. */
const HOUSEKEEPER = 13;
const TOPIC = 'keyword2';
const [LOCKED, DOOR] = [0x3a, 0x3b];

/** Jhelom's two locked doors: Lord Robert's room's, and Geoffrey's. */
export const KEPT_DOORS: readonly (readonly [x: number, y: number])[] = [
  [8, 22],
  [14, 27],
];

/** What Max adds, under Story and Modern, to his answer about the room. Teaches no keyword (keptDoors.test). */
export const KEPT_LINE = 'He says: I have the keys to those locked doors. For thee, I shall leave them unbarred.';

/** Whether townsman `slot`'s answer to topic `said` is the one that keeps the doors, under the rules in play. */
export const keepsDoors = (g: U4Game, slot: number, said: string): boolean =>
  g.options.rules !== 'classic' && g.s.location === JHELOM && g.monsters.talk[slot] === HOUSEKEEPER && said === TOPIC;

/**
 * Whether Max has answered about the room in this game: kept by his record (heardBy), or by his figure in a save from
 * before topics were kept so (talk.ts topicHeard). Jhelom's people loaded.
 */
const heard = (g: U4Game): boolean =>
  g.words.wasHeard(JHELOM, heardBy(HOUSEKEEPER), TOPIC) ||
  [...g.monsters.talk].some((t, i) => t === HOUSEKEEPER && g.words.wasHeard(JHELOM, i, TOPIC));

/** Jhelom's kept doors unlocked on its map (shut, as a picked lock leaves one), where Max has answered and the rules allow. */
export function openKept(g: U4Game): void {
  const t = g.town;
  if (!t || g.s.location !== JHELOM || g.options.rules === 'classic' || !heard(g)) return;
  for (const [x, y] of KEPT_DOORS) if (t.map[y * 32 + x] === LOCKED) t.map[y * 32 + x] = DOOR;
}
