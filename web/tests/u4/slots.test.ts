import { describe, expect, it } from 'vitest';
import { readNpcs, readTown } from '../../src/u4/data/maps.ts';
import { leaveCraft } from '../../src/u4/game/cheats.ts';
import { board, ON_FOOT, xit, type MoveWorld } from '../../src/u4/game/move.ts';
import { isCraft, spareSlot } from '../../src/u4/game/slots.ts';
import { leave } from '../../src/u4/game/town.ts';
import { around } from '../../src/u4/game/view.ts';
import { readParty } from '../../src/u4/state/party.ts';
import { data, party } from './magicHelpers.ts';

/**
 * The party's craft kept (the owner's ruling after 12d, every mode): where 1985 writes a thing into an occupied slot of
 * Britannia's things (8-31) - X-it's horse, ship or balloon with every slot full (C_4164), and the balloon waiting by
 * Hythloth's mouth (slot 31) - anything else there goes first (slots.ts; all 24 a craft: slotGaps.test).
 */

const [SHIP, HORSE, BALLOON, CHEST] = [0x10, 0x14, 0x18, 0x3c];

/** A table whose things' slots (8-31) all hold `tile`. */
function full(tile = CHEST): ReturnType<typeof readNpcs> {
  const n = readNpcs(new Uint8Array(256));
  for (let i = 8; i < 32; i++) [n.tile[i], n.baseTile[i]] = [tile, tile];
  return n;
}

describe('what a slot holds (slots.ts)', () => {
  it('knows the craft: the ships, the horses, the balloon', () => {
    expect([0x10, 0x11, 0x12, 0x13, 0x14, 0x15, 0x18].every(isCraft)).toBe(true);
    expect([0x00, 0x0f, 0x16, 0x17, 0x19, CHEST, 0x80].some(isCraft)).toBe(false);
  });

  it('finds the next slot round the range holding no craft, or none', () => {
    const n = full();
    [n.baseTile[20], n.baseTile[21], n.baseTile[31]] = [SHIP, BALLOON, HORSE];
    expect(spareSlot(n, 20, 8, 31)).toBe(22);
    expect(spareSlot(n, 31, 8, 31)).toBe(8);
    expect(spareSlot(n, 12, 8, 31)).toBe(12);
    for (let i = 8; i < 32; i++) n.baseTile[i] = SHIP;
    expect(spareSlot(n, 9, 8, 31)).toBe(-1);
  });
});

/** A party in Britannia on a ship at (100, 100), the things' slots as `n`, the roll `roll`. */
function sailing(n: ReturnType<typeof readNpcs>, roll: number): MoveWorld {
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

describe('X-it with every slot taken (move.ts C_4164, cheats.ts leaveCraft)', () => {
  it('parks the craft over what is no craft, wherever 1985 rolled it', () => {
    for (let roll = 0; roll < 16; roll++) {
      const n = full();
      for (let i = 16; i < 32; i++) n.baseTile[i] = HORSE; // the party's horses, all but one
      n.baseTile[27] = CHEST;
      const w = sailing(n, roll);
      expect(xit(w)).toBe(true);
      expect(w.p.transport).toBe(ON_FOOT);
      // Every craft kept, the ship where the chest was.
      expect(n.baseTile.filter((t) => t === HORSE)).toHaveLength(15);
      expect(n.baseTile[27]).toBe(0x12);
    }
  });

  it('goes on into 8-15 where 16-31 are all craft', () => {
    const n = full();
    for (let i = 16; i < 32; i++) n.baseTile[i] = HORSE;
    n.baseTile[9] = CHEST;
    for (let i = 8; i < 16; i++) if (i !== 9) n.baseTile[i] = BALLOON;
    xit(sailing(n, 5));
    expect(n.baseTile.filter((t) => t === HORSE)).toHaveLength(16);
    expect(n.baseTile[9]).toBe(0x12);
  });

  it('as the cheats leave it (Return to castle)', () => {
    const { g } = party(1);
    g.s.location = 0;
    g.s.transport = 0x12;
    const n = full();
    for (let i = 16; i < 32; i++) n.baseTile[i] = SHIP;
    n.baseTile[24] = CHEST;
    g.monsters = n;
    for (let seed = 0; seed < 32; seed++) {
      g.s.transport = 0x12;
      [n.baseTile[24], n.x[24], n.y[24]] = [CHEST, 0, 0]; // as far as the rest: the last
      g.random = () => seed;
      leaveCraft(g);
      expect(n.baseTile.filter((t) => t === SHIP)).toHaveLength(15);
      expect(n.baseTile[24]).toBe(0x12);
    }
  });
});

describe('X-it off a horse in a town (move.ts C_4164, the remaster’s "dismounting horse... NPC to vanish")', () => {
  /** A party on a horse in Minoc, whose townsfolk fill slots 6-31, on a free square; the roll `roll`. */
  function riding(roll: number): { w: MoveWorld; people: number[] } {
    const { npcs } = readTown(data.files.get('MINOC.ULT'));
    const people = [...npcs.baseTile];
    const w = { ...sailing(npcs, roll), inTown: true };
    [w.p.x, w.p.y, w.p.transport] = [16, 16, HORSE];
    w.around = () => around(new Uint8Array(121).fill(0x00));
    return { w, people };
  }

  it('leaves the horse in a free slot of all 32, never over a townsman, and Board takes it back', () => {
    for (let roll = 0; roll < 16; roll++) {
      const { w, people } = riding(roll);
      expect(people.slice(8, 32).every((t) => t !== 0)).toBe(true); // 8-31 all taken, as Minoc's file has them
      expect(xit(w)).toBe(true);
      const n = w.npcs;
      const at = n.baseTile.findIndex((t, i) => t === HORSE && people[i] === 0);
      expect(at).toBeGreaterThanOrEqual(0);
      expect([n.x[at], n.y[at]]).toEqual([16, 16]);
      people.forEach((t, i) => i !== at && expect(n.baseTile[i], `slot ${i}`).toBe(t));
      w.around = () => ({ ...around(new Uint8Array(121)), here: HORSE });
      board(w);
      expect(w.p.transport).toBe(HORSE);
      expect(n.baseTile[at]).toBe(0);
    }
  });

  it('in Britannia still parks in 8-31 alone, slots 0-7 the creatures’', () => {
    const n = full();
    const w = sailing(n, 3);
    xit(w);
    expect(n.baseTile.slice(0, 8).every((t) => t === 0)).toBe(true);
    expect(n.baseTile.slice(32).every((t) => t === 0)).toBe(true);
    expect(n.baseTile[31]).toBe(0x12);
  });
});

describe('the balloon by Hythloth’s mouth (town.ts leave)', () => {
  /** Out of Hythloth by its mouth, Britannia's slots as `n`. */
  function out(n: ReturnType<typeof readNpcs>): void {
    const { g } = party(1);
    g.outMonsters = n;
    [g.s.outX, g.s.outY, g.s.location] = [0xef, 0xf0, 0x17];
    leave(g, () => {});
    expect(g.monsters).toBe(n);
  }

  it('waits in slot 31 as 1985 put it - over anything but the party’s craft', () => {
    const n = full();
    out(n);
    expect([n.baseTile[31], n.x[31], n.y[31]]).toEqual([BALLOON, 0xe9, 0xf2]);
  });

  it('keeps a ship left in slot 31, the balloon in the first free slot, else over what is no craft, else the farthest ship', () => {
    const free = full();
    free.baseTile[31] = SHIP;
    free.baseTile[12] = free.tile[12] = 0;
    out(free);
    expect([free.baseTile[31], free.baseTile[12], free.x[12], free.y[12]]).toEqual([SHIP, BALLOON, 0xe9, 0xf2]);
    const none = full();
    none.baseTile[31] = SHIP;
    none.baseTile[8] = HORSE;
    out(none);
    expect([none.baseTile[31], none.baseTile[8], none.baseTile[30]]).toEqual([SHIP, HORSE, BALLOON]);
    const crafts = full(SHIP);
    out(crafts);
    expect(crafts.baseTile.filter((t) => t === SHIP)).toHaveLength(23);
    expect(crafts.baseTile.filter((t) => t === BALLOON)).toHaveLength(1);
  });

  it('moves the party’s balloon from slot 31 to the mouth, as 1985 - one balloon, never two', () => {
    const n = full();
    [n.baseTile[31], n.tile[31], n.x[31], n.y[31]] = [BALLOON, BALLOON, 0x40, 0x50];
    out(n);
    expect(n.baseTile.filter((t) => t === BALLOON)).toHaveLength(1);
    expect([n.baseTile[31], n.x[31], n.y[31]]).toEqual([BALLOON, 0xe9, 0xf2]);
  });
});
