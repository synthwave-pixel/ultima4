import { describe, expect, it } from 'vitest';
import { readVirtue } from '../../src/u4/game/karma/model.ts';
import { newKarmaRecord, type KarmaRecord } from '../../src/u4/game/karma/record.ts';
import { buildSources, type Pool, type Source } from '../../src/u4/game/karma/sources.ts';
import { data } from './magicHelpers.ts';

/**
 * The new scale's balance over the real sources (the spec's "The scale"; the owner's, 2026-12-18): talk 20, actions 40,
 * deeds 40, two thirds of an offer full, overflow to twice, what is had incidentally half a part at most. For every
 * virtue, from a start of 0 (another's calling) and of 7.5 (its own: its companion never joins).
 */
const src = buildSources(data);
const VIRTUES = [0, 1, 2, 3, 4, 5, 6, 7];
const POOLS: readonly Pool[] = ['word', 'action', 'deed'];
const name = (v: number): string => data.exe.names[151 + v];

/** A record for virtue v at `start`, the Avatar of calling `cls`, with `done` done. */
function record(v: number, start: number, done: readonly string[]): KarmaRecord {
  const rec = newKarmaRecord(VIRTUES.map((x) => (x === v ? start : 0)));
  rec.done = [...done];
  return rec;
}

/** Virtue v's sources in its offer (once-only: neither late, bonus nor incidental; never the Avatar's own companion). */
const offered = (v: number, cls: number, pool?: Pool): Source[] =>
  src.all.filter(
    (s) =>
      (!pool || s.pool === pool) &&
      s.pays.some(([pv]) => pv === v) &&
      !s.late &&
      !s.bonus &&
      !s.incidental &&
      s.id !== `d:companion:${cls}`,
  );
/** Every source paying virtue v that the game can have before its elevation: its offer and its incidental ones. */
const everything = (v: number, cls: number, pools: readonly Pool[] = POOLS): string[] =>
  src.all
    .filter((s) => pools.includes(s.pool) && s.pays.some(([pv]) => pv === v) && !s.late && !s.bonus && s.id !== `d:companion:${cls}`)
    .map((s) => s.id);

const pts = (s: Source, v: number): number => s.pays.find(([pv]) => pv === v)![1] * (s.weight ?? 1);

/** Two thirds of each part's offer, sources taken in the table's order till the part reaches it. */
function twoThirds(v: number, cls: number): string[] {
  return POOLS.flatMap((pool) => {
    const offer = offered(v, cls, pool);
    const want = (2 / 3) * offer.reduce((n, s) => n + pts(s, v), 0);
    const out: string[] = [];
    let held = 0;
    for (const s of offer) {
      if (held >= want - 1e-9) break;
      out.push(s.id);
      held += pts(s, v);
    }
    return out;
  });
}

const STARTS: readonly { start: number; cls: (v: number) => number; label: string }[] = [
  { start: 0, cls: (v) => (v + 1) % 8, label: 'from 0' },
  { start: 7.5, cls: (v) => v, label: 'from 7.5 (its own calling)' },
];

describe('the new scale over the real sources (karma/model.ts, karma/sources.ts)', () => {
  for (const { start, cls, label } of STARTS)
    describe(label, () => {
      it('reads 99 with everything done', () => {
        for (const v of VIRTUES)
          expect([name(v), readVirtue(record(v, start, everything(v, cls(v))), src, v, cls(v)).meter]).toEqual([name(v), 99]);
      });

      it('reads 99 (within 1) with two thirds of every part’s offer done, once-only sources alone', () => {
        for (const v of VIRTUES) {
          const m = readVirtue(record(v, start, twoThirds(v, cls(v))), src, v, cls(v)).meter;
          expect([name(v), Math.abs(99 - m) <= 1]).toEqual([name(v), true]);
        }
      });

      it('reads 99 with no talk at all and everything else done; under 99 with no actions, or no deeds', () => {
        for (const v of VIRTUES) {
          const c = cls(v);
          const meter = (pools: readonly Pool[]): number => readVirtue(record(v, start, everything(v, c, pools)), src, v, c).meter;
          expect([name(v), meter(['action', 'deed'])]).toEqual([name(v), 99]);
          expect([name(v), meter(['word', 'deed']) < 99]).toEqual([name(v), true]);
          expect([name(v), meter(['word', 'action']) < 99]).toEqual([name(v), true]);
        }
      });
    });

  it('fills at most half a part by what is had incidentally: the trades, the depths, the finds, a thousand victories', () => {
    const ids = (prefix: string): string[] => src.all.filter((s) => s.id.startsWith(prefix)).map((s) => s.id);
    const [HONESTY, VALOR, HONOR] = [0, 2, 5];
    // Every one of each (the table's: 15 trades, 56 depths, 26 finds), all marked incidental.
    for (const p of ['a:trade:', 'd:depth:', 'd:find:']) {
      expect(ids(p).length, p).toBeGreaterThan(10);
      expect(src.all.filter((s) => s.id.startsWith(p)).every((s) => s.incidental)).toBe(true);
    }
    const fill = (v: number, pool: Pool, done: string[], victories = 0): number => {
      const rec = record(v, 0, done);
      rec.counts.victory = victories;
      return readVirtue(rec, src, v, 1)[pool].fill;
    };
    expect(fill(HONESTY, 'action', ids('a:trade:'))).toBeLessThanOrEqual(0.5);
    expect(fill(VALOR, 'deed', ids('d:depth:'))).toBeLessThanOrEqual(0.5);
    expect(fill(HONOR, 'deed', ids('d:find:'))).toBeLessThanOrEqual(0.5);
    expect(fill(VALOR, 'action', [], 1000)).toBeLessThanOrEqual(0.5);
  });

  it('pays Spirituality 4 for Hawkwind’s counsel first heard, its one source', () => {
    expect(src.byId.get('a:hawkwind')?.pays).toEqual([[6, 4]]);
    expect(src.all.filter((s) => s.id.startsWith('a:hawkwind'))).toHaveLength(1);
  });

  it('logs each virtue’s figures: each part’s most and the total, everything done (the spec’s per-virtue figures)', () => {
    const rows = VIRTUES.map((v) => {
      const r = readVirtue(record(v, 0, everything(v, (v + 1) % 8)), src, v, (v + 1) % 8);
      const offers = POOLS.map((p) => offered(v, (v + 1) % 8, p).reduce((n, s) => n + pts(s, v), 0));
      return `${name(v).padEnd(13)} talk ${r.word.share.toFixed(1).padStart(5)} (offer ${offers[0].toFixed(1)})  actions ${r.action.share
        .toFixed(1)
        .padStart(
          5,
        )} (offer ${offers[1].toFixed(1)})  deeds ${r.deed.share.toFixed(1).padStart(5)} (offer ${offers[2].toFixed(1)})  total ${(
        r.word.share +
        r.action.share +
        r.deed.share
      ).toFixed(1)}`;
    });
    console.log(`The new scale, everything done, from 0:\n${rows.join('\n')}`);
    expect(rows).toHaveLength(8);
  });
});
