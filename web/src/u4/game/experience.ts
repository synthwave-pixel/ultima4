/**
 * experience.ts
 *
 * The levels' arithmetic and the experience cap, shared by the kills (blows.ts), 1985's finds (search.ts) and the
 * quest's milestones (questXp.ts) without reaching Lord British's module. A level is earned at 100 experience and at
 * each doubling after (100, 200, 400 ... 6400 for the eighth), as C_E4C3 reads it. Experience stops at 6400 in every
 * rule set (the owner's, 2026-12-19: docs/superpowers/specs/2026-12-19-u4-quest-xp-levels-design.md): the eighth level
 * is earned there, and 1985's 9999 only suggested that grinding past it was worth something. A save's member already
 * past it keeps their number and gains no more.
 */

/** The highest level (C_E4C3 reaches it at 6400 experience; a save's 16 bits would carry it past). */
export const TOP_LEVEL = 8;

/** C_E4C3: the level `xp` earns - 1, and 1 more for each doubling of 100 it holds (100, 200, 400 ...), 8 at most. */
export function levelFor(xp: number): number {
  let level = 1;
  for (let at = 100; at <= xp && level < TOP_LEVEL; at <<= 1) level++;
  return level;
}

/** The experience a member needs for level `n`: 100, doubled each level from 2. */
export const xpForLevel = (n: number): number => (n <= 1 ? 0 : 100 << (n - 2));

/**
 * The most experience a member gains to: the eighth level's, in every rule set. Ultima V's transfer (the U4 -> U5
 * contract, docs/u4-to-u5-transfer.md) divides experience by 10 and gives level 5 only from 8,000: a maxed Avatar from
 * here arrives at level 4 unless the Ultima V port counts 6,400 as the top (the owner's call).
 */
export const XP_CAP = xpForLevel(TOP_LEVEL);

/** Whether a member is at the cap (or past it, from a save of before it). */
export const capped = (m: { xp: number }): boolean => m.xp >= XP_CAP;

/** `n` experience to member `m`, up to the cap and never down from more: how much was added. */
export function addXp(m: { xp: number }, n: number): number {
  if (n <= 0 || capped(m)) return 0;
  const added = Math.min(n, XP_CAP - m.xp);
  m.xp += added;
  return added;
}
