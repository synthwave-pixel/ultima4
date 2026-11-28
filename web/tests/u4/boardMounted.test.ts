import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { K, Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { HORSE_E, SHIP_W } from '../../src/u4/game/move.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { memoryStore, party } from './magicHelpers.ts';

/**
 * Board from horseback (Ultima V's offers.ts; the owner's, 2026-11-27): on a horse on a ship's square, A's menu's
 * Board dismounts and boards in one - in Story and Modern (a turn saved: a rule); in Classic the line greyed, "Dismount
 * first!" its note, as 1985 boards only on foot.
 */

beforeEach(memoryStore);
afterEach(() => useStore());

async function onShipSquare(rules: 'classic' | 'story') {
  const { g, p } = party();
  g.options.rules = rules;
  const s = g.s;
  s.transport = HORSE_E;
  const n = g.monsters;
  [n.baseTile[0], n.tile[0], n.x[0], n.y[0]] = [SHIP_W, SHIP_W, s.x, s.y];
  let line: { enabled: boolean; at: number } | null = null;
  let i = 0;
  let downs = 0;
  p.next = () => {
    const m = g.menuShown;
    if (i === 0) return (i++, Pad.A);
    if (m?.title === 'Commands' && i === 1) {
      const at = m.labels.indexOf('Board');
      if (at < 0) return undefined;
      line = { enabled: m.enabled[at], at };
      if (!line.enabled || ++downs > 40) return undefined; // greyed: the bar passes it by
      if (m.at !== at) return K.Down;
      i++;
      return Pad.A;
    }
    return undefined;
  };
  await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
  return { g, line: line as { enabled: boolean } | null };
}

describe('Board on horseback', () => {
  it('Story: dismounts and boards', async () => {
    const { g, line } = await onShipSquare('story');
    expect(line?.enabled).toBe(true);
    expect(g.s.transport).toBe(SHIP_W);
  });

  it('Classic: greyed - dismount first, as 1985', async () => {
    const { g, line } = await onShipSquare('classic');
    expect(line?.enabled).toBe(false);
    expect(g.s.transport).toBe(HORSE_E);
  });
});
