import { describe, expect, it } from 'vitest';
import { readNpcs, type Npcs } from '../../src/u4/data/maps.ts';
import { cheatsFor, leaveCraft } from '../../src/u4/game/cheats.ts';
import { endFight } from '../../src/u4/game/combat.ts';
import { ON_FOOT, xit, type MoveWorld } from '../../src/u4/game/move.ts';
import { leave, outsideWith } from '../../src/u4/game/town.ts';
import { around } from '../../src/u4/game/view.ts';
import { readParty } from '../../src/u4/state/party.ts';
import { field } from './fightHelpers.ts';
import { data, party } from './magicHelpers.ts';

/**
 * Britannia's vehicles and chests kept apart (the owner's, 2026-12-29, after a player's report that a table full of
 * ships lost every fight's chest: "That seems like an 80s optimization we don't need anymore"; every mode): 24 vehicles
 * in slots 8-31, 24 chests in 32-55, neither ever taking the other's. With 24 vehicles about, one more takes the
 * farthest ship's place, never the only one; with no ship to spare, the farthest horse's; never the balloon's. With
 * 24 chests about, one more takes the farthest chest's.
 */

const [SHIP, HORSE, BALLOON, CHEST, PIRATE, ORC] = [0x10, 0x14, 0x18, 0x3c, 0x80, 0xc0];
const RULES = ['classic', 'story', 'modern'] as const;

const put = (n: Npcs, i: number, tile: number, x: number, y = 100): void => {
  [n.tile[i], n.baseTile[i], n.x[i], n.y[i]] = [tile, tile, x, y];
};

/** A table whose vehicles' slots (8-31) hold `tile`, slot i at (100 + i, 100) unless `at` says. */
function table(tile: number, at: (i: number) => [number, number] = (i) => [100 + i, 100]): Npcs {
  const n = readNpcs(new Uint8Array(256));
  for (let i = 8; i < 32; i++) put(n, i, tile, ...at(i));
  return n;
}

/** A fight won by the party at (100, 100) riding `ride`, the foe `foe` from (x, y), Britannia as `n`. */
function won(n: Npcs, rules: (typeof RULES)[number], foe = PIRATE, ride = SHIP, x = 101, y = 100): void {
  const f = field([]);
  const g = f.g;
  g.options.rules = rules;
  [g.s.location, g.s.x, g.s.y, g.s.transport] = [0, 100, 100, ride];
  g.monsters = n;
  f.b.foe = f.b.enemy = foe;
  f.b.from = { slot: 0, x, y, ground: foe === PIRATE ? 0x01 : 0x04 };
  g.battle = f.b;
  endFight(g, f.view, 'won');
}

const all = (n: Npcs, tile: number): number[] => [...n.baseTile.keys()].filter((i) => n.baseTile[i] === tile);
const count = (n: Npcs, tile: number): number => all(n, tile).length;
const vehicles = (n: Npcs): [number, number, number][] => Array.from({ length: 24 }, (_, k) => [n.baseTile[8 + k], n.x[8 + k], n.y[8 + k]]);

/** A party in Britannia on a ship at (100, 100), Britannia as `n`. */
function sailing(n: Npcs, transport = 0x12): MoveWorld {
  const p = readParty(data.files.get('PARTY.NEW'));
  [p.x, p.y, p.size, p.transport] = [100, 100, 1, transport];
  return {
    p,
    npcs: n,
    around: () => around(new Uint8Array(121).fill(0x00)),
    wind: 1,
    gallop: false,
    shipX: 0,
    shipY: 0,
    gates: data.exe.moongates,
    rand: () => 15,
    say: () => {},
    tick: () => {},
  };
}

describe('a fight’s chest (combat.ts C_8283)', () => {
  for (const rules of RULES) {
    it(`${rules}: is left though 24 ships, horses and a balloon are about, none of them touched`, () => {
      const n = table(SHIP);
      put(n, 30, HORSE, 200);
      put(n, 31, BALLOON, 210);
      const before = vehicles(n);
      won(n, rules, ORC, ON_FOOT);
      const [i, ...more] = all(n, CHEST);
      expect(more).toEqual([]);
      expect([n.tile[i], n.x[i], n.y[i], n.movement[i], n.talk[i]]).toEqual([CHEST, 101, 100, 0, 0]);
      expect(vehicles(n)).toEqual(before);
    });

    it(`${rules}: 24 of them lie beside 24 vehicles; the 25th takes the farthest chest's place alone`, () => {
      const n = table(SHIP);
      const before = vehicles(n);
      for (let k = 0; k < 24; k++) won(n, rules, ORC, ON_FOOT, 101 + k);
      expect(
        all(n, CHEST)
          .map((i) => n.x[i])
          .sort(),
      ).toEqual(Array.from({ length: 24 }, (_, k) => 101 + k).sort());
      won(n, rules, ORC, ON_FOOT, 99);
      const xs = all(n, CHEST).map((i) => n.x[i]);
      expect(xs).toHaveLength(24);
      expect(xs).toContain(99);
      expect(xs).not.toContain(124);
      expect(vehicles(n)).toEqual(before);
    });

    it(`${rules}: the farthest counts the world's wrap`, () => {
      const n = table(SHIP);
      // From x 100: 228 is 128 off; 240, 116 (round the far side).
      for (let k = 0; k < 24; k++) won(n, rules, ORC, ON_FOOT, k === 3 ? 228 : k === 4 ? 240 : 101 + k);
      won(n, rules, ORC, ON_FOOT, 99);
      const xs = all(n, CHEST).map((i) => n.x[i]);
      expect([xs.includes(228), xs.includes(240), xs.includes(99)]).toEqual([false, true, true]);
    });

    it(`${rules}: takes no vehicle's slot nor a creature's`, () => {
      const n = readNpcs(new Uint8Array(256));
      for (let k = 0; k < 24; k++) won(n, rules, ORC, ON_FOOT, 101 + k);
      expect([...n.baseTile.slice(0, 32)].every((t) => t === 0)).toBe(true);
      for (let k = 0; k < 24; k++) put(n, 8 + k, HORSE, 50 + k);
      expect([count(n, CHEST), count(n, HORSE)]).toEqual([24, 24]);
    });
  }
});

describe('a beaten pirate’s ship (combat.ts C_8283)', () => {
  for (const rules of RULES) {
    it(`${rules}: with room, takes a free slot and lets nothing go`, () => {
      const n = table(SHIP);
      n.baseTile[8] = n.tile[8] = 0;
      won(n, rules);
      expect(count(n, SHIP)).toBe(24);
      expect([n.baseTile[8], n.x[8]]).toEqual([SHIP, 101]);
    });

    it(`${rules}: with 24 about, the farthest ship goes for it - no nearer horse, balloon or chest`, () => {
      const n = table(SHIP);
      put(n, 30, HORSE, 200);
      put(n, 31, BALLOON, 210);
      put(n, 40, CHEST, 220);
      won(n, rules);
      expect([n.baseTile[30], n.baseTile[31], n.baseTile[40]]).toEqual([HORSE, BALLOON, CHEST]);
      expect([n.baseTile[29], n.x[29]]).toEqual([SHIP, 101]);
      for (let i = 8; i < 29; i++) expect([n.baseTile[i], n.x[i]], `slot ${i}`).toEqual([SHIP, 100 + i]);
    });

    it(`${rules}: counts the world's wrap: the ship far across the map is the near one`, () => {
      const n = table(SHIP, (i) => [i === 30 ? 228 : i === 31 ? 231 : 100 + (i - 8), 100]);
      won(n, rules);
      expect([n.baseTile[30], n.x[30]]).toEqual([SHIP, 101]);
      expect([n.baseTile[31], n.x[31]]).toEqual([SHIP, 231]);
    });

    it(`${rules}: with no ship to spare, the farthest horse goes; never the only ship nor the balloon`, () => {
      const n = table(HORSE);
      put(n, 31, BALLOON, 220);
      put(n, 30, SHIP, 210);
      won(n, rules);
      expect([n.baseTile[31], n.x[31], n.baseTile[30], n.x[30]]).toEqual([BALLOON, 220, SHIP, 210]);
      expect([n.baseTile[29], n.x[29]]).toEqual([SHIP, 101]);
      expect(count(n, HORSE)).toBe(21);
    });
  }
});

describe('a 25th vehicle left (it went over one at random, the balloon among them)', () => {
  /** 22 ships, a horse at 200 and the balloon at 210, the farthest of all. */
  const crowded = (): Npcs => {
    const n = table(SHIP);
    put(n, 30, HORSE, 200);
    put(n, 31, BALLOON, 210);
    return n;
  };
  /** The farthest ship (slot 29's) gone for `tile` at (x, y), the rest as they were. */
  const swapped = (n: Npcs, tile: number, x: number, y: number): void => {
    const was = vehicles(crowded());
    was[29 - 8] = [tile, x, y];
    expect(vehicles(n)).toEqual(was);
  };

  it('by X-it (move.ts C_4164)', () => {
    const n = crowded();
    const w = sailing(n, HORSE);
    expect(xit(w)).toBe(true);
    expect(w.p.transport).toBe(ON_FOOT);
    swapped(n, HORSE, 100, 100);
  });

  it('by the cheats (Return to castle: cheats.ts leaveCraft)', () => {
    const { g } = party(1);
    [g.s.location, g.s.x, g.s.y, g.s.transport] = [0, 100, 100, HORSE];
    g.monsters = crowded();
    leaveCraft(g);
    swapped(g.monsters, HORSE, 100, 100);
    expect(g.s.transport).toBe(ON_FOOT);
  });

  it('a horse left in a town, found by its gate (town.ts outsideWith)', () => {
    const { g } = party(1);
    [g.s.location, g.s.outX, g.s.outY] = [5, 100, 100];
    g.outMonsters = crowded();
    g.town = { left: { slot: 3, tile: HORSE } } as never;
    swapped(outsideWith(g), HORSE, 100, 100);
    expect(vehicles(g.outMonsters)).toEqual(vehicles(crowded())); // a copy: a save's look at it changes nothing
  });

  it('the balloon by Hythloth’s mouth (town.ts leave)', () => {
    const { g } = party(1);
    const n = table(SHIP); // 24 ships at 108..131, the party come out at (0xEF, 0xF0)
    g.outMonsters = n;
    [g.s.outX, g.s.outY, g.s.location] = [0xef, 0xf0, 0x17];
    leave(g, () => {});
    expect([count(n, BALLOON), count(n, SHIP)]).toEqual([1, 23]);
    const [i] = all(n, BALLOON);
    expect(i).toBeLessThan(32);
    expect([n.x[i], n.y[i]]).toEqual([0xe9, 0xf2]);
  });

  it('a ship summoned (cheats.ts): offered with every ship on Lock Lake, the farthest of them gone', async () => {
    const { g } = party(1);
    g.monsters = table(SHIP, () => [0x7f, 0x4e]); // Lock Lake, which no sea reaches
    const summon = cheatsFor(g, false).find((c) => c.label === 'Summon a ship')!;
    expect(summon).toBeDefined();
    await summon.apply(g);
    const n = g.monsters;
    const ships = [...n.baseTile.keys()].filter((i) => n.baseTile[i] >= SHIP && n.baseTile[i] <= 0x13);
    expect(ships).toHaveLength(24);
    expect(ships.filter((i) => n.x[i] !== 0x7f || n.y[i] !== 0x4e)).toHaveLength(1);
    expect(all(g.monsters, CHEST)).toEqual([]);
  });

  it('with chests in every one of their slots, still no chest is touched', () => {
    const n = crowded();
    for (let i = 32; i < 56; i++) put(n, i, CHEST, 250);
    xit(sailing(n, HORSE));
    expect(count(n, CHEST)).toBe(24);
    swapped(n, HORSE, 100, 100);
  });
});
