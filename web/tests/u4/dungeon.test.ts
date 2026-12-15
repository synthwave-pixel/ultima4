import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useStore } from '../../src/game/keyStore.ts';
import { readDungeon } from '../../src/u4/data/dungeons.ts';
import { Pad } from '../../src/game/io.ts';
import { readCombatMap } from '../../src/u4/data/combatMaps.ts';
import { beginBattle } from '../../src/u4/game/battle.ts';
import { chestInFight, chestUnder, openChest } from '../../src/u4/game/chest.ts';
import { endFight, fight } from '../../src/u4/game/combat.ts';
import { useItem } from '../../src/u4/game/use.ts';
import { steps } from './helpers.ts';
import {
  advance,
  cellEffect,
  creaturesMove,
  dungeonTurn,
  fieldOf,
  meets,
  spawnCreatures,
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
  stepFrom,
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
  it('is Blocked by an energy field, named in Enhanced (the owner’s, 2026-12-06); Retro and rock say Blocked! alone', () => {
    const { g, said } = inDungeon();
    const say = (t: string): void => void said.push(t);
    const level = g.dungeon!.levels[g.s.z];
    const [x, y] = stepFrom(g.s.x, g.s.y, g.s.facing);
    level[y * 8 + x] = 0xa1;
    g.options.tileSet = 'standard';
    advance(g, say);
    expect(said.at(-1)).toBe('Blocked by an energy field!');
    g.options.tileSet = 'original';
    advance(g, say);
    expect(said.at(-1)).toBe('Blocked!');
    g.options.tileSet = 'standard';
    level[y * 8 + x] = 0xf0;
    advance(g, say);
    expect(said.at(-1)).toBe('Blocked!');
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
    expect([g.s.z, said.slice(-2)]).toEqual([0, ['Climb up!', 'To level 1']]);
    level(0)[1 * 8 + 1] = 0x10;
    klimb(g, say);
    expect([g.s.z, said.at(-1)]).toEqual([-1, 'Climb up!']);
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

/** The game's rolls: `first` in order, then a sequence that goes round (never constant: foes are placed by it). */
function rolls(g: { random: (lo: number, hi: number) => number }, first: number[]): void {
  let i = 0;
  let seed = 7;
  g.random = () => {
    if (i < first.length) return first[i++];
    seed = (Math.imul(seed, 1103515245) + 12345) >>> 0;
    return (seed >>> 16) & 0xff;
  };
}

/** A bare level 1 (corridor everywhere but walls round (0,0)) for the party at (3,3) of Deceit, facing north. */
function bare(size = 1): ReturnType<typeof inDungeon> {
  const it = inDungeon(DECEIT, size);
  it.g.dungeon!.levels[0].fill(0);
  [it.g.s.x, it.g.s.y, it.g.s.facing] = [3, 3, 1];
  return it;
}

describe('the turn below (C_87E2) and the cell’s effect (C_9209)', () => {
  it('passes a turn as C_87E2: food, poison, magic, moves, the light down, It’s Dark! with none - no hull mended', () => {
    const { g, said } = bare(2);
    const s = g.s;
    Object.assign(s.members[1], { status: 'P', hp: 50 });
    [s.food, s.moves, s.flying, s.hull] = [1000, 10, 2, 20];
    s.members[0].mp = 3;
    rolls(g, Array<number>(64).fill(1)); // no sleeper wakes, no hull mended (1985's dungeon mends none), no creature
    const say = (t: string): void => void said.push(t);
    dungeonTurn(g, say);
    expect([s.food, s.moves, s.flying, s.hull, s.members[1].hp, s.members[0].mp]).toEqual([998, 11, 1, 20, 48, 4]);
    expect(said).not.toContain("It's Dark!");
    dungeonTurn(g, say);
    expect([s.flying, said.at(-1)]).toEqual([0, "It's Dark!"]);
    dungeonTurn(g, say);
    expect([s.flying, said.at(-1)]).toEqual([0, "It's Dark!"]);
    // Every roll 4: Britannia's turn would mend the hull (its roll & 3 is 0); a dungeon's mends none.
    rolls(g, Array<number>(64).fill(4));
    dungeonTurn(g, say);
    expect(s.hull).toBe(20);
  });
  it('poisons each Good member in a poison field, past one not Good (O9: the PC’s, every mode)', () => {
    const { g } = bare(3);
    g.dungeon!.levels[0][3 * 8 + 3] = 0xa0;
    // The sleeper between two Good members (the loop goes from the last): the Apple's stopped at it, the first unpoisoned.
    g.s.members[1].status = 'S';
    rolls(g, [0, 0, 0]); // each roll 1 in 8: 0
    cellEffect(g, () => {});
    expect(g.s.members.slice(0, 3).map((m) => m.status)).toEqual(['P', 'S', 'P']);
  });
  it('puts a sleep field’s conscious to sleep one in four, and a fire field burns the party', () => {
    const { g, said } = bare(2);
    g.dungeon!.levels[0][3 * 8 + 3] = 0xa3;
    rolls(g, [4, 1]); // the second member's roll (they go last first) 4: asleep; the first's 1: awake
    cellEffect(g, () => {});
    expect(g.s.members.slice(0, 2).map((m) => m.status)).toEqual(['G', 'S']);
    g.dungeon!.levels[0][3 * 8 + 3] = 0xa2;
    rolls(g, [0, 20, 0, 20]); // a blow of 20 on each (the first roll under 128)
    cellEffect(g, (t) => void said.push(t));
    expect(g.s.members[0].hp + g.s.members[1].hp).toBeLessThan(200);
  });
  it('puts the winds’ light out, and the rocks and pit hurt the party', () => {
    const { g, said } = bare();
    const say = (t: string): void => void said.push(t);
    g.s.flying = 80;
    g.dungeon!.levels[0][3 * 8 + 3] = 0x80;
    cellEffect(g, say);
    expect([g.s.flying, said.at(-1)]).toEqual([0, 'Winds!']);
    for (const [c, line] of [
      [0x83, 'Falling Rocks!'],
      [0x88, 'Pit!'],
    ] as const) {
      g.s.members[0].hp = 100;
      g.dungeon!.levels[0][3 * 8 + 3] = c;
      rolls(g, [0, 20]);
      cellEffect(g, say);
      expect(said.at(-1)).toBe(line);
      expect(g.s.members[0].hp).toBeLessThan(100);
    }
  });
});

describe('the creatures below (C_95AA, C_9414, C_8743)', () => {
  it('spawns two creatures a level by its depth, never a mimic, never in the party’s row or column', () => {
    const { g } = bare();
    g.s.z = 0;
    // Slot 1 first: (5, 6), kind roll 2 - level 1's third, the spider (0x98); slot 0: in the party's row, no creature.
    rolls(g, [5, 6, 2, 1, 3]);
    spawnCreatures(g);
    const n = g.monsters;
    expect([n.tile[1], n.baseTile[1], n.x[1], n.y[1], n.movement[1]]).toEqual([0x98, 0x98, 5, 6, 0]);
    expect(g.dungeon!.levels[0][6 * 8 + 5]).toBe(3); // the mark: (0x98 - 0x90) / 4 + 1
    expect(n.tile[0]).toBe(0);
    // Level 8: slots 28 and 29; a roll that would make a mimic (0xAC) makes none.
    g.dungeon!.levels[7].fill(0);
    g.s.z = 7;
    rolls(g, [5, 6, 1, 6, 5, 0]);
    spawnCreatures(g);
    expect([n.tile[29], n.tile[28]]).toEqual([0xb0, 0]);
    expect(g.dungeon!.levels[7][6 * 8 + 5]).toBe(9);
    g.dungeon!.levels[7].fill(0);
    rolls(g, [5, 6, 0, 6, 5, 3]);
    n.tile[29] = n.baseTile[29] = 0;
    spawnCreatures(g);
    expect([n.tile[29], n.tile[28]]).toEqual([0, 0xb8]);
  });
  it('moves the creatures at random, never into traps, fountains, fields, rooms or walls, back one time in eight; reapers and mimics stand', () => {
    const { g } = bare();
    const n = g.monsters;
    const level = g.dungeon!.levels[0];
    const put = (slot: number, tile: number, x: number, y: number): void => {
      [n.tile[slot], n.baseTile[slot], n.x[slot], n.y[slot], n.prevX[slot], n.prevY[slot], n.movement[slot]] = [tile, tile, x, y, x, y, 0];
      level[y * 8 + x] = (tile - 0x90) / 4 + 1;
    };
    put(0, 0x90, 6, 6);
    // East first (the roll's sign +, its coin heads): (7, 6), a trap; then south (6, 7) a field; then east again: none
    // of the eight tries go (each the same); the rat stays.
    level[6 * 8 + 7] = 0x80;
    level[7 * 8 + 6] = 0xa2;
    rolls(g, Array<number>(48).fill(1));
    creaturesMove(g);
    expect([n.x[0], n.y[0]]).toEqual([6, 6]);
    // Into the open south-east: (7, 6) now bare.
    level[6 * 8 + 7] = 0;
    rolls(g, Array<number>(48).fill(1));
    creaturesMove(g);
    expect([n.x[0], n.y[0], n.prevX[0], n.prevY[0], level[6 * 8 + 7], level[6 * 8 + 6]]).toEqual([7, 6, 6, 6, 1, 0]);
    // Back where it came from only one time in eight (the roll & 7 is 0).
    level[6 * 8 + 0] = 0xf0;
    level[5 * 8 + 7] = 0xf0;
    level[7 * 8 + 7] = 0xf0;
    // Each of the eight tries: west (the roll's sign -), south (+), heads: west to (6,6), its last, the roll 3 (not 0):
    // no; south a wall; west again, no.
    rolls(g, Array.from({ length: 8 }, () => [0xff, 1, 1, 3, 3]).flat());
    creaturesMove(g);
    expect([n.x[0], n.y[0]]).toEqual([7, 6]);
    // A reaper and a mimic never move.
    put(4, 0xb0, 2, 2);
    put(5, 0xac, 2, 5);
    rolls(g, []);
    for (let i = 0; i < 20; i++) creaturesMove(g);
    expect([n.x[4], n.y[4], n.x[5], n.y[5]]).toEqual([2, 2, 2, 5]);
  });
  it('fights a creature met on the field of its cell (DNG0-6.CON), its mark gone; a won fight leaves a chest on bare corridor, not for a bat, insects or slime', () => {
    const { g } = bare();
    const n = g.monsters;
    const level = g.dungeon!.levels[0];
    expect(meets(g)).toBeNull();
    [n.tile[1], n.baseTile[1], n.x[1], n.y[1], n.movement[1]] = [0x98, 0x98, 3, 3, 0];
    level[3 * 8 + 3] = 0x13; // a spider on a ladder up
    expect(meets(g)).toBe(0x98);
    expect([level[3 * 8 + 3], n.tile[1], n.x[1]]).toEqual([0x10, 0, 0]);
    expect(fieldOf(0x10)).toBe('DNG1.CON');
    expect([0x00, 0x20, 0x30, 0x40, 0x70, 0xb0, 0xc0, 0xe0].map(fieldOf)).toEqual([
      'DNG0.CON',
      'DNG2.CON',
      'DNG3.CON',
      'DNG4.CON',
      'DNG0.CON',
      'DNG0.CON',
      'DNG5.CON',
      'DNG6.CON',
    ]);
    rolls(g, []);
    const b = beginBattle(g, 0x98, null);
    expect(b.field).toEqual(readCombatMap(data.files.get('DNG1.CON')).map);
    // Won: a chest on bare corridor; never for a bat (0x94), insects (0xB4) or slime (0xA0), nor on a ladder.
    const view = { draw: () => {}, say: () => {}, idle: () => {}, panel: () => {} };
    level[3 * 8 + 3] = 0;
    endFight(g, view, 'won');
    expect(level[3 * 8 + 3]).toBe(0x40);
    for (const foe of [0x94, 0xb4, 0xa0]) {
      level[3 * 8 + 3] = 0;
      g.battle!.foe = foe;
      endFight(g, view, 'won');
      expect(level[3 * 8 + 3], foe.toString(16)).toBe(0);
    }
    g.battle!.foe = 0x98;
    level[3 * 8 + 3] = 0x10;
    endFight(g, view, 'won');
    expect(level[3 * 8 + 3]).toBe(0x10);
    g.battle = null;
  });
  it('takes every creature and its mark with the skull below (B4)', async () => {
    const { g, said } = bare();
    const n = g.monsters;
    const level = (z: number): Uint8Array => g.dungeon!.levels[z];
    [n.tile[0], n.baseTile[0], n.x[0], n.y[0], n.movement[0]] = [0x90, 0x90, 5, 5, 0];
    level(0)[5 * 8 + 5] = 1;
    [n.tile[9], n.baseTile[9], n.x[9], n.y[9], n.movement[9]] = [0x9c, 0x9c, 2, 4, 2];
    level(2)[4 * 8 + 2] = 0x14; // a ghost on a chest
    g.s.items |= 1; // the skull
    g.s.karma.fill(50);
    // Its line said first (questShow.ts spoken: Dialog Play's box waits on it), then every creature gone.
    await useItem(g, { say: (t) => void said.push(t), panel: () => {}, draw: () => {} }, 'skull');
    expect([n.tile[0], n.tile[9], level(0)[5 * 8 + 5], level(2)[4 * 8 + 2]]).toEqual([0, 0, 0, 0x10]);
    expect(g.s.karma[0]).toBe(45);
  });
});

describe('chests below (C_722F, C_7337, C_73B8)', () => {
  it('opens a dungeon’s chest, the cell cleared', () => {
    const { g, said } = bare();
    g.dungeon!.levels[0][3 * 8 + 3] = 0x40;
    expect(chestUnder(g)).toBe('dungeon');
    g.options.rules = 'classic'; // the gold 0-99
    rolls(g, [0x80, 50]);
    const gold = g.s.gold;
    openChest(g, 0, (t) => void said.push(t));
    expect(g.dungeon!.levels[0][3 * 8 + 3]).toBe(0);
    expect(g.s.gold).toBe(gold + 50);
    expect(chestUnder(g)).toBeNull();
    g.dungeon!.levels[0][3 * 8 + 3] = 0x41; // a rat on a chest: not to be opened under it
    expect(chestUnder(g)).toBeNull();
  });
  it('gets a chest in a fight with G and A’s Get chest, the corridor’s chest with it', async () => {
    const { g, p, said } = bare();
    g.dungeon!.levels[0][3 * 8 + 3] = 0x40;
    rolls(g, []);
    const b = beginBattle(g, 0x90, null);
    const at = b.party[0]!;
    b.field[at.y * 11 + at.x] = 0x3c;
    b.foes.fill(null);
    b.foes[0] = { tile: 0x90, base: 0x90, x: 10, y: 10, prevX: 10, prevY: 10, hp: 5, asleep: false };
    const view = { draw: () => {}, say: (t: string) => void said.push(t), idle: () => {}, panel: () => {} };
    expect(chestInFight(g, 0, (t) => void said.push(t))).toBe(true);
    expect([b.field[at.y * 11 + at.x], g.dungeon!.levels[0][3 * 8 + 3]]).toEqual([0x16, 0]);
    expect(chestInFight(g, 0, (t) => void said.push(t))).toBe(false);
    expect(said.at(-1)).toBe('Not Here!');
    // In the fight: G, and A's Get chest where the member stands on one.
    b.field[at.y * 11 + at.x] = 0x3c;
    const gold = g.s.gold;
    g.options.input = 'letters'; // G: 1985's letter, Classic input's (by controller the keyboard is a pad)
    p.keys.push(0x47);
    b.foes[0] = null;
    b.foes[1] = { tile: 0x90, base: 0x90, x: 10, y: 10, prevX: 10, prevY: 10, hp: 5, asleep: false };
    const fought = fight(g, view);
    await expect(fought).rejects.toThrow(/ran out of keys/);
    expect(said).toContain('Get Chest!');
    expect(g.s.gold).toBeGreaterThanOrEqual(gold);
    expect(b.field[at.y * 11 + at.x]).toBe(0x16);
    b.field[at.y * 11 + at.x] = 0x3c;
    g.options.input = 'controller';
    g.s.items |= 1 << 8; // the horn: Use not grey above it (steps() counts the bar's moves over greyed lines)
    steps(g, p, [Pad.A, 'Get chest']);
    await expect(fight(g, view)).rejects.toThrow(/ran out of keys/);
    expect(b.field[at.y * 11 + at.x]).toBe(0x16);
    g.battle = null;
  });
});
