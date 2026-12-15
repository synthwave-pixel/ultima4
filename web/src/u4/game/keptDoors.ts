/**
 * The locked doors the quest's things lie behind, kept by townsfolk who open them for the Avatar (Story and Modern):
 * the Avatar never has to pick a lock to finish the quest (the owner's, 2026-12-09 and 2026-12-14).
 *
 * - Jhelom's: Max, asked about the strange room at the end, says he has their keys and leaves them unbarred - Lord
 *   Robert's room, the way to Valor's rune (its fields still want Dispel), and Geoffrey's.
 * - The Lycaeum's library, where the Book of Truth lies: Lady Beth, told the party seeks truth, opens it.
 * - Empath Abbey's grove, where the mystic armour lies: opened when Sir Simon, in Paws, has sent the party there.
 * - Lord British's castle: the door to Hythloth's ladder - no ship reaches Hythloth's mouth, where the balloon waits -
 *   opened by Landri, told the party will go on; and the prison's corridor, to Zorin (who alone sends the party to the
 *   three Antos) and the reaper, left open, the cells locked (a prisoner talked to from the back of the south cell).
 *
 * Kept by what was said (the Vocabulary's, saved with the game), so they stay open on every visit after; Classic's
 * stay locked, as 1985.
 */
import { heardBy } from '../data/talk.ts';
import type { U4Game } from './game.ts';

const [LOCKED, DOOR] = [0x3a, 0x3b];

/** A townsman who keeps locked doors, and what of theirs opens them. */
interface Keeper {
  /** Where they are talked to, and their record (the TLK's, 1-16). */
  place: number;
  record: number;
  /** What opens the doors: a topic of theirs answered, or Yes said to their question. */
  on: 'keyword2' | 'yes';
  /** What they add, after "<pronoun> says: "; none where their own words say enough (Landri's) or the door is far off (Sir Simon's). */
  line?: string;
}

/** A place's kept doors: on which of the castle's floors, and who opens them (none: they stand open). */
interface Kept {
  /** The place whose doors they are (Sir Simon's are Empath Abbey's), and the castle's floor where it has two. */
  opens: number;
  floor?: 1 | 2;
  doors: readonly (readonly [x: number, y: number])[];
  keeper?: Keeper;
}

/** Jhelom, whose doors its housekeeper keeps. */
export const KEPT_PLACE = 7;

/** Jhelom's two locked doors: Lord Robert's room's, and Geoffrey's. */
export const KEPT_DOORS: readonly (readonly [x: number, y: number])[] = [
  [8, 22],
  [14, 27],
];

const KEPT: readonly Kept[] = [
  // Max, the housekeeper, on the strange room (ROOM, his second keyword).
  {
    opens: KEPT_PLACE,
    doors: KEPT_DOORS,
    keeper: {
      place: KEPT_PLACE,
      record: 13,
      on: 'keyword2',
      line: 'I have the keys to those locked doors. For thee, I shall leave them unbarred.',
    },
  },
  // Lady Beth Frasier, asked if the party seeks truth (after her province): the library's door.
  { opens: 2, doors: [[8, 12]], keeper: { place: 2, record: 2, on: 'yes', line: 'The library is now open to you.' } },
  // Sir Simon, in Paws, on the mystics, his question answered Yes - he names the grove: Empath Abbey's grove door.
  { opens: 3, doors: [[15, 6]], keeper: { place: 13, record: 12, on: 'yes' } },
  // Landri, by the door to Hythloth's ladder on the castle's ground floor, told the party will go on.
  { opens: 1, floor: 1, doors: [[8, 2]], keeper: { place: 1, record: 16, on: 'yes' } },
  // The prison's corridor on the castle's upper floor, its two pairs of doors: open, the cells' locked.
  {
    opens: 1,
    floor: 2,
    doors: [
      [6, 26],
      [6, 27],
      [24, 26],
      [24, 27],
    ],
  },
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

/**
 * The kept doors of the place (and floor) in hand unlocked on its map (shut, as a picked lock leaves one), where their
 * keeper has opened them, or they have none, and the rules allow.
 */
export function openKept(g: U4Game): void {
  const t = g.town;
  if (!t || g.options.rules === 'classic') return;
  for (const k of KEPT)
    if (k.opens === g.s.location && (k.floor === undefined || k.floor === t.floor) && (!k.keeper || opened(g, k.keeper)))
      for (const [x, y] of k.doors) if (t.map[y * 32 + x] === LOCKED) t.map[y * 32 + x] = DOOR;
}

/**
 * Townsman `slot` has just answered `said` ('yes' for Yes to their question): where it opens their doors under the
 * rules in play, the doors opened (those of the place in hand) and kept so, and what they add (null: nothing said).
 * Undefined where it opens nothing.
 */
export function keeperAnswered(g: U4Game, slot: number, said: string): string | null | undefined {
  if (g.options.rules === 'classic') return undefined;
  const k = KEPT.map((c) => c.keeper).find((c) => c && c.place === g.s.location && c.record === g.monsters.talk[slot] && c.on === said);
  if (!k) return undefined;
  if (k.on === 'yes') g.words.markHeard(k.place, heardBy(k.record), OPENED);
  openKept(g);
  return k.line ?? null;
}
