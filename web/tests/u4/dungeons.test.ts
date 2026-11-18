import { describe, expect, it } from 'vitest';
import { readCombatMap, readShrineMap } from '../../src/u4/data/combatMaps.ts';
import { Cell, cellAt, readDungeon } from '../../src/u4/data/dungeons.ts';
import { u4Files } from './helpers.ts';

describe('combat maps (.CON)', () => {
  it("reads GRASS.CON's places and map", () => {
    const con = readCombatMap(u4Files().get('GRASS.CON'));
    expect([...con.partyX]).toEqual([5, 4, 6, 3, 5, 7, 4, 6]);
    expect([...con.partyY]).toEqual([7, 8, 8, 9, 9, 9, 10, 10]);
    expect([...con.map.subarray(0, 11)]).toEqual([4, 4, 4, 4, 4, 4, 4, 4, 4, 5, 5]);
    expect([con.foeX.length, con.foeY.length, con.map.length]).toEqual([16, 16, 121]);
    const raw = u4Files().get('GRASS.CON');
    expect(con.foeX).toEqual(raw.subarray(0, 16));
    expect(con.map).toEqual(raw.subarray(0x40, 0x40 + 121));
  });
  it("reads SHRINE.CON's bare map", () => {
    expect(readShrineMap(u4Files().get('SHRINE.CON')).length).toBe(121);
  });
  it('refuses a short map', () => {
    expect(() => readCombatMap(new Uint8Array(191))).toThrow(/CON/);
  });
});

describe('dungeons (.DNG)', () => {
  const deceit = readDungeon(u4Files().get('DECEIT.DNG'));
  it("reads Deceit's levels", () => {
    expect(cellAt(deceit, 0, 1, 1).cell).toBe(Cell.LadderUp);
    expect(cellAt(deceit, 0, 4, 1).cell).toBe(Cell.Door);
    expect(cellAt(deceit, 0, 0, 0).cell).toBe(Cell.Wall);
    const firstUp = deceit.levels.map((_, z) => {
      for (let y = 0; y < 8; y++)
        for (let x = 0; x < 8; x++) {
          const c = cellAt(deceit, z, x, y).cell;
          if (c === Cell.LadderUp || c === Cell.LadderBoth) return [x, y];
        }
      return null;
    });
    expect(firstUp).toEqual([
      [1, 1],
      [5, 5],
      [3, 1],
      [1, 1],
      [5, 1],
      [3, 5],
      [1, 1],
      [1, 3],
    ]);
  });
  it('reads 16 rooms, and the Abyss its 64', () => {
    expect(deceit.rooms.length).toBe(16);
    expect(readDungeon(u4Files().get('ABYSS.DNG')).rooms.length).toBe(64);
    const room = deceit.rooms[0];
    expect([room.triggers.length, room.foeTile.length, room.partyX.length, room.partyX[0].length, room.map.length]).toEqual([
      4, 16, 4, 8, 121,
    ]);
  });
  it('refuses a short dungeon', () => {
    expect(() => readDungeon(new Uint8Array(4607))).toThrow(/DNG/);
  });
});
