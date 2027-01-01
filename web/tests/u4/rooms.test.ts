import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { GameFiles } from '../../src/data/files.ts';
import { K } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { readDungeon } from '../../src/u4/data/dungeons.ts';
import { applyPatches, ROOM_FIXES } from '../../src/u4/data/patches.ts';
import { ALTAR_LINKS, beginRoom, entryBlock } from '../../src/u4/game/battle.ts';
import {
  crossesTo,
  DISORIENTED,
  endFight,
  ended,
  fightRoom,
  nextSquare,
  reachFoe,
  stepMember,
  type CombatView,
} from '../../src/u4/game/combat.ts';
import { foesTurn } from '../../src/u4/game/foes.ts';
import { cell, stepFrom } from '../../src/u4/game/dungeon.ts';
import { DECEIT, inDungeon } from './dungeonHelpers.ts';
import { loadDungeon } from '../../src/u4/game/dungeon.ts';
import { parseU4, restoreU4, serializeU4 } from '../../src/u4/game/saves.ts';
import { DEEDS } from '../../src/u4/game/virtue.ts';
import type { Rules } from '../../src/game/settings.ts';
import { steamFiles, u4Files } from './helpers.ts';
import { script } from './menuScript.ts';
import { Pad } from '../../src/game/io.ts';
import { useItem } from '../../src/u4/game/use.ts';
import { ITEM } from '../../src/u4/game/search.ts';

import { data, memoryStore } from './magicHelpers.ts';

beforeEach(memoryStore);
afterEach(() => useStore());

const view = (said: string[]): CombatView => ({ draw: () => {}, say: (t) => void said.push(t), idle: () => {}, panel: () => {} });

/** A party of `size` standing on Deceit's room cell at (x, y) of level z, facing `facing` (the way it came in). */
function onRoom(z: number, x: number, y: number, facing: number, size = 1): ReturnType<typeof inDungeon> {
  const it = inDungeon(DECEIT, size);
  [it.g.s.z, it.g.s.x, it.g.s.y, it.g.s.facing] = [z, x, y, facing];
  return it;
}

describe('a dungeon’s room (C_7FFD)', () => {
  it('places the party by the side it came in, and only the foes the room has (B5)', () => {
    const { g, said } = onRoom(1, 0, 1, 0, 3); // room 1, come in going west: from the east (block 1)
    g.s.members[2].status = 'D';
    const b = beginRoom(g, (t) => void said.push(t));
    const room = readDungeon(data.files.get('DECEIT.DNG')).rooms[1];
    expect(entryBlock(0)).toBe(1);
    expect([0, 1].map((i) => [b.party[i]!.x, b.party[i]!.y])).toEqual([0, 1].map((i) => [room.partyX[1][i], room.partyY[1][i]]));
    expect(b.party[2]).toBeNull();
    expect(b.field).toEqual(room.map);
    const placed = b.foes.map((f, i) => (f ? i : -1)).filter((i) => i >= 0);
    expect(placed).toEqual([8, 9, 10, 12, 13]); // the slots with a tile; 1985's empty slots got hit points and no foe
    for (const i of placed) expect([b.foes[i]!.base, b.foes[i]!.x, b.foes[i]!.y]).toEqual([0xdc, room.foeX[i], room.foeY[i]]);
    expect(b.room!.number).toBe(1);
    expect(b.room!.altar).toBe(-1);
    // Each way in: north (going south) block 0, east 1, south 2, west 3.
    expect([3, 0, 1, 2].map(entryBlock)).toEqual([0, 1, 2, 3]);
  });
  it('shows a mimic as a chest', () => {
    const { g } = onRoom(0, 3, 3, 2);
    const b = beginRoom(g, () => {});
    expect([b.foes[5]!.tile, b.foes[5]!.base]).toEqual([0x3c, 0xac]);
  });
  it('opens what a trigger opens, each time it is stepped on', () => {
    const { g, said } = onRoom(0, 3, 3, 2);
    const b = beginRoom(g, () => {});
    b.foes.fill(null);
    // Room 0's triggers at (1,1): (7,7), (7,8), (7,9), (8,7), (9,7) to 0x16 - (0,0) left as it is.
    b.party[0] = { x: 1, y: 2, prevX: 1, prevY: 2 };
    for (const [x, y] of [[7, 7], [7, 8], [7, 9], [8, 7], [9, 7]]) b.field[y * 11 + x] = 0x49; // prettier-ignore
    const corner = b.field[0];
    expect(stepMember(g, view(said), 0, 'N')).toBe('moved');
    for (const [x, y] of [[7, 7], [7, 8], [7, 9], [8, 7], [9, 7]]) expect(b.field[y * 11 + x]).toBe(0x16); // prettier-ignore
    expect(b.field[0]).toBe(corner);
    b.field[7 * 11 + 7] = 0x49;
    stepMember(g, view(said), 0, 'S');
    stepMember(g, view(said), 0, 'N');
    expect(b.field[7 * 11 + 7]).toBe(0x16);
  });
  it('lets all leave by one side only: All must use same exit!', () => {
    const { g, said } = onRoom(1, 0, 1, 0, 2);
    const b = beginRoom(g, () => {});
    b.party[0] = { x: 0, y: 5, prevX: 0, prevY: 5 };
    b.party[1] = { x: 10, y: 6, prevX: 10, prevY: 6 };
    expect(stepMember(g, view(said), 0, 'W')).toBe('fled');
    expect([b.room!.exitX, b.room!.exitY]).toEqual([-1, 0]);
    expect(stepMember(g, view(said), 1, 'E')).toBe('blocked');
    expect(said.at(-1)).toBe('All must use same exit!');
    expect(b.party[1]).toEqual({ x: 10, y: 6, prevX: 10, prevY: 6 });
    b.party[1] = { x: 0, y: 3, prevX: 0, prevY: 3 };
    expect(stepMember(g, view(said), 1, 'W')).toBe('fled');
    // Fleeing a room costs nothing (C_7962's test is MOD_COMBAT).
    expect(g.s.karma).toEqual(g.s.karma.map(() => g.s.karma[0]));
  });
  // Will's soft-lock, 2027-01-01: Deceit's level 2, come in from the west. A step onto (6, 5) walls up the west doorway
  // (0, 4)-(0, 6), under whoever still stands in it; one of them leaves west off the wall, and the rest had no way west
  // and might not leave east.
  it('lets the rest leave by another side where the first one’s has been walled up behind them, in every rules', () => {
    for (const rules of ['story', 'modern', 'classic'] as const) {
      const { g, said } = onRoom(1, 0, 1, 2, 8); // come in going east: from the west
      g.options.rules = rules;
      const b = beginRoom(g, () => {});
      b.foes.fill(null);
      expect([b.party[6]!.x, b.party[6]!.y]).toEqual([0, 5]); // in the doorway
      b.party[7] = null;
      b.party[5] = null;
      b.party[0] = { x: 5, y: 5, prevX: 5, prevY: 5 };
      expect(stepMember(g, view(said), 0, 'E')).toBe('moved');
      for (const y of [4, 5, 6]) expect(b.field[y * 11]).toBe(0x7f);
      expect(stepMember(g, view(said), 6, 'W')).toBe('fled');
      expect([b.room!.exitX, b.room!.exitY]).toEqual([-1, 0]);
      b.party[0] = { x: 10, y: 6, prevX: 10, prevY: 6 };
      expect([rules, stepMember(g, view(said), 0, 'E')]).toEqual([rules, 'fled']);
      expect([b.room!.exitX, b.room!.exitY]).toEqual([1, 0]);
      // The side is the party's now: the next may use it, and the room is left that way.
      b.party[1] = { x: 10, y: 7, prevX: 10, prevY: 7 };
      expect(stepMember(g, view(said), 1, 'E')).toBe('fled');
      b.party.fill(null);
      endFight(g, view(said), 'fled');
      expect([g.s.facing, g.s.x, g.s.y]).toEqual([2, 1, 1]);
    }
  });
  it('keeps the rule where the wall has been opened again, or a foe alone stands in the way', () => {
    const { g, said } = onRoom(1, 0, 1, 2, 2);
    const b = beginRoom(g, () => {});
    [b.room!.exitX, b.room!.exitY] = [-1, 0];
    for (const y of [4, 5, 6]) b.foes[y] = { tile: 0xdc, base: 0xdc, x: 0, y, prevX: 0, prevY: y, hp: 40, asleep: false };
    b.party[0] = { x: 10, y: 6, prevX: 10, prevY: 6 };
    expect(stepMember(g, view(said), 0, 'E')).toBe('blocked');
    b.foes.fill(null);
    b.party[1] = null;
    b.party[0] = { x: 5, y: 5, prevX: 5, prevY: 5 };
    stepMember(g, view(said), 0, 'E'); // (6, 5): walled up
    b.party[0] = { x: 5, y: 3, prevX: 5, prevY: 3 };
    stepMember(g, view(said), 0, 'N'); // (5, 2): opened again
    expect(b.field[5 * 11]).toBe(0x16);
    b.party[0] = { x: 10, y: 6, prevX: 10, prevY: 6 };
    expect(stepMember(g, view(said), 0, 'E')).toBe('blocked');
  });
  it('never ends while one member is in the room, the foes dead or not; no Victory, valor or chest', () => {
    const { g, said } = onRoom(1, 0, 1, 0);
    g.options.rules = 'classic'; // Modern pays valor for a room left all dead (decision 6, below)
    const b = beginRoom(g, () => {});
    b.foes.fill(null);
    expect(ended(b)).toBe(false);
    b.party[0] = { x: 0, y: 5, prevX: 0, prevY: 5 };
    stepMember(g, view(said), 0, 'W');
    expect(ended(b)).toBe(true);
    const valor = g.s.karma[2];
    endFight(g, view(said), 'fled');
    expect(said).not.toContain('Victory!');
    expect(said).not.toContain('Battle is lost!');
    expect(g.s.karma[2]).toBe(valor);
  });
  it('leaves one cell on, facing the way left', () => {
    const { g, said } = onRoom(1, 2, 1, 2); // room 3, come in going east
    const b = beginRoom(g, () => {});
    b.foes.fill(null);
    b.party[0] = { x: 5, y: 10, prevX: 5, prevY: 10 };
    stepMember(g, view(said), 0, 'S');
    endFight(g, view(said), 'fled');
    expect(said.at(-1)).toBe('Leave Room!');
    expect([g.s.facing, g.s.x, g.s.y, g.s.z, g.s.location]).toEqual([3, 2, 2, 1, DECEIT]);
  });
  it('strikes a foe standing in a secret door (0x49), in every rules - 1985 could not, though the foe struck out', () => {
    for (const rules of ['classic', 'story', 'modern'] as Rules[]) {
      const { g } = onRoom(1, 0, 1, 0);
      g.options.rules = rules;
      const b = beginRoom(g, () => {});
      const keep = b.foes.findIndex((f) => f !== null);
      b.foes = b.foes.map((f, i) => (i === keep ? f : null));
      b.party[0] = { x: 5, y: 5, prevX: 5, prevY: 5 };
      b.field[5 * 11 + 6] = 0x49;
      Object.assign(b.foes[keep]!, { x: 6, y: 5 });
      g.s.members[0].weapon = 0; // hands: a blow beside
      expect(reachFoe(g, 0, 'E')).toBe(keep);
      // An empty secret door still stops a blow and a missile, as the wall it looks.
      b.foes[keep] = null;
      expect(nextSquare(b, 5, 5, 'E')).toBeNull();
      // A member standing in one is the foes' to hit, as the foe is the party's.
      b.party[0] = { x: 6, y: 5, prevX: 6, prevY: 5 };
      expect(nextSquare(b, 5, 5, 'E')).toEqual([6, 5]);
    }
  });
  it('fights a room through, and is lost with the party, raised at the castle', async () => {
    const { g, said } = onRoom(1, 0, 1, 0);
    g.s.members[0].status = 'D';
    g.s.members[0].hp = 0;
    expect(await fightRoom(g, view(said), foesTurn)).toBe('lost');
    expect([g.s.location, g.dungeon, g.battle]).toEqual([1, null, null]);
    // A party that walks out: Leave Room!, one cell on.
    const it = onRoom(1, 0, 1, 0);
    const s = it.g.s;
    // From (8,6) (room 1, come in from the east) the room's east side is three steps away; the foes asleep.
    it.p.keys.push(K.Right, K.Right, K.Right);
    let r = 0;
    it.g.random = () => (r = (r * 37 + 11) & 0xff);
    const how = fightRoom(it.g, view(it.said), async (g2) => {
      for (const f of g2.battle!.foes) if (f) f.asleep = true;
    });
    await expect(how).resolves.toBe('fled');
    expect(it.said).toContain('Leave Room!');
    expect([s.facing, s.x, s.y]).toEqual([2, 1, 1]); // east, one cell on from (0,1)
  });
});

describe('the altar rooms (C_7FFD, D_261A)', () => {
  it('names the altar room by its x, and leaves it into the dungeon its side leads to', () => {
    const { g, said } = onRoom(7, 1, 1, 2); // Deceit's level 8, (1,1): room 15
    const b = beginRoom(g, (t) => void said.push(t));
    expect(said.at(-1)).toBe('The Altar Room of Truth');
    expect(b.room!.altar).toBe(0);
    b.foes.fill(null);
    b.party[0] = { x: 10, y: 5, prevX: 10, prevY: 5 };
    stepMember(g, view(said), 0, 'E');
    endFight(g, view(said), 'fled');
    // East of Truth is Shame: its map, its square the way out, one cell east of (1,1) on its level 8.
    expect([g.s.location, g.s.facing, g.s.x, g.s.y, g.s.z]).toEqual([0x16, 2, 2, 1, 7]);
    expect([g.s.outX, g.s.outY]).toEqual(data.exe.places[0x16 - 1]);
    // Carried into another dungeon: disoriented (the owner's, 2026-12-11), its view faded first (fightRoom: fadeView).
    expect(said.slice(-5)).toEqual(['Leave Room!', DISORIENTED, 'into Dungeon', data.exe.placeNames[0x16 - 1], '+10 XP']);
    expect(g.dungeon!.file).toEqual(readDungeon(data.files.get('SHAME.DNG')));
    expect(g.journal.entered).toContain(0x16);
  });
  it('fades and disorients only where the side leads into another dungeon: Hythloth’s south side is Hythloth again', () => {
    const { g, said } = onRoom(7, 1, 1, 2);
    g.s.location = 0x17;
    loadDungeon(g);
    const b = beginRoom(g, () => {});
    b.foes.fill(null);
    b.party[0] = { x: 5, y: 10, prevX: 5, prevY: 10 };
    stepMember(g, view(said), 0, 'S');
    expect(crossesTo(g)).toBeNull();
    endFight(g, view(said), 'fled');
    expect(g.s.location).toBe(0x17);
    expect(said).not.toContain(DISORIENTED);
    // Its east side: Shame, another dungeon.
    const east = onRoom(7, 1, 1, 2);
    const e = beginRoom(east.g, () => {});
    e.foes.fill(null);
    e.party[0] = { x: 10, y: 5, prevX: 10, prevY: 5 };
    stepMember(east.g, view(east.said), 0, 'E');
    expect(crossesTo(east.g)).toBe(0x16);
  });
  it('sounds the orb for the key’s stones put in right, blocked for wrong ones; nothing for B (the owner’s, 2026-12-13)', async () => {
    const COLOURS = data.exe.items.stoneColours;
    // Truth's: KEY_COLOURS[0], 0x69.
    const truth = [0, 3, 5, 6].map((c) => COLOURS[c]);
    for (const [why, keysIn, expected, part] of [
      ['right', truth, ['altarRight'], false],
      ['wrong', [1, 2, 3, 4].map((c) => COLOURS[c]), ['altarWrong'], false],
      ['the part held already', truth, ['altarWrong'], true],
      ['B', [Pad.B], [], false],
    ] as const) {
      const { g, p, said } = onRoom(7, 1, 1, 2); // Deceit's level 8, (1,1): the Altar Room of Truth
      const b = beginRoom(g, () => {});
      b.foes.fill(null);
      [b.turn, b.party[0]] = [0, { x: 5, y: 5, prevX: 5, prevY: 5 }];
      g.s.stones = 0xff;
      g.s.items = part ? 1 << ITEM.keyT : 0;
      const names: string[] = [];
      p.sound.named = (name) => (name.startsWith('altar') && names.push(name), Promise.resolve());
      script(g, p, [...keysIn]);
      await useItem(g, { say: (t) => void said.push(t), panel: () => {}, draw: () => {} }, 'stones');
      expect(names, why).toEqual(expected);
      expect(!!(g.s.items & (1 << ITEM.keyT)), why).toBe(why !== 'wrong' && why !== 'B');
    }
  });

  it('links every altar room’s every side to an open cell of its dungeon’s eighth level', () => {
    expect(ALTAR_LINKS).toEqual([
      [0x11, 0x16, 0x17, 0x14],
      [0x12, 0x14, 0x17, 0x15],
      [0x13, 0x15, 0x17, 0x16],
    ]);
    const files = (loc: number) =>
      readDungeon(data.files.get(`${['DECEIT', 'DESPISE', 'DESTARD', 'WRONG', 'COVETOUS', 'SHAME', 'HYTHLOTH'][loc - 0x11]}.DNG`));
    let links = 0;
    let away = 0;
    for (let loc = 0x11; loc <= 0x17; loc++)
      for (let i = 0; i < 64; i++) {
        if (files(loc).levels[7][i] !== 0xdf) continue;
        const [x, y] = [i & 7, i >> 3];
        const altar = x === 3 ? 1 : x < 3 ? 0 : 2;
        for (let facing = 0; facing < 4; facing++) {
          const to = ALTAR_LINKS[altar][(facing - 1) & 3];
          const [nx, ny] = stepFrom(x, y, facing);
          const c = files(to).levels[7][ny * 8 + nx];
          expect(c >> 4, `${loc.toString(16)} (${x},${y}) ${facing} to ${to.toString(16)}`).not.toBe(0xf);
          links++;
          if (to !== loc) away++;
        }
      }
    // Twelve altar rooms, four sides each; each has one side back into its own dungeon: the audit's 36 lead away.
    expect([links, away]).toEqual([48, 36]);
  });
});

describe('the broken rooms, patched (decision 1: B1, B2)', () => {
  const copy = (files: GameFiles): GameFiles => new GameFiles(files.names().map((n) => [n, files.get(n)]));
  it('patches Destard’s and Hythloth’s rooms in every copy, GOG’s and Steam’s, and nothing else', () => {
    for (const files of [u4Files(), steamFiles()]) {
      const c = copy(files);
      expect(applyPatches(c, ROOM_FIXES).sort()).toEqual(['DESTARD.DNG', 'HYTHLOTH.DNG']);
      const destard = readDungeon(c.get('DESTARD.DNG'));
      for (const room of [12, 14]) {
        expect([...destard.rooms[room].partyX[1]]).toEqual([8, 8, 8, 9, 9, 9, 10, 10]);
        expect([...destard.rooms[room].partyY[3]]).toEqual([5, 6, 4, 5, 6, 4, 6, 4]);
      }
      const hythloth = readDungeon(c.get('HYTHLOTH.DNG'));
      expect([...hythloth.rooms[7].partyY[2]]).toEqual([8, 8, 8, 9, 9, 9, 10, 10]);
      expect(hythloth.rooms[9].triggers[0]).toEqual({ tile: 0x16, at: [9, 8], to1: [0, 5], to2: [0, 4] });
      expect([...hythloth.rooms[9].partyX[3]]).toEqual([1, 1, 2, 3, 3, 3, 4, 1]);
      // Nothing else of the file changed.
      const was = files.get('HYTHLOTH.DNG');
      const now = c.get('HYTHLOTH.DNG');
      const changed = [...now].filter((b, i) => b !== was[i]).length;
      expect(changed).toBeLessThanOrEqual(ROOM_FIXES.filter((p) => p.file === 'HYTHLOTH.DNG').length);
    }
    // The game's data has them; GOG's copy still counts no v1.01 patch.
    expect(readDungeon(data.files.get('DESTARD.DNG')).rooms[12].partyX[1][0]).toBe(8);
    expect(data.patched).toEqual([]);
    expect(ROOM_FIXES.every((p) => p.from === 0 && p.why.length > 10)).toBe(true);
  });
});

describe('cells', () => {
  it('reads the cell under the party as it now stands', () => {
    const { g } = onRoom(1, 0, 1, 0);
    expect(cell(g, 1, 0, 1)).toBe(0xd1);
  });
});

/**
 * Room 1 of Deceit's level 2 (five of 0xDC, evil) begun, its foes as `foes` leaves them (all killed by default), and
 * left by its west side.
 */
describe('Solo’s member walking out of a room beaten and looted takes the party with them (Ultima V’s; the owner’s, 2026-12-10)', () => {
  /** Room 1 of Deceit begun with three, its foes gone and its chests taken but `chests`, member 0 alone at its west side. */
  function room(chests = 0) {
    const it = onRoom(1, 0, 1, 0, 3);
    const b = beginRoom(it.g, () => {});
    b.foes.fill(null);
    b.field = b.field.map((t) => (t === 0x3c ? 0x16 : t));
    for (let k = 0; k < chests; k++) b.field[k] = 0x3c;
    b.party[0] = { x: 0, y: 5, prevX: 0, prevY: 5 };
    b.solo = 0;
    return { ...it, b };
  }

  it('leaves with every member still in the room, by the same side', () => {
    const { g, said, b } = room();
    g.s.members[2].status = 'S'; // asleep, carried out too
    expect(b.party[1]).not.toBeNull();
    stepMember(g, view(said), 0, 'W');
    expect(b.party.every((p) => p === null)).toBe(true);
    expect(ended(b)).toBe(true);
    endFight(g, view(said), 'fled');
    expect(said.at(-1)).toBe('Leave Room!');
  });

  it('takes the party along with a chest still in the room - its gold left there (playtest F13; the owner’s, 2026-12-18)', () => {
    const chest = room(1);
    stepMember(chest.g, view(chest.said), 0, 'W');
    expect(chest.b.party.every((p) => p === null)).toBe(true);
  });

  it('leaves alone while a foe stands', () => {
    const foe = room();
    foe.b.foes[0] = { tile: 0xc0, base: 0xc0, x: 9, y: 9, prevX: 9, prevY: 9, hp: 10, asleep: false };
    stepMember(foe.g, view(foe.said), 0, 'W');
    expect(foe.b.party[1]).not.toBeNull();
  });

  it('leaves alone where they were not Solo', () => {
    const { g, said, b } = room();
    b.solo = null;
    stepMember(g, view(said), 0, 'W');
    expect(b.party[1]).not.toBeNull();
  });
});

function leaveRoom1(it: ReturnType<typeof onRoom>, foes: (b: ReturnType<typeof beginRoom>) => void = (b) => b.foes.fill(null)) {
  const b = beginRoom(it.g, () => {});
  foes(b);
  b.party[0] = { x: 0, y: 5, prevX: 0, prevY: 5 };
  stepMember(it.g, view(it.said), 0, 'W');
  endFight(it.g, view(it.said), b.foes.every((f) => f === null) ? 'won' : 'fled');
  it.g.battle = null;
  [it.g.s.x, it.g.s.y, it.g.s.facing] = [0, 1, 0]; // back on the room's cell, come in going west again
  return b;
}

const foesIn = (b: ReturnType<typeof beginRoom>): number => b.foes.filter((f) => f !== null).length;

describe('rooms left cleared (decision 5: Story and Modern; Classic refills)', () => {
  for (const rules of ['modern', 'story'] as Rules[])
    it(`${rules}: a room left with its foes all dead stays empty, and is still a room to walk out of`, () => {
      const it = onRoom(1, 0, 1, 0);
      it.g.options.rules = rules;
      expect(foesIn(leaveRoom1(it, (b) => b.foes.fill(null)))).toBe(0);
      const again = beginRoom(it.g, () => {});
      expect(foesIn(again)).toBe(0);
      expect(again.foes).toHaveLength(16);
      again.party[0] = { x: 0, y: 5, prevX: 0, prevY: 5 };
      expect(stepMember(it.g, view(it.said), 0, 'W')).toBe('fled');
      it.said.length = 0;
      endFight(it.g, view(it.said), 'won');
      expect(it.said).toContain('Leave Room!');
    });
  it('keeps a room empty whose foes all fled or died - no farming a room of rats that flee (Modern) - and refills one left with foes in it', () => {
    // A room of rats (0x90, not evil), wounded till they fled: each paid compassion and justice (C_9C56).
    const rats = (b: ReturnType<typeof beginRoom>): void => {
      b.room!.began = [0x90, 0x90];
      b.foes.fill(null);
      b.room!.fled = true;
    };
    const modern = onRoom(1, 0, 1, 0);
    leaveRoom1(modern, rats);
    expect(foesIn(beginRoom(modern.g, () => {}))).toBe(0);
    const classic = onRoom(1, 0, 1, 0);
    classic.g.options.rules = 'classic';
    leaveRoom1(classic, rats);
    expect(foesIn(beginRoom(classic.g, () => {}))).toBe(5);
    const alive = onRoom(1, 0, 1, 0);
    leaveRoom1(alive, (b) => b.foes.fill(null, 9));
    expect(foesIn(beginRoom(alive.g, () => {}))).toBe(5);
  });
  it('lays a room left cleared without its chests: only gold, gone with the foes (the owner’s, 2026-12-10); Classic re-lays them', () => {
    for (const rules of ['modern', 'story', 'classic'] as Rules[]) {
      const it = onRoom(1, 0, 1, 0);
      it.g.options.rules = rules;
      const map = it.g.dungeon!.file.rooms[1].map;
      map[12] = 0x3c; // a chest on its floor
      expect(beginRoom(it.g, () => {}).field[12]).toBe(0x3c);
      it.g.battle = null;
      leaveRoom1(it);
      const again = beginRoom(it.g, () => {});
      expect([rules, again.field[12]]).toEqual([rules, rules === 'classic' ? 0x3c : 0x16]);
      expect(map[12]).toBe(0x3c); // the file's own room untouched
    }
  });
  it('Classic: refills every time', () => {
    const it = onRoom(1, 0, 1, 0);
    it.g.options.rules = 'classic';
    leaveRoom1(it);
    expect(foesIn(beginRoom(it.g, () => {}))).toBe(5);
  });
  it('refills once the party has left the dungeon (its levels read afresh)', () => {
    const it = onRoom(1, 0, 1, 0);
    leaveRoom1(it);
    loadDungeon(it.g);
    [it.g.s.x, it.g.s.y, it.g.s.z] = [0, 1, 1];
    expect(foesIn(beginRoom(it.g, () => {}))).toBe(5);
  });
  it('keeps the rooms left cleared in a save below', () => {
    const it = onRoom(1, 0, 1, 0);
    leaveRoom1(it);
    const d = parseU4(JSON.stringify(serializeU4(it.g)));
    expect(d.rooms).toEqual([1]);
    loadDungeon(it.g);
    restoreU4(it.g, d);
    [it.g.s.x, it.g.s.y, it.g.s.z, it.g.s.facing] = [0, 1, 1, 0];
    expect(foesIn(beginRoom(it.g, () => {}))).toBe(0);
  });
  it('keeps a room of chests alone, its chests all taken, emptied for the trip; one with a chest left is laid again (playtest F20)', () => {
    for (const rules of ['modern', 'story', 'classic'] as Rules[])
      for (const taken of [true, false]) {
        const it = onRoom(1, 0, 1, 0);
        it.g.options.rules = rules;
        const room = it.g.dungeon!.file.rooms[1];
        room.foeTile.fill(0); // no foes: chests alone
        room.map[12] = 0x3c;
        leaveRoom1(it, (b) => {
          expect(b.room!.began).toEqual([]);
          if (taken) b.field[12] = 0x16; // the chest opened (Get chest)
        });
        const again = beginRoom(it.g, () => {});
        const emptied = taken && rules !== 'classic';
        expect([rules, taken, again.field[12]]).toEqual([rules, taken, emptied ? 0x16 : 0x3c]);
        // No valor, no kinds: no foes were beaten.
        expect(it.said).not.toContain('Thy valor grows!');
      }
  });

  it('keeps the rooms left cleared through an altar room’s sides, into the same dungeon or another and back (playtest F21)', () => {
    // Hythloth's altar room cleared, left by its south side into Hythloth again, walked into again: still empty.
    const same = onRoom(7, 1, 1, 2);
    same.g.s.location = 0x17;
    loadDungeon(same.g);
    const b = beginRoom(same.g, () => {});
    expect(foesIn(b)).toBeGreaterThan(0);
    b.foes.fill(null);
    b.party[0] = { x: 5, y: 10, prevX: 5, prevY: 10 };
    stepMember(same.g, view(same.said), 0, 'S');
    endFight(same.g, view(same.said), 'won');
    same.g.battle = null;
    expect(same.g.s.location).toBe(0x17);
    [same.g.s.x, same.g.s.y, same.g.s.facing] = [1, 1, 1]; // back into it, going north
    expect(foesIn(beginRoom(same.g, () => {}))).toBe(0);
    // Deceit's, cleared and left east into Shame; Shame's, left north into Deceit; Deceit's still empty.
    const across = onRoom(7, 1, 1, 2);
    const d = beginRoom(across.g, () => {});
    d.foes.fill(null);
    d.party[0] = { x: 10, y: 5, prevX: 10, prevY: 5 };
    stepMember(across.g, view(across.said), 0, 'E');
    endFight(across.g, view(across.said), 'won');
    across.g.battle = null;
    expect(across.g.s.location).toBe(0x16);
    [across.g.s.x, across.g.s.y, across.g.s.facing] = [1, 1, 1];
    const shame = beginRoom(across.g, () => {});
    shame.party[0] = { x: 5, y: 0, prevX: 5, prevY: 0 };
    shame.foes.fill(null);
    stepMember(across.g, view(across.said), 0, 'N');
    endFight(across.g, view(across.said), 'won');
    across.g.battle = null;
    expect(across.g.s.location).toBe(0x11);
    [across.g.s.x, across.g.s.y, across.g.s.facing] = [1, 1, 3]; // back into Deceit's, going south
    expect(foesIn(beginRoom(across.g, () => {}))).toBe(0);
    // A save made there keeps every dungeon's of the trip.
    const saved = parseU4(JSON.stringify(serializeU4(across.g)));
    loadDungeon(across.g);
    restoreU4(across.g, saved);
    expect([...across.g.dungeon!.trip.get(0x16)!]).toEqual([15]);
  });

  it('marks a foe fleeing a room (C_9C56) as fled', async () => {
    const it = onRoom(1, 0, 1, 0);
    const b = beginRoom(it.g, () => {});
    b.foes.forEach((_, i) => i !== 8 && (b.foes[i] = null));
    const f = b.foes[8]!;
    [f.x, f.y, f.hp] = [0, 5, 1]; // at the west edge, fleeing (under 24), the party to the east
    b.party[0] = { x: 5, y: 5, prevX: 5, prevY: 5 };
    await foesTurn(it.g, view(it.said));
    expect(b.foes[8]).toBeNull();
    expect(b.room!.fled).toBe(true);
  });
});

describe('valor for a room (Classic has none)', () => {
  const valorAfter = (rules: Rules, foes?: (b: ReturnType<typeof beginRoom>) => void): number => {
    const it = onRoom(1, 0, 1, 0);
    it.g.options.rules = rules;
    it.g.s.karma[2] = 40;
    leaveRoom1(it, foes);
    return it.g.s.karma[2];
  };
  it('moves no Classic number for a room of evil foes left all dead, in any mode (a room’s valor is the new model’s)', () => {
    expect('roomCleared' in DEEDS).toBe(false);
    for (const rules of ['classic', 'story', 'modern'] as const) expect(valorAfter(rules), rules).toBe(40);
  });
});
