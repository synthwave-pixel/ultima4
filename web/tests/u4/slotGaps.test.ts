import { describe, expect, it } from 'vitest';
import { readNpcs, type Npcs } from '../../src/u4/data/maps.ts';
import { endFight } from '../../src/u4/game/combat.ts';
import { ON_FOOT, xit, type MoveWorld } from '../../src/u4/game/move.ts';
import { around } from '../../src/u4/game/view.ts';
import { readParty } from '../../src/u4/state/party.ts';
import { field } from './fightHelpers.ts';
import { data } from './magicHelpers.ts';

/**
 * Britannia's things' slots (8-31) with no room (the owner's, 2026-11-27, after Ultima V's #69: "maximize the player's
 * closest access to a ship, reaping the furthest one away"; every mode). A beaten pirate's ship is always left by the
 * party: where the slots' craft and the one the party rides would come to 24, the ship farthest from the party goes
 * to make room - never a horse or the balloon - so X-it always has a slot. A full table's chest, and a craft left,
 * take the farthest chest's slot, not a random one.
 */

const [SHIP, HORSE, BALLOON, CHEST, PIRATE, ORC] = [0x10, 0x14, 0x18, 0x3c, 0x80, 0x9c];
const RULES = ['classic', 'story'] as const;

/** A table whose things' slots (8-31) hold `tile`, slot i at (100 + i, 100) unless `at` says. */
function table(tile: number, at: (i: number) => [number, number] = (i) => [100 + i, 100]): Npcs {
  const n = readNpcs(new Uint8Array(256));
  for (let i = 8; i < 32; i++) {
    [n.tile[i], n.baseTile[i]] = [tile, tile];
    [n.x[i], n.y[i]] = at(i);
  }
  return n;
}

/** A fight won at sea by the party at (100, 100) riding `ride`, the foe `foe` from (101, 100), Britannia as `n`. */
function won(n: Npcs, rules: (typeof RULES)[number], foe = PIRATE, ride = SHIP): void {
  const f = field([]);
  const g = f.g;
  g.options.rules = rules;
  [g.s.location, g.s.x, g.s.y, g.s.transport] = [0, 100, 100, ride];
  g.monsters = n;
  f.b.foe = f.b.enemy = foe;
  f.b.from = { slot: 0, x: 101, y: 100, ground: foe === PIRATE ? 0x01 : 0x04 };
  g.battle = f.b;
  endFight(g, f.view, 'won');
}

const count = (n: Npcs, tile: number): number => n.baseTile.slice(8).filter((t) => t === tile).length;

describe('a beaten pirate’s ship with the slots full of craft (combat.ts C_8283)', () => {
  for (const rules of RULES) {
    it(`${rules}: is left by the party, the farthest ship let go to make room`, () => {
      const n = table(SHIP); // 24 ships at 108..131: the farthest slot 31's
      n.baseTile[8] = n.tile[8] = CHEST; // 23 ships, a chest, and the party's own: 24 craft
      won(n, rules);
      expect([n.baseTile[31], n.x[31], n.y[31]]).toEqual([SHIP, 101, 100]);
      expect(count(n, SHIP)).toBe(23);
      expect(n.baseTile[8]).toBe(CHEST);
      for (let i = 9; i < 31; i++) expect([n.baseTile[i], n.x[i]], `slot ${i}`).toEqual([SHIP, 100 + i]);
    });

    it(`${rules}: never lets a horse or the balloon go for it, however far`, () => {
      const n = table(SHIP);
      [n.baseTile[30], n.x[30]] = [HORSE, 200];
      [n.baseTile[31], n.x[31]] = [BALLOON, 210];
      won(n, rules);
      expect([n.baseTile[30], n.baseTile[31]]).toEqual([HORSE, BALLOON]);
      expect([n.baseTile[29], n.x[29]]).toEqual([SHIP, 101]); // the farthest ship's slot
    });

    it(`${rules}: is not left where every craft about is a horse or the balloon`, () => {
      const n = table(HORSE);
      n.baseTile[31] = BALLOON;
      const before = [...n.baseTile];
      won(n, rules);
      expect([...n.baseTile]).toEqual(before);
    });

    it(`${rules}: counts the world's wrap: the ship far across the map is the near one`, () => {
      // The party at x 100: slot 30's ship at x 228 is 128 away, slot 31's at x 231 only 125 (round the far side),
      // the rest at 100-122. Unwrapped, slot 31's would be the farthest.
      const n = table(SHIP, (i) => [i === 30 ? 228 : i === 31 ? 231 : 100 + (i - 8), 100]);
      n.baseTile[8] = n.tile[8] = CHEST;
      won(n, rules);
      expect([n.baseTile[30], n.x[30]]).toEqual([SHIP, 101]);
      expect([n.baseTile[31], n.x[31]]).toEqual([SHIP, 231]);
    });

    it(`${rules}: with room, takes a free slot and lets nothing go`, () => {
      const n = table(SHIP);
      for (const i of [8, 9, 10]) n.baseTile[i] = n.tile[i] = 0;
      won(n, rules);
      expect(count(n, SHIP)).toBe(22);
      expect(n.baseTile.slice(11).every((t) => t === SHIP)).toBe(true);
    });

    it(`${rules}: then X-it still finds a slot, no craft written over`, () => {
      const n = table(SHIP);
      n.baseTile[8] = n.tile[8] = CHEST;
      won(n, rules);
      const w = sailing(n, 3);
      expect(xit(w)).toBe(true);
      expect(w.p.transport).toBe(ON_FOOT);
      expect(n.baseTile.slice(8).every((t) => t >= SHIP && t <= 0x13)).toBe(true); // 23 and the party's, over the chest
    });
  }
});

describe('a full table’s chest goes over the farthest chest (combat.ts C_8228, move.ts C_4164)', () => {
  for (const rules of RULES) {
    it(`${rules}: a fight’s chest`, () => {
      const n = table(CHEST);
      [n.x[17], n.y[17]] = [160, 140]; // the farthest
      won(n, rules, ORC, ON_FOOT);
      expect([n.baseTile[17], n.x[17], n.y[17]]).toEqual([CHEST, 101, 100]);
      for (let i = 8; i < 32; i++) if (i !== 17) expect([n.baseTile[i], n.x[i]], `slot ${i}`).toEqual([CHEST, 100 + i]);
    });

    it(`${rules}: a craft left with every slot taken`, () => {
      const n = table(CHEST);
      [n.x[25], n.y[25]] = [40, 30];
      const w = sailing(n, 3);
      expect(xit(w)).toBe(true);
      expect([n.baseTile[25], n.x[25], n.y[25]]).toEqual([0x12, 100, 100]);
      expect(count(n, CHEST)).toBe(23);
    });

    it(`${rules}: where every chest is as far, the slot 1985 rolled`, () => {
      const n = table(CHEST, () => [0, 0]);
      xit(sailing(n, 3));
      expect(n.baseTile[19]).toBe(0x12);
    });
  }
});

/** A party in Britannia on a ship at (100, 100), the things' slots as `n`, the roll `roll`. */
function sailing(n: Npcs, roll: number): MoveWorld {
  const p = readParty(data.files.get('PARTY.NEW'));
  [p.x, p.y, p.size, p.transport] = [100, 100, 1, 0x12];
  return {
    p,
    npcs: n,
    around: () => around(new Uint8Array(121).fill(0x00)),
    wind: 1,
    gallop: false,
    shipX: 0,
    shipY: 0,
    gates: data.exe.moongates,
    rand: () => roll,
    say: () => {},
    tick: () => {},
  };
}
