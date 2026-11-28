import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { K, Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { HORSE_E, SHIP_W } from '../../src/u4/game/move.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { data, memoryStore, party } from './magicHelpers.ts';
import { enter, load } from '../../src/u4/game/town.ts';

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

describe('a greyed line on A’s menu (playList.ts chooseInPlay, the Pause menu’s way)', () => {
  it('Classic: the bar rests on greyed Board, its note "Dismount first!" shown, and A there does nothing', async () => {
    const { g, p } = party();
    g.options.rules = 'classic';
    const s = g.s;
    s.transport = HORSE_E;
    const n = g.monsters;
    [n.baseTile[0], n.tile[0], n.x[0], n.y[0]] = [SHIP_W, SHIP_W, s.x, s.y];
    let rested = false;
    let shown = false;
    let i = 0;
    p.next = () => {
      const m = g.menuShown;
      if (i === 0) return (i++, Pad.A);
      if (m?.title !== 'Commands' || i > 60) return undefined;
      i++;
      if (m.at === m.labels.indexOf('Board')) {
        rested = true;
        shown = p.rows.some((r) => r.join('').includes('Dismount first!'));
        if (i < 60) return ((i = 60), Pad.A);
        return undefined;
      }
      return K.Down;
    };
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(rested).toBe(true);
    expect(shown).toBe(true);
    expect(s.transport).toBe(HORSE_E);
  });
});

describe('a castle ladder on horseback (CMD_Klimb, CMD_Descend: "Only on foot!")', () => {
  for (const [floor, ladder, label] of [
    [1, 0x1b, 'Climb'],
    [2, 0x1c, 'Descend'],
  ] as const)
    it(`greys ${label} on floor ${floor}, the reason its note; on foot it is offered`, async () => {
      for (const ride of [HORSE_E, 0x1f]) {
        const { g, p } = party();
        [g.s.x, g.s.y] = data.exe.places[0];
        enter(g, () => {});
        if (floor === 2) load(g, 'LCB_2', 2);
        const t = g.town!;
        const at = t.map.indexOf(ladder);
        expect(at).toBeGreaterThanOrEqual(0);
        [g.s.x, g.s.y, g.s.transport] = [at % 32, Math.floor(at / 32), ride];
        for (let i = 0; i < 32; i++) g.monsters.baseTile[i] = 0;
        let line: { enabled: boolean } | null = null;
        let i = 0;
        p.next = () => {
          if (i++ === 0) return Pad.A;
          const m = g.menuShown;
          if (m?.title === 'Commands' && !line) {
            const k = m.labels.indexOf(label);
            line = { enabled: k >= 0 && m.enabled[k] };
          }
          return undefined;
        };
        await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
        expect(line, `${label} on ${ride.toString(16)}`).toEqual({ enabled: ride !== HORSE_E });
      }
    });
});
