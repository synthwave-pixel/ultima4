import { beforeAll, describe, expect, it } from 'vitest';
import { useLexicon } from '../../src/game/lexicon.ts';
import type { Rules } from '../../src/game/settings.ts';
import { readTalk } from '../../src/u4/data/talk.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { companionHint, runeHint } from '../../src/u4/game/journalHints.ts';
import { KEPT_DOORS } from '../../src/u4/game/keptDoors.ts';
import { walkable } from '../../src/u4/game/move.ts';
import { parseU4, restoreU4, serializeU4 } from '../../src/u4/game/saves.ts';
import { talkTo } from '../../src/u4/game/talk.ts';
import { descend, enter, klimb, leave, PLACE_FILES } from '../../src/u4/game/town.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { FakePlatform } from '../helpers.ts';
import { steps, u4Files } from './helpers.ts';

const data = loadU4Data(u4Files());
beforeAll(() => useLexicon(u4Lexicon(data)));

const JHELOM = 7;
const [LOCKED, DOOR, FIELD] = [0x3a, 0x3b, 0x45];
const MAX = 13; // the housekeeper's record
const GEOFFREY = 1; // the companion's
const RUNE: [number, number] = [30, 30];

/** A party of one in Jhelom under `rules`, its people still, never turned away. */
function inJhelom(rules: Rules): { g: U4Game; p: FakePlatform } {
  const p = new FakePlatform();
  const g = new U4Game(data, p);
  g.options.input = 'controller';
  g.options.rules = rules;
  g.s.size = 1;
  [g.s.x, g.s.y] = data.exe.places[JHELOM - 1];
  enter(g, () => {});
  for (let i = 0; i < 32; i++) g.monsters.movement[i] = 0;
  g.random = () => 0xfe;
  return { g, p };
}
const slotOf = (g: U4Game, record: number): number => g.monsters.talk.findIndex((t, i) => t === record && g.monsters.tile[i] !== 0);
const doors = (g: U4Game): number[] => KEPT_DOORS.map(([x, y]) => g.town!.map[y * 32 + x]);

/** Max asked about the strange room (his second keyword, offered once his housekeeping has named the rooms). */
async function askMax(g: U4Game, p: FakePlatform): Promise<string> {
  const i = slotOf(g, MAX);
  [g.s.x, g.s.y] = [g.monsters.x[i] - 1, g.monsters.y[i]];
  steps(g, p, ['Housekeeper', 'No', 'Take leave']);
  await talkTo(g, 'E');
  const before = p.log.length;
  steps(g, p, ['Room', 'Take leave']);
  await talkTo(g, 'E');
  return p.log.slice(before).replace(/\s+/g, ' ');
}

/** The squares reached from the way in, through doors (shut or held), and energy fields where `fields`. */
function reached(g: U4Game, fields: boolean): Set<number> {
  const map = g.town!.map;
  const n = g.monsters;
  const standing = new Set([...Array(32).keys()].filter((i) => n.tile[i] && n.movement[i] === 0).map((i) => n.y[i] * 32 + n.x[i]));
  const seen = new Set([15 * 32]);
  const todo = [15 * 32];
  while (todo.length) {
    const at = todo.pop()!;
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const [x, y] = [(at % 32) + dx, Math.floor(at / 32) + dy];
      const i = y * 32 + x;
      if (x < 0 || y < 0 || x > 31 || y > 31 || seen.has(i) || standing.has(i)) continue;
      const t = map[i];
      if (walkable(t) || t === DOOR || (fields && t === FIELD)) {
        seen.add(i);
        todo.push(i);
      }
    }
  }
  return seen;
}
const besideReached = (r: Set<number>, x: number, y: number): boolean =>
  [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ].some(([dx, dy]) => r.has((y + dy) * 32 + x + dx));

describe("Jhelom's locked doors, kept by its housekeeper (keptDoors.ts)", () => {
  it('are the two locked doors of the town, Lord Robert’s room and Geoffrey’s', () => {
    const { g } = inJhelom('story');
    const locked = [...g.town!.map.keys()].filter((i) => g.town!.map[i] === LOCKED).map((i) => [i % 32, Math.floor(i / 32)]);
    expect(locked).toEqual(KEPT_DOORS.map((d) => [...d]));
    const talk = readTalk(data.files.get(`${PLACE_FILES[JHELOM - 1]}.TLK`));
    expect(talk[MAX - 1]!.name).toBe('Max');
    expect(talk[MAX - 1]!.keyword2.trim()).toBe('ROOM');
  });

  it('stay locked until Max is asked about the room', () => {
    const { g } = inJhelom('story');
    expect(doors(g)).toEqual([LOCKED, LOCKED]);
    const r = reached(g, true);
    expect(r.has(RUNE[1] * 32 + RUNE[0])).toBe(false);
  });

  for (const rules of ['story', 'modern'] as Rules[])
    it(`open once Max is asked about the room, under ${rules}: the rune with fields cleared, Geoffrey with none`, async () => {
      const { g, p } = inJhelom(rules);
      const said = await askMax(g, p);
      expect(said).toMatch(/I have the keys to those locked doors\. For thee, I shall leave them unbarred\./);
      expect(doors(g)).toEqual([DOOR, DOOR]);
      expect(reached(g, true).has(RUNE[1] * 32 + RUNE[0])).toBe(true);
      expect(reached(g, false).has(RUNE[1] * 32 + RUNE[0])).toBe(false); // the fields still want Dispel
      const geoffrey = slotOf(g, GEOFFREY);
      expect(besideReached(reached(g, false), g.monsters.x[geoffrey], g.monsters.y[geoffrey])).toBe(true);
    });

  it('stay open on the next visit, and in a save taken up again', async () => {
    const { g, p } = inJhelom('story');
    await askMax(g, p);
    leave(g, () => {});
    [g.s.x, g.s.y] = data.exe.places[JHELOM - 1];
    enter(g, () => {});
    expect(doors(g)).toEqual([DOOR, DOOR]);
    leave(g, () => {});
    const h = new U4Game(data, new FakePlatform());
    restoreU4(h, parseU4(JSON.stringify(serializeU4(g))));
    h.options.rules = 'story';
    [h.s.x, h.s.y] = data.exe.places[JHELOM - 1];
    enter(h, () => {});
    expect(doors(h)).toEqual([DOOR, DOOR]);
  });

  it('count an older save’s Room heard of Max by his figure (before topics were kept by the record)', () => {
    const { g } = inJhelom('story');
    const slot = slotOf(g, MAX);
    leave(g, () => {});
    g.words.markHeard(JHELOM, slot, 'keyword2');
    [g.s.x, g.s.y] = data.exe.places[JHELOM - 1];
    enter(g, () => {});
    expect(doors(g)).toEqual([DOOR, DOOR]);
  });

  it('stay locked under Classic, Max saying only what 1985 has him say', async () => {
    const { g, p } = inJhelom('classic');
    const said = await askMax(g, p);
    expect(said).not.toMatch(/unbarred/);
    expect(doors(g)).toEqual([LOCKED, LOCKED]);
    leave(g, () => {});
    [g.s.x, g.s.y] = data.exe.places[JHELOM - 1];
    enter(g, () => {});
    expect(doors(g)).toEqual([LOCKED, LOCKED]);
  });

  it('are asked of nobody else: Max’s Housekeeper, or anyone’s Room elsewhere, opens nothing', async () => {
    const { g, p } = inJhelom('story');
    const i = slotOf(g, MAX);
    [g.s.x, g.s.y] = [g.monsters.x[i] - 1, g.monsters.y[i]];
    steps(g, p, ['Housekeeper', 'No', 'Take leave']);
    await talkTo(g, 'E');
    expect(doors(g)).toEqual([LOCKED, LOCKED]);
    // Bengrod's ROOM (record 4), in Jhelom too
    const b = slotOf(g, 4);
    [g.s.x, g.s.y] = [g.monsters.x[b] - 1, g.monsters.y[b]];
    steps(g, p, ['Room', 'Take leave']);
    await talkTo(g, 'E');
    expect(doors(g)).toEqual([LOCKED, LOCKED]);
  });

  it('teach no keyword in Max’s added line', async () => {
    const { g, p } = inJhelom('story');
    const stubs = new Set<string>();
    for (const f of PLACE_FILES)
      for (const r of readTalk(data.files.get(`${f}.TLK`))) if (r) for (const k of [r.keyword1, r.keyword2]) stubs.add(k);
    // Room heard first under Classic's words alone, then the line: what it teaches beyond Max's own answer is nothing.
    g.options.rules = 'classic';
    await askMax(g, p);
    const known = [...stubs].filter((k) => g.words.forStub(k, false));
    g.options.rules = 'story';
    await askMax(g, p);
    expect([...stubs].filter((k) => g.words.forStub(k, false))).toEqual(known);
  });

  it('are named by no journal hint: Valor’s gives only its fields, Geoffrey’s nothing', () => {
    const { g } = inJhelom('story');
    expect(runeHint(g, 2)).toMatch(/ Energy fields stand in the way: a spell clears them\.$/);
    expect(runeHint(g, 2)).not.toMatch(/locked|key|housekeeper/i);
    expect(companionHint(g, 2)).not.toMatch(/locked|key|housekeeper/i);
  });
});

describe('the Lycaeum library and the Abbey grove, opened by Lady Beth and Sir Simon (keptDoors.ts)', () => {
  const [LYCAEUM, EMPATH, PAWS] = [2, 3, 13];
  const BETH = 2; // Lady Beth Frasier's record
  const SIMON = 12; // Sir Simon's, in Paws
  const LIBRARY: [number, number] = [8, 12];
  const GROVE: [number, number] = [15, 6];
  const BOOK = 6 * 32 + 6;
  const ARMOUR = 4 * 32 + 22;

  /** A party of one entering `place` under `rules`, its people still: the map, and the squares reached from the way in. */
  function at(place: number, rules: Rules, g = new U4Game(data, new FakePlatform())): { g: U4Game; reached: () => Set<number> } {
    g.options.input = 'controller';
    g.options.rules = rules;
    g.s.size = 1;
    [g.s.x, g.s.y] = data.exe.places[place - 1];
    enter(g, () => {});
    for (let i = 0; i < 32; i++) g.monsters.movement[i] = 0;
    g.random = () => 0xfe;
    const start = g.s.y * 32 + g.s.x;
    const reached = (): Set<number> => {
      const map = g.town!.map;
      const seen = new Set([start]);
      const todo = [start];
      while (todo.length) {
        const i0 = todo.pop()!;
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          const [x, y] = [(i0 % 32) + dx, Math.floor(i0 / 32) + dy];
          const i = y * 32 + x;
          if (x < 0 || y < 0 || x > 31 || y > 31 || seen.has(i)) continue;
          if (walkable(map[i]) || map[i] === DOOR) {
            seen.add(i);
            todo.push(i);
          }
        }
      }
      return seen;
    };
    return { g, reached };
  }
  const door = (g: U4Game, [x, y]: [number, number]): number => g.town!.map[y * 32 + x];

  /** Lady Beth asked of her province, and her question answered `answer`; what was said. */
  async function askBeth(g: U4Game, p: FakePlatform, answer: 'Yes' | 'No'): Promise<string> {
    const i = slotOf(g, BETH);
    [g.s.x, g.s.y] = [g.monsters.x[i], g.monsters.y[i] + 1];
    const before = p.log.length;
    steps(g, p, ['Job', 'Rule', 'Province', answer, 'Take leave']);
    await talkTo(g, 'N');
    return p.log.slice(before).replace(/\s+/g, ' ');
  }

  /** Sir Simon, in Paws, asked of the mystics (the word heard of Zircon) and his question answered Yes. */
  async function askSimon(g: U4Game, p: FakePlatform): Promise<string> {
    g.words.learn(g, 'the mystic weapons');
    const i = slotOf(g, SIMON);
    [g.s.x, g.s.y] = [g.monsters.x[i] - 1, g.monsters.y[i]];
    const before = p.log.length;
    steps(g, p, ['Mystic', 'Yes', 'Take leave']);
    await talkTo(g, 'E');
    return p.log.slice(before).replace(/\s+/g, ' ');
  }

  it('are the two places’ only locked doors, the book and the mystic armour behind them', () => {
    for (const [place, d, thing] of [
      [LYCAEUM, LIBRARY, BOOK],
      [EMPATH, GROVE, ARMOUR],
    ] as const) {
      const { g, reached } = at(place, 'story');
      const locked = [...g.town!.map.keys()].filter((i) => g.town!.map[i] === LOCKED);
      expect(locked).toEqual([d[1] * 32 + d[0]]);
      expect(reached().has(thing)).toBe(false);
    }
  });

  for (const rules of ['story', 'modern'] as Rules[])
    it(`open the library once Lady Beth is told the party seeks truth, under ${rules}`, async () => {
      const p = new FakePlatform();
      const { g, reached } = at(LYCAEUM, rules, new U4Game(data, p));
      const said = await askBeth(g, p, 'Yes');
      expect(said).toMatch(/Then may thou find it! She says: The library is now open to you\./);
      expect(door(g, LIBRARY)).toBe(DOOR);
      expect(reached().has(BOOK)).toBe(true);
    });

  it('keep the library locked where the party seeks no truth, and under Classic', async () => {
    const p = new FakePlatform();
    const { g } = at(LYCAEUM, 'story', new U4Game(data, p));
    expect(await askBeth(g, p, 'No')).not.toMatch(/library/);
    expect(door(g, LIBRARY)).toBe(LOCKED);
    const q = new FakePlatform();
    const { g: c } = at(LYCAEUM, 'classic', new U4Game(data, q));
    expect(await askBeth(c, q, 'Yes')).not.toMatch(/library/);
    expect(door(c, LIBRARY)).toBe(LOCKED);
  });

  it('keep the library open on the next visit, and in a save taken up again', async () => {
    const p = new FakePlatform();
    const { g } = at(LYCAEUM, 'story', new U4Game(data, p));
    await askBeth(g, p, 'Yes');
    leave(g, () => {});
    at(LYCAEUM, 'story', g);
    expect(door(g, LIBRARY)).toBe(DOOR);
    leave(g, () => {});
    const h = new U4Game(data, new FakePlatform());
    restoreU4(h, parseU4(JSON.stringify(serializeU4(g))));
    at(LYCAEUM, 'story', h);
    expect(door(h, LIBRARY)).toBe(DOOR);
  });

  it('open the Abbey grove once Sir Simon, in Paws, has sent the party there; never under Classic', async () => {
    for (const rules of ['story', 'modern', 'classic'] as Rules[]) {
      const p = new FakePlatform();
      const { g } = at(PAWS, rules, new U4Game(data, p));
      expect(await askSimon(g, p)).toMatch(/The mystic armour lies in the center of the oak grove!/);
      leave(g, () => {});
      const { reached } = at(EMPATH, rules, g);
      expect([rules, door(g, GROVE)]).toEqual([rules, rules === 'classic' ? LOCKED : DOOR]);
      expect(reached().has(ARMOUR)).toBe(rules !== 'classic');
    }
  });
});

describe("Lord British's castle: Landri's door to Hythloth's ladder, and the prison's corridor (keptDoors.ts)", () => {
  const LANDRI = 16;
  const PRISONER = 7;
  const ZORIN = 8;
  const HYTHLOTH: [number, number] = [8, 2]; // the ground floor's
  const CORRIDOR: [number, number][] = [
    [6, 26],
    [6, 27],
    [24, 26],
    [24, 27],
  ]; // the upper floor's
  const CELLS: [number, number][] = [
    [8, 19],
    [8, 23],
  ];
  const doorsAt = (g: U4Game, ds: [number, number][]): number[] => ds.map(([x, y]) => g.town!.map[y * 32 + x]);

  /** A party of one in the castle under `rules`, its people still. */
  function inCastle(rules: Rules, p = new FakePlatform()): { g: U4Game; p: FakePlatform } {
    const g = new U4Game(data, p);
    g.options.input = 'controller';
    g.options.rules = rules;
    g.s.size = 1;
    [g.s.x, g.s.y] = data.exe.places[0];
    enter(g, () => {});
    for (let i = 0; i < 32; i++) g.monsters.movement[i] = 0;
    g.random = () => 0xfe;
    return { g, p };
  }
  /** Up the north-east tower's ladder to the upper floor, its people still. */
  function upstairs(g: U4Game): void {
    [g.s.x, g.s.y] = [27, 3];
    klimb(g, () => {});
    for (let i = 0; i < 32; i++) g.monsters.movement[i] = 0;
  }
  /** The squares of the floor in hand reached from (x0, y0), through doors shut but not locked; people standing block. */
  function walk(g: U4Game, x0: number, y0: number): Set<number> {
    const map = g.town!.map;
    const n = g.monsters;
    const standing = new Set([...Array(32).keys()].filter((i) => n.tile[i]).map((i) => n.y[i] * 32 + n.x[i]));
    const seen = new Set([y0 * 32 + x0]);
    const todo = [y0 * 32 + x0];
    while (todo.length) {
      const at = todo.pop()!;
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const [x, y] = [(at % 32) + dx, Math.floor(at / 32) + dy];
        const i = y * 32 + x;
        if (x < 0 || y < 0 || x > 31 || y > 31 || seen.has(i) || standing.has(i)) continue;
        if (walkable(map[i]) || map[i] === DOOR || map[i] === 0x1b || map[i] === 0x1c) {
          seen.add(i);
          todo.push(i);
        }
      }
    }
    return seen;
  }

  /** Landri asked of the peril ahead, and "Wilt thou go on?" answered `answer`; what was said. */
  async function askLandri(g: U4Game, p: FakePlatform, answer: 'Yes' | 'No'): Promise<string> {
    const i = slotOf(g, LANDRI);
    [g.s.x, g.s.y] = [g.monsters.x[i] + 1, g.monsters.y[i]];
    const before = p.log.length;
    steps(g, p, ['Job', 'Warn', 'Perilous', answer, 'Take leave']);
    await talkTo(g, 'W');
    return p.log.slice(before).replace(/\s+/g, ' ');
  }

  for (const rules of ['story', 'modern'] as Rules[])
    it(`open the door to Hythloth's ladder once Landri is told the party will go on, under ${rules}`, async () => {
      const { g, p } = inCastle(rules);
      expect(doorsAt(g, [HYTHLOTH])).toEqual([LOCKED]);
      const said = await askLandri(g, p, 'Yes');
      // His own Then thou art doomed! says enough: nothing added (the owner's, 2026-12-14).
      expect(said).toMatch(/Then thou art doomed! Your Interest/);
      expect(said).not.toMatch(/He says/);
      expect(doorsAt(g, [HYTHLOTH])).toEqual([DOOR]);
      const i = slotOf(g, LANDRI);
      expect(walk(g, g.monsters.x[i] + 1, g.monsters.y[i]).has(2 * 32 + 7)).toBe(true); // the ladder down
    });

  it('keep it locked on No, and under Classic', async () => {
    const { g, p } = inCastle('story');
    expect(await askLandri(g, p, 'No')).toMatch(/That is good\./);
    expect(doorsAt(g, [HYTHLOTH])).toEqual([LOCKED]);
    const c = inCastle('classic');
    expect(await askLandri(c.g, c.p, 'Yes')).toMatch(/Then thou art doomed!/);
    expect(doorsAt(c.g, [HYTHLOTH])).toEqual([LOCKED]);
  });

  it('keep it open up the stairs and down again, on the next visit, and in a save taken up again', async () => {
    const { g, p } = inCastle('story');
    await askLandri(g, p, 'Yes');
    upstairs(g);
    [g.s.x, g.s.y] = [27, 3];
    descend(g, () => {});
    expect(doorsAt(g, [HYTHLOTH])).toEqual([DOOR]);
    leave(g, () => {});
    const h = new U4Game(data, new FakePlatform());
    restoreU4(h, parseU4(JSON.stringify(serializeU4(g))));
    h.options.rules = 'story';
    [h.s.x, h.s.y] = data.exe.places[0];
    enter(h, () => {});
    expect(doorsAt(h, [HYTHLOTH])).toEqual([DOOR]);
  });

  it('leave the prison’s corridor open under Story and Modern, the cells locked; Classic all locked', () => {
    for (const rules of ['story', 'modern', 'classic'] as Rules[]) {
      const { g } = inCastle(rules);
      upstairs(g);
      const open = rules !== 'classic';
      expect([rules, doorsAt(g, CORRIDOR)]).toEqual([rules, Array<number>(4).fill(open ? DOOR : LOCKED)]);
      expect([rules, doorsAt(g, CELLS)]).toEqual([rules, [LOCKED, LOCKED]]);
      const r = walk(g, 27, 3);
      const z = slotOf(g, ZORIN);
      expect([rules, besideReached(r, g.monsters.x[z], g.monsters.y[z])]).toEqual([rules, open]);
    }
  });

  it('let the party reach the reaper in his cell off the corridor, and talk to him', async () => {
    const { g, p } = inCastle('story');
    upstairs(g);
    const reaper = slotOf(g, 6);
    expect([g.monsters.x[reaper], g.monsters.y[reaper]]).toEqual([14, 23]);
    expect(walk(g, 27, 3).has(24 * 32 + 14)).toBe(true); // the square below him
    [g.s.x, g.s.y] = [14, 24];
    const before = p.log.length;
    steps(g, p, ['Job', 'Take leave']);
    await talkTo(g, 'N');
    expect(p.log.slice(before).replace(/\s+/g, ' ')).toMatch(/I kill adventurers!/);
  });

  it('let the party talk to Zorin, and to the south cell’s prisoner from its back, the north cell’s four still behind their door', async () => {
    const { g, p } = inCastle('story');
    upstairs(g);
    const r = walk(g, 27, 3);
    const prisoners = [...Array(32).keys()].filter((i) => g.monsters.tile[i] && g.monsters.talk[i] === PRISONER);
    const spoken = prisoners.filter((i) => besideReached(r, g.monsters.x[i], g.monsters.y[i]));
    expect(spoken.map((i) => [g.monsters.x[i], g.monsters.y[i]])).toEqual([[4, 22]]);
    [g.s.x, g.s.y] = [4, 23];
    const before = p.log.length;
    steps(g, p, ['Job', 'Take leave']);
    await talkTo(g, 'N');
    expect(p.log.slice(before).replace(/\s+/g, ' ')).toMatch(/You meet a ragged soul\. .*I have none\./);
  });
});
