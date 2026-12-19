/**
 * karma/model.ts
 *
 * Story's and Modern's karma, the record read as eight meters (docs/superpowers/specs/2026-12-18-u4-karma-rework-design.md,
 * "The scale"). Each virtue starts at its gypsy bump (0 to 7.5) and fills three parts - talk 20, actions 40, deeds 40 -
 * each by its share of what the game offers it, two thirds of an offer counting as full and a part overflowing to twice
 * full; what is had incidentally (trades, finds, depths, the action virtues' repeatables) fills at most half a part and
 * never past full. The good is capped at 99; then the wrongs' debt and the skull's mark come off, the meter -99 to 99.
 * Pure: the record and the source table in, numbers out; the engine (engine.ts) keeps the record.
 */

import type { KarmaRecord } from './record.ts';
import { REPEATS, type Pool, type Repeatable, type Sources } from './sources.ts';

/**
 * A part's reading: weighted points of once-only sources done (`once`) and of incidental ones (`incidental`), what the
 * game offers and what is still open, the bar (two thirds of the offer, or less where little is left), the fill and the
 * share of the part's full marks.
 */
export interface PoolReading {
  once: number;
  incidental: number;
  offered: number;
  open: number;
  bar: number;
  fill: number;
  share: number;
}

export interface VirtueReading {
  v: number;
  word: PoolReading;
  action: PoolReading;
  deed: PoolReading;
  /** The start and the three shares, capped at 99. */
  good: number;
  /** The wrongs' debt still owed (karma/engine.ts never lets it take the meter under -99). */
  debt: number;
  /** The skull's mark (0-99), off every virtue. */
  mark: number;
  /** -99 to 99: good less debt and mark. An Eighth reads its number (karma/eighths.ts says it is one). */
  meter: number;
}

/** A part's full marks. */
export const FULL: Readonly<Record<Pool, number>> = { word: 20, action: 40, deed: 40 };
/** A part's fill at most: twice full. */
const OVERFLOW = 2;
/** What incidental points fill at most: half a part. */
const INCIDENTAL = 0.5;
/** The share of an offer that fills a part. */
const BAR = 2 / 3;
/** The meter's ends. */
export const TOP = 99;
export const FLOOR = -99;

const clamp = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x));

/** What is left of virtue v's debt: its entries summed. */
export function debtOf(rec: KarmaRecord, v: number): number {
  let n = 0;
  for (const left of Object.values(rec.debt[v] ?? {})) n += left;
  return n;
}

/**
 * Part `pool` of virtue v. `once`: the weighted points of every done source not incidental (late, bonus and bonus pays
 * too); `incidental`: the done incidental sources' and, for actions, the repeatables counted. `offered` leaves out late,
 * bonus and incidental sources and the Avatar's own class companion (who never joins); `open` is the offered still
 * neither done nor forfeit. A bar of 0 (nothing offered, or nothing held and nothing left) reads full. A done source's
 * boost pays (sources.ts boostPays) lift the part toward full, never past it.
 */
function fillOf(
  rec: KarmaRecord,
  src: Sources,
  done: ReadonlySet<string>,
  forfeit: ReadonlySet<string>,
  pool: Pool,
  v: number,
  avatarClass: number,
): Omit<PoolReading, 'share'> {
  const own = `d:companion:${avatarClass}`;
  let once = 0;
  let incidental = 0;
  let offered = 0;
  let open = 0;
  let boost = 0;
  for (const s of src.all) {
    if (s.pool !== pool) continue;
    const lift = s.boostPays?.find(([pv]) => pv === v);
    if (lift && done.has(s.id)) boost += lift[1] * (s.weight ?? 1);
    // A bonus pay (Humility's of the bell, book and candle): held, in no offer.
    const extra = s.bonusPays?.find(([pv]) => pv === v);
    if (extra && done.has(s.id)) once += extra[1] * (s.weight ?? 1);
    const pay = s.pays.find(([pv]) => pv === v);
    if (!pay) continue;
    const pts = pay[1] * (s.weight ?? 1);
    if (done.has(s.id)) {
      if (s.incidental) incidental += pts;
      else once += pts;
    }
    if (s.late || s.bonus || s.incidental || s.id === own) continue;
    offered += pts;
    if (!done.has(s.id) && !forfeit.has(s.id)) open += pts;
  }
  if (pool === 'action')
    for (const [kind, pays] of Object.entries(REPEATS) as [Repeatable, (typeof REPEATS)[Repeatable]][])
      for (const [pv, pts] of pays) if (pv === v) incidental += (rec.counts[kind] ?? 0) * pts;
  const bar = Math.min(BAR * offered, once + open);
  // The part's own points, lifted by its boosts as far as full and no further.
  const ownFill = bar > 0 ? (once >= bar ? once / bar : Math.min(1, (once + boost) / bar)) : 1;
  const fill = bar > 0 ? Math.min(OVERFLOW, ownFill + Math.min(INCIDENTAL, incidental / bar, Math.max(0, 1 - ownFill))) : 1;
  return { once, incidental, offered, open, bar, fill };
}

function read(
  rec: KarmaRecord,
  src: Sources,
  done: ReadonlySet<string>,
  forfeit: ReadonlySet<string>,
  v: number,
  avatarClass: number,
): VirtueReading {
  const part = (pool: Pool): PoolReading => {
    const p = fillOf(rec, src, done, forfeit, pool, v, avatarClass);
    return { ...p, share: FULL[pool] * p.fill };
  };
  const word = part('word');
  const action = part('action');
  const deed = part('deed');
  const good = Math.min(TOP, rec.starts[v] + word.share + action.share + deed.share);
  const debt = debtOf(rec, v);
  const mark = rec.mark;
  const meter = clamp(Math.round(good - debt - mark), FLOOR, TOP);
  return { v, word, action, deed, good, debt, mark, meter };
}

/** Virtue v's reading; `avatarClass` (g.s.members[0].cls) is the virtue whose companion never joins. */
export function readVirtue(rec: KarmaRecord, src: Sources, v: number, avatarClass: number): VirtueReading {
  return read(rec, src, new Set(rec.done), new Set(rec.forfeit), v, avatarClass);
}

/** The eight meters, -99 to 99 each. */
export function meters(rec: KarmaRecord, src: Sources, avatarClass: number): number[] {
  const done = new Set(rec.done);
  const forfeit = new Set(rec.forfeit);
  return Array.from({ length: 8 }, (_, v) => read(rec, src, done, forfeit, v, avatarClass).meter);
}
