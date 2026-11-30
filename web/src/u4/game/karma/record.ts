/**
 * karma/record.ts
 *
 * The record Story's and Modern's karma is computed from (the spec's "The record: values, not a log"), saved beside
 * PARTY.SAV as the port's other records are (saves.ts, an optional field with a validator): the once-only sources
 * done and the words forfeit, the askers left open, the debt's entries, a counter per repeatable and stat, the vendors'
 * ledgers, each virtue's start, earned value and shared Eighth, the skull's mark, and Classic's own eight numbers,
 * always kept. Its size is fixed by the source table: playing longer changes its values, never its length.
 */

import type { Repeatable } from './sources.ts';

export interface KarmaRecord {
  /** 8: each virtue's action start s (20 + 5 x the gypsy's picks). */
  starts: number[];
  /**
   * The once-only source ids done (words, deeds, firsts, per-place marks), and the once-only wrongs landed: `x:<key>`
   * for a confession belied in a place ("x:belied:11") and Jude's promise broken ("x:judeBroken"), which no source
   * table holds; and a beggar's plea answered Yes ("x:plea:6.16", karma/answers.ts pleaMark), which his alms read.
   */
  done: string[];
  /** The word ids forfeit by a false first answer. */
  forfeit: string[];
  /**
   * The wrongs to put right still standing, by their debt key: an asker's ("lie:13.12", "boast:12.1") with a false
   * answer not yet put right, a vendor's ("vendor:2") while anything is owed. A key here lands no second entry, even
   * once its entry is paid off (engine.ts wrong).
   */
  open: string[];
  /** 8: an action virtue's E (unused for the quest virtues). */
  earned: number[];
  /** 8: each entry's key ("lie:13.12", "vendor:0", "townChest") and what is left of it. */
  debt: Record<string, number>[];
  /** The repeatables' and the stats' counters. */
  counts: Record<string, number>;
  /**
   * 4, in the reagent shops' order (shops.reagents.byPlace). `owed`: the gold owed (twice each shortfall, less what
   * was overpaid since). `honest`: paid in full at least once and owed nothing now - the spec's "every vendor not owed
   * is honest", once dealt with; the first full payment is also `a:vendor:<n>` in `done`.
   */
  vendors: { owed: number; honest: boolean }[];
  /** 8: the Eighths, shared by both systems. */
  elevated: boolean[];
  /** The skull's mark: 0, or 1 once ever held aloft (0 again once cast). */
  mark: number;
  /**
   * 8: Classic's numbers (1-99, 0 an Eighth) while the new model is live; while Classic is, g.s.karma holds them and
   * these are the copy taken at the last swap (engine.ts syncKarma), stale till the next.
   */
  classic: number[];
  /**
   * Which system g.s.karma holds now: 'classic' (Classic's numbers) or 'new' (the model's meters). The rules pick
   * which it should be - Classic's for Classic, the new model's for Story and Modern - and engine.ts syncKarma swaps
   * them to match (at a new game's end, at a restore, at each turn of play).
   */
  live: 'classic' | 'new';
}

const REPEATABLES: readonly Repeatable[] = ['victory', 'roomCleared', 'fledInnocent', 'foeFlees', 'thiefCaught', 'mercy', 'noneFled'];

/**
 * The counters every record holds from the start, at 0: the repeatables, and the stats the record's questions and
 * the journal read (town chests stolen, attacks on the innocent, the innocent killed, blood given at a healer's).
 * Others may be added; these are there so that counting never lengthens the record by a key.
 */
export const COUNTERS: readonly string[] = [...REPEATABLES, 'townChests', 'innocentAttacks', 'innocentKills', 'bloodGiven'];

const VIRTUES = 8;
const VENDORS = 4;

/**
 * A record begun: `starts` the action starts, `classic` Classic's numbers - which g.s.karma holds as it is begun (the
 * gypsy's reading, PARTY.NEW, a save from before the record), so it begins with Classic live; the first syncKarma
 * swaps in the new model's meters where the rules are Story's or Modern's.
 */
export function newKarmaRecord(starts: readonly number[], classic: readonly number[]): KarmaRecord {
  return {
    starts: starts.slice(0, VIRTUES),
    done: [],
    forfeit: [],
    open: [],
    earned: Array<number>(VIRTUES).fill(0),
    debt: Array.from({ length: VIRTUES }, () => ({})),
    counts: Object.fromEntries(COUNTERS.map((k) => [k, 0])),
    vendors: Array.from({ length: VENDORS }, () => ({ owed: 0, honest: false })),
    elevated: Array<boolean>(VIRTUES).fill(false),
    mark: 0,
    classic: classic.slice(0, VIRTUES),
    live: 'classic',
  };
}

/** `id` added to a set kept as a list, unless it is there already; true if it was added. */
export function addOnce(list: string[], id: string): boolean {
  if (list.includes(id)) return false;
  list.push(id);
  return true;
}

const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
const isCount = (x: unknown): x is number => Number.isInteger(x) && (x as number) >= 0;

/** Eight of what `ok` accepts, or null. */
function eight<T>(x: unknown, ok: (e: unknown) => e is T): T[] | null {
  return Array.isArray(x) && x.length === VIRTUES && x.every(ok) ? x.slice() : null;
}

/** A list of ids: its strings, each once. */
function ids(x: unknown): string[] | null {
  if (!Array.isArray(x)) return null;
  const out: string[] = [];
  for (const e of x) if (typeof e === 'string') addOnce(out, e);
  return out;
}

/** A table of names to numbers `ok` accepts, the rest left out. */
function table(x: unknown, ok: (n: unknown) => n is number): Record<string, number> | null {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return null;
  return Object.fromEntries(Object.entries(x as Record<string, unknown>).filter((e): e is [string, number] => ok(e[1])));
}

/**
 * A save's record as far as it is sound (Story's and Modern's karma): each field of the right shape kept, each that is
 * not the fallback's, any other field left out. No record at all (a save from before it) is the fallback whole.
 */
export function validKarmaRecord(d: unknown, fallback: () => KarmaRecord): KarmaRecord {
  const r = fallback();
  if (!d || typeof d !== 'object' || Array.isArray(d)) return r;
  const o = d as Partial<Record<keyof KarmaRecord, unknown>>;
  const isStart = (x: unknown): x is number => isCount(x) && x <= 37;
  const isKarma = (x: unknown): x is number => isCount(x) && x <= 99;
  const isLeft = (x: unknown): x is number => isNum(x) && x >= 0;
  r.starts = eight(o.starts, isStart) ?? r.starts;
  r.done = ids(o.done) ?? r.done;
  r.forfeit = ids(o.forfeit) ?? r.forfeit;
  r.open = ids(o.open) ?? r.open;
  r.earned = eight(o.earned, (x): x is number => isNum(x) && x >= 0) ?? r.earned;
  if (Array.isArray(o.debt) && o.debt.length === VIRTUES) r.debt = o.debt.map((e, v) => table(e, isLeft) ?? r.debt[v]);
  const counts = table(o.counts, isCount);
  if (counts) r.counts = { ...r.counts, ...counts };
  if (Array.isArray(o.vendors) && o.vendors.length === VENDORS)
    r.vendors = o.vendors.map((e, i) => {
      const x = e as { owed?: unknown; honest?: unknown } | null;
      return x && typeof x === 'object' && isCount(x.owed) && typeof x.honest === 'boolean'
        ? { owed: x.owed, honest: x.honest }
        : r.vendors[i];
    });
  r.elevated = eight(o.elevated, (x): x is boolean => typeof x === 'boolean') ?? r.elevated;
  if (o.mark === 0 || o.mark === 1) r.mark = o.mark;
  r.classic = eight(o.classic, isKarma) ?? r.classic;
  if (o.live === 'classic' || o.live === 'new') r.live = o.live;
  return r;
}

/** A save's record from before there was one (the spec's "Two systems"): 35 for the Avatar's class's virtue, 20 the rest. */
export const startsForClass = (cls: number): number[] => Array.from({ length: VIRTUES }, (_, v) => (v === cls ? 35 : 20));
