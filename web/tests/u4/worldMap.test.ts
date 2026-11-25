import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useStore } from '../../src/game/keyStore.ts';
import { drawParchment } from '../../src/ui/parchment.ts';
import { knowsU4, SEA, u4Marks } from '../../src/u4/ui/worldMap.ts';
import { data, memoryStore, party } from './magicHelpers.ts';

beforeEach(memoryStore);
afterEach(() => useStore());

/**
 * Ultima IV's world map (u4/ui/worldMap.ts, the spec's section 6): Ultima V's map (ui/mapView.ts showWorldMap) over the
 * player's WORLD.MAP, its places from AVATAR.EXE, the party's fog kept in the save.
 */
describe("the world map's marks", () => {
  it('marks the 31 places on the land and the eight gates, each by its kind, named from the files', () => {
    const { g } = party();
    const marks = u4Marks(g);
    const places = marks.filter((m) => m.key !== undefined);
    const gates = marks.filter((m) => m.kind === 'moongate');
    expect(places).toHaveLength(31);
    expect(gates).toHaveLength(8);
    expect(marks).toHaveLength(39);
    const kindOf = (loc: number): string | undefined => places.find((m) => m.key === `place:${loc}`)?.kind;
    for (let loc = 1; loc <= 32; loc++) {
      const want =
        loc === 31 ? undefined : loc <= 4 ? 'castle' : loc <= 12 ? 'towne' : loc <= 16 ? 'village' : loc <= 24 ? 'dungeon' : 'shrine';
      expect(kindOf(loc), `place ${loc}`).toBe(want);
    }
    for (const m of places) {
      const loc = Number(m.key!.split(':')[1]);
      expect(m.name).toBe(data.exe.placeNames[loc - 1].replace(/!+$/, ''));
      expect(m.onPaper).toBe(loc <= 16);
      expect(m.hint).toBe({ castle: 'Castle?', towne: 'Towne?', village: 'Village?', dungeon: 'Dungeon?', shrine: 'Shrine?' }[m.kind]);
    }
    // The Abyss's "!" left off its name, as the journal leaves it off.
    expect(places.find((m) => m.key === 'place:24')!.name!.endsWith('!')).toBe(false);
    for (const m of gates) {
      expect(m.name).toBe('Moongate');
      expect(m.key).toBeUndefined();
      expect(m.onPaper).toBe(true);
      expect(m.leadsTo).toBeUndefined();
    }
  });

  it('puts each place at its square (the gates eased off the townes beside them)', () => {
    const { g } = party();
    const marks = u4Marks(g);
    for (const m of marks.filter((k) => k.key !== undefined)) {
      const [x, y] = data.exe.places[Number(m.key!.split(':')[1]) - 1];
      expect([m.x, m.y]).toEqual([x, y]);
    }
    const gates = marks.filter((m) => m.kind === 'moongate');
    // Each gate within a square of its own, and none on a place's mark.
    data.exe.moongates.forEach(([x, y], i) => {
      expect(Math.abs(gates[i].x - x)).toBeLessThanOrEqual(1);
      expect(Math.abs(gates[i].y - y)).toBeLessThanOrEqual(1);
    });
    for (const a of marks)
      for (const b of marks) if (a !== b) expect(Math.abs(a.x - b.x) >= 3 || Math.abs(a.y - b.y) >= 3).toBe(true);
  });

  it('knows a place’s name once the party has entered it, a shrine’s once come to', () => {
    const { g } = party();
    expect(knowsU4(g, 'place:6')).toBe(false);
    expect(knowsU4(g, 'place:25')).toBe(false);
    g.journal.entered.push(6, 17);
    g.journal.shrines.push(0);
    expect(knowsU4(g, 'place:6')).toBe(true);
    expect(knowsU4(g, 'place:17')).toBe(true);
    expect(knowsU4(g, 'place:25')).toBe(true);
    expect(knowsU4(g, 'place:26')).toBe(false);
    expect(knowsU4(g, 'shrine:0')).toBe(false);
  });
});

describe("the world map's paper", () => {
  it("is drawn with Ultima IV's sea: tiles 0-2 the water, swamp and grass land", () => {
    expect([0, 1, 2].every(SEA)).toBe(true);
    expect([3, 4, 5, 6, 8, 9, 0x1e, 0x46, 0x4c].some(SEA)).toBe(false);
    // Ultima V's sea (1-3) would call the deep ocean land and the swamps sea.
    expect(drawParchment(data.world, SEA)).not.toEqual(drawParchment(data.world));
  });
});
