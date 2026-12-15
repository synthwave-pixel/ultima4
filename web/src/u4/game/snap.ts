/**
 * snap.ts
 *
 * Ultima V's snap attacks, for Ultima IV's one weapon and four ways: the foe a member's weapon reaches each way
 * (combat.ts reachFoe), the nearest first and the weaker of two as near; the foe struck last kept while it stands; X
 * strikes it, LB and RB go round the others. Its mark, with the Snap targets setting, the Standard look's small arrows.
 */

import type { Dir } from './move.ts';
import { DIRS } from './move.ts';
import { reachFoe } from './combat.ts';
import { freeTargets } from './freeAim.ts';
import { rangedU5 } from './ranged.ts';
import type { U4Game } from './game.ts';

export interface SnapTarget {
  /** The way struck (Ranged: Ultima IV); none in Ranged: Ultima V, where the foe's square is struck (freeAim.ts). */
  d?: Dir;
  foe: number;
}

/** Each foe member `i` reaches, one a way: the nearest first, the weaker of two as near. */
export function snapTargets(g: U4Game, i: number): SnapTarget[] {
  const b = g.battle!;
  const at = b.party[i];
  if (!at) return [];
  if (rangedU5(g)) return freeTargets(g, i).map((foe) => ({ foe }));
  const out: SnapTarget[] = [];
  for (const d of DIRS) {
    const foe = reachFoe(g, i, d);
    if (foe >= 0 && !out.some((t) => t.foe === foe)) out.push({ d, foe });
  }
  const dist = (t: SnapTarget): number => Math.abs(b.foes[t.foe]!.x - at.x) + Math.abs(b.foes[t.foe]!.y - at.y);
  return out.sort((a, c) => dist(a) - dist(c) || b.foes[a.foe]!.hp - b.foes[c.foe]!.hp);
}

/** The foe X would strike for member `i`: the one struck last while it stands in reach, else the first of them. */
export function snapTarget(g: U4Game, i: number): SnapTarget | null {
  const all = snapTargets(g, i);
  return all.find((t) => t.foe === g.battle!.snap) ?? all[0] ?? null;
}

/** LB, RB: the next or the last of the foes member `i` reaches, kept as the target. */
export function cycleSnap(g: U4Game, i: number, step: 1 | -1): void {
  const all = snapTargets(g, i);
  if (!all.length) return;
  const now = snapTarget(g, i)!;
  const at = all.findIndex((t) => t.foe === now.foe);
  g.battle!.snap = all[(at + step + all.length) % all.length].foe;
}

/** The target's mark (Snap attacks on: Snap targets follows it, the owner's 2026-12-15): small arrows round its square. */
export function markSnap(g: U4Game, i: number): void {
  if (!g.options.autoAim) return;
  const t = snapTarget(g, i);
  const f = t && g.battle!.foes[t.foe];
  if (f) g.draw.aim?.(f.x, f.y, undefined, true);
}
