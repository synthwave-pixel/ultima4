/**
 * karma/report.ts
 *
 * A virtue's karma worked out in full (the spec's "The report"), from the record alone: Classic's number beside the
 * new meter, each pool's raw, offer, bar, fill and surplus, the actions' A against the start, the debt's entries, the
 * skull's mark, the counters, and - for the report tool, not the cheat's one-line readout - every source with its
 * amount; and the flags for what cannot happen. The cheats' Karma readout (cheats.ts) and `tools/u4/karma-report.ts`
 * both print it.
 */

import { readVirtue, type PoolReading } from './model.ts';
import type { KarmaRecord } from './record.ts';
import type { Sources } from './sources.ts';

/** A number for the working: whole, or to two places. */
const fig = (n: number): string => (Number.isInteger(n) ? `${n}` : n.toFixed(2));

const poolWorking = (name: string, p: PoolReading): string =>
  `${name}: raw ${fig(p.raw)}, offered ${fig(p.offered)}, open ${fig(p.open)}, bar ${fig(p.bar)}, fill ${fig(p.fill)}, share ${fig(p.share)}, surplus ${fig(p.surplus)}.`;

/** Everything that decides one virtue's meter, named: the lines of its working (the sources', if `withSources`, last). */
export function virtueWorking(
  rec: KarmaRecord,
  src: Sources,
  v: number,
  avatarClass: number,
  name: string,
  classic: number,
  withSources = false,
): string[] {
  const r = readVirtue(rec, src, v, avatarClass);
  const a = r.action;
  const debt = Object.entries(rec.debt[v] ?? {});
  const lines = [
    `${name}: Classic ${classic}, meter ${r.meter}${rec.elevated[v] ? ' (elevated)' : ''}.`,
    poolWorking('Word', r.word),
    `Action: A ${fig(a.A)} (start ${rec.starts[v]}), share ${fig(a.share)}, debt ${fig(a.debt)}${a.fill === undefined ? `, earned ${fig(rec.earned[v])}` : `, fill ${fig(a.fill)}`}, surplus ${fig(a.surplus)}.`,
    poolWorking('Deed', r.deed),
    `Surplus left ${fig(r.surplus)}, mark ${r.mark}.`,
    `Debt: ${debt.length ? debt.map(([k, n]) => `${k} ${fig(n)}`).join(', ') : 'none'}.`,
    `Counters: ${Object.entries(rec.counts)
      .map(([k, n]) => `${k} ${n}`)
      .join(', ')}.`,
  ];
  if (!withSources) return lines;
  lines.push('Sources:');
  for (const s of src.all) {
    const pay = s.pays.find(([pv]) => pv === v);
    if (!pay) continue;
    const state = rec.done.includes(s.id) ? 'done' : rec.forfeit.includes(s.id) ? 'forfeit' : 'open';
    const notes = [s.pool, ...(s.bonus ? ['bonus'] : []), ...(s.late ? ['late'] : [])].join(', ');
    lines.push(`  [${state}] ${s.id} ${fig(pay[1] * (s.weight ?? 1))} (${notes}) ${s.label}`);
  }
  return lines;
}

/** What cannot happen in a record, each said; none if it is sound. */
export function karmaFlags(rec: KarmaRecord, src: Sources, avatarClass: number, names: readonly string[]): string[] {
  const out: string[] = [];
  // The ids the record holds: every once-only source, forfeit word and ask kept (`x:` keys are wrongs, held by no table).
  for (const id of [...rec.done, ...rec.forfeit]) if (!id.startsWith('x:') && !src.byId.has(id)) out.push(`unknown source id ${id}`);
  for (let v = 0; v < 8; v++) {
    const r = readVirtue(rec, src, v, avatarClass);
    const n = names[v] ?? `virtue ${v}`;
    if (r.action.A < -33 || r.action.A > 37) out.push(`${n}: actions ${fig(r.action.A)} outside -33..37`);
    const ok = rec.elevated[v] ? r.meter === 0 : r.meter >= 1 && r.meter <= 99;
    if (!ok) out.push(`${n}: meter ${r.meter} outside 1..99`);
    const chest = rec.debt[v]?.townChest ?? 0;
    const chests = rec.counts.townChests ?? 0;
    if (chest > 3 * chests) out.push(`${n}: townChest debt ${fig(chest)} over 3 x ${chests}`);
  }
  return out;
}
