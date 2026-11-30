import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { useStore } from '../../src/game/keyStore.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import type { U4Game } from '../../src/u4/game/game.ts';
import { readTitleExe } from '../../src/u4/data/titleExe.ts';
import { pay, repeat, syncKarma, wrong } from '../../src/u4/game/karma/engine.ts';
import { newKarmaRecord } from '../../src/u4/game/karma/record.ts';
import { readingFor, startsOf } from '../../src/u4/game/newGame.ts';
import { serializeU4 } from '../../src/u4/game/saves.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { HONOR } from '../../src/u4/game/virtue.ts';
import { karmaCheck, karmaReport } from '../../tools/u4/karma-report.ts';
import { data, memoryStore, party } from './magicHelpers.ts';

beforeAll(() => {
  useLexicon(u4Lexicon(data));
  memoryStore();
});
afterEach(() => useStore());

const nothing = (): void => {};

/** A fresh Story character of virtue `v`. */
function fresh(v = HONOR): U4Game {
  const { g } = party(1);
  const reading = readingFor(readTitleExe(data.files.get('TITLE.EXE')), v, () => 0);
  g.s.members[0].cls = v;
  g.s.karma = reading.karma.slice();
  g.karma = newKarmaRecord(startsOf(reading), reading.karma);
  g.options.rules = 'story';
  syncKarma(g);
  return g;
}

const save = (g: U4Game): string => JSON.stringify(serializeU4(g));

describe('the karma report (tools/u4/karma-report.ts)', () => {
  it('works a fresh Story save out for all eight virtues, flags nothing, and shows Honor at its start', () => {
    const g = fresh();
    const text = karmaReport(save(g), data);
    for (const n of data.exe.names.slice(151, 159)) expect(text).toContain(n);
    expect(text).toMatch(/Honor: Classic \d+, meter \d+/);
    expect(text).toMatch(/Action: A 35 \(start 35\)/);
    expect(text).toMatch(/Word: raw 0, offered \d+/);
    expect(text).toContain('Flags: none.');
  });

  it('lists every source of a virtue, done and open, with its amount', () => {
    const g = fresh();
    repeat(g, 'victory', nothing);
    pay(g, 'w:10.1', nothing);
    const text = karmaReport(save(g), data);
    expect(text).toMatch(/\[done\] w:10\.1 .*\d/);
    expect(text).toMatch(/\[open\] \S+ .*\d/);
    expect(text).toContain('victory 1');
  });

  it("lists a bonus pay among the sources of the virtue it pays: Humility's of the book", () => {
    const g = fresh();
    pay(g, 'd:thing:book', nothing);
    const text = karmaReport(save(g), data);
    const humility = text.slice(text.indexOf(`${data.exe.names[158]}: Classic`));
    expect(humility).toMatch(/\[done\] d:thing:book 2 \(deed, bonus\)/);
  });

  it('shows the debt’s entries', () => {
    const g = fresh();
    wrong(g, 'townChest', 'townChest', nothing);
    const text = karmaReport(save(g), data);
    expect(text).toMatch(/Debt: townChest /);
  });

  it('flags an unknown source id', () => {
    const g = fresh();
    g.karma.done.push('w:99.99');
    const text = karmaReport(save(g), data);
    expect(text).toMatch(/Flags:[\s\S]*unknown source id w:99\.99/);
  });

  it('flags earned outside 0..37 less the start for an action virtue', () => {
    const g = fresh();
    g.karma.starts[HONOR] = 20;
    g.karma.earned[HONOR] = 50;
    expect(karmaReport(save(g), data)).toMatch(/earned 50 outside 0\.\.17/);
  });

  it('flags what the saved record holds that restoring it drops: a negative earned, a negative debt entry, a bad mark', () => {
    const g = fresh();
    g.karma.earned[HONOR] = -5;
    g.karma.debt[HONOR] = { 'lie:13.12': -2, townChest: 3 };
    g.karma.counts.townChests = 1;
    (g.karma as { mark: number }).mark = 7;
    const { flags } = karmaCheck(save(g), data);
    expect(flags).toContainEqual(expect.stringMatching(/earned.*-5/));
    expect(flags).toContainEqual(expect.stringMatching(/debt.*lie:13\.12 -2/));
    expect(flags).toContainEqual(expect.stringMatching(/mark 7/));
    // What is sound is kept, and flags nothing of its own.
    expect(flags.filter((f) => /townChest/.test(f))).toEqual([]);
  });

  it('flags actions outside -33..37, worked out unclamped (a debt above s + E + 33)', () => {
    const g = fresh();
    g.karma.debt[HONOR] = { 'lie:13.12': 100 };
    expect(karmaReport(save(g), data)).toMatch(/actions -65 outside -33\.\.37/);
  });

  it('flags a meter over 99, worked out before the clamp, but not one under 1 (a deep debt reads 1)', () => {
    const g = fresh();
    g.karma.debt[HONOR] = { 'lie:13.12': 100 };
    expect(karmaCheck(save(g), data).flags.filter((f) => /meter/.test(f))).toEqual([]);
    g.karma.debt[HONOR] = {};
    g.karma.earned[HONOR] = 200;
    expect(karmaReport(save(g), data)).toMatch(/meter \d+ over 99/);
  });

  it('flags a townChest debt over 3 a chest, and nothing once it is within', () => {
    const g = fresh();
    g.karma.debt[HONOR] = { townChest: 7 };
    g.karma.counts.townChests = 2;
    expect(karmaReport(save(g), data)).toMatch(/townChest debt 7 over 3 x 2/);
    g.karma.debt[HONOR] = { townChest: 6 };
    expect(karmaReport(save(g), data)).toContain('Flags: none.');
  });

  it('hands back its flags for a caller to decide on', () => {
    const g = fresh();
    expect(karmaCheck(save(g), data).flags).toEqual([]);
    g.karma.done.push('w:99.99');
    expect(karmaCheck(save(g), data).flags).toEqual(['unknown source id w:99.99']);
  });

  it('rejects a file that is not a save', () => {
    expect(() => karmaReport('{}', data)).toThrow();
  });
});
