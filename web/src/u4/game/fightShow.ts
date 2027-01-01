/**
 * fightShow.ts
 *
 * What a fight shows of what happens in it, beyond the view drawn again and the log (the owner's, 2026-11-23: the
 * fights drew almost nothing). 1985's presentation, in every interface and look: the hit tile (hit_tile) laid on the
 * view square by square along a shot, a blow and a spell's bolt, and on the one struck, each frame the view as it last
 * stood with the tile on it (C_3C54, C_36C7: U4_COMBA.C C_61D1, C_60F1, TryDamage, DrawBlow; U4_AI.C C_978C, C_9BE5,
 * C_96B9, C_9764, CheckJinx; U4_SPELL.C C_6466, SPL_Tremor); the hurt member's row on the panel inverted about the
 * hurt (Gra_11). Enhanced adds Ultima V's on top (its combat.ts hitFlash, victoryTune): a burst on a member hurt and
 * on one who falls.
 *
 * Drawn only where the fight's screen gives a show (play.ts): the rules' code calls these at 1985's drawing points
 * and they do nothing without one - the sims and the tests run as ever. Nothing here spends the game's dice or draws
 * the view by the screen's `draw` (the fuzz's spends its own dice on it).
 */

import { playEffect } from '../audio/effects.ts';
import { enhanced, turnColour } from './enhanced.ts';
import type { Mark } from '../../game/io.ts';
import type { U4Game } from './game.ts';
import { AFTER_STEP_MS, pauseSounds, soundAfter } from './sounding.ts';
import { shotAt, type Shot } from './shots.ts';
import { markSnap } from './snap.ts';

/** What the fight's screen draws for a show (play.ts). */
export interface FightShow {
  /**
   * The view as it was last drawn, with Ultima IV's `tile` on field square (x, y) in place of what stands there; `shot`,
   * what Enhanced draws there in its place (the owner's, 2026-12-07; shots.ts): the party's shot by weapon, or the
   * sphere (4E) as evil's casters cast it, red.
   */
  tile(x: number, y: number, tile: number, shot?: Shot): void;
  /**
   * A swing at field square (x, y) - C_61D1's and C_9BE5's blow (0x4D), hit or miss: in Retro 1985's, in place of who
   * stands there; in Enhanced laid over them, who never seem gone for it (the owner's, 2026-12-10).
   */
  blow(x: number, y: number): void;
  /** The view as it was last drawn, nothing laid on it. */
  view(): void;
  /** The view drawn afresh from the fight as it stands now (C_3C54 with hit_tile 0). */
  clear(): void;
  /** Member `i`'s row on the party panel inverted; again, put back (Gra_11). */
  row(i: number): void;
}

/** Whatever carries a show: a fight's screen (combat.ts CombatView), a spell's (spellCard.ts MagicView). */
export interface Shows {
  show?: FightShow | undefined;
}

/** A square of a missile's or a bolt's flight, in ms. */
export const SQUARE_MS = 35;
/** A blow's square (0x4D) before the hit or the miss. */
export const BLOW_MS = 70;
/** The least a hit tile is shown: its sounds play while it is. */
export const HIT_MS = 110;
/** A burst's frame (Ultima V's HIT_FRAME_MS): three, growing. */
export const BURST_MS = 60;
/** A foe's step seen before the next foe's turn; the foes' half's steps at most this in all. */
export const FOE_STEP_MS = 60;
export const FOES_STEPS_MS = 480;
/** A foe falling asleep pulsed (Enhanced); the spell's pulses at most this in all. */
export const SLEPT_MS = 80;
export const SLEEPS_MS = 640;
/** A room's changed squares blinked (`clicked`): so many times, each half so long. */
export const CLICK_BLINKS = 3;
export const CLICK_MS = 110;
/** Victory's cue (Enhanced). */
export const VICTORY_MS = 500;

/** A foe's step's beat in a half of `foes` foes: FOE_STEP_MS, less where so many would make the half drag. */
export const stepBeat = (foes: number): number => Math.min(FOE_STEP_MS, Math.floor(FOES_STEPS_MS / Math.max(foes, 1)));

/**
 * The tile flown along `squares` (field squares, in order), a square at a time; `shot`, the shot Enhanced draws in its
 * place (shots.ts), each square's frame from `from` - where it was loosed (the first square's, where none is given).
 */
export async function fly(
  g: U4Game,
  view: Shows,
  squares: readonly (readonly [number, number])[],
  tile: number,
  shot: Shot['kind'] | null = null,
  from: readonly [number, number] | undefined = squares[0],
): Promise<void> {
  const show = view.show;
  if (!show) return;
  for (const [x, y] of squares) {
    show.tile(x, y, tile, shot && from ? shotAt(shot, from, x, y) : undefined);
    await g.p.sleep(SQUARE_MS);
  }
}

/** What is shown held: till the sounds started so far have played (sounding.ts), and for `ms` at the least. */
export async function shownFor(g: U4Game, view: Shows, ms: number): Promise<void> {
  if (!view.show) return;
  await Promise.all([g.sounding, g.p.sleep(ms)]);
}

/** Enhanced: Ultima V's burst over field square (x, y), growing over three frames, then taken away - red, or blue for magic. */
export async function burst(g: U4Game, view: Shows, x: number, y: number, magic: boolean): Promise<void> {
  const d = g.draw;
  if (!view.show || !enhanced(g) || !d.burst) return;
  for (let frame = 1; frame <= 3; frame++) {
    d.burst(x, y, frame, magic);
    await g.p.sleep(BURST_MS);
  }
  d.burst(x, y, 0, magic);
}

/**
 * A member struck (C_96B9's, C_9764's): their row inverted on the panel, `tile` (0 none: a blow's hurt) on them, the
 * hurt's sounds played - with Enhanced's burst where it does `harm` - then the row put back and the view afresh.
 */
export async function hurtShown(g: U4Game, view: Shows, m: number, tile: number, harm: boolean, shot?: Shot): Promise<void> {
  const show = view.show;
  const at = g.battle?.party[m];
  if (!show || !at) return;
  show.row(m);
  if (tile) show.tile(at.x, at.y, tile, shot);
  await Promise.all([shownFor(g, view, HIT_MS), harm ? burst(g, view, at.x, at.y, false) : undefined]);
  show.row(m);
  show.clear();
}

/**
 * A room's trigger stepped on, its squares `changed` (the owner's, 2027-01-01; Story and Modern): "You hear a click..."
 * and its sound, a moment after the step's own, the squares blinking as they now are. 1985 changed them without a
 * word, which read as a fault; one line for all of them, a way opened, a wall or a hazard alike.
 */
export async function clicked(
  g: U4Game,
  view: Shows & { say(text: string): void },
  changed: readonly (readonly [number, number])[],
): Promise<void> {
  view.say('You hear a click...');
  pauseSounds(g, AFTER_STEP_MS);
  soundAfter(g, 'roomClick');
  const show = view.show;
  if (!show) return;
  show.clear();
  for (let n = 0; n < CLICK_BLINKS; n++) {
    for (const [x, y] of changed) g.draw.invert(8 + x * 16, 8 + y * 16, 23 + x * 16, 23 + y * 16);
    await g.p.sleep(CLICK_MS);
    show.view();
    await g.p.sleep(CLICK_MS);
  }
}

/** One who falls at (x, y), still in sight: Enhanced's burst over them, then the view afresh - gone (1985 leaves no corpse). */
export async function fall(g: U4Game, view: Shows, x: number, y: number, magic: boolean): Promise<void> {
  if (!view.show) return;
  await burst(g, view, x, y, magic);
  view.show.clear();
}

/**
 * A fight's marks, drawn over every view of it (play.ts, as Ultima V's drawCombatMarks): in Enhanced the member whose
 * turn it is marked round in their bar's colour (Ultima V's Standard outline; Retro's panel shows the turn as 1985's),
 * and the foe a snap attack would strike (snap.ts). Kept out of a menu or a box over the view (g.covers).
 */
/** The square each fight's crosshair rests on while it waits (setCrosshair), and its mark, drawn with the fight's marks. */
const crosshairs = new WeakMap<object, { at: [number, number]; mark: Mark }>();

/**
 * The crosshair of `g`'s fight on (x, y), or gone (null): fightMarks draws it with every view of the fight - `mark`
 * 'direction' the arrows round a member while a way is asked (combat.ts getChest).
 */
export function setCrosshair(g: U4Game, at: [number, number] | null, mark: Mark = 'attack'): void {
  const b = g.battle;
  if (!b) return;
  if (at) crosshairs.set(b, { at, mark });
  else crosshairs.delete(b);
}

export function fightMarks(g: U4Game): void {
  const b = g.battle;
  if (!b) return;
  const d = g.draw;
  d.mask?.(g.covers.size > 0 ? [...g.covers.values()] : null);
  try {
    const at = b.turn >= 0 ? b.party[b.turn] : null;
    const aim = crosshairs.get(b);
    if (at) {
      if (enhanced(g)) d.marker?.(at.x, at.y, turnColour(g, b.turn));
      // The snap target, but not while the player aims by hand: the crosshair alone then (the owner's, 2026-12-10).
      if (!aim) markSnap(g, b.turn);
    }
    // The crosshair while one waits (freeAim.ts crosshair): drawn with the view, or the idle's view drawn again wipes it
    // till the next key (the play-test of 2026-12-10: Fireball's crosshair flickered, all but unseen).
    if (aim) d.aim?.(aim.at[0], aim.at[1], aim.mark);
  } finally {
    d.mask?.(null);
  }
}

/** The view's pixels: its 11 squares of 16 from (8, 8) - the play area alone, the panels and the text left as they are. */
const VIEW_PX: readonly [number, number, number, number] = [8, 8, 8 + 11 * 16 - 1, 8 + 11 * 16 - 1];
/** A 4x4 ordered dither: which quarter of the fade each pixel of a 4x4 block goes black in. */
const DITHER = [0, 2, 0, 2, 3, 1, 3, 1, 0, 2, 0, 2, 3, 1, 3, 1];
const FADE_STEP_MS = 90;
const FADE_HOLD_MS = 250;

/**
 * The view faded to black (the altar rooms' crossing into another dungeon: the owner's, 2026-12-11), in every look: a
 * quarter of its pixels at a time by an ordered dither, as the EGA would, then the rest filled, and a moment held.
 * Drawn with the screen's own pen (black), put back after; only the play area, as a box or the text is not.
 */
export async function fadeView(g: U4Game): Promise<void> {
  const d = g.draw;
  const pen = d.pen;
  const [x1, y1, x2, y2] = VIEW_PX;
  d.pen = 0;
  try {
    for (let step = 0; step < 3; step++) {
      for (let y = y1; y <= y2; y++) for (let x = x1; x <= x2; x++) if (DITHER[(y & 3) * 4 + (x & 3)] === step) d.plot(x, y);
      await g.p.sleep(FADE_STEP_MS);
    }
    d.fill(x1, y1, x2, y2);
    await g.p.sleep(FADE_STEP_MS);
  } finally {
    d.pen = pen;
  }
  await g.p.sleep(FADE_HOLD_MS);
}

/**
 * Enhanced: a fight won (Ultima V's victoryTune, its Standard look's pulse) - the view washed bright while the victory
 * effect plays, before the screen cuts back to the map. Remastered plays the effect with no wash: a white flash at the
 * end of every fight was a nuisance there (the owner's, 2026-12-03).
 */
export async function victoryCue(g: U4Game, view: Shows): Promise<void> {
  if (!view.show || !enhanced(g)) return;
  if (g.options.tiles === 'modern-pc') {
    await Promise.all([playEffect(g, 'victory'), g.p.sleep(VICTORY_MS)]);
    return;
  }
  g.draw.pulse?.(null);
  try {
    await Promise.all([playEffect(g, 'victory'), g.p.sleep(VICTORY_MS)]);
  } finally {
    g.draw.unpulse?.();
  }
}

/** Enhanced: each foe the Sleep spell takes (at `squares`) pulsed in turn (Ultima V's spell pulse), a little at a time. */
export async function sleptShown(g: U4Game, view: Shows, squares: readonly [number, number][]): Promise<void> {
  const d = g.draw;
  if (!view.show || !enhanced(g) || !d.pulse || squares.length === 0) return;
  const each = Math.min(SLEPT_MS, Math.floor(SLEEPS_MS / squares.length));
  for (const at of squares) {
    d.pulse(at);
    try {
      await g.p.sleep(each);
    } finally {
      d.unpulse?.();
    }
  }
}
