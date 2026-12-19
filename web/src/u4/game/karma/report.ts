/**
 * karma/report.ts
 *
 * A virtue's karma worked out in full (the spec's "The report"), from the record alone: Classic's number beside the
 * new meter, each part's held (once-only and incidental), offer, bar, fill and share, the good against the start, the
 * debt's entries, the skull's mark, the counters, and - for the report tool, not the cheat's one-line readout - every source with its
 * amount; and the flags for what cannot happen. The cheats' Karma readout (cheats.ts) and `tools/u4/karma-report.ts`
 * both print it.
 */

import { debtOf, FLOOR, readVirtue, type PoolReading } from './model.ts';
import type { KarmaRecord } from './record.ts';
import type { Sources } from './sources.ts';

/** A number for the working: whole, or to two places. */
const fig = (n: number): string => (Number.isInteger(n) ? `${n}` : n.toFixed(2));

const poolWorking = (name: string, p: PoolReading): string =>
  `${name}: once ${fig(p.once)}, incidental ${fig(p.incidental)}, offered ${fig(p.offered)}, open ${fig(p.open)}, bar ${fig(p.bar)}, fill ${fig(p.fill)}, share ${fig(p.share)}.`;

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
  const debt = Object.entries(rec.debt[v] ?? {});
  const lines = [
    `${name}: Classic ${classic}, meter ${r.meter}${rec.elevated[v] ? ' (elevated)' : ''}.`,
    poolWorking('Word', r.word),
    poolWorking('Action', r.action),
    poolWorking('Deed', r.deed),
    `Good ${fig(r.good)} (start ${rec.starts[v]}), debt ${fig(r.debt)}, mark ${r.mark}.`,
    `Debt: ${debt.length ? debt.map(([k, n]) => `${k} ${fig(n)}`).join(', ') : 'none'}.`,
    `Counters: ${Object.entries(rec.counts)
      .map(([k, n]) => `${k} ${n}`)
      .join(', ')}.`,
  ];
  if (!withSources) return lines;
  lines.push('Sources:');
  for (const s of src.all) {
    const own = s.pays.find(([pv]) => pv === v);
    const extra = s.bonusPays?.find(([pv]) => pv === v);
    const lift = s.boostPays?.find(([pv]) => pv === v);
    if (!own && !extra) continue;
    const pts = (own?.[1] ?? 0) + (extra?.[1] ?? 0) + (lift?.[1] ?? 0);
    const state = rec.done.includes(s.id) ? 'done' : rec.forfeit.includes(s.id) ? 'forfeit' : 'open';
    const notes = [
      s.pool,
      ...(s.bonus || !own ? ['bonus'] : []),
      ...(s.incidental ? ['incidental'] : []),
      ...(s.late ? ['late'] : []),
    ].join(', ');
    lines.push(`  [${state}] ${s.id} ${fig(pts * (s.weight ?? 1))} (${notes}) ${s.label}`);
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
    // Worked out unclamped (readVirtue clamps what it reads): what the record holds, as it would add up.
    const s = rec.starts[v];
    if (s < 0 || s > 7.5) out.push(`${n}: start ${fig(s)} outside 0..7.5`);
    const meter = Math.round(r.good - debtOf(rec, v) - r.mark);
    if (meter < FLOOR) out.push(`${n}: meter ${meter} under ${FLOOR}`);
    const chest = rec.debt[v]?.townChest ?? 0;
    const chests = rec.counts.townChests ?? 0;
    if (chest > 6 * chests) out.push(`${n}: townChest debt ${fig(chest)} over 6 x ${chests}`);
  }
  return out;
}
