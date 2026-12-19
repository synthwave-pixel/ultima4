import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { useStore } from '../../src/game/keyStore.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import type { Rules } from '../../src/game/settings.ts';
import { readTown } from '../../src/u4/data/maps.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { pay, syncEighths } from '../../src/u4/game/karma/engine.ts';
import { meters } from '../../src/u4/game/karma/model.ts';
import { dropRetired, upgradeKarma } from '../../src/u4/game/karma/migrate.ts';
import { buildSources } from '../../src/u4/game/karma/sources.ts';
import { newKarmaRecord, startsForClass, validKarmaRecord, type KarmaRecord } from '../../src/u4/game/karma/record.ts';
import { parseU4, restoreU4, serializeU4 } from '../../src/u4/game/saves.ts';
import { ITEM } from '../../src/u4/game/search.ts';
import { PLACE_FILES } from '../../src/u4/game/town.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { FakePlatform } from '../helpers.ts';
import { u4Files } from './helpers.ts';
import { memoryStore } from './magicHelpers.ts';

const data = loadU4Data(u4Files());
const src = buildSources(data);
beforeAll(() => {
  useLexicon(u4Lexicon(data));
  memoryStore();
});
afterAll(() => useStore());

const VIRTUES = [0, 1, 2, 3, 4, 5, 6, 7];
const say = (): void => {};
/** The things found by their item bits (search.ts ITEM). */
const THINGS = ['skull', 'candle', 'book', 'bell', 'horn', 'wheel'] as const;
/** The towns of the virtues (5-12), the dungeons but the Abyss (0x11-0x17). */
const TOWNS = VIRTUES.map((v) => v + 5);
const DUNGEONS = [0x11, 0x12, 0x13, 0x14, 0x15, 0x16, 0x17];

/** Where townsman `who` of place `where` stands in its map (its slot), as talk.ts marks a keyword heard of him. */
function slotOf(where: number, who: number): number {
  const { npcs } = readTown(data.files.get(`${PLACE_FILES[where - 1]}.ULT`));
  return npcs.talk.findIndex((t) => t === who);
}

/**
 * A game as a save from before the record held it, the quest done: every rune, stone and thing, the seven other
 * companions joined, the Avatar raised to level 8, the towns and dungeons entered, two visions of each virtue, every
 * mantra and every lead's keyword heard; Classic's numbers 99. Saved, its record dropped, and restored under `rules`.
 */
function oldSave(cls: number, rules: Rules = 'story', change: (g: U4Game) => void = () => {}): U4Game {
  const g = new U4Game(data, new FakePlatform());
  const s = g.s;
  s.members[0].cls = cls;
  s.members[0].maxHp = s.members[0].hp = 800;
  s.size = 8;
  VIRTUES.filter((c) => c !== cls).forEach((c, i) => {
    s.members[i + 1].cls = c;
    s.members[i + 1].status = 'G';
  });
  s.runes = 0xff;
  s.stones = 0xff;
  for (const t of THINGS) s.items |= 1 << ITEM[t];
  s.karma.fill(99);
  g.journal.entered = [...TOWNS, ...DUNGEONS];
  g.journal.visions = VIRTUES.flatMap((v) => [v * 3, v * 3 + 1]);
  for (const m of data.exe.shrine.mantras) g.words.add(m.toLowerCase());
  for (const x of src.all) for (const l of x.leads ?? []) g.words.markHeard(l.where, slotOf(l.where, l.who), l.topic);
  change(g);
  const saved = JSON.parse(JSON.stringify(serializeU4(g))) as Record<string, unknown>;
  delete saved.karma;
  delete saved.settings; // from before the settings were kept too: the rules the player's
  const back = new U4Game(data, new FakePlatform());
  back.options.rules = rules;
  restoreU4(back, parseU4(JSON.stringify(saved)));
  return back;
}

/** The ids no play can do again in such a save: what is found once, the companions joined and their own questions. */
function notAgain(cls: number): Set<string> {
  const ids = [
    ...VIRTUES.flatMap((v) => [`d:rune:${v}`, `d:stone:${v}`, `d:find:rune${v}`, `d:find:stone${v}`]),
    ...THINGS.map((t) => `d:find:${t}`),
    ...['book', 'candle', 'bell'].map((t) => `d:thing:${t}`),
    ...VIRTUES.filter((c) => c !== cls).flatMap((c) => [`d:companion:${c}`, `w:${c + 5}.1`]),
  ];
  return new Set(ids);
}

describe('a save from before the record (saves.ts restoreU4, karma/migrate.ts)', () => {
  it('reaches 99 in all eight once everything it can still do is done, for every class', () => {
    for (const cls of VIRTUES) {
      const g = oldSave(cls);
      const never = notAgain(cls);
      // None of what can never be done again is left open (holding its pool's bar up for good).
      const open = [...never].filter((id) => src.byId.has(id) && !g.karma.done.includes(id) && !g.karma.forfeit.includes(id));
      expect(open, `class ${cls}`).toEqual([]);
      for (const x of src.all) if (!x.late && !never.has(x.id)) pay(g, x.id, say);
      expect(meters(g.karma, src, cls), `class ${cls}`).toEqual(Array<number>(8).fill(99));
    }
  });

  it('marks done what the save proves: found things, companions, places, visions, shrines, mantras, leads, raisings', () => {
    const cls = 0;
    const g = oldSave(cls);
    const done = new Set(g.karma.done);
    const want = [
      ...VIRTUES.flatMap((v) => [`d:rune:${v}`, `d:stone:${v}`, `d:find:rune${v}`, `d:find:stone${v}`]),
      ...THINGS.map((t) => `d:find:${t}`),
      ...['book', 'candle', 'bell'].map((t) => `d:thing:${t}`),
      ...VIRTUES.filter((c) => c !== cls).map((c) => `d:companion:${c}`),
      ...VIRTUES.flatMap((v) => [`d:town:${v}`, `d:vision1:${v}`, `d:vision2:${v}`, `d:shrine:${v}`, `a:shrine:${v}`]),
      ...VIRTUES.flatMap((v) => [`d:mantra:${v}`, `w:mantra:${v}`, `w:rune:${v}`]),
      ...['truth', 'love', 'courage'].map((p) => `w:syllable:${p}`),
      ...['book', 'candle', 'bell'].map((t) => `w:thing:${t}`),
      // Deceit to Hythloth: Honesty to Sacrifice, Humility's Hythloth (the Abyss not entered).
      ...[0, 1, 2, 3, 4, 5, 7].map((v) => `d:dungeon:${v}`),
      // The Mage begins at level 2 (PARTY.NEW's): raised to 3-8.
      ...[3, 4, 5, 6, 7, 8].map((n) => `a:lbRaise:${n}`),
    ];
    expect(want.filter((id) => !done.has(id))).toEqual([]);
    expect(want.filter((id) => !src.byId.has(id))).toEqual([]);
    // Nothing the save does not prove: the Avatar's own class never joins; the Abyss not entered; the skull not cast.
    for (const id of [`d:companion:${cls}`, 'd:dungeon:6', 'd:skull', 'a:fled', 'w:5.9', 'a:lbRaise:2'])
      expect(done.has(id), id).toBe(false);
    // Each id once.
    expect(new Set(g.karma.done).size).toBe(g.karma.done.length);
  });

  it('forfeits nothing for a joined companion: their own question carries no karma (2026-12-18)', () => {
    const g = oldSave(0);
    expect(g.karma.done.filter((id) => id.startsWith('d:companion:')).length).toBeGreaterThan(0);
    expect(g.karma.forfeit).toEqual([]);
  });

  it('marks the skull cast, an elevated virtue’s shrine, mantra and rune, and nothing for a save with none of it', () => {
    const g = oldSave(0, 'story', (x) => {
      x.s.items = 1 << ITEM.castSkull;
      x.s.runes = 0;
      x.journal.visions = [];
      x.s.karma[3] = 0; // Justice elevated
    });
    expect(g.karma.elevated[3]).toBe(true);
    for (const id of ['d:skull', 'd:find:skull', 'd:shrine:3', 'a:shrine:3', 'd:mantra:3', 'd:rune:3', 'd:find:rune3'])
      expect(g.karma.done, id).toContain(id);
    expect(g.karma.done).not.toContain('d:shrine:2');
    expect(g.karma.done).not.toContain('d:rune:2');
    // A new Avatar's save, from before the record: nothing proven, nothing marked.
    const bare = new U4Game(data, new FakePlatform());
    const saved = JSON.parse(JSON.stringify(serializeU4(bare))) as Record<string, unknown>;
    delete saved.karma;
    const back = new U4Game(data, new FakePlatform());
    back.options.rules = 'story';
    restoreU4(back, parseU4(JSON.stringify(saved)));
    expect([back.karma.done, back.karma.forfeit]).toEqual([[], []]);
  });

  it('drops what a save holds of the intent askers and a confession belied, now role play alone (2026-11-30)', () => {
    const g = new U4Game(data, new FakePlatform());
    g.options.rules = 'story';
    syncEighths(g);
    const saved = JSON.parse(JSON.stringify(serializeU4(g))) as { karma: KarmaRecord };
    saved.karma.done.push('w:1.14', 'w:13.1', 'x:belied:13', 'w:10.3');
    saved.karma.forfeit.push('w:2.14');
    saved.karma.debt[0] = { townChest: 3, 'belied:13': 5 };
    const back = new U4Game(data, new FakePlatform());
    back.options.rules = 'story';
    restoreU4(back, parseU4(JSON.stringify(saved)));
    expect(back.karma.done).toEqual(['w:10.3']);
    expect(back.karma.forfeit).toEqual([]);
    expect(back.karma.debt[0]).toEqual({ townChest: 3 });
  });

  it('leaves a save with a record as it was saved: nothing marked from its state', () => {
    const g = new U4Game(data, new FakePlatform());
    g.options.rules = 'story';
    syncEighths(g);
    g.s.runes = 0xff;
    g.journal.entered = [...TOWNS];
    const back = new U4Game(data, new FakePlatform());
    back.options.rules = 'story';
    restoreU4(back, parseU4(JSON.stringify(serializeU4(g))));
    expect(back.karma.done).toEqual([]);
  });

  it('marks the same under Classic: the record kept in every mode', () => {
    const g = oldSave(0, 'classic');
    expect(g.karma.done).toContain('d:rune:0');
    expect(g.s.karma).toEqual(Array<number>(8).fill(99));
  });
});

describe('a record from before the two tracks (karma/migrate.ts upgradeKarma)', () => {
  /** A version-1 record as the old engine saved it. */
  const oldRecord = (): Record<string, unknown> => ({
    starts: [35, 20, 20, 20, 20, 20, 20, 20],
    done: [],
    forfeit: [],
    open: [],
    earned: [0, 0, 0, 0, 0, 0, 0, 0],
    debt: [{}, {}, {}, {}, {}, {}, {}, {}],
    counts: {},
    vendors: [0, 1, 2, 3].map(() => ({ owed: 0, honest: false })),
    elevated: [false, false, false, false, false, false, false, false],
    mark: 0,
    classic: [50, 50, 50, 50, 50, 50, 50, 50],
    live: 'classic',
  });

  it("puts Classic's numbers back into PARTY.SAV from a record that held the new model live", () => {
    const g = new U4Game(data, new FakePlatform());
    g.s.karma.splice(0, 8, 70, 61, 55, 99, 0, 50, 50, 50); // the old meters, an Eighth as 0
    const raw = {
      ...oldRecord(),
      live: 'new',
      classic: [40, 30, 20, 99, 77, 50, 50, 50],
      elevated: [false, false, false, false, true, false, false, false],
    };
    const up = upgradeKarma(raw, g.s) as Record<string, unknown>;
    expect([...g.s.karma]).toEqual([40, 30, 20, 99, 0, 50, 50, 50]);
    expect(up.version).toBe(2);
    expect('live' in up).toBe(false);
    expect('classic' in up).toBe(false);
  });

  it('leaves PARTY.SAV alone for a record that held Classic live, and a version-2 record untouched', () => {
    const g = new U4Game(data, new FakePlatform());
    g.s.karma.splice(0, 8, 40, 30, 20, 99, 0, 50, 50, 50);
    const up = upgradeKarma(oldRecord(), g.s) as Record<string, unknown>;
    expect([...g.s.karma]).toEqual([40, 30, 20, 99, 0, 50, 50, 50]);
    expect(up.version).toBe(2);
    const v2 = { ...up };
    expect(upgradeKarma(v2, g.s)).toEqual(up);
  });
  it('brings a version-1 record to the new scale: starts halved from 20, debts doubled, the mark one use, no earned', () => {
    const g = new U4Game(data, new FakePlatform());
    const raw = {
      ...oldRecord(),
      starts: [35, 20, 25, 20, 20, 20, 20, 20],
      debt: [{ 'lie:13.12': 3 }, {}, {}, {}, {}, {}, {}, {}],
      mark: 1,
      earned: [0, 0, 12, 0, 0, 0, 0, 0],
    };
    const up = upgradeKarma(raw, g.s) as Record<string, unknown>;
    const rec = validKarmaRecord(up, () => newKarmaRecord(startsForClass(0)));
    expect(rec.starts).toEqual([7.5, 0, 2.5, 0, 0, 0, 0, 0]);
    expect(rec.debt[0]['lie:13.12']).toBe(6);
    expect(rec.mark).toBe(5);
    expect('earned' in up).toBe(false);
    expect('earned' in rec).toBe(false);
  });
});

describe('retired sources and wrongs dropped on load (karma/migrate.ts dropRetired)', () => {
  it("pays a save's dungeons already taken to level 8 their deepest action, never the Abyss's (2026-12-18)", () => {
    const rec = newKarmaRecord(startsForClass(0));
    rec.done.push('d:depth:2:8', 'd:depth:4:7', 'd:depth:7:8', 'a:deepest:5', 'd:depth:5:8');
    dropRetired(rec, src);
    expect(rec.done.filter((id) => id.startsWith('a:deepest:')).sort()).toEqual(['a:deepest:2', 'a:deepest:5']);
  });

  it("drops an old save's open boast:8.15 and lie:13.12 and maps a:hawkwind:3 to a:hawkwind (dropRetired)", () => {
    const rec = newKarmaRecord(startsForClass(0));
    const [HONESTY, HUMILITY] = [0, 7];
    rec.done.push('a:hawkwind:3', 'a:hawkwindFirst', 'w:7.1', 'w:10.3');
    rec.forfeit.push('w:8.15', 'w:13.12', 'w:12.1', 'w:12.5');
    rec.open.push('boast:8.15', 'lie:13.12', 'boast:12.1', 'boast:12.5', 'lie:8.3');
    rec.debt[HUMILITY] = { 'boast:8.15': 8, 'boast:12.1': 8, 'boast:12.5': 8 };
    rec.debt[HONESTY] = { 'lie:13.12': 6, 'lie:8.3': 6 };
    dropRetired(rec, src);
    expect(rec.done).toEqual(['w:10.3', 'a:hawkwind']);
    expect(rec.open).toEqual(['boast:12.5', 'lie:8.3']);
    expect(rec.debt[HUMILITY]).toEqual({ 'boast:12.5': 8 });
    expect(rec.debt[HONESTY]).toEqual({ 'lie:8.3': 6 });
    // The forfeit always/never and avatar words stay forfeit: their sources stand; a companion's goes.
    expect(rec.forfeit).toEqual(['w:8.15', 'w:13.12', 'w:12.5']);
  });

  it('adds a:hawkwind once, and only where an old Hawkwind source was done', () => {
    const rec = newKarmaRecord(startsForClass(0));
    dropRetired(rec, src);
    expect(rec.done).toEqual([]);
    rec.done.push('a:hawkwind', 'a:hawkwind:1');
    dropRetired(rec, src);
    expect(rec.done).toEqual(['a:hawkwind']);
  });
});
