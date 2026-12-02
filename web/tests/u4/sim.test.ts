import { beforeAll, describe, expect, it } from 'vitest';
import { useLexicon } from '../../src/game/lexicon.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { beginBattle } from '../../src/u4/game/battle.ts';
import { faults, partyAt, STAGES, u4Data, u4Fight } from '../../tools/sim/u4party.ts';

beforeAll(() => useLexicon(u4Lexicon(u4Data())));

describe('the Ultima IV fight simulator', () => {
  it('plays a fight to its end with auto combat, the same from the same seed', async () => {
    const one = await u4Fight(STAGES[2], 0xc0, 'classic', 7);
    expect(['won', 'lost', 'fled']).toContain(one.how);
    expect(one.lost).toBeGreaterThanOrEqual(0);
    expect(one.lost).toBeLessThanOrEqual(1);
    expect(await u4Fight(STAGES[2], 0xc0, 'classic', 7)).toEqual(one);
  });

  it('sets the party’s Ranged as asked, Ultima IV unasked', () => {
    expect((partyAt(STAGES[2], 'modern', 7, 'u5').g.options as unknown as { ranged: string }).ranged).toBe('u5');
    expect((partyAt(STAGES[2], 'modern', 7).g.options as unknown as { ranged: string }).ranged).toBe('u4');
  });

  it('plays a fight to its end in Ranged: Ultima V too, the same from the same seed', async () => {
    const one = await u4Fight(STAGES[2], 0xa4, 'modern', 7, undefined, 'u5');
    expect(['won', 'lost', 'fled']).toContain(one.how);
    expect(await u4Fight(STAGES[2], 0xa4, 'modern', 7, undefined, 'u5')).toEqual(one);
  });
});

describe('the Ultima IV fuzzer’s checks', () => {
  it('finds a dead member left on the field, and two on one square', () => {
    const { g } = partyAt(STAGES[1], 'classic', 1);
    const b = beginBattle(g, 0xc0, null);
    expect(faults(g)).toEqual([]);
    g.s.members[0].status = 'D';
    g.s.members[0].hp = 0;
    b.party[1] = { ...b.party[2]! };
    expect(faults(g)).toEqual([
      `${g.s.members[0].name} dead on the field`,
      `${g.s.members[2].name} on ${g.s.members[1].name}'s square ${b.party[2]!.x},${b.party[2]!.y}`,
    ]);
  });
});
