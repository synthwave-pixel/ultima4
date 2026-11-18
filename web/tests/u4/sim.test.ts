import { beforeAll, describe, expect, it } from 'vitest';
import { useLexicon } from '../../src/game/lexicon.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { STAGES, u4Data, u4Fight } from '../../tools/sim/u4party.ts';

beforeAll(() => useLexicon(u4Lexicon(u4Data())));

describe('the Ultima IV fight simulator', () => {
  it('plays a fight to its end with auto combat, the same from the same seed', async () => {
    const one = await u4Fight(STAGES[2], 0xc0, 'classic', 7);
    expect(['won', 'lost', 'fled']).toContain(one.how);
    expect(one.lost).toBeGreaterThanOrEqual(0);
    expect(one.lost).toBeLessThanOrEqual(1);
    expect(await u4Fight(STAGES[2], 0xc0, 'classic', 7)).toEqual(one);
  });
});
