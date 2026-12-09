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
 * The sounds a move asked for, in order: a run of the same one as one sound of so many (a step's clicks: routine 0's
 * argument), and a gate's. Retro flashes the gate's warble about the view as it stood, then - the view drawn at the far
 * gate (`redraw`) - again (C_2A91). Enhanced plays it once and draws the far gate at once, nothing waited for: the trip
 * holds no input up (the owner's, 2026-12-08; it stalled a controller).
 */
export async function moveSounds(g: U4Game, asked: readonly EffectName[], redraw: () => void): Promise<void> {
  for (let i = 0; i < asked.length; ) {
    const name = asked[i];
    let n = 1;
    while (asked[i + n] === name) n++;
    i += n;
    if (name === 'moongate') {
      if (enhanced(g)) {
        void playEffect(g, name).catch(() => undefined);
        redraw();
        continue;
      }
      await warble(g, name);
      redraw();
      await warble(g, name);
    } else await playEffect(g, name, n);
  }
}
