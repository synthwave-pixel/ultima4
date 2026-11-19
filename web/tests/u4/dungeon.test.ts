import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useStore } from '../../src/game/keyStore.ts';
import { readDungeon } from '../../src/u4/data/dungeons.ts';
import {
  advance,
  ahead,
  canAdvance,
  canRetreat,
  descend,
  DUNGEON_FILES,
  here,
  ignite,
  klimb,
  leaveDungeon,
  light,
  retreat,
  turn,
} from '../../src/u4/game/dungeon.ts';
import { descend as castleDescend, enter, load } from '../../src/u4/game/town.ts';
import { data, memoryStore, party } from './magicHelpers.ts';
import { atDungeon, DECEIT, HYTHLOTH, inDungeon } from './dungeonHelpers.ts';

beforeEach(memoryStore);
afterEach(() => useStore());

describe('into a dungeon and out (C_3F03, C_3EE4, C_2747)', () => {
  it('enters a dungeon from its square on foot alone, at (1,1) of level 1 facing east, its map afresh', () => {
    const { g, said } = atDungeon();
    const britannia = g.monsters;
    g.monsters.tile[3] = g.monsters.baseTile[3] = 0x90;
    expect(enter(g, (t) => void said.push(t))).toBe(true);
    const s = g.s;
    expect([s.location, s.x, s.y, s.z, s.facing]).toEqual([DECEIT, 1, 1, 0, 2]);
    expect([s.outX, s.outY]).toEqual(data.exe.places[DECEIT - 1]);
    expect(said.join('\n')).toContain('Enter dungeon!');
    expect(said.join('\n')).toContain(data.exe.placeNames[DECEIT - 1]);
    const file = readDungeon(data.files.get('DECEIT.DNG'));
    expect(g.dungeon!.levels).toEqual(file.levels);
    expect(g.dungeon!.levels[0]).not.toBe(file.levels[0]); // a copy, to be changed
    expect(g.monsters.tile.every((t) => t === 0)).toBe(true);
    expect(g.outMonsters.tile[3]).toBe(0x90);
    expect(g.outMonsters).not.toBe(britannia);
    // Not on foot: "Only on foot!", and Britannia still.
    const horse = atDungeon();
    horse.g.s.transport = 0x14;
    expect(enter(horse.g, (t) => void horse.said.push(t))).toBe(false);
    expect(horse.g.s.location).toBe(0);
    expect(horse.said.join('\n')).toContain(data.exe.items.common.onlyOnFoot);
  });
  it('goes down Lord British’s ladder into Hythloth at (5,5), its way out Hythloth’s mouth', () => {
    const { g, said } = party();
    [g.s.x, g.s.y] = data.exe.places[0];
    enter(g, () => {});
    load(g, 'LCB_1', 1);
    [g.s.x, g.s.y] = [7, 2];
    castleDescend(g, (t) => void said.push(t));
    expect(said.join('\n')).toContain('Descend into the depths!');
    const s = g.s;
    expect([s.location, s.x, s.y, s.z, s.facing, s.outX, s.outY]).toEqual([HYTHLOTH, 5, 5, 0, 2, 0xef, 0xf0]);
    expect(g.town).toBeNull();
    expect(g.dungeon!.file).toEqual(readDungeon(data.files.get('HYTHLOTH.DNG')));
    expect(g.journal.entered).toContain(HYTHLOTH);
  });
  it('leaves to the dungeon’s square, the light out, a balloon at Hythloth’s mouth', () => {
    const { g, said } = inDungeon();
    g.s.flying = 50;
    leaveDungeon(g, (t) => void said.push(t));
    expect([g.s.location, g.s.x, g.s.y, g.s.flying]).toEqual([0, ...data.exe.places[DECEIT - 1], 0]);
    expect(g.dungeon).toBeNull();
    expect(said).toContain('Leaving...');
    const h = inDungeon(HYTHLOTH);
    [h.g.s.outX, h.g.s.outY] = [0xef, 0xf0];
    leaveDungeon(h.g, () => {});
    expect([h.g.monsters.baseTile[31], h.g.monsters.x[31], h.g.monsters.y[31]]).toEqual([0x18, 0xe9, 0xf2]);
  });
  it('notes each dungeon entered in the journal', () => {
    const { g } = inDungeon(0x13);
    expect(g.journal.entered).toEqual([0x13]);
  });
  it('names the dungeons’ files as D_0894 does', () => {
    expect(DUNGEON_FILES).toEqual(['DECEIT', 'DESPISE', 'DESTARD', 'WRONG', 'COVETOUS', 'SHAME', 'HYTHLOTH', 'ABYSS']);
  });
});

describe('moving on a level (C_88E8, C_891E, C_895F, C_899F, C_89BD)', () => {
  it('advances through doors, rooms and secret doors, never into an energy field; retreats only into what is under 0xC0', () => {
    for (let c = 0; c < 256; c++) {
      const kind = c >> 4;
      expect(canAdvance(c), `advance ${c.toString(16)}`).toBe((c !== 0xa1 && c < 0xc0) || kind === 0xc || kind === 0xd || kind === 0xe);
      expect(canRetreat(c), `retreat ${c.toString(16)}`).toBe(c !== 0xa1 && c < 0xc0);
    }
  });
  it('turns for free and wraps at the level’s edges', () => {
    const { g, said } = inDungeon();
    const say = (t: string): void => void said.push(t);
    turn(g, -1, say);
    expect(g.s.facing).toBe(1);
    turn(g, -1, say);
    turn(g, -1, say);
    expect(g.s.facing).toBe(3);
    turn(g, 1, say);
    expect(g.s.facing).toBe(0);
    expect(said.slice(-4)).toEqual(['Turn Left', 'Turn Left', 'Turn Left', 'Turn Right']);
    // West of (0, y) is (7, y): open the cells to see the wrap.
    const level = g.dungeon!.levels[0];
    [g.s.x, g.s.y] = [0, 2];
    level[2 * 8] = 0;
    level[2 * 8 + 7] = 0;
    expect(ahead(g)).toBe(0);
    advance(g, say);
    expect([g.s.x, g.s.y]).toEqual([7, 2]);
    retreat(g, say);
    expect([g.s.x, g.s.y]).toEqual([0, 2]);
    level[2 * 8 + 7] = 0xf0;
    advance(g, say);
    expect([g.s.x, g.s.y, said.at(-1)]).toEqual([0, 2, 'Blocked!']);
  });
  it('klimbs and descends by the ladders, and leaves by a ladder up on level 1', () => {
    const { g, said } = inDungeon();
    const say = (t: string): void => void said.push(t);
    const level = (z: number): Uint8Array => g.dungeon!.levels[z];
    descend(g, say); // (1,1) of level 1 is a ladder up
    expect([g.s.z, said.at(-1)]).toEqual([0, 'Descend What?']);
    level(0)[1 * 8 + 1] = 0x20;
    descend(g, say);
    expect([g.s.z, said.at(-1)]).toEqual([1, 'Descend down to level 2']);
    level(1)[1 * 8 + 1] = 0x30;
    klimb(g, say);
    expect([g.s.z, said.slice(-2)]).toEqual([0, ['Klimb up!', 'To level 1']]);
    level(0)[1 * 8 + 1] = 0x10;
    klimb(g, say);
    expect([g.s.z, said.at(-1)]).toEqual([-1, 'Klimb up!']);
    expect(here({ ...g, s: { ...g.s, z: 0 } } as typeof g)).toBe(0x10);
  });
});

describe('light (CMD_Ignite, SPL_Light: decision 2)', () => {
  it('lights 100 turns: set in Classic, added in Story and Modern; Ignite spends a torch, Not Here! outside', () => {
    for (const [rules, after] of [
      ['classic', 100],
      ['story', 130],
      ['modern', 130],
    ] as const) {
      const { g, said } = inDungeon();
      g.options.rules = rules;
      g.s.flying = 30;
      g.s.torches = 2;
      ignite(g, (t) => void said.push(t));
      expect([g.s.flying, g.s.torches, said.at(-1)], rules).toEqual([after, 1, 'Ignite Torch!']);
      light(g);
      expect(g.s.flying, rules).toBe(rules === 'classic' ? 100 : 230);
    }
    const { g, said } = inDungeon();
    g.options.rules = 'modern';
    g.s.flying = 0xffa0;
    light(g);
    expect(g.s.flying).toBe(0xffff);
    g.s.torches = 0;
    ignite(g, (t) => void said.push(t));
    expect(said.at(-1)).toBe('None left!');
    const out = party();
    out.g.s.torches = 3;
    ignite(out.g, (t) => void out.said.push(t));
    expect([out.g.s.torches, out.said]).toEqual([3, ['Ignite Torch!', 'Not Here!']]);
  });
});
