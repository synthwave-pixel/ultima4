/**
 * freeAim.ts
 *
 * Ranged: Ultima V, the party's side (ranged.ts; docs/superpowers/specs/2026-12-02-u4-ranged-u5-design.md): the foes a
 * member's weapon reaches on any side - within its range (Ultima V's, ranged.ts WEAPON_RANGE), a blow on all eight
 * neighbours, a shot past nothing that blocks; the crosshair that picks a square (Ultima V's aim: the d-pad within the
 * range, LB and RB from foe to foe, A strikes, B backs out); and the strike at a square - a blow, or a shot that rolls
 * to hit (Ultima IV's memberHits) and, missing, lands on a square beside (ranged.ts scatter), striking whoever is there.
 */

import { creatureName } from '../data/avatarExe.ts';
import { K, Pad } from '../../game/io.ts';
import { memberDamage, memberHits } from './blows.ts';
import { foeAt, hurtMember, keepsLast, memberAt, missed, tryDamage, unstruck, wake, type CombatView } from './combat.ts';
import { BLOW_MS, fall, fly, hurtShown, setCrosshair } from './fightShow.ts';
import { shotOf } from './shots.ts';
import type { U4Game } from './game.ts';
import { clearLine, distance, flightSquares, lineSquares, scatter, WEAPON_RANGE } from './ranged.ts';
import { soundAfter } from './sounding.ts';

const DAGGER = 2;
const OIL = 9;
const HALBERD = 10;
const MAGIC_AXE = 11;
const MAGIC_WAND = 14;
const BLOW_TILE = 0x4d;
const MAGIC_TILE = 0x4e;
const HIT_TILE = 0x4f;
const FIRE = 0x46;

/** How far member `i` strikes: their weapon's range - a last dagger or oil kept (Story, Modern) at arm's length alone. */
export function reachOf(g: U4Game, i: number): number {
  if (keepsLast(g, i)) return 1;
  return WEAPON_RANGE[g.s.members[i].weapon] ?? 1;
}

/** Ground a blow enters at (x, y): not what nothing strikes (a mountain, a wall), but a room's secret door. */
function strikable(g: U4Game, x: number, y: number): boolean {
  const t = g.battle!.field[y * 11 + x];
  return t === 0x49 || !unstruck(t);
}

/**
 * Whether member `i` strikes (x, y) from where they stand: within their reach, not their own square; a blow beside (all
 * eight) or the halberd's two needing no line - it strikes over what is between, as Ultima V's - a shot a clear one.
 */
export function canStrike(g: U4Game, i: number, x: number, y: number): boolean {
  const at = g.battle!.party[i];
  if (!at) return false;
  const d = distance(at.x, at.y, x, y);
  if (d === 0 || d > reachOf(g, i)) return false;
  if (d <= 1 || (g.s.members[i].weapon === HALBERD && !keepsLast(g, i))) return strikable(g, x, y);
  return clearLine(g.battle!, at.x, at.y, x, y);
}

/** The foes member `i` strikes from where they stand: the nearest first, the weaker of two as near. */
export function freeTargets(g: U4Game, i: number): number[] {
  const b = g.battle!;
  const at = b.party[i];
  if (!at) return [];
  const out: number[] = [];
  b.foes.forEach((f, j) => {
    if (f && canStrike(g, i, f.x, f.y)) out.push(j);
  });
  const dist = (j: number): number => distance(at.x, at.y, b.foes[j]!.x, b.foes[j]!.y);
  return out.sort((a, c) => dist(a) - dist(c) || b.foes[a]!.hp - b.foes[c]!.hp);
}

const MOVES: Partial<Record<number, [number, number]>> = { [K.Up]: [0, -1], [K.Down]: [0, 1], [K.Left]: [-1, 0], [K.Right]: [1, 0] };

/**
 * Ultima V's crosshair (COMSUBS_0504), from member `i`: a square chosen within `range` of them, from `start` (else their
 * own) - the d-pad or arrows moving it, never past the range nor off the field; LB and RB to the last or next of
 * `targets` (foe indexes); A, Enter or X choosing it; B, Escape or Space none. Drawn with the fight's target mark;
 * `rest` told of each square it rests on (combat.ts aimAttack: Modern's Attack! on an innocent).
 */
export async function crosshair(
  g: U4Game,
  view: CombatView,
  i: number,
  range: number,
  key: () => Promise<number>,
  start: [number, number] | null,
  targets: number[] = freeTargets(g, i),
  rest?: (x: number, y: number) => void,
): Promise<[number, number] | null> {
  const b = g.battle!;
  const at = b.party[i]!;
  let [x, y] = start ?? [at.x, at.y];
  try {
    for (;;) {
      // Drawn with the fight's marks (fightShow.ts fightMarks), with this view and every one drawn again while it waits.
      setCrosshair(g, [x, y]);
      view.draw();
      rest?.(x, y);
      const k = await key();
      if (k === Pad.A || k === K.Enter || k === Pad.X) return [x, y];
      if (k === Pad.B || k === K.Escape || k === K.Space) return null;
      const move = MOVES[k];
      if (move) {
        const [nx, ny] = [x + move[0], y + move[1]];
        if (nx >= 0 && ny >= 0 && nx <= 10 && ny <= 10 && distance(at.x, at.y, nx, ny) <= range) [x, y] = [nx, ny];
        continue;
      }
      if ((k === Pad.LB || k === Pad.RB) && targets.length) {
        const now = targets.findIndex((j) => b.foes[j]?.x === x && b.foes[j]?.y === y);
        const step = k === Pad.RB ? 1 : -1;
        // From a square no foe stands on, RB to the first, LB to the last.
        const next = targets[now < 0 ? (step > 0 ? 0 : targets.length - 1) : (now + step + targets.length) % targets.length];
        const f = b.foes[next];
        if (f) [x, y] = [f.x, f.y];
      }
    }
  } finally {
    setCrosshair(g, null);
  }
}

/**
 * Member `i`'s strike at (x, y), Ultima V's way. A blow - a weapon held, a dagger beside, the halberd's reach, a last
 * weapon kept: on the square, 1985's TryDamage on the foe there, else "Missed!". A shot - the sling, the bows, the
 * wand, the axes, a dagger or oil thrown (spent, as C_60F1 spends them): rolled to hit first (memberHits), a miss
 * landing beside (scatter); flown there, the foe there struck (the roll made), a member there hurt by it - no XP, no
 * karma: a stray shot - else "Missed!"; oil sets the ground it lands on alight; the magic axe comes back.
 */
export async function attackAt(g: U4Game, view: CombatView, i: number, x: number, y: number): Promise<void> {
  soundAfter(g, 'partyAttack'); // sound(4): a blow, a shot, or a swing at nothing
  const b = g.battle!;
  const at = b.party[i]!;
  const m = g.s.members[i];
  const w = m.weapon;
  const kept = keepsLast(g, i);
  if (kept && w === OIL) view.say(`Last ${g.data.exe.weaponNames[w]} kept`);
  const d = distance(at.x, at.y, x, y);
  const shot = !kept && (w === DAGGER ? d > 1 : g.data.exe.weaponRanged[w] !== 0);
  if (!shot) {
    view.show?.tile(x, y, BLOW_TILE);
    if (view.show) await g.p.sleep(BLOW_MS);
    // Ground no blow enters (a zorn on a mountain): missed, as 1985's nextSquare - the crosshair may rest anywhere.
    const f = strikable(g, x, y) ? foeAt(b, x, y) : -1;
    if (f >= 0) return tryDamage(g, view, i, f);
    // As C_61D1's: the last dagger kept said where the blow finds no foe.
    if (w === DAGGER && kept) view.say(`Last ${g.data.exe.weaponNames[w]} kept`);
    return missed(g, view, i, x, y);
  }
  if (w === DAGGER || w === OIL) {
    if (g.s.weapons[w] === 0) {
      m.weapon = 0;
      view.say('Last one!');
    } else g.s.weapons[w]--;
  }
  const hits = memberHits(m.dex, g.random(0, 255));
  const [tx, ty] = hits ? [x, y] : scatter(b, x, y, at.x, at.y, () => g.random(0, 255));
  const squares = flightSquares(b, at.x, at.y, tx, ty);
  const [lx, ly] = squares.at(-1) ?? [at.x, at.y];
  await fly(g, view, squares, w === MAGIC_WAND ? MAGIC_TILE : BLOW_TILE, shotOf(w), [at.x, at.y]);
  const flown = squares.length;
  // The weapon as it is now: the last oil thrown in Classic leaves the hand empty, and sets nothing alight (C_60F1's).
  if (m.weapon === OIL && b.field[ly * 11 + lx] >= 0x03) b.field[ly * 11 + lx] = FIRE;
  const foe = foeAt(b, lx, ly);
  const member = memberAt(b, lx, ly);
  if (foe >= 0) await tryDamage(g, view, i, foe, true);
  else if (member >= 0 && member !== i) await stray(g, view, i, member);
  else missed(g, view, i, lx, ly);
  // The magic axe back along the line it flew (DrawBlow's, two squares or more).
  if (view.show && m.weapon === MAGIC_AXE && flown >= 2) {
    await fly(g, view, lineSquares(lx, ly, at.x, at.y), BLOW_TILE, 'axe', [lx, ly]);
    view.show.clear();
  }
}

/**
 * A member's stray shot on member `j`: the weapon's blow on them - "<name> Hit!", killed "<name> is Killed!" and their
 * death's sound, a sleeper hurt woken in Story and Modern - no karma, no experience: an accident.
 */
async function stray(g: U4Game, view: CombatView, i: number, j: number): Promise<void> {
  const m = g.s.members[i];
  const hurt = g.s.members[j];
  const damage = memberDamage(m.str, g.data.exe.weaponValues[m.weapon], () => g.random(0, 255));
  view.say(`${hurt.name} Hit!`);
  soundAfter(g, 'memberHurt');
  await hurtShown(g, view, j, HIT_TILE, damage > 0);
  const { x, y } = g.battle!.party[j]!;
  if (hurtMember(g, j, damage)) {
    view.say(`${hurt.name} is Killed!`);
    soundAfter(g, 'death', hurt.sex.charCodeAt(0));
    await fall(g, view, x, y, false);
  } else if (damage > 0 && hurt.status === 'S' && g.options.rules !== 'classic') wake(g, j); // as a foe's blow (foes.ts)
  view.panel();
}

/** What the crosshair rests on, said after "Attack: ": the foe's 1985 name, a member's, or nothing. */
export function aimedAt(g: U4Game, x: number, y: number): string {
  const b = g.battle!;
  const f = foeAt(b, x, y);
  if (f >= 0) return creatureName(g.data.exe, b.foes[f]!.tile);
  const j = memberAt(b, x, y);
  return j >= 0 ? g.s.members[j].name : '';
}
