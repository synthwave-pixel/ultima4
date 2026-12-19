import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { useStore } from '../../src/game/keyStore.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import type { Rules } from '../../src/game/settings.ts';
import { Colour } from '../../src/ui/colours.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import {
  atone,
  atoneAll,
  atRisk,
  count,
  elevate,
  forfeitWord,
  movedSince,
  movesMark,
  pay,
  putRight,
  repeat,
  skullAloft,
  isEighth,
  ATONE_A_CYCLE,
  SKULL_MARK,
  meterOf,
  skullCast,
  syncEighths,
  wrong,
} from '../../src/u4/game/karma/engine.ts';
import { debtOf, meters } from '../../src/u4/game/karma/model.ts';
import { buildSources } from '../../src/u4/game/karma/sources.ts';
import { logMark, tintSince } from '../../src/u4/game/karma/tint.ts';
import { parseU4, restoreU4, serializeU4 } from '../../src/u4/game/saves.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { COMPASSION, deed, HONESTY, HONOR, JUSTICE, SACRIFICE, VALOR } from '../../src/u4/game/virtue.ts';
import { FakePlatform } from '../helpers.ts';
import { u4Files } from './helpers.ts';
import { memoryStore } from './magicHelpers.ts';
import { fillVirtue } from './karmaHelpers.ts';

const data = loadU4Data(u4Files());
const src = buildSources(data);
beforeAll(() => {
  useLexicon(u4Lexicon(data));
  memoryStore();
});
afterAll(() => useStore());

const LOST = 'Thou hast lost an Eighth!';

/** A game under `rules`, Classic's numbers all 50, the live system synced to the rules; what is said kept. */
function game(rules: Rules = 'story'): { g: U4Game; said: string[]; say: (t: string) => void } {
  const g = new U4Game(data, new FakePlatform());
  g.s.karma.fill(50);
  g.options.rules = rules;
  syncEighths(g);
  const said: string[] = [];
  return { g, said, say: (t) => void said.push(t) };
}

/** The new model's meters for the game's record. */
const metersOf = (g: U4Game): number[] => meters(g.karma, src, g.s.members[0].cls);

describe("two tracks (Task 1): PARTY.SAV's bytes Classic's alone, the record Story's and Modern's", () => {
  it('never writes the new model into the 1985 bytes', () => {
    const { g, say } = game('modern');
    const before = [...g.s.karma];
    wrong(g, 'lie', 'lie:13.12', say);
    pay(g, 'w:rune:0', say);
    expect([...g.s.karma]).toEqual(before);
  });

  it('keeps both tracks through Modern -> Classic -> Modern', () => {
    const { g, say } = game('modern');
    pay(g, 'w:rune:0', say);
    deed(g, 'find', say); // Classic's column: Honor up
    const modern = meterOf(g, HONESTY);
    const classic = [...g.s.karma];
    g.options.rules = 'classic';
    syncEighths(g);
    expect(meterOf(g, HONOR)).toBe(classic[HONOR]);
    g.options.rules = 'modern';
    syncEighths(g);
    expect(meterOf(g, HONESTY)).toBe(modern);
    expect([...g.s.karma]).toEqual(classic);
  });

  it('shares an Eighth: elevate sets both, a Classic loss clears the record', () => {
    const { g, say } = game('classic');
    elevate(g, SACRIFICE);
    expect(g.s.karma[SACRIFICE]).toBe(0);
    expect(isEighth(g, SACRIFICE)).toBe(true);
    deed(g, 'skullAloft', say);
    syncEighths(g);
    expect(g.karma.elevated[SACRIFICE]).toBe(false);
    expect(isEighth(g, SACRIFICE)).toBe(false);
  });

  it('reads an Eighth from PARTY.SAV’s 0 in every mode, the record mirroring it at a sync', () => {
    for (const rules of ['modern', 'story', 'classic'] as const) {
      const { g } = game(rules);
      g.s.karma[VALOR] = 0;
      expect(isEighth(g, VALOR), rules).toBe(true);
      syncEighths(g);
      expect(g.karma.elevated[VALOR], rules).toBe(true);
      g.s.karma[VALOR] = 60;
      syncEighths(g);
      expect([isEighth(g, VALOR), g.karma.elevated[VALOR]], rules).toEqual([false, false]);
    }
  });
});

describe('the karma engine (karma/engine.ts): both systems side by side', () => {
  it('atones a virtue in full at once: its debt gone, a lie no longer asked for, a vendor still owed his gold', () => {
    const { g, say } = game('modern');
    wrong(g, 'lie', 'lie:13.12', say);
    wrong(g, 'vendor', 'vendor:0', say);
    expect(g.karma.open).toEqual(['lie:13.12', 'vendor:0']);
    atoneAll(g, HONESTY);
    expect(debtOf(g.karma, HONESTY)).toBe(0);
    expect(g.karma.open).toEqual(['vendor:0']);
    expect(debtOf(g.karma, JUSTICE)).toBeGreaterThan(0); // the vendor's Justice and Honor are their own
  });

  it('starts a game with PARTY.SAV holding Classic in every mode; syncing the Eighths under Story changes nothing', () => {
    const g = new U4Game(data, new FakePlatform());
    expect(g.karma.version).toBe(2);
    const classic = g.s.karma.slice();
    g.options.rules = 'story';
    const before = JSON.stringify(g.karma);
    syncEighths(g);
    expect(g.s.karma).toEqual(classic);
    expect(JSON.stringify(g.karma)).toBe(before);
    expect(meterOf(g, VALOR)).toBe(metersOf(g)[VALOR]);
  });

  it('moves both systems: a victory in Story pays Classic its coin and raises the live Valor', () => {
    const { g, say } = game('story');
    const valor = g.s.karma[VALOR];
    g.random = () => 1; // the coin's 1
    const live = meterOf(g, VALOR);
    deed(g, 'victory', say);
    repeat(g, 'victory', say);
    expect(g.s.karma[VALOR]).toBe(valor + 1);
    const once = meterOf(g, VALOR);
    expect(once).toBeGreaterThan(live);
    expect(g.karma.counts.victory).toBe(1);
    // The coin's 0: Classic unmoved, the live Valor up again.
    g.random = () => 0;
    deed(g, 'victory', say);
    repeat(g, 'victory', say);
    expect(g.s.karma[VALOR]).toBe(valor + 1);
    expect(meterOf(g, VALOR)).toBeGreaterThan(once);
  });

  it('applies Classic’s column alone to g.s.karma while Classic is live, the record’s numbers untouched', () => {
    const { g, say } = game('classic');
    const before = metersOf(g);
    g.random = () => 1;
    deed(g, 'victory', say);
    repeat(g, 'victory', say);
    expect(g.s.karma[VALOR]).toBe(51);
    // The record still counts it (both systems run); the game reads Classic's.
    expect(g.karma.counts.victory).toBe(1);
    expect(metersOf(g)[VALOR]).toBeGreaterThan(before[VALOR]);
    wrong(g, 'townChest', 'townChest', say);
    expect(g.s.karma[HONESTY]).toBe(50);
    expect(debtOf(g.karma, HONESTY)).toBe(6);
  });

  it('shares the Eighths: one held under Story reads 0 under Classic, and a Classic penalty while Story is live leaves it', () => {
    const { g, said, say } = game('story');
    elevate(g, VALOR);
    expect([g.s.karma[VALOR], g.karma.elevated[VALOR]]).toEqual([0, true]);
    g.options.rules = 'classic';
    syncEighths(g);
    expect(g.s.karma[VALOR]).toBe(0);
    g.options.rules = 'story';
    syncEighths(g);
    expect([g.s.karma[VALOR], g.karma.elevated[VALOR]]).toEqual([0, true]);
    // Classic's "Battle is lost" (Valor -2), Classic not live: the inactive system leaves an Eighth alone.
    deed(g, 'battleLost', say);
    expect([g.s.karma[VALOR], g.karma.elevated[VALOR]]).toEqual([0, true]);
    expect(said).toEqual([]);
  });

  it('loses a Classic Eighth by Classic’s karma_dec while Classic is live, and the record knows it', () => {
    const { g, said, say } = game('classic');
    elevate(g, VALOR);
    deed(g, 'battleLost', say);
    expect([g.s.karma[VALOR], g.karma.elevated[VALOR]]).toEqual([97, false]);
    expect(said).toEqual([LOST]);
    // The new model's wrongs, Classic live, never take one.
    elevate(g, HONOR);
    wrong(g, 'townChest', 'townChest', say);
    expect([g.s.karma[HONOR], g.karma.elevated[HONOR]]).toEqual([0, true]);
  });

  it('loses an Eighth in Story when an act brings the computed meter down: the line said, Classic’s 0 made 99', () => {
    const { g, said, say } = game('story');
    elevate(g, VALOR);
    wrong(g, 'fleeUnhurt', 'fleeUnhurt', say);
    // The Eighth lost, then the wrong's cost and remedy (remedy.ts wrongLine).
    expect(said).toEqual([LOST, `${data.exe.names[151 + VALOR]} -4: Atone at the Shrine of ${data.exe.names[151 + VALOR]}`]);
    expect(g.karma.elevated[VALOR]).toBe(false);
    expect(g.s.karma[VALOR]).toBe(99);
  });

  it('keeps an Eighth through acts that do not lower that virtue, and through gains', () => {
    const { g, said, say } = game('story');
    // Elevated by Classic's rules at a meter far under 99 (switched to Story after): no act but a lowering one takes it.
    elevate(g, VALOR);
    repeat(g, 'victory', say); // a gain to Valor itself
    repeat(g, 'thiefCaught', say); // to Justice
    wrong(g, 'townChest', 'townChest', say); // Honesty, Justice, Honor
    pay(g, 'd:town:2', say);
    expect(g.karma.elevated[VALOR]).toBe(true);
    expect(g.s.karma[VALOR]).toBe(0);
    // No Eighth lost: the chest's costs alone are said.
    expect(said.filter((l) => !/ -6: /.test(l))).toEqual([]);
  });

  it('takes an Eighth by the skull’s mark, 5 more each use', () => {
    const { g, said, say } = game('story');
    elevate(g, VALOR);
    skullAloft(g, say);
    expect(g.karma.mark).toBe(5);
    expect(g.karma.elevated[VALOR]).toBe(false);
    // The Eighth lost, then the mark and how it is lifted (the final review's: the mark said, never silent).
    expect(said).toEqual([LOST, "The skull's mark -5 on every virtue: cast the skull into the Abyss"]);
    skullAloft(g, say);
    expect(g.karma.mark).toBe(10);
    expect(said.at(-1)).toBe("The skull's mark -10 on every virtue: cast the skull into the Abyss");
    skullCast(g, say);
    expect(g.karma.mark).toBe(0);
    expect(g.karma.done).toContain('d:skull');
  });

  it('says nothing of the skull’s mark in Classic, as 1985 said nothing', () => {
    const { g, said, say } = game('classic');
    skullAloft(g, say);
    expect(said.filter((l) => /skull/i.test(l))).toEqual([]);
  });

  it('names the elevated virtues an act would lose (atRisk), none under Classic', () => {
    const { g } = game('story');
    elevate(g, VALOR);
    elevate(g, HONOR);
    expect(atRisk(g, 'fleeUnhurt')).toEqual([VALOR]);
    expect(atRisk(g, 'townChest')).toEqual([HONOR]);
    expect(atRisk(g, 'boast')).toEqual([]);
    expect(atRisk(g, 'mark').sort()).toEqual([VALOR, HONOR]);
    // Nothing is changed by asking.
    expect(g.karma.elevated[VALOR]).toBe(true);
    expect(debtOf(g.karma, VALOR)).toBe(0);
    g.options.rules = 'classic';
    syncEighths(g);
    expect(atRisk(g, 'fleeUnhurt')).toEqual([]);
  });

  it('pays a once-only source once; an unknown or forfeit one not at all', () => {
    const { g, say } = game('story');
    const before = meterOf(g, HONOR);
    expect(pay(g, 'w:10.12', say)).toBe(true);
    expect(pay(g, 'w:10.12', say)).toBe(false);
    expect(meterOf(g, HONOR)).toBeGreaterThan(before);
    expect(pay(g, 'w:no.such', say)).toBe(false);
    forfeitWord(g, 'w:10.3');
    expect(pay(g, 'w:10.3', say)).toBe(false);
    expect(g.karma.forfeit).toEqual(['w:10.3']);
    // A word already paid is not forfeit after.
    forfeitWord(g, 'w:10.12');
    expect(g.karma.forfeit).toEqual(['w:10.3']);
  });

  it('pays no debt by a good deed or a repeatable: only putting right and atoning do', () => {
    const { g, say } = game('story');
    wrong(g, 'attackInnocent', 'attackInnocent', say); // Compassion 16, Justice 10, Honor 10
    expect(debtOf(g.karma, JUSTICE)).toBe(10);
    const justice = meterOf(g, JUSTICE);
    repeat(g, 'thiefCaught', say);
    repeat(g, 'outlawBeaten', say);
    expect([debtOf(g.karma, JUSTICE), g.karma.counts.thiefCaught]).toEqual([10, 1]);
    expect(meterOf(g, JUSTICE)).toBeGreaterThan(justice);
    wrong(g, 'lie', 'lie:13.12', say);
    pay(g, 'a:vendor:0', say);
    expect(debtOf(g.karma, HONESTY)).toBe(6);
  });

  it('counts a stat without moving karma', () => {
    const { g } = game('story');
    const before = g.s.karma.slice();
    count(g, 'townChests');
    count(g, 'innocentKills', 2);
    count(g, 'somethingNew');
    expect([g.karma.counts.townChests, g.karma.counts.innocentKills, g.karma.counts.somethingNew]).toEqual([1, 2, 1]);
    expect(g.s.karma).toEqual(before);
  });

  it('puts a wrong right: its entry gone in every virtue; the same key twice while open adds one entry', () => {
    const { g, say } = game('story');
    const honesty = meterOf(g, HONESTY);
    wrong(g, 'lie', 'lie:13.12', say);
    wrong(g, 'lie', 'lie:13.12', say);
    expect(debtOf(g.karma, HONESTY)).toBe(6);
    expect(g.karma.open).toEqual(['lie:13.12']);
    expect(meterOf(g, HONESTY)).toBeLessThan(honesty);
    putRight(g, 'lie:13.12', say);
    expect(debtOf(g.karma, HONESTY)).toBe(0);
    expect(g.karma.open).toEqual([]);
    expect(meterOf(g, HONESTY)).toBe(honesty);
    // A vendor owed: three virtues, one key.
    wrong(g, 'vendor', 'vendor:2', say);
    expect([HONESTY, JUSTICE, HONOR].map((v) => debtOf(g.karma, v))).toEqual([8, 4, 4]);
    putRight(g, 'vendor:2', say);
    expect([HONESTY, JUSTICE, HONOR].map((v) => debtOf(g.karma, v))).toEqual([0, 0, 0]);
  });

  it('adds an atoned wrong to its one entry each time; a once-only wrong (Jude) lands once', () => {
    const { g, say } = game('story');
    wrong(g, 'townChest', 'townChest', say);
    wrong(g, 'townChest', 'townChest', say);
    expect(g.karma.debt[HONESTY]).toEqual({ townChest: 12 });
    wrong(g, 'judeBroken', 'judeBroken', say);
    atone(g, HONOR, 10);
    wrong(g, 'judeBroken', 'judeBroken', say);
    expect(debtOf(g.karma, HONOR)).toBe(0);
  });

  it('never lets the debt take the meter under -99; atoning pays it from there', () => {
    const { g, say } = game('story');
    for (let i = 0; i < 100; i++) wrong(g, 'townChest', 'townChest', say);
    expect(meterOf(g, HONESTY)).toBe(-99);
    const owed = debtOf(g.karma, HONESTY);
    atone(g, HONESTY, 1);
    expect(debtOf(g.karma, HONESTY)).toBe(owed - 6);
    expect(meterOf(g, HONESTY)).toBe(-93);
  });

  it('atones 6 a cycle off the debt, oldest entry first; with no debt nothing changes', () => {
    const { g, say } = game('story');
    wrong(g, 'lie', 'lie:13.12', say); // 6
    wrong(g, 'vendor', 'vendor:0', say); // Honesty 8
    wrong(g, 'lie', 'lie:13.13', say); // 6
    expect(debtOf(g.karma, HONESTY)).toBe(20);
    atone(g, HONESTY, 3);
    expect(g.karma.debt[HONESTY]).toEqual({ 'lie:13.13': 2 });
    expect(g.karma.debt[JUSTICE]).toEqual({ 'vendor:0': 4 }); // another virtue's part of the entry stands
    const fresh = game('story').g;
    const before = JSON.stringify(fresh.karma);
    const meters = fresh.s.karma.slice();
    atone(fresh, HONESTY, 3);
    expect(JSON.stringify(fresh.karma)).toBe(before);
    expect(fresh.s.karma).toEqual(meters);
  });

  it('never loses an Eighth by atoning', () => {
    const { g, said, say } = game('classic');
    wrong(g, 'townChest', 'townChest', say);
    elevate(g, HONESTY);
    g.options.rules = 'story';
    syncEighths(g);
    atone(g, HONESTY, 3);
    expect([g.karma.elevated[HONESTY], g.s.karma[HONESTY], said]).toEqual([true, 0, []]);
  });

  it('keeps every Eighth through rules switched again and again (Review Focus 2)', () => {
    const { g, said, say } = game('story');
    elevate(g, VALOR);
    g.options.rules = 'classic';
    syncEighths(g);
    // One elevated under Classic: its meter far under 99.
    elevate(g, COMPASSION);
    const classicOthers = g.s.karma.slice();
    for (const rules of ['modern', 'classic', 'story', 'classic', 'story'] as const) {
      g.options.rules = rules;
      syncEighths(g);
      expect([g.s.karma[VALOR], g.s.karma[COMPASSION]], rules).toEqual([0, 0]);
      expect([g.karma.elevated[VALOR], g.karma.elevated[COMPASSION]], rules).toEqual([true, true]);
      // A gain to another virtue changes nothing for them.
      repeat(g, 'thiefCaught', say);
    }
    expect(said).toEqual([]);
    // Classic's own numbers came back as they were, each switch (the gains were the new model's).
    g.options.rules = 'classic';
    syncEighths(g);
    expect(g.s.karma).toEqual(classicOthers);
  });

  it('keeps an Eighth held in a save from before the record, PARTY.SAV’s 0, through the first sync', () => {
    const { g } = game('classic');
    g.s.karma[SACRIFICE] = 0;
    const saved = JSON.parse(JSON.stringify(serializeU4(g))) as Record<string, unknown>;
    delete saved.karma;
    delete saved.settings; // from before the settings were kept too: the rules the player's
    const back = new U4Game(data, new FakePlatform());
    back.options.rules = 'story';
    restoreU4(back, parseU4(JSON.stringify(saved)));
    expect([back.karma.elevated[SACRIFICE], back.s.karma[SACRIFICE]]).toEqual([true, 0]);
    expect(back.s.karma[HONESTY]).toBe(50);
  });

  it("restores a save made under Story from before the settings were kept into Classic: PARTY.SAV Classic's already", () => {
    const { g, say } = game('story');
    deed(g, 'townChest', say);
    elevate(g, VALOR);
    const saved = parseU4(JSON.stringify(serializeU4(g)));
    delete (saved as { settings?: unknown }).settings;
    const back = new U4Game(data, new FakePlatform());
    back.options.rules = 'classic';
    restoreU4(back, saved);
    expect(back.s.karma).toEqual([49, 50, 0, 49, 50, 49, 50, 50]);
    expect(back.karma.elevated[VALOR]).toBe(true);
  });

  it('takes a save made under Story back to Story where the setting stands at Classic: both tracks as saved', () => {
    const { g, say } = game('story');
    deed(g, 'townChest', say);
    elevate(g, VALOR);
    const classic = [...g.s.karma];
    const meters = metersOf(g);
    const back = new U4Game(data, new FakePlatform());
    back.options.rules = 'classic';
    restoreU4(back, parseU4(JSON.stringify(serializeU4(g))));
    expect(back.options.rules).toBe('story');
    expect(back.s.karma).toEqual(classic);
    expect(metersOf(back)).toEqual(meters);
  });
});

describe('the karma’s moves (engine.ts movesMark, movedSince): which way an act moved the live meters', () => {
  it('counts a rise, a fall, and nothing for an act that moves no meter', () => {
    const { g, say } = game('story');
    let m = movesMark(g);
    repeat(g, 'victory', say);
    expect(movedSince(g, m)).toBe(1);
    // Valor full, no debt: a victory counts, but no meter moves.
    fillVirtue(g, VALOR);
    m = movesMark(g);
    repeat(g, 'victory', say);
    expect(movedSince(g, m)).toBe(0);
    // A wrong that lowers.
    m = movesMark(g);
    wrong(g, 'fleeUnhurt', 'fleeUnhurt', say);
    expect(movedSince(g, m)).toBe(-1);
    // A wrong at the -99 floor lands no debt: nothing moves.
    for (let i = 0; i < 100; i++) wrong(g, 'townChest', 'townChest', say);
    m = movesMark(g);
    wrong(g, 'townChest', 'townChest', say);
    expect(movedSince(g, m)).toBe(0);
  });

  it('weighs a fall over a rise, and returns a copy', () => {
    const { g, say } = game('story');
    const m = movesMark(g);
    repeat(g, 'victory', say);
    wrong(g, 'lie', 'lie:13.12', say);
    expect(movedSince(g, m)).toBe(-1);
    expect(movesMark(g)).not.toBe(g.karmaMoves);
  });

  it('counts nothing while Classic is live, and is never saved', () => {
    const { g, say } = game('classic');
    const m = movesMark(g);
    repeat(g, 'victory', say);
    wrong(g, 'lie', 'lie:13.12', say);
    expect(movedSince(g, m)).toBe(0);
    expect(JSON.stringify(serializeU4(g))).not.toContain('karmaMoves');
  });
});

describe('the karma tint (karma/tint.ts)', () => {
  const cells = (g: U4Game): { fg: number; font: number }[][] => (g.text as unknown as { cells: { fg: number; font: number }[][] }).cells;
  const inks = (g: U4Game): Set<number> => new Set(cells(g).flatMap((row) => row.filter((c) => c.font >= 0).map((c) => c.fg)));
  const written = (rules: Rules, direction: number): Set<number> => {
    const g = new U4Game(data, new FakePlatform());
    g.options.rules = rules;
    g.text.select(2);
    g.print('Before\n');
    const since = logMark(g);
    g.print('The words\n');
    tintSince(g, since, direction);
    return inks(g);
  };

  it('tints the log’s words since the mark blue for a rise, red for a fall, in Story and Modern', () => {
    expect(written('story', 1)).toEqual(new Set([Colour.brightWhite, Colour.virtueUp]));
    expect(written('modern', -1)).toEqual(new Set([Colour.brightWhite, Colour.virtueDown]));
  });

  it('leaves them in Classic, and for no move', () => {
    expect(written('classic', 1)).toEqual(new Set([Colour.brightWhite]));
    expect(written('story', 0)).toEqual(new Set([Colour.brightWhite]));
  });
});

describe('the new scale (Task 2)', () => {
  it('lands a wrong only down to -99, and a good deed never pays the debt (Review focus 3)', () => {
    const { g } = game('modern');
    for (let i = 0; i < 20; i++) wrong(g, 'attackInnocent', 'attackInnocent', () => {});
    expect(meterOf(g, COMPASSION)).toBe(-99);
    const owed = debtOf(g.karma, COMPASSION);
    pay(g, 'a:curedOther', () => {}); // good up
    expect(debtOf(g.karma, COMPASSION)).toBe(owed);
    expect(meterOf(g, COMPASSION)).toBeGreaterThan(-99);
    // Down at -99 again, no more lands.
    wrong(g, 'attackInnocent', 'attackInnocent', () => {});
    expect(meterOf(g, COMPASSION)).toBe(-99);
  });

  it('atones 6 a cycle, oldest first', () => {
    expect(ATONE_A_CYCLE).toBe(6);
    const { g, say } = game('story');
    wrong(g, 'lie', 'lie:13.12', say); // 6
    wrong(g, 'vendor', 'vendor:0', say); // Honesty 8
    expect(atone(g, HONESTY, 1)).toBe(6);
    expect(g.karma.debt[HONESTY]).toEqual({ 'vendor:0': 8 });
    expect(atone(g, HONESTY, 1)).toBe(6);
    expect(g.karma.debt[HONESTY]).toEqual({ 'vendor:0': 2 });
  });

  it('adds 5 to the mark per skull use, to 99; the cast clears it', () => {
    expect(SKULL_MARK).toBe(5);
    const { g } = game('modern');
    const before = meterOf(g, HONOR);
    skullAloft(g, () => {});
    expect([g.karma.mark, meterOf(g, HONOR)]).toEqual([5, before - 5]);
    for (let i = 0; i < 25; i++) skullAloft(g, () => {});
    expect(g.karma.mark).toBe(99);
    skullCast(g, () => {});
    expect(g.karma.mark).toBe(0);
    skullAloft(g, () => {}); // cast: no mark again
    expect(g.karma.mark).toBe(0);
  });

  it('doubles the wrongs: a lie costs Honesty 6', () => {
    const { g, say } = game('modern');
    const before = meterOf(g, HONESTY);
    wrong(g, 'lie', 'lie:13.12', say);
    expect(debtOf(g.karma, HONESTY)).toBe(6);
    expect(meterOf(g, HONESTY)).toBe(before - 6);
  });
});
