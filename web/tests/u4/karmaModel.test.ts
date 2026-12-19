import { describe, expect, it } from 'vitest';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { debtOf, meters, readVirtue } from '../../src/u4/game/karma/model.ts';
import { newKarmaRecord, type KarmaRecord } from '../../src/u4/game/karma/record.ts';
import { buildSources, type Pool, type Source, type Sources } from '../../src/u4/game/karma/sources.ts';
import { u4Files } from './helpers.ts';

const real = buildSources(loadU4Data(u4Files()));
const [HONESTY, VALOR, JUSTICE, HONOR, HUMILITY] = [0, 2, 3, 5, 7];
const PALADIN = 5;

const record = (starts: readonly number[] = Array<number>(8).fill(0)): KarmaRecord => newKarmaRecord(starts);

/**
 * A table with known offers: for every virtue, three word, three deed and three action sources of a point each, its
 * companion's deed (a point), and a late, a bonus and an incidental deed (a point each, in no offer).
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
    all.push({ id: `d:find:${v}`, pool: 'deed', pays: [[v, 1]], label: `find ${v}`, incidental: true });
  }
  return { all, byId: new Map(all.map((s) => [s.id, s])) };
}
const syn = synthetic();
/** Avatar class for the synthetic tests: a virtue none of them reads, so every companion is in the offers. */
const NONE = 6;

/** Virtue v's offered sources in `pools` marked done (the Avatar's class `cls` leaving its companion out), `n` of each. */
function doneOffered(rec: KarmaRecord, src: Sources, v: number, pools: readonly Pool[], cls: number, n = 99): void {
  for (const pool of pools)
    rec.done.push(
      ...src.all
        .filter((s) => s.pool === pool && s.pays.some(([pv]) => pv === v))
        .filter((s) => !s.late && !s.bonus && !s.incidental && s.id !== `d:companion:${cls}`)
        .slice(0, n)
        .map((s) => s.id),
    );
}

describe('the karma model (karma/model.ts)', () => {
  it('starts a virtue at its gypsy bump: 0, 2.5, 5, 7.5 (rounded)', () => {
    expect(meters(record([0, 2.5, 5, 7.5, 0, 0, 0, 0]), syn, NONE).slice(0, 4)).toEqual([0, 3, 5, 8]);
    expect(meters(record([0, 2.5, 5, 7.5, 0, 0, 0, 0]), real, PALADIN).slice(0, 4)).toEqual([0, 3, 5, 8]);
  });

  it('reads 20/40/40 for parts full, 99 for all three (100 capped)', () => {
    const rec = record();
    doneOffered(rec, syn, HONESTY, ['word', 'action', 'deed'], HONESTY, 2); // two of three: the bar
    const r = readVirtue(rec, syn, HONESTY, HONESTY);
    expect([r.word.fill, r.action.fill, r.deed.fill]).toEqual([1, 1, 1]);
    expect([r.word.share, r.action.share, r.deed.share]).toEqual([20, 40, 40]);
    expect([r.good, r.meter]).toEqual([99, 99]);
  });

  it('reads 99 with every part full, real table and synthetic', () => {
    for (const [src, cls] of [
      [real, PALADIN],
      [syn, NONE],
    ] as const) {
      const rec = record();
      rec.done = src.all.filter((s) => !s.late).map((s) => s.id);
      expect(meters(rec, src, cls)).toEqual(Array<number>(8).fill(99));
    }
  });

  it('lets a part overflow to 2x and the total carry a thin part', () => {
    const rec = record();
    doneOffered(rec, syn, VALOR, ['word', 'deed'], VALOR); // all three of each: 1.5
    const r = readVirtue(rec, syn, VALOR, VALOR);
    expect([r.word.share, r.action.share, r.deed.share]).toEqual([30, 0, 60]);
    expect(r.meter).toBe(90);
    // A victory: actions half full (incidental, bar 2), 30 + 20 + 60 = 110, capped.
    rec.counts.victory = 1;
    expect(readVirtue(rec, syn, VALOR, VALOR).action.share).toBe(20);
    expect(readVirtue(rec, syn, VALOR, VALOR).meter).toBe(99);
    // Late and bonus sources held too: deeds 5 of a bar of 2, filled twice over at most.
    rec.done.push('d:late:2', 'd:bonus:2');
    expect(readVirtue(rec, syn, VALOR, VALOR).deed.fill).toBe(2);
  });

  it('caps incidental points at half the bar and never past full', () => {
    const rec = record();
    rec.counts.victory = 9; // Valor's actions: incidental 9, a bar of 2
    const at = (): number => readVirtue(rec, syn, VALOR, VALOR).action.fill;
    expect(at()).toBe(0.5);
    rec.done.push('a:2:0');
    expect(at()).toBe(1);
    rec.done.push('a:2:1', 'a:2:2');
    expect(at()).toBe(1.5);
    // An incidental deed (a find): held as incidental, in no offer.
    const before = readVirtue(rec, syn, VALOR, VALOR).deed;
    rec.done.push('d:find:2');
    const after = readVirtue(rec, syn, VALOR, VALOR).deed;
    expect([after.once, after.incidental, after.offered]).toEqual([before.once, 1, before.offered]);
  });

  it("counts the repeatables into an action virtue's action part as incidental (Valor's victories)", () => {
    const rec = record();
    Object.assign(rec.counts, { victory: 3, roomCleared: 2, thiefCaught: 2, outlawBeaten: 1, noneFled: 4 });
    expect(readVirtue(rec, real, VALOR, PALADIN).action.incidental).toBe(5);
    expect(readVirtue(rec, real, JUSTICE, PALADIN).action.incidental).toBe(5);
    expect(readVirtue(rec, real, HONOR, PALADIN).action.incidental).toBe(4);
    expect(readVirtue(rec, real, HONESTY, PALADIN).action.incidental).toBe(0);
  });

  it('takes wrongs and the mark off after the cap: good 99, debt 6, mark 5 -> 88', () => {
    const rec = record();
    doneOffered(rec, syn, VALOR, ['word', 'action', 'deed'], VALOR); // 150, capped
    rec.debt[VALOR] = { 'battleLost:x': 6 };
    rec.mark = 5;
    const r = readVirtue(rec, syn, VALOR, VALOR);
    expect([r.good, r.debt, r.mark, r.meter]).toEqual([99, 6, 5, 88]);
    expect(debtOf(rec, VALOR)).toBe(6);
    expect(debtOf(rec, HONESTY)).toBe(0);
  });

  it('clamps the meter to -99 .. 99, an Eighth reading its number', () => {
    const rec = record();
    rec.debt[HONESTY] = { 'lie:1.1': 500 };
    expect(readVirtue(rec, syn, HONESTY, NONE).meter).toBe(-99);
    doneOffered(rec, syn, VALOR, ['word'], VALOR, 1);
    const plain = readVirtue(rec, syn, VALOR, VALOR).meter;
    rec.elevated[VALOR] = true;
    expect(readVirtue(rec, syn, VALOR, VALOR).meter).toBe(plain);
    expect(plain).toBe(10);
  });

  it('counts weighted points in the offer, leaving out late, bonus and incidental sources, which add to the held', () => {
    const rec = record();
    const r0 = readVirtue(rec, syn, VALOR, NONE);
    expect(r0.deed).toMatchObject({ once: 0, incidental: 0, offered: 4, open: 4 });
    expect(r0.deed.bar).toBeCloseTo(8 / 3);
    rec.done = ['d:late:2', 'd:bonus:2'];
    const r1 = readVirtue(rec, syn, VALOR, NONE);
    expect(r1.deed).toMatchObject({ once: 2, offered: 4, open: 4 });
    expect(r1.deed.fill).toBeCloseTo(0.75);
    // The real table's spells weigh a third: a spell first cast fills a third of what a reagent first mixed does (a
    // moongate, twice that: its bonus).
    const fillBy = (id: string): number => readVirtue({ ...record(), done: [id] }, real, 6, PALADIN).action.fill;
    expect(fillBy('a:spell:0')).toBeGreaterThan(0);
    expect(fillBy('a:spell:0') / fillBy('a:mix:0')).toBeCloseTo(1 / 3);
    expect(fillBy('a:gate:0') / fillBy('a:mix:0')).toBeCloseTo(2);
  });

  it("counts a source's bonus pays in the held of the virtue they pay, never in its offer", () => {
    const rec = record();
    const before = readVirtue(rec, real, HUMILITY, PALADIN).deed;
    rec.done = ['d:thing:book'];
    const after = readVirtue(rec, real, HUMILITY, PALADIN).deed;
    expect(after.once).toBe(before.once + 2);
    expect(after.offered).toBe(before.offered);
    expect(after.open).toBe(before.open);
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

  it("fills talk by the guard: half of Humility's word sources forfeit and the rest done reads full", () => {
    const words = real.all.filter((s) => s.pool === 'word' && s.pays.some(([v]) => v === HUMILITY)).map((s) => s.id);
    const rec = record();
    rec.forfeit = words.slice(0, Math.floor(words.length / 2));
    rec.done = words.slice(Math.floor(words.length / 2));
    const r = readVirtue(rec, real, HUMILITY, PALADIN);
    expect(r.word.open).toBe(0);
    expect(r.word.bar).toBeLessThan((2 / 3) * r.word.offered);
    expect(r.word.bar).toBe(r.word.once);
    expect(r.word.fill).toBe(1);
    expect(r.word.share).toBe(20);
  });
});

describe("Spirituality's shrine cycles and moongates (the owner's, 2026-12-18)", () => {
  it('pays each twice over toward full, the bar unchanged: the sixteen fill the part with no spell cast', () => {
    const SPIRITUALITY = 6;
    const rec = record();
    const before = readVirtue(rec, real, SPIRITUALITY, HONESTY).action;
    rec.done.push('a:gate:0', 'a:shrine:3');
    const after = readVirtue(rec, real, SPIRITUALITY, HONESTY).action;
    expect(after.once - before.once).toBe(2);
    expect((after.fill - before.fill) * after.bar).toBeCloseTo(4);
    expect([after.offered, after.bar]).toEqual([before.offered, before.bar]);
    for (let i = 0; i < 8; i++) rec.done.push(`a:gate:${i}`, `a:shrine:${i}`);
    rec.done = [...new Set(rec.done)];
    expect(readVirtue(rec, real, SPIRITUALITY, HONESTY).action.fill).toBe(1);
  });

  it('never lifts a part past full: the cushion is its own points alone', () => {
    const SPIRITUALITY = 6;
    const every = real.all.filter((s) => s.pool === 'action' && s.pays.some(([pv]) => pv === SPIRITUALITY)).map((s) => s.id);
    const r = readVirtue({ ...record(), done: every }, real, SPIRITUALITY, HONESTY).action;
    expect(r.fill).toBeCloseTo(r.once / r.bar);
  });
});
