import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { K } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { notEvil } from '../../src/u4/game/blows.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { memoryStore, party } from './magicHelpers.ts';
import { syncKarma } from '../../src/u4/game/karma/engine.ts';

/**
 * Walking into an evil creature in Britannia attacks it (Ultima V's outdoors.ts; the owner's, 2026-11-27, evil only):
 * the Attack the menu's line would make. A creature not evil - whose attack costs karma - is "Blocked!" as ever, and
 * in a town walking into anyone never attacks (fixing-1985.md).
 */

beforeEach(memoryStore);
afterEach(() => useStore());

/** Britannia, the party on foot, `tile` east of it in slot 0; a Right, then whatever follows ends the run. */
async function intoCreature(tile: number) {
  const { g, p } = party();
  const s = g.s;
  const n = g.monsters;
  [n.baseTile[0], n.tile[0], n.x[0], n.y[0], n.movement[0]] = [tile, tile, s.x + 1, s.y, 0];
  syncKarma(g); // the live numbers the rules' (the play loop's first turn would swap them)
  const karma = [...s.karma];
  let i = 0;
  p.next = () => {
    return i++ === 0 ? K.Right : undefined;
  };
  await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
  return { g, p, karma };
}

const ORC = 0x90 + 0x10; // 0xa0: an evil creature (not notEvil)

describe('walking into a creature in Britannia', () => {
  it('attacks an evil one', async () => {
    expect(notEvil(ORC)).toBe(false);
    const { p } = await intoCreature(ORC);
    expect(p.log).toMatch(/Attack:\s+East/); // the party's own attack, not the creature's on its turn
    expect(p.log).not.toMatch(/Blocked/);
  });

  it('is Blocked by one not evil, and costs no karma', async () => {
    const RAT = 0x90; // a creature not evil
    expect(notEvil(RAT)).toBe(true);
    const { p, g, karma } = await intoCreature(RAT);
    expect(p.log).toMatch(/Blocked/);
    expect(p.log).not.toMatch(/Attack:\s+East/);
    expect([...g.s.karma]).toEqual(karma);
  });
});
