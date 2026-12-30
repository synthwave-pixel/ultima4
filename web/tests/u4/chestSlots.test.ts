import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useStore } from '../../src/game/keyStore.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import { copyNpcs, readNpcs, writeNpcs, type Npcs } from '../../src/u4/data/maps.ts';
import { attackable } from '../../src/u4/game/attack.ts';
import { chestBeside, chestUnder, openChest } from '../../src/u4/game/chest.ts';
import { enterDungeon, leaveDungeon } from '../../src/u4/game/dungeon.ts';
import type { U4Game } from '../../src/u4/game/game.ts';
import { lookAt } from '../../src/u4/game/look.ts';
import { parseU4, restoreU4, serializeU4, ultima4Saves, type U4SaveData } from '../../src/u4/game/saves.ts';
import { enter, leave } from '../../src/u4/game/town.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { layThings } from '../../src/u4/game/view.ts';
import { fire, hazards, worldStep } from '../../src/u4/game/wanderers.ts';
import { data, memoryStore, party } from './magicHelpers.ts';

/**
 * The chests' own slots (32-55, past MONSTERS.SAV's 32: maps.ts Npcs), wherever a chest is met - seen, opened, shot,
 * swallowed, stepped over - and kept: into a town or a dungeon and out again, and in a save, whose 1985 tables stay as
 * they were with the chests listed beside them. An older save's, in the vehicles' slots, are brought over.
 */

beforeEach(() => {
  memoryStore();
  useLexicon(u4Lexicon(data));
});
afterEach(() => useStore());

const [SHIP, HORSE, CHEST] = [0x10, 0x14, 0x3c];
const FIRST = 32;
const put = (n: Npcs, i: number, tile: number, x: number, y: number): void => {
  [n.tile[i], n.baseTile[i], n.x[i], n.y[i], n.prevX[i], n.prevY[i]] = [tile, tile, x, y, x, y];
};
const chests = (n: Npcs): string[] => [...n.baseTile.keys()].filter((i) => n.baseTile[i] === CHEST).map((i) => `${n.x[i]},${n.y[i]}`);
const FULL = Array.from({ length: 24 }, (_, k) => `${10 + k},${200 - k}`);

/** Britannia with 24 ships and 24 chests about. */
function crowded(): U4Game {
  const { g } = party(1);
  for (let k = 0; k < 24; k++) {
    put(g.monsters, 8 + k, SHIP, 60 + k, 20);
    put(g.monsters, FIRST + k, CHEST, 10 + k, 200 - k);
  }
  return g;
}

describe('a chest in its own slots', () => {
  it('is seen in the view, under a horse on its square', () => {
    const { g } = party(1);
    const { x, y } = g.s;
    put(g.monsters, 55, CHEST, x + 1, y);
    put(g.monsters, FIRST, CHEST, x, y + 1);
    put(g.monsters, 8, HORSE, x, y + 1);
    const map = new Uint8Array(121).fill(4);
    layThings(map, g.monsters, x, y, null);
    expect([map[5 * 11 + 6], map[6 * 11 + 5]]).toEqual([CHEST, HORSE]);
  });

  it('is found underfoot and beside the party, and opened off the map', () => {
    const { g, said } = party(1);
    const { x, y } = g.s;
    put(g.monsters, 55, CHEST, x + 1, y);
    expect(chestUnder(g)).toBeNull();
    expect(chestBeside(g)).toEqual([x + 1, y]);
    put(g.monsters, 40, CHEST, x, y);
    expect(chestUnder(g)).toBe(40);
    const gold = g.s.gold;
    openChest(g, 0, (t) => void said.push(t));
    expect(g.s.gold).toBeGreaterThan(gold);
    expect(chests(g.monsters)).toEqual([`${x + 1},${y}`]);
  });

  it('is walked over by the creatures', () => {
    const { g } = party(1);
    const { x, y } = g.s;
    put(g.monsters, 0, 0xc0, x + 3, y);
    const free = (): boolean => Array.from({ length: 40 }).some(() => worldStep(g, 0, x + 2, y));
    const open = free();
    put(g.monsters, 45, CHEST, x + 2, y);
    expect(free()).toBe(open);
    put(g.monsters, 9, HORSE, x + 2, y);
    expect(free()).toBe(false);
  });

  it('is shot away by the cannon, and swallowed by a whirlpool, in every mode', () => {
    for (const rules of ['classic', 'story', 'modern'] as const) {
      const { g } = party(1);
      g.options.rules = rules;
      g.s.transport = 0x11; // facing north: broadsides east and west
      const { x, y } = g.s;
      put(g.monsters, 50, CHEST, x + 2, y);
      fire(g, 'E', () => {});
      expect(chests(g.monsters), rules).toEqual([]);
      g.s.transport = 0x1f;
      put(g.monsters, 50, CHEST, x, y);
      put(g.monsters, 1, 0x8c, x, y);
      hazards(g, () => {});
      expect(chests(g.monsters), rules).toEqual([]);
    }
  });

  it('in a town is seen by Look, and shields no one standing on it from an attack', () => {
    const { g } = party(1);
    [g.s.x, g.s.y] = g.data.exe.places[5];
    enter(g, () => {});
    const n = g.monsters;
    n.baseTile.fill(0);
    n.tile.fill(0);
    [g.s.x, g.s.y] = [10, 10];
    put(n, 50, CHEST, 11, 10);
    expect(lookAt(g, 'E')).toMatch(/chest/);
    expect(attackable(g, 'E')).toBe(-1);
    put(n, 5, 0x50, 11, 10);
    expect(attackable(g, 'E')).toBe(5);
  });
});

describe('the chests kept', () => {
  it('copied with the rest of the table, and apart from it', () => {
    const g = crowded();
    const c = copyNpcs(g.monsters);
    expect(c).toEqual(g.monsters);
    c.baseTile[FIRST] = 0;
    expect(g.monsters.baseTile[FIRST]).toBe(CHEST);
  });

  it('through a town and out again, none of them in the town', () => {
    const g = crowded();
    [g.s.x, g.s.y] = g.data.exe.places[5];
    enter(g, () => {});
    expect(g.s.location).toBe(6);
    expect([...g.monsters.baseTile.slice(FIRST)].every((t) => t === 0)).toBe(true);
    leave(g, () => {});
    expect(chests(g.monsters)).toEqual(FULL);
    expect([...g.monsters.baseTile].filter((t) => t === SHIP)).toHaveLength(24);
  });

  it('through a dungeon and out again', () => {
    const g = crowded();
    [g.s.x, g.s.y] = g.data.exe.places[16];
    [g.s.outX, g.s.outY, g.s.location] = [g.s.x, g.s.y, 0x11];
    expect(enterDungeon(g, () => {})).toBe(true);
    expect([...g.monsters.baseTile.slice(FIRST)].every((t) => t === 0)).toBe(true);
    leaveDungeon(g, () => {});
    expect(chests(g.monsters)).toEqual(FULL);
  });
});

describe('the chests in a save (saves.ts)', () => {
  const again = (d: U4SaveData): U4Game => {
    const { g } = party(1);
    restoreU4(g, parseU4(JSON.stringify(d)));
    return g;
  };
  const bytes = (s: string): Uint8Array => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const text = (n: Npcs): string => btoa(String.fromCharCode(...writeNpcs(n)));

  it('beside MONSTERS.SAV and OUTMONST.SAV, which keep their 256 bytes: all 48 come back', () => {
    const d = serializeU4(crowded());
    expect([bytes(d.monsters).length, bytes(d.outmonst).length]).toEqual([256, 256]);
    expect([...readNpcs(bytes(d.monsters)).baseTile].includes(CHEST)).toBe(false);
    expect(d.chests).toHaveLength(24);
    const g = again(d);
    expect(chests(g.monsters)).toEqual(FULL);
    expect([...g.monsters.baseTile].filter((t) => t === SHIP)).toHaveLength(24);
    expect(serializeU4(g).chests).toEqual(d.chests);
  });

  it('made in a town or a dungeon, Britannia’s', () => {
    const town = crowded();
    [town.s.x, town.s.y] = town.data.exe.places[5];
    enter(town, () => {});
    expect(chests(again(serializeU4(town)).monsters)).toEqual(FULL); // taken up outside
    const below = crowded();
    [below.s.outX, below.s.outY, below.s.location] = [...below.data.exe.places[16], 0x11] as [number, number, number];
    enterDungeon(below, () => {});
    const g = again(serializeU4(below));
    expect([...g.monsters.baseTile.slice(FIRST)].every((t) => t === 0)).toBe(true);
    leaveDungeon(g, () => {});
    expect(chests(g.monsters)).toEqual(FULL);
  });

  it('has no list where there are none, and tells a save with a chest taken from one before', () => {
    const { g } = party(1);
    expect('chests' in serializeU4(g)).toBe(false);
    const before = serializeU4(g);
    expect(ultima4Saves.same(before, serializeU4(g))).toBe(true);
    put(g.monsters, FIRST, CHEST, 9, 9);
    const after = serializeU4(g);
    expect(ultima4Saves.same(before, after)).toBe(false);
    g.monsters.baseTile[FIRST] = g.monsters.tile[FIRST] = 0;
    expect(ultima4Saves.same(after, serializeU4(g))).toBe(false);
  });

  it('an older save’s, among the vehicles, are moved over, freeing their slots; the vehicles stay where they were', () => {
    const { g } = party(1);
    for (let i = 8; i < 32; i++) put(g.monsters, i, i % 2 ? CHEST : SHIP, 40 + i, 50);
    put(g.monsters, 3, 0xc0, 1, 2);
    const old = serializeU4(g);
    delete old.chests;
    const out = again(old);
    expect(chests(out.monsters).sort()).toEqual(Array.from({ length: 12 }, (_, k) => `${49 + 2 * k},50`).sort());
    for (let i = 8; i < 32; i++) expect(out.monsters.baseTile[i], `slot ${i}`).toBe(i % 2 ? 0 : SHIP);
    expect(out.monsters.baseTile[3]).toBe(0xc0);
    // All 24 chests: none lost.
    for (let i = 8; i < 32; i++) put(g.monsters, i, CHEST, 40 + i, 50);
    const most = serializeU4(g);
    delete most.chests;
    expect(chests(again(most).monsters)).toHaveLength(24);
  });

  it('an older save’s below ground: Britannia’s brought over, the level’s creatures left alone', () => {
    const g = crowded();
    [g.s.outX, g.s.outY, g.s.location] = [...g.data.exe.places[16], 0x11] as [number, number, number];
    enterDungeon(g, () => {});
    const d = serializeU4(g);
    delete d.chests;
    const out = readNpcs(bytes(d.outmonst));
    put(out, 20, CHEST, 33, 44);
    d.outmonst = text(out);
    const level = readNpcs(bytes(d.monsters));
    put(level, 20, 0x90, 3, 4);
    d.monsters = text(level);
    const back = again(d);
    expect(back.monsters.baseTile[20]).toBe(0x90);
    leaveDungeon(back, () => {});
    expect(chests(back.monsters)).toEqual(['33,44']);
  });

  it('a list that will not do is left out, square by square, never the save refused', () => {
    const d = serializeU4(crowded());
    for (const bad of [null, 'x', 7, {}]) expect(chests(again({ ...d, chests: bad } as never).monsters)).toEqual([]);
    const mixed = [[1, 2], [300, 1], [1], null, ['a', 2], [1.5, 2], [-1, 0], [255, 0]];
    expect(chests(again({ ...d, chests: mixed } as never).monsters)).toEqual(['1,2', '255,0']);
    const many = Array.from({ length: 500 }, (_, k) => [k & 255, 7]);
    expect(chests(again({ ...d, chests: many } as never).monsters)).toHaveLength(24);
  });
});
