import { describe, expect, it } from 'vitest';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { debtOf, meters, readVirtue } from '../../src/u4/game/karma/model.ts';
import { newKarmaRecord, type KarmaRecord } from '../../src/u4/game/karma/record.ts';
import { buildSources, QUEST_VIRTUES, type Source, type Sources } from '../../src/u4/game/karma/sources.ts';
import { u4Files } from './helpers.ts';

const real = buildSources(loadU4Data(u4Files()));
const [HONESTY, VALOR, HONOR, HUMILITY] = [0, 2, 5, 7];
const PALADIN = 5;

const record = (starts: readonly number[] = Array<number>(8).fill(20)): KarmaRecord => newKarmaRecord(starts, Array<number>(8).fill(50));

/**
 * A table with known offers: for every virtue, three word, three deed and three action sources of a point each, its
 * companion's deed (a point), a late deed and a bonus deed (a point each, in no offer).
 */
function synthetic(): Sources {
  const all: Source[] = [];
  for (let v = 0; v < 8; v++) {
    for (const [pool, p] of [
      ['word', 'w'],
      ['deed', 'd'],
      ['action', 'a'],
    ] as const)
      for (let i = 0; i < 3; i++) all.push({ id: `${p}:${v}:${i}`, pool, pays: [[v, 1]], label: `${pool} ${v} ${i}` });
    all.push({ id: `d:companion:${v}`, pool: 'deed', pays: [[v, 1]], label: `companion ${v}` });
    all.push({ id: `d:late:${v}`, pool: 'deed', pays: [[v, 1]], label: `late ${v}`, late: true });
    all.push({ id: `d:bonus:${v}`, pool: 'deed', pays: [[v, 1]], label: `bonus ${v}`, bonus: true });
  }
  return { all, byId: new Map(all.map((s) => [s.id, s])) };
}
const syn = synthetic();
/** Avatar class for the synthetic tests: a virtue none of them reads, so every companion is in the offers. */
const NONE = 6;

describe('the karma model (karma/model.ts)', () => {
  it("reads a new record's meters by the gypsy's picks: 45, 50, 55, 60", () => {
    const rec = record([20, 25, 30, 35, 20, 20, 20, 20]);
    expect(meters(rec, real, PALADIN).slice(0, 4)).toEqual([45, 50, 55, 60]);
    expect(meters(rec, syn, NONE).slice(0, 4)).toEqual([45, 50, 55, 60]);
  });

  it('reads 99 with every pool full, real table and synthetic', () => {
    for (const [src, cls] of [
      [real, PALADIN],
      [syn, NONE],
    ] as const) {
      const rec = record([35, 30, 25, 20, 20, 20, 20, 20]);
      rec.done = src.all.filter((s) => !s.late).map((s) => s.id);
      for (let v = 0; v < 8; v++) if (!QUEST_VIRTUES.has(v)) rec.earned[v] = 37 - rec.starts[v];
      expect(meters(rec, src, cls)).toEqual(Array<number>(8).fill(99));
    }
  });

  it('counts weighted points in the offer, leaving out late and bonus sources, which add to raw only', () => {
    const rec = record();
    const r0 = readVirtue(rec, syn, VALOR, NONE);
    expect(r0.deed).toMatchObject({ raw: 0, offered: 4, open: 4 });
    expect(r0.deed.bar).toBeCloseTo(8 / 3);
    rec.done = ['d:late:2', 'd:bonus:2'];
    const r1 = readVirtue(rec, syn, VALOR, NONE);
    expect(r1.deed).toMatchObject({ raw: 2, offered: 4, open: 4 });
    expect(r1.deed.fill).toBeCloseTo(0.75);
    // The real table's spells weigh a third: a spell first cast fills a third of what a moongate does.
    const fillBy = (id: string): number => readVirtue({ ...record(), done: [id] }, real, 6, PALADIN).action.fill!;
    expect(fillBy('a:spell:0')).toBeGreaterThan(0);
    expect(fillBy('a:spell:0') / fillBy('a:gate:0')).toBeCloseTo(1 / 3);
  });

  it("counts a source's bonus pays in the raw of the virtue they pay, never in its offer", () => {
    const rec = record();
    const before = readVirtue(rec, real, HUMILITY, PALADIN).deed;
    rec.done = ['d:thing:book'];
    const after = readVirtue(rec, real, HUMILITY, PALADIN).deed;
    expect(after.raw).toBe(before.raw + 2);
    expect(after.offered).toBe(before.offered);
    expect(after.open).toBe(before.open);
  });

  it("leaves Honesty's and Humility's 99 room for one thing missed (the owner's easing, 2026-11-30)", () => {
    // Humility: its town, mantra, rune, shrine, a vision and its companion, and the book - the pilot's, and a point
    // more besides: the second vision may be missed too.
    const humble = record();
    humble.done = ['d:town:7', 'd:mantra:7', 'd:rune:7', 'd:shrine:7', 'd:vision1:7', 'd:companion:7', 'd:thing:book'];
    expect(readVirtue(humble, real, HUMILITY, PALADIN).deed.fill).toBeGreaterThanOrEqual(1.1);
    // Honesty: three of the four reagent vendors paid in full fill its actions, the honest trades a surplus.
    const honest = record();
    honest.done = ['a:vendor:0', 'a:vendor:1', 'a:vendor:2'];
    expect(readVirtue(honest, real, HONESTY, PALADIN).action.fill).toBeGreaterThanOrEqual(1);
    honest.done = ['a:vendor:0', 'a:vendor:1', 'a:trade:5', 'a:trade:6'];
    expect(readVirtue(honest, real, HONESTY, PALADIN).action.fill).toBeGreaterThanOrEqual(1);
  });

  it("leaves the Avatar's own class companion out of that virtue's deed offer and open", () => {
    const rec = record();
    expect(readVirtue(rec, syn, VALOR, VALOR).deed).toMatchObject({ offered: 3, open: 3 });
    expect(readVirtue(rec, syn, VALOR, HONOR).deed).toMatchObject({ offered: 4, open: 4 });
    const own = readVirtue(rec, real, HONOR, PALADIN).deed;
    const other = readVirtue(rec, real, HONOR, HONESTY).deed;
    expect(other.offered - own.offered).toBe(2);
    expect(other.open - own.open).toBe(2);
  });

  it("fills words by the guard: half of Humility's word sources forfeit and the rest done reads full", () => {
    const words = real.all.filter((s) => s.pool === 'word' && s.pays.some(([v]) => v === HUMILITY)).map((s) => s.id);
    const rec = record();
    rec.forfeit = words.slice(0, Math.floor(words.length / 2));
    rec.done = words.slice(Math.floor(words.length / 2));
    const r = readVirtue(rec, real, HUMILITY, PALADIN);
    expect(r.word.open).toBe(0);
    expect(r.word.bar).toBeLessThan((2 / 3) * r.word.offered);
    expect(r.word.bar).toBe(r.word.raw);
    expect(r.word.fill).toBe(1);
    expect(r.word.share).toBe(25);
    expect(r.word.surplus).toBe(0);
  });

  it('reads deeds from 25 to 37 and surplus above full, and words from 0 to 25', () => {
    const rec = record();
    rec.done = ['d:2:0', 'd:2:1', 'd:2:2', 'd:companion:2', 'w:2:0'];
    const r = readVirtue(rec, syn, VALOR, NONE);
    expect(r.deed.fill).toBeCloseTo(1.5);
    expect(r.deed.share).toBeCloseTo(37);
    expect(r.deed.surplus).toBeCloseTo(6);
    expect(r.word.fill).toBeCloseTo(0.5);
    expect(r.word.share).toBeCloseTo(12.5);
    expect(r.surplus).toBeCloseTo(6);
  });

  it("fills a quest virtue's actions by share, its surplus (37 - s) a unit", () => {
    const rec = record([30, 20, 20, 20, 20, 20, 20, 20]);
    rec.done = ['a:0:0'];
    const half = readVirtue(rec, syn, HONESTY, NONE).action;
    expect(half.fill).toBeCloseTo(0.5);
    expect(half.A).toBeCloseTo(33.5);
    rec.done = ['a:0:0', 'a:0:1', 'a:0:2'];
    const full = readVirtue(rec, syn, HONESTY, NONE).action;
    expect(full.A).toBeCloseTo(37);
    expect(full.share).toBeCloseTo(37);
    expect(full.surplus).toBeCloseTo(3.5);
  });

  it("clamps an action virtue's earned to [0, 37 - s]", () => {
    const rec = record();
    rec.earned[VALOR] = 50;
    expect(readVirtue(rec, syn, VALOR, NONE).action.A).toBe(37);
  });

  it('sums the debt, capped so A never goes under -33: full words and deeds and no surplus read 29', () => {
    const rec = record();
    rec.debt[VALOR] = { 'killCreature:a': 60, 'fleeUnhurt:b': 40 };
    expect(debtOf(rec, VALOR)).toBe(100);
    expect(debtOf(rec, HONESTY)).toBe(0);
    // Exactly full: offer the deed pool as 3 (the Avatar's class companion left out), two done.
    rec.done = ['w:2:0', 'w:2:1', 'd:2:0', 'd:2:1'];
    const r2 = readVirtue(rec, syn, VALOR, VALOR);
    expect(r2.word.fill).toBeCloseTo(1);
    expect(r2.deed.fill).toBeCloseTo(1);
    expect(r2.action.A).toBe(-33);
    expect(r2.action.debt).toBe(53);
    expect(r2.action.share).toBe(-33);
    expect(r2.surplus).toBeCloseTo(0);
    expect(r2.meter).toBe(29);
  });

  it('forgives: word fill 1.5 (all done) covers A = -10, share 0', () => {
    const rec = record();
    rec.debt[VALOR] = { 'battleLost:x': 30 };
    rec.done = ['w:2:0', 'w:2:1', 'w:2:2', 'd:2:0', 'd:2:1'];
    const r = readVirtue(rec, syn, VALOR, VALOR);
    expect(r.word.fill).toBeCloseTo(1.5);
    expect(r.word.surplus).toBeCloseTo(12.5);
    expect(r.action.A).toBe(-10);
    expect(r.action.share).toBe(0);
    expect(r.surplus).toBeCloseTo(2.5);
    expect(r.meter).toBe(62);
    // Less surplus than the debt: what it can't cover stays.
    rec.debt[VALOR] = { 'battleLost:x': 30, 'battleLost:y': 10 };
    const r2 = readVirtue(rec, syn, VALOR, VALOR);
    expect(r2.action.share).toBeCloseTo(-7.5);
    expect(r2.surplus).toBe(0);
  });

  it("takes the skull's mark off the meter only where the surplus can't cover it", () => {
    const rec = record();
    rec.done = ['w:2:0', 'w:2:1', 'd:2:0', 'd:2:1'];
    const before = readVirtue(rec, syn, VALOR, VALOR).meter;
    rec.mark = 1;
    const marked = readVirtue(rec, syn, VALOR, VALOR);
    expect(marked.mark).toBe(1);
    expect(marked.meter).toBe(before - 1);
    // Surplus of at least 1: a third word done is 12.5.
    rec.done.push('w:2:2');
    const plain = { ...rec, mark: 0 };
    const covered = readVirtue(rec, syn, VALOR, VALOR);
    expect(covered.mark).toBe(0);
    expect(covered.meter).toBe(readVirtue(plain, syn, VALOR, VALOR).meter);
  });

  it("reads the paladin's Honor (3 picks, the four Trinsic pledges, the rune, no companion) as 76 +-1", () => {
    const rec = record([20, 20, 20, 20, 20, 35, 20, 20]);
    rec.done = ['w:10.1', 'w:10.3', 'w:10.12', 'w:10.14', 'd:rune:5'];
    const r = readVirtue(rec, real, HONOR, PALADIN);
    expect(r.word.raw).toBe(16);
    expect(r.deed.raw).toBe(3);
    expect(r.action.A).toBe(35);
    expect(Math.abs(r.meter - 76)).toBeLessThanOrEqual(1);
  });

  it('keeps the meter in 1-99, and gives 0 for an elevated virtue', () => {
    const rec = record();
    rec.elevated[VALOR] = true;
    expect(readVirtue(rec, syn, VALOR, NONE).meter).toBe(0);
    const m = meters(rec, syn, NONE);
    expect(m[VALOR]).toBe(0);
    expect(m[HONESTY]).toBe(45);
    expect(m).toHaveLength(8);
    // At most 99 (above), at least 1: no words, deeds 25, A at -33.
    rec.debt[HONESTY] = { 'lie:1.1': 99 };
    expect(readVirtue(rec, syn, HONESTY, NONE).meter).toBe(1);
  });
});
