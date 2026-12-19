import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { K, Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import type { U4Game } from '../../src/u4/game/game.ts';
import { BALLOON, HORSE_E, HORSE_W, ON_FOOT, SHIP_W, walkable } from '../../src/u4/game/move.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { takeFromMap } from '../../src/u4/game/attack.ts';
import { isCraft } from '../../src/u4/game/slots.ts';
import { parseU4, restoreU4, serializeU4 } from '../../src/u4/game/saves.ts';
import { enter, klimb, leave } from '../../src/u4/game/town.ts';
import { memoryStore, party } from './magicHelpers.ts';

/**
 * Ultima IV's craft - a ship, a horse, the balloon (no skiff nor carpet: Ultima V's) - never lost by the party's own
 * comings and goings (the owner's, 2026-11-27): each left is where it was left, and from on foot every craft on the
 * square may be taken again, whichever is drawn over the other.
 */

beforeEach(memoryStore);
afterEach(() => useStore());

/** The craft on the map and the one ridden: kinds, sorted (a ship any facing "ship", a horse either "horse"). */
function crafts(g: U4Game): string[] {
  const kind = (t: number): string => (t >= SHIP_W && t < HORSE_W ? 'ship' : t === HORSE_W || t === HORSE_E ? 'horse' : 'balloon');
  const out: string[] = [];
  const n = g.monsters;
  for (let i = 0; i < 32; i++) if (isCraft(n.baseTile[i])) out.push(kind(n.baseTile[i]));
  if (g.s.transport !== ON_FOOT) out.push(kind(g.s.transport));
  return out.sort();
}

/** A's menu on foot here, then `label` chosen, if offered; the menu's lines as shown. */
async function choose(g: U4Game, label: string | null): Promise<string[]> {
  const p = g.p as unknown as { next?: () => number | undefined };
  let shown: string[] = [];
  let stage = 0;
  let keys = 0;
  p.next = () => {
    if (++keys > 60) return undefined;
    const m = g.menuShown;
    if (stage === 0) return (stage++, Pad.A);
    if (stage === 1 && m?.title === 'Commands') {
      shown = [...m.labels];
      if (label === null || !m.labels.includes(label)) return undefined;
      if (m.labels[m.at] !== label) return K.Down;
      stage++;
      return Pad.A;
    }
    return m ? Pad.B : undefined;
  };
  await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
  return shown;
}

/** Britannia on grass, nothing about; the party on foot with `a` and `b` left on its square, `a` in the lower slot. */
function shared(a: number, b: number, rules: 'classic' | 'story' = 'story'): U4Game {
  const { g } = party();
  g.options.rules = rules;
  const n = g.monsters;
  for (let i = 0; i < 32; i++) n.baseTile[i] = n.tile[i] = 0;
  const put = (slot: number, t: number) => ([n.baseTile[slot], n.tile[slot], n.x[slot], n.y[slot]] = [t, t, g.s.x, g.s.y]);
  put(9, a);
  put(30, b);
  return g;
}

describe('two craft on one square', () => {
  for (const [a, b] of [
    [HORSE_W, SHIP_W],
    [SHIP_W, HORSE_W],
    [HORSE_W, BALLOON],
    [BALLOON, HORSE_W],
  ])
    for (const rules of ['classic', 'story'] as const)
      it(`${rules}: on foot, both offered (${a.toString(16)} over ${b.toString(16)}), and either taken leaves the other`, async () => {
        const g = shared(a, b, rules);
        const before = crafts(g);
        const lines = await choose(g, null);
        expect(lines).toContain('Mount horse');
        expect(lines).toContain('Board');
        for (const label of ['Mount horse', 'Board']) {
          const h = shared(a, b, rules);
          await choose(h, label);
          expect(h.s.transport, label).not.toBe(ON_FOOT);
          expect(crafts(h), label).toEqual(before);
        }
      });
});

describe('a horse left in a town', () => {
  it('is not lost when the party leaves (it waits outside, by the gate)', async () => {
    const { g } = party();
    [g.s.x, g.s.y] = g.data.exe.places[5]; // Britain
    g.s.transport = HORSE_W;
    enter(g, () => {});
    const outside = crafts(g).length;
    await choose(g, 'Dismount');
    expect(g.s.transport).toBe(ON_FOOT);
    // Walked out: the edge, Leave.
    const t = g.town!;
    let y = 0;
    while (y < 31 && !walkable(t.map[y * 32])) y++;
    [g.s.x, g.s.y] = [0, y];
    g.options.tileSet = 'original'; // off the edge at once
    const p = g.p as unknown as { next?: () => number | undefined };
    let i = 0;
    p.next = () => (i++ === 0 ? K.Left : undefined);
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(g.s.location).toBe(0);
    expect(crafts(g).filter((c) => c === 'horse').length).toBeGreaterThanOrEqual(1);
    expect(crafts(g).length).toBe(outside);
  });
});

describe('a horse left in a town, saved there', () => {
  it('waits outside by the gate when the save is taken up (a save in a town resumes outside it)', async () => {
    const { g } = party();
    [g.s.x, g.s.y] = g.data.exe.places[5];
    const gate = [g.s.x, g.s.y];
    g.s.transport = HORSE_W;
    enter(g, () => {});
    await choose(g, 'Dismount');
    const back = party().g;
    restoreU4(back, parseU4(JSON.stringify(serializeU4(g))));
    expect(back.s.location).toBe(0);
    const n = back.monsters;
    const horse = [...Array(32).keys()].find((i) => n.baseTile[i] === HORSE_W || n.baseTile[i] === HORSE_E);
    expect(horse).toBeDefined();
    expect([n.x[horse!], n.y[horse!]]).toEqual(gate);
  });

  it('and remounted in the town, rides out: no second horse left outside', async () => {
    const { g } = party();
    [g.s.x, g.s.y] = g.data.exe.places[5];
    g.s.transport = HORSE_W;
    enter(g, () => {});
    const before = crafts(g).length;
    await choose(g, 'Dismount');
    await choose(g, 'Mount horse');
    expect(g.s.transport).not.toBe(ON_FOOT);
    const back = party().g;
    restoreU4(back, parseU4(JSON.stringify(serializeU4(g))));
    expect(crafts(back).length).toBe(before);
  });
});

describe('a horse left in a town, then fought', () => {
  it('is gone for good, won or fled: none waits outside by the gate (playtest F17, issue #12)', async () => {
    const { g } = party();
    [g.s.x, g.s.y] = g.data.exe.places[5];
    g.s.transport = HORSE_W;
    enter(g, () => {});
    const outside = crafts(g).length - 1; // the horse ridden in, not outside
    await choose(g, 'Dismount');
    const slot = g.town!.left!.slot;
    takeFromMap(g, slot); // the fight begun (C_7DFE): the horse off the map, as every foe fought
    expect(g.town!.left).toBeNull();
    leave(g, () => {});
    expect(crafts(g).filter((c) => c === 'horse')).toEqual([]);
    expect(crafts(g).length).toBe(outside);
  });
});

describe('beside the party’s own horse, on foot (playtest F16, issue #12)', () => {
  /** In a town on foot, the horse ridden in left a square east of the party: the A menu's lines. */
  async function besideHorse(rules: 'classic' | 'story' | 'modern'): Promise<string[]> {
    const { g } = party();
    g.options.rules = rules;
    [g.s.x, g.s.y] = g.data.exe.places[5];
    g.s.transport = HORSE_W;
    enter(g, () => {});
    await choose(g, 'Dismount');
    const n = g.monsters;
    const slot = g.town!.left!.slot;
    for (let i = 0; i < 32; i++) if (i !== slot) n.baseTile[i] = n.tile[i] = 0; // no one else about
    g.s.x -= 1;
    return choose(g, null);
  }

  it('offers Attack! (karma, as every innocent), below the commands of the turn in Story and Modern', async () => {
    for (const rules of ['story', 'modern'] as const) {
      const shown = await besideHorse(rules);
      expect(shown, rules).toContain('Attack! (east)');
      expect(shown, rules).not.toContain('Attack (east)');
      expect(shown.indexOf('Attack! (east)'), rules).toBe(shown.indexOf('Look') - 1);
      expect(shown.indexOf('Attack! (east)'), rules).toBeGreaterThan(shown.indexOf('Cast'));
    }
  });

  it('leaves it where 1985’s order has it in Classic: first, with no one else about', async () => {
    expect((await besideHorse('classic'))[0]).toBe('Attack! (east)');
  });
});

describe('a horse left on a floor of Lord British’s castle', () => {
  it('waits outside by the gate though the party left by another floor', async () => {
    const { g } = party();
    [g.s.x, g.s.y] = g.data.exe.places[0];
    const gate = [g.s.x, g.s.y];
    g.s.transport = HORSE_W;
    enter(g, () => {});
    await choose(g, 'Dismount');
    const ladder = g.town!.map.indexOf(0x1b);
    [g.s.x, g.s.y] = [ladder % 32, ladder >> 5];
    klimb(g, () => {});
    expect(g.town!.floor).toBe(2);
    leave(g, () => {});
    const n = g.monsters;
    const horse = [...Array(32).keys()].find((i) => n.baseTile[i] === HORSE_W || n.baseTile[i] === HORSE_E);
    expect(horse).toBeDefined();
    expect([n.x[horse!], n.y[horse!]]).toEqual(gate);
  });
});
