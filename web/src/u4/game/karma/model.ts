/**
 * karma/model.ts
 *
 * Story's and Modern's karma, the record read as eight meters (the spec's "The model"): each virtue's word, action and
 * deed pools filled by share with the guard, its debt, forgiveness, the skull's mark, and the meter. Pure: the record
 * and the source table in, numbers out; the engine (engine.ts) keeps the record.
 */

import type { KarmaRecord } from './record.ts';
import { QUEST_VIRTUES, type Pool, type Sources } from './sources.ts';

/** A pool's reading: weighted points held, offered and still open; the bar (the guard); fill; its share and surplus. */
export interface PoolReading {
  raw: number;
  offered: number;
  open: number;
  bar: number;
  fill: number;
  share: number;
  surplus: number;
}

export interface VirtueReading {
  v: number;
  word: PoolReading;
  deed: PoolReading;
  /** A = s + E - X; `debt` is X (capped so A is never under -33); `fill` a quest virtue's only. */
  action: { A: number; share: number; debt: number; fill?: number; surplus: number };
  /** The surplus left after forgiveness (what covers the mark). */
  surplus: number;
  /** The mark left uncovered (what comes off the meter). */
  mark: number;
  /** 1-99, or 0 for an Eighth. */
  meter: number;
}

const FULL_WORD = 25;
const DEED_START = 25;
const DEED_SPAN = 12;
const ACTION_FULL = 37;
const ACTION_FLOOR = -33;
/** The share of an offer that fills a pool. */
const BAR = 2 / 3;

const clamp = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x));

/** What is left of virtue v's debt: its entries summed. */
export function debtOf(rec: KarmaRecord, v: number): number {
  let n = 0;
  for (const left of Object.values(rec.debt[v] ?? {})) n += left;
  return n;
}

/**
 * Pool `pool` of virtue v: raw (every source done, bonus and late ones too, and bonus pays), offered (neither bonus nor late), open
 * (offered, neither done nor forfeit), each weighted, and the bar `min(2/3 x offered, raw + open)`. The Avatar's own
 * class companion never joins, so it is in no offer. A bar of 0 (nothing held and nothing left) is full by the guard.
 */
function fillOf(
  src: Sources,
  done: ReadonlySet<string>,
  forfeit: ReadonlySet<string>,
  pool: Pool,
  v: number,
  avatarClass: number,
): Omit<PoolReading, 'share' | 'surplus'> {
  const own = `d:companion:${avatarClass}`;
  let raw = 0;
  let offered = 0;
  let open = 0;
  for (const s of src.all) {
    if (s.pool !== pool) continue;
    // A bonus pay (Humility's of the bell, book and candle): raw alone, as a bonus source's.
    const extra = s.bonusPays?.find(([pv]) => pv === v);
    if (extra && done.has(s.id)) raw += extra[1] * (s.weight ?? 1);
    const pay = s.pays.find(([pv]) => pv === v);
    if (!pay) continue;
    const pts = pay[1] * (s.weight ?? 1);
    if (done.has(s.id)) raw += pts;
    if (s.late || s.bonus || s.id === own) continue;
    offered += pts;
    if (!done.has(s.id) && !forfeit.has(s.id)) open += pts;
  }
  const bar = Math.min(BAR * offered, raw + open);
  return { raw, offered, open, bar, fill: bar > 0 ? raw / bar : 1 };
}

function read(
  rec: KarmaRecord,
  src: Sources,
  done: ReadonlySet<string>,
  forfeit: ReadonlySet<string>,
  v: number,
  avatarClass: number,
): VirtueReading {
  const w = fillOf(src, done, forfeit, 'word', v, avatarClass);
  const word: PoolReading = { ...w, share: FULL_WORD * Math.min(1, w.fill), surplus: FULL_WORD * Math.max(0, w.fill - 1) };
  const d = fillOf(src, done, forfeit, 'deed', v, avatarClass);
  const deed: PoolReading = { ...d, share: DEED_START + DEED_SPAN * Math.min(1, d.fill), surplus: DEED_SPAN * Math.max(0, d.fill - 1) };

  // Actions: A = s + E - X, X never taking A under -33.
  const s = rec.starts[v];
  const room = ACTION_FULL - s;
  let E: number;
  let fill: number | undefined;
  let actionSurplus = 0;
  if (QUEST_VIRTUES.has(v)) {
    fill = fillOf(src, done, forfeit, 'action', v, avatarClass).fill;
    E = room * Math.min(1, fill);
    actionSurplus = room * Math.max(0, fill - 1);
  } else E = clamp(rec.earned[v], 0, Math.max(0, room));
  const X = Math.min(debtOf(rec, v), s + E - ACTION_FLOOR);
  const A = s + E - X;

  // Forgiveness: while A is under 0 the surplus brings it toward 0, never above; what is left covers the mark.
  const surplus = word.surplus + deed.surplus + actionSurplus;
  const share = A >= 0 ? Math.min(ACTION_FULL, A) : Math.min(0, A + surplus);
  const left = A >= 0 ? surplus : Math.max(0, surplus + A);
  const mark = Math.max(0, rec.mark - left);
  const meter = rec.elevated[v] ? 0 : clamp(Math.round(word.share + share + deed.share - mark), 1, 99);

  const action = { A, share, debt: X, ...(fill === undefined ? {} : { fill }), surplus: actionSurplus };
  return { v, word, deed, action, surplus: left, mark, meter };
}

/** Virtue v's reading; `avatarClass` (g.s.members[0].cls) is the virtue whose companion never joins. */
export function readVirtue(rec: KarmaRecord, src: Sources, v: number, avatarClass: number): VirtueReading {
  return read(rec, src, new Set(rec.done), new Set(rec.forfeit), v, avatarClass);
}

/** The eight meters: 1-99 each, 0 where the virtue is an Eighth. */
export function meters(rec: KarmaRecord, src: Sources, avatarClass: number): number[] {
  const done = new Set(rec.done);
  const forfeit = new Set(rec.forfeit);
  return Array.from({ length: 8 }, (_, v) => read(rec, src, done, forfeit, v, avatarClass).meter);
}
