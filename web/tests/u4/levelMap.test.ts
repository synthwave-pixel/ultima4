import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useStore } from '../../src/game/keyStore.ts';
import { advance, cellEffect } from '../../src/u4/game/dungeon.ts';
import { encodeMapped, FOUND, levelRecord, markCells, SEEN, validMapped } from '../../src/u4/game/levelMap.ts';
import { dungeonVision } from '../../src/u4/game/peer.ts';
import { parseU4, restoreU4, serializeU4 } from '../../src/u4/game/saves.ts';
import { forgetCharacter } from '../../src/u4/game/title.ts';
import { DECEIT, inDungeon } from './dungeonHelpers.ts';
import { memoryStore } from './magicHelpers.ts';

beforeEach(memoryStore);
afterEach(() => useStore());

/** A party at (3,3) of Deceit's level 1, made all wall but bare corridor along row 3, facing east, lit. */
function below() {
  const it = inDungeon(DECEIT);
  const s = it.g.s;
  [s.x, s.y, s.z, s.facing, s.flying] = [3, 3, 0, 2, 50];
  const level = it.g.dungeon!.levels[0];
  level.fill(0xf0);
  for (let x = 0; x < 8; x++) level[3 * 8 + x] = 0;
  return it;
}

const say = (): void => {};

describe('the record of what the party has seen below (decision 7)', () => {
  it('keeps each dungeon and level apart', () => {
    const { g } = below();
    markCells(g, [[0, 4, 3]], SEEN);
    markCells(g, [[1, 2, 2]], SEEN | FOUND);
    expect(levelRecord(g)[3 * 8 + 4]).toBe(SEEN);
    expect(levelRecord(g, 1)[2 * 8 + 2]).toBe(SEEN | FOUND);
    expect(levelRecord(g, 1)[3 * 8 + 4]).toBe(0);
    expect(Object.keys(g.mapped).sort()).toEqual(['17.0', '17.1']);
  });

  it('marks a trap found once it is sprung (C_9209), and a secret door once walked into', () => {
    const { g } = below();
    const level = g.dungeon!.levels[0];
    for (const trap of [0x80, 0x81, 0x88]) {
      level[3 * 8 + 3] = trap;
      levelRecord(g)[3 * 8 + 3] = 0;
      g.s.flying = 50;
      cellEffect(g, say);
      expect(levelRecord(g)[3 * 8 + 3], `trap ${trap}`).toBe(SEEN | FOUND);
    }
    level[3 * 8 + 3] = 0;
    level[3 * 8 + 4] = 0xe0; // a secret door east
    expect(advance(g, say)).toBe(true);
    expect(levelRecord(g)[3 * 8 + 4]).toBe(SEEN | FOUND);
    // A bare cell walked into: not found.
    expect(advance(g, say)).toBe(true);
    expect(levelRecord(g)[3 * 8 + 5] & FOUND).toBe(0);
  });

  it('marks Peer’s whole flood seen and found, its walls too (C_C23B)', async () => {
    const { g, p } = below();
    g.dungeon!.levels[0][3 * 8 + 6] = 0x80; // a trap down the corridor
    p.keys.push(0x20);
    await dungeonVision(g, { draw: () => {} });
    const rec = levelRecord(g);
    for (let x = 0; x < 8; x++) expect(rec[3 * 8 + x], `corridor ${x}`).toBe(SEEN | FOUND);
    expect(rec[2 * 8 + 3]).toBe(SEEN | FOUND); // a wall beside it, drawn
    expect(rec[0]).toBe(0); // a wall the flood never reached
  });

  it('is saved beside PARTY.SAV and taken up again; an older save has none, a damaged one is dropped', () => {
    const { g } = below();
    markCells(g, [[0, 4, 3]], SEEN);
    markCells(g, [[2, 7, 7]], SEEN | FOUND);
    const d = parseU4(JSON.stringify(serializeU4(g)));
    expect(d.mapped?.['17.0']).toHaveLength(64);
    g.mapped = {};
    restoreU4(g, d);
    expect(levelRecord(g)[3 * 8 + 4]).toBe(SEEN);
    expect(levelRecord(g, 2)[7 * 8 + 7]).toBe(SEEN | FOUND);
    // An older save: no record.
    const older = { ...d, mapped: undefined };
    restoreU4(g, older);
    expect(g.mapped).toEqual({});
    // Damaged entries dropped, sound ones kept.
    const good = encodeMapped({ '17.0': levelRecord(g) });
    expect(Object.keys(validMapped({ ...good, '17.9': good['17.0'], 'x.1': good['17.0'], '18.1': '12', '19.2': 'z'.repeat(64) }))).toEqual([
      '17.0',
    ]);
    expect(validMapped('nonsense')).toEqual({});
    expect(validMapped(null)).toEqual({});
  });

  it('is forgotten by a new character', () => {
    const { g } = below();
    markCells(g, [[0, 4, 3]], SEEN);
    forgetCharacter(g);
    expect(g.mapped).toEqual({});
  });
});
