/**
 * sounding.ts
 *
 * How Ultima IV's rules sound their effects (the map, audio/soundMap.ts; played by audio/effects.ts playEffect) where
 * a plain call will not do: a spell's or a gate's warble over the view flashed (Gra_09: in Retro inverted while it
 * sounds, as 1985's; in Enhanced a moment's pulse, as Ultima V's); the sounds of a rule that cannot wait (a synchronous one: a whirlpool, everyone struck), each after the
 * last, held for its caller to wait out; and the sounds a move asked for (move.ts MoveWorld.effect), played after it.
 */

import { playEffect } from '../audio/effects.ts';
import type { EffectName } from '../audio/soundMap.ts';
import { enhanced } from './enhanced.ts';
import type { U4Game } from './game.ts';

/** The view, as the gate's and the shrine's flash invert it (play.ts, shrine.ts). */
const VIEW = [8, 8, 0xb7, 0xb7] as const;
/** How long Enhanced's flash stays: Ultima V's (game/magic.ts SPELL_FLASH_MS), the ultima3 port's pace. */
export const FLASH_MS = 100;

/**
 * The view flashed about a sound (`sound`, started here): in Retro inverted while it sounds, then put back (Gra_09
 * about the sound, as 1985's); in Enhanced, as Ultima V's castEffect, washed half white for a moment (Draw.pulse) - or,
 * in a look without the pulse, inverted for that moment - the sound going on to its end, waited out after.
 */
export async function flash(g: U4Game, sound: () => Promise<void>): Promise<void> {
  const d = g.draw;
  if (!enhanced(g)) {
    d.invert(...VIEW);
    try {
      await sound();
    } finally {
      d.invert(...VIEW);
    }
    return;
  }
  const playing = sound();
  if (d.pulse && d.unpulse) {
    d.pulse(null);
    await g.p.sleep(FLASH_MS);
    d.unpulse();
  } else {
    d.invert(...VIEW);
    await g.p.sleep(FLASH_MS);
    d.invert(...VIEW);
  }
  await playing;
}

/**
 * Effect `name` (a warble: routine 9) with the view flashed about it (flash: in Retro inverted while it sounds, as
 * 1985's). With the effects off it is over at once in Retro, as 1985's with its sound off.
 */
export function warble(g: U4Game, name: EffectName, arg?: number): Promise<void> {
  return flash(g, () => playEffect(g, name, arg));
}

/**
 * Effect `name` from a rule that cannot wait: it sounds after those so started before it, each as long as the map
 * says (a whirlpool's drowning, then everyone struck, then the shake); the caller that can waits them out (`g.sounding`).
 */
export function soundAfter(g: U4Game, name: EffectName, arg?: number): void {
  g.sounding = g.sounding.then(() => playEffect(g, name, arg)).catch(() => undefined);
}

/**
 * How long a burn's sound waits after the step onto the fire or lava (the owner's, 2026-12-14): the step's thump and the
 * damage's are alike and as short, so started together they are heard as one step.
 */
export const AFTER_STEP_MS = 150;

/** The sounds to come (`soundAfter`) held `ms` more: a pause between those started before and after. */
export function pauseSounds(g: U4Game, ms: number): void {
  g.sounding = g.sounding.then(() => g.p.sleep(ms)).catch(() => undefined);
}

/** A shake's step (the view scrolled two pixels, then put back): shakefx's pace. */
const SHAKE_MS = 60;

/**
 * shakefx (C_095E): the view shaken up and down four times (Gra_04, Gra_03), as Ultima V's shakeScreen - its scroll
 * put back from the page kept before it. `moved` hears each step (the Codex's overlay moves its stars with it).
 */
export async function shakeView(g: U4Game, moved?: (dy: number) => void): Promise<void> {
  const d = g.draw;
  d.savePage();
  for (let n = 0; n < 4; n++)
    for (const by of [-2, 2]) {
      d.scroll(...VIEW, by);
      moved?.(by);
      await g.p.sleep(SHAKE_MS);
      d.restorePage();
      moved?.(0);
      await g.p.sleep(SHAKE_MS / 2);
    }
}

/**
 * The shake from a rule that cannot wait (`soundAfter`'s): its clicks (`shakeClicks`, the speaker's) as the view shakes,
 * after the sounds so started before it.
 */
export function shakeAfter(g: U4Game): void {
  g.sounding = g.sounding.then(() => shaken(g)).catch(() => undefined);
}

/** The view shaken (shakeView) to its clicks (`shakeClicks`, the speaker's). */
export async function shaken(g: U4Game): Promise<void> {
  await Promise.all([playEffect(g, 'shakeClicks'), shakeView(g)]);
}

/** How long Enhanced's coloured flash takes to rise and fall away (ui/codexStarsOverlay.ts flashAt's). */
export const TINT_MS = 330;

/** Enhanced's coloured flash (fx.tintFlash): the view, or the whole screen, washed in `colour`. Nothing in Retro. */
export function colourFlash(g: U4Game, colour: number | 'dark', whole: boolean): void {
  if (enhanced(g)) g.p.fx.tintFlash?.(colour, whole);
}

/**
 * Gra_09 from a rule that cannot wait, after the sounds and shakes so started before it: in Retro the view inverted
 * (and the next put back), as 1985's; in Enhanced washed in `colour` for a moment (colourFlash).
 */
export function flashAfter(g: U4Game, colour: number): void {
  g.sounding = g.sounding
    .then(async () => {
      if (!enhanced(g)) return g.draw.invert(...VIEW);
      colourFlash(g, colour, false);
      await g.p.sleep(TINT_MS);
    })
    .catch(() => undefined);
}

/** A timer tick (Ultima V's effects.ts TICK_MS: the PC's 18.2 a second), the pace of the far gate's frames. */
export const TICK_MS = 1000 / 18.2;
/** The open gate (C_39BA's tile) and its rising frames below it, the last (0x40) all but sunk. */
const GATE_OPEN = 0x43;
const GATE_LOW = 0x40;
/** The far gate's dissolving off the party (eight pixels a tick, as Ultima V's reveal: 32 ticks), then its sinking. */
const OVER_TICKS = 32;
const SINK_TICKS = 32;
/** How long the far gate plays, in ticks. */
export const GATE_TICKS = OVER_TICKS + SINK_TICKS;

/**
 * The far gate's frame `ticks` after the party came out of it (Ultima V's moongate, played at the far end: the owner's,
 * 2026-12-08 - by its own clock, whatever the player does meanwhile): its square's ground the gate (`tile`), at first
 * whole and drawn over whoever stands there as well, its pixels from `over` on (the reveal's order, Draw.revealStep:
 * eight gone a tick); then sinking through its own rising frames (0x43 to 0x40, eight ticks each); then null - gone.
 */
export function gateFrame(ticks: number): { over: number | null; tile: number } | null {
  if (ticks >= GATE_TICKS) return null;
  if (ticks < OVER_TICKS) return { over: Math.max(0, Math.floor(ticks)) * 8, tile: GATE_OPEN };
  return { over: null, tile: Math.max(GATE_LOW, GATE_OPEN - Math.floor((ticks - OVER_TICKS) / 8)) };
}

/**
 * The sounds a move asked for, in order: a run of the same one as one sound of so many (a step's clicks: routine 0's
 * argument), and a gate's warble about the view as it stood, then - the view drawn at the far gate (`redraw`) - again
 * (C_2A91). Retro flashes both (1985's). Enhanced, given `gate` (which starts the far gate's own animation, gateFrame,
 * and draws the view there), plays the two warbles one after the other and waits for neither: the gate plays by its
 * own clock and the player goes on at once (the owner's, 2026-12-08: the gate stalled a controller).
 */
export async function moveSounds(g: U4Game, asked: readonly EffectName[], redraw: () => void, gate?: () => void): Promise<void> {
  for (let i = 0; i < asked.length; ) {
    const name = asked[i];
    let n = 1;
    while (asked[i + n] === name) n++;
    i += n;
    if (name === 'moongate') {
      if (gate && enhanced(g)) {
        gate();
        void playEffect(g, name)
          .then(() => playEffect(g, name))
          .catch(() => undefined);
        continue;
      }
      await warble(g, name);
      redraw();
      await warble(g, name);
    } else await playEffect(g, name, n);
  }
}
