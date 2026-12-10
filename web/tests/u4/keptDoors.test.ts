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
import { enter, leave, PLACE_FILES } from '../../src/u4/game/town.ts';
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

  it('are what the journal’s Valor and Geoffrey hints point to, under Story and Modern', () => {
    const { g } = inJhelom('story');
    expect(runeHint(g, 2)).toMatch(/the housekeeper keeps its key, and a spell clears the fields\.$/);
    expect(companionHint(g, 2)).toMatch(/A locked door stands in the way: the housekeeper keeps its key\.$/);
    expect(runeHint(g, 0)).not.toMatch(/locked|housekeeper/);
  });
});
