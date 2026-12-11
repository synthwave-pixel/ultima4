/**
 * A member stepping into a sleeping member wakes them, spending the turn (Story and Modern; the owner's, 2026-12-11):
 * Awaken kept for the sleeper out of reach. Classic is 1985's "Blocked!", as a member awake is in every rules.
 */
import { describe, expect, it } from 'vitest';
import { sleepable, stepMember } from '../../src/u4/game/combat.ts';
import type { Rules } from '../../src/game/settings.ts';
import { field } from './fightHelpers.ts';

/** Two members, (2,5) and the second asleep below at (2,6), under `rules`. */
function asleepBelow(rules: Rules) {
  const f = field([[9, 9]], 2);
  f.g.options.rules = rules;
  f.g.s.members[1].status = 'S';
  return f;
}

describe('bump to wake', () => {
  for (const rules of ['story', 'modern'] as Rules[])
    it(`${rules}: a step into a sleeper wakes them, the turn spent, and the stepper stays`, () => {
      const { g, b, view, said } = asleepBelow(rules);
      expect(stepMember(g, view, 0, 'S')).toBe('woke');
      expect(g.s.members[1].status).toBe('G');
      expect(said.at(-1)).toBe(`${g.s.members[1].name} wakes!`);
      expect(said).not.toContain('Blocked!');
      expect([b.party[0]!.x, b.party[0]!.y]).toEqual([2, 5]);
      // Woken as Awaken wakes: their next turn kept from a foe's sleep.
      expect(sleepable(g, 1)).toBe(false);
    });

  it('classic: Blocked!, as 1985 - the sleeper sleeps on', () => {
    const { g, view, said } = asleepBelow('classic');
    expect(stepMember(g, view, 0, 'S')).toBe('stuck');
    expect(g.s.members[1].status).toBe('S');
    expect(said.at(-1)).toBe('Blocked!');
  });

  it('a member awake, or poisoned, still blocks', () => {
    for (const status of ['G', 'P'] as const) {
      const { g, view, said } = asleepBelow('modern');
      g.s.members[1].status = status;
      expect(stepMember(g, view, 0, 'S')).toBe('stuck');
      expect(said.at(-1)).toBe('Blocked!');
    }
  });
});
