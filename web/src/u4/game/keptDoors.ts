/**
 * The locked doors the quest's things lie behind, kept by townsfolk who open them for the Avatar (Story and Modern):
 * the Avatar never has to pick a lock to finish the quest (the owner's, 2026-12-09 and 2026-12-14).
 *
 * - Jhelom's: Max, asked about the strange room at the end, says he has their keys and leaves them unbarred - Lord
 *   Robert's room, the way to Valor's rune (its fields still want Dispel), and Geoffrey's.
 * - The Lycaeum's library, where the Book of Truth lies: Lady Beth, told the party seeks truth, opens it.
 * - Empath Abbey's grove, where the mystic armour lies: opened when Sir Simon, in Paws, has sent the party there.
 *
 * Kept by what was said (the Vocabulary's, saved with the game), so they stay open on every visit after; Classic's
 * stay locked, as 1985.
 */
import { heardBy } from '../data/talk.ts';
import type { U4Game } from './game.ts';

const [LOCKED, DOOR] = [0x3a, 0x3b];

/** A townsman who keeps a place's locked doors, and what of theirs opens them. */
interface Keeper {
  /** Where they are talked to, and their record (the TLK's, 1-16). */
  place: number;
  record: number;
  /** What opens the doors: a topic of theirs answered, or Yes said to their question. */
  on: 'keyword2' | 'yes';
  /** The place whose doors they are (Sir Simon's are Empath Abbey's), and the doors. */
  opens: number;
  doors: readonly (readonly [x: number, y: number])[];
  /** What they add, after "<pronoun> says: "; none where nothing is said (Sir Simon's door is far off). */
  line?: string;
}

/** Jhelom, whose doors its housekeeper keeps. */
export const KEPT_PLACE = 7;

/** Jhelom's two locked doors: Lord Robert's room's, and Geoffrey's. */
export const KEPT_DOORS: readonly (readonly [x: number, y: number])[] = [
  [8, 22],
  [14, 27],
];

const KEEPERS: readonly Keeper[] = [
  // Max, the housekeeper, on the strange room (ROOM, his second keyword).
  {
    place: KEPT_PLACE,
    record: 13,
    on: 'keyword2',
    opens: KEPT_PLACE,
    doors: KEPT_DOORS,
    line: 'I have the keys to those locked doors. For thee, I shall leave them unbarred.',
  },
  // Lady Beth Frasier, asked if the party seeks truth (after her province): the library's door.
  { place: 2, record: 2, on: 'yes', opens: 2, doors: [[8, 12]], line: 'The library is now open to you.' },
  // Sir Simon, in Paws, on the mystics, his question answered Yes - he names the grove: Empath Abbey's grove door.
  { place: 13, record: 12, on: 'yes', opens: 3, doors: [[15, 6]] },
];

/** What a keeper's Yes is kept as among the topics heard (talk.ts's are job, health, keyword1, keyword2). */
const OPENED = 'opened';

/** Whether a keeper has opened their doors in this game: by their record, or (Max) by his figure in an older save. */
function opened(g: U4Game, k: Keeper): boolean {
  if (g.words.wasHeard(k.place, heardBy(k.record), k.on === 'yes' ? OPENED : k.on)) return true;
  // Before topics were kept by the record, by the figure (talk.ts topicHeard): Jhelom's people loaded.
  return (
    k.on !== 'yes' && g.s.location === k.place && [...g.monsters.talk].some((t, i) => t === k.record && g.words.wasHeard(k.place, i, k.on))
  );
}

/** The place's kept doors unlocked on its map (shut, as a picked lock leaves one), where opened and the rules allow. */
export function openKept(g: U4Game): void {
  const t = g.town;
  if (!t || g.options.rules === 'classic') return;
  for (const k of KEEPERS)
    if (k.opens === g.s.location && opened(g, k)) for (const [x, y] of k.doors) if (t.map[y * 32 + x] === LOCKED) t.map[y * 32 + x] = DOOR;
}

/**
 * Townsman `slot` has just answered `said` ('yes' for Yes to their question): where it opens their doors under the
 * rules in play, the doors opened (those of the place in hand) and kept so, and what they add (null: nothing said).
 * Undefined where it opens nothing.
 */
export function keeperAnswered(g: U4Game, slot: number, said: string): string | null | undefined {
  if (g.options.rules === 'classic') return undefined;
  const k = KEEPERS.find((c) => c.place === g.s.location && c.record === g.monsters.talk[slot] && c.on === said);
  if (!k) return undefined;
  if (k.on === 'yes') g.words.markHeard(k.place, heardBy(k.record), OPENED);
  openKept(g);
  return k.line ?? null;
}
