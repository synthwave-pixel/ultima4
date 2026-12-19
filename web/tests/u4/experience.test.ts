import { describe, expect, it } from 'vitest';
import { addXp, capped, levelFor, TOP_LEVEL, XP_CAP, xpForLevel } from '../../src/u4/game/experience.ts';

/**
 * The experience cap (the owner's, 2026-12-19: docs/superpowers/specs/2026-12-19-u4-quest-xp-levels-design.md): 6400 in
 * every rule set, the eighth level's - 1985's 9999 only suggested that grinding past it was worth something.
 */
describe('the experience cap', () => {
  it('stops at 6400, the eighth level', () => {
    expect(XP_CAP).toBe(6400);
    expect(XP_CAP).toBe(xpForLevel(TOP_LEVEL));
    expect(levelFor(XP_CAP)).toBe(TOP_LEVEL);
    const m = { xp: 6390 };
    expect(addXp(m, 25)).toBe(10);
    expect(m.xp).toBe(6400);
    expect(addXp(m, 25)).toBe(0);
    expect(m.xp).toBe(6400);
    expect(capped(m)).toBe(true);
  });

  it('keeps an old save’s experience above the cap, and adds none', () => {
    const m = { xp: 9999 };
    expect(addXp(m, 7)).toBe(0);
    expect(m.xp).toBe(9999);
    expect(capped(m)).toBe(true);
  });

  it('adds in full below the cap', () => {
    const m = { xp: 100 };
    expect(addXp(m, 7)).toBe(7);
    expect(m.xp).toBe(107);
    expect(capped(m)).toBe(false);
  });
});
