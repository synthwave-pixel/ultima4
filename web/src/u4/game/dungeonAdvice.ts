/**
 * dungeonAdvice.ts
 *
 * Each dungeon's party for the push to its deepest level (the owner's, 2026-12-18): "Recommend at least N characters at
 * level L to clear", on the journal's Dungeons page (journalPages.ts dungeonLine), and read there by the pilot before it
 * takes a dungeon to its bottom.
 *
 * The numbers come of trials, not of feel: every room of every dungeon fought out by auto combat (autocombat.ts, All)
 * three times over for each party of 1-6 and 8 members at levels 2-8 - each member at full hit points (the level's
 * hundred each), no magic, and the arms and armour a party has by then (levels 1-2 a mace and leather, 3-4 a sword and
 * chain, 5-6 a sword and plate, 7-8 a magic axe and magic chain). A room whose walls a trigger must open (auto combat
 * never steps on one) went unjudged. A party was counted ready where, room for room, it lost no member at least 95 times
 * in a hundred and kept nine-tenths of its hit points; of those, the one of fewest members and levels together (ties to
 * the lower level). The wandering creatures of the corridors are the same below in every dungeon, and not counted. In
 * the Abyss no party below level 7 - below magic arms - lost no member in more than a third of its rooms.
 */

/** [members, level] for each dungeon, by its place less 17: Deceit, Despise, Destard, Wrong, Covetous, Shame, Hythloth, the Abyss. */
export const DUNGEON_PARTY: readonly (readonly [members: number, level: number])[] = [
  [3, 4],
  [4, 5],
  [5, 7],
  [4, 4],
  [3, 6],
  [3, 7],
  [4, 4],
  [4, 7],
];

/** Dungeon d's (0-7) advice, as the journal says it. */
export function dungeonAdvice(d: number): string {
  const [n, level] = DUNGEON_PARTY[d];
  return `Recommend at least ${n} ${n === 1 ? 'character' : 'characters'} at level ${level} to clear.`;
}
