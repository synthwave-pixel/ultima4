import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { useStore } from '../../src/game/keyStore.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { addOnce, COUNTERS, newKarmaRecord, validKarmaRecord, type KarmaRecord } from '../../src/u4/game/karma/record.ts';
import { readingFor, startsOf } from '../../src/u4/game/newGame.ts';
import { parseU4, restoreU4, serializeU4 } from '../../src/u4/game/saves.ts';
import { forgetCharacter } from '../../src/u4/game/title.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { readTitleExe } from '../../src/u4/data/titleExe.ts';
import { FakePlatform } from '../helpers.ts';
import { u4Files } from './helpers.ts';
import { memoryStore } from './magicHelpers.ts';

const data = loadU4Data(u4Files());
beforeAll(() => {
  useLexicon(u4Lexicon(data));
  memoryStore();
});
afterAll(() => useStore());

const STARTS = [20, 25, 30, 35, 20, 20, 25, 20];
const CLASSIC = [50, 55, 60, 65, 50, 50, 55, 50];

describe('the karma record (karma/record.ts)', () => {
  it('starts empty: no ids, counters at 0, four vendors owed nothing, no mark, Classic live (g.s.karma holds its numbers)', () => {
    const r = newKarmaRecord(STARTS, CLASSIC);
    expect(r.starts).toEqual(STARTS);
    expect(r.classic).toEqual(CLASSIC);
    expect(r.starts).not.toBe(STARTS); // copied
    expect([r.done, r.forfeit, r.open]).toEqual([[], [], []]);
    expect(r.earned).toEqual(Array(8).fill(0));
    expect(r.debt).toEqual(Array.from({ length: 8 }, () => ({})));
    expect(Object.keys(r.counts).length).toBeGreaterThan(0);
    expect(Object.values(r.counts).every((n) => n === 0)).toBe(true);
    for (const k of COUNTERS) expect(r.counts[k]).toBe(0);
    expect(r.vendors).toEqual(Array.from({ length: 4 }, () => ({ owed: 0, honest: false })));
    expect(r.elevated).toEqual(Array(8).fill(false));
    expect(r.mark).toBe(0);
    expect(r.live).toBe('classic');
  });

  it('keeps what is sound of a saved record, and drops junk', () => {
    const fallback = (): KarmaRecord => newKarmaRecord(STARTS, CLASSIC);
    expect(validKarmaRecord(undefined, fallback)).toEqual(fallback());
    expect(validKarmaRecord('junk', fallback)).toEqual(fallback());
    const sound = newKarmaRecord([35, 20, 20, 20, 20, 20, 20, 20], [65, 50, 50, 50, 50, 50, 50, 50]);
    sound.done.push('w:10.1', 'd:rune:5');
    sound.forfeit.push('w:12.1');
    sound.open.push('12.1');
    sound.earned[2] = 4;
    sound.debt[7] = { 'boast:12.1': 4 };
    sound.counts.victory = 12;
    sound.vendors[1] = { owed: 10, honest: true };
    sound.elevated[5] = true;
    sound.mark = 1;
    sound.classic[5] = 0;
    sound.live = 'classic';
    const back = validKarmaRecord(JSON.parse(JSON.stringify(sound)), fallback);
    expect(back).toEqual(sound);
    // Junk: unknown fields gone; a field of the wrong shape the fallback's; sound entries kept beside junk ones.
    const junk = {
      ...(JSON.parse(JSON.stringify(sound)) as KarmaRecord),
      extra: 'gone',
      starts: [1, 2, 3],
      done: ['w:10.1', 7, null, 'w:10.1'],
      debt: [{ 'lie:13.12': 3, bad: 'x', neg: -1 }, 5, {}, {}, {}, {}, {}, {}],
      counts: { victory: 3, nope: 'x', negative: -2, half: 1.5 },
      vendors: [{ owed: -1, honest: true }, 'x', { owed: 4, honest: 'yes' }, { owed: 6, honest: false }],
      elevated: [true, 'x', false, false, false, false, false, false],
      mark: 7,
      live: 'both',
    };
    const kept = validKarmaRecord(junk, fallback);
    expect('extra' in kept).toBe(false);
    expect(kept.starts).toEqual(STARTS);
    expect(kept.done).toEqual(['w:10.1']);
    expect(kept.debt[0]).toEqual({ 'lie:13.12': 3 });
    expect(kept.debt[1]).toEqual({});
    expect(kept.counts.victory).toBe(3);
    expect(kept.counts.thiefCaught).toBe(0);
    expect(['nope', 'negative', 'half'].some((k) => k in kept.counts)).toBe(false);
    expect(kept.vendors).toEqual([
      { owed: 0, honest: false },
      { owed: 0, honest: false },
      { owed: 0, honest: false },
      { owed: 6, honest: false },
    ]);
    expect(kept.elevated).toEqual(Array(8).fill(false));
    expect(kept.mark).toBe(0);
    expect(kept.live).toBe('classic');
  });

  it('is saved beside PARTY.SAV and taken up again', () => {
    const g = new U4Game(data, new FakePlatform());
    g.karma = newKarmaRecord(STARTS, CLASSIC);
    g.karma.done.push('w:10.1');
    g.karma.debt[0] = { 'vendor:2': 4 };
    g.karma.vendors[2].owed = 10;
    g.karma.counts.victory = 3;
    const back = new U4Game(data, new FakePlatform());
    back.options.rules = 'classic'; // the live system already the rules': taken up as saved (karmaEngine.test.ts swaps)
    restoreU4(back, parseU4(JSON.stringify(serializeU4(g))));
    expect(back.karma).toEqual(g.karma);
  });

  it("starts a save from before the record anew: 35 for the Avatar's class's virtue, 20 the rest, Classic's the save's karma", () => {
    const g = new U4Game(data, new FakePlatform());
    g.s.members[0].cls = 5; // a paladin
    g.s.karma = [60, 55, 50, 50, 50, 0, 70, 45];
    const old = serializeU4(g) as unknown as Record<string, unknown>;
    delete old.karma;
    const back = new U4Game(data, new FakePlatform());
    restoreU4(back, parseU4(JSON.stringify(old)));
    expect(back.karma.starts).toEqual([20, 20, 20, 20, 20, 35, 20, 20]);
    expect(back.karma.classic).toEqual([60, 55, 50, 50, 50, 0, 70, 45]);
    // Begun empty, then filled in from what the save proves (karma/migrate.ts): Honor's Eighth its rune, shrine, cycle and
    // mantra; nothing else.
    expect([...back.karma.done].sort()).toEqual(['a:shrine:5', 'd:find:rune5', 'd:mantra:5', 'd:rune:5', 'd:shrine:5']);
    // Synced to the rules (Modern's): the new model live, PARTY.SAV's Eighth kept as the record's.
    expect(back.karma.live).toBe('new');
    expect(back.karma.elevated).toEqual([false, false, false, false, false, true, false, false]);
  });

  it("gives a new character's starts from the gypsy's picks, and Classic's her karma", () => {
    const t = readTitleExe(data.files.get('TITLE.EXE'));
    const reading = readingFor(t, 5, () => 0);
    const picks = reading.karma.map((k) => (k - 50) / 5);
    expect(picks.reduce((a, b) => a + b, 0)).toBe(7);
    expect(picks[5]).toBe(3);
    expect(startsOf(reading)).toEqual(picks.map((p) => 20 + 5 * p));
  });

  it("is a new character's own: forgetting the last character leaves the new one's record", () => {
    const g = new U4Game(data, new FakePlatform());
    g.karma = newKarmaRecord(STARTS, CLASSIC);
    forgetCharacter(g);
    expect(g.karma.starts).toEqual(STARTS);
  });

  it('stays the same size however long the play: values change, never the length', () => {
    const r = newKarmaRecord(STARTS, CLASSIC);
    const once = ['w:10.1', 'a:alms:6.16', 'd:town:5', 'a:spell:3'];
    for (const id of once) addOnce(r.done, id);
    addOnce(r.forfeit, 'w:12.1');
    addOnce(r.open, '12.1');
    const before = JSON.stringify(r).length;
    const five = COUNTERS.slice(0, 5);
    expect(five).toHaveLength(5);
    for (let i = 0; i < 10000; i++) {
      for (const k of five) r.counts[k]++;
      for (const id of once) expect(addOnce(r.done, id)).toBe(false);
      addOnce(r.forfeit, 'w:12.1');
      addOnce(r.open, '12.1');
    }
    expect(r.done).toHaveLength(once.length);
    const after = JSON.stringify(r).length;
    expect(after - before).toBeLessThanOrEqual(five.length * ('10000'.length - '0'.length));
  });
});
