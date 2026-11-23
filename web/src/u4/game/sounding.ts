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
import { enhanced, remastered } from './enhanced.ts';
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

/** A timer tick (Ultima V's effects.ts TICK_MS: the PC's 18.2 a second), the pace of the gate's reveal and sinking. */
const TICK_MS = 1000 / 18.2;
/** The gate open (C_39BA's tile), its three rising frames below it, and the grass it stands on. */
const GATE_OPEN = 0x43;
const GRASS = 0x04;
/** The party's square in the view. */
const MIDDLE = 5;

/**
 * Ultima V's moongate (moongate.ts moongateTravel) at view square (5, 5), the party drawn standing on the gate: the
 * gate's tile drawn in over the party a pixel at a time (effects.ts reveal's pace, eight a tick), then the gate sinking
 * into the grass - in Remastered a row at a time (Draw.moongate, two ticks a row, as Ultima V's), in another look
 * through Ultima IV's own rising frames turned about (0x42 to 0x40, four ticks each) - and the grass.
 */
export async function gateSinks(g: U4Game): Promise<void> {
  const d = g.draw;
  const r = remastered(g);
  const art = (t: number): number => (r ? r.tileOf[t] : t);
  const gate = art(GATE_OPEN);
  for (let step = 0; step < 0x100; ) {
    for (let k = 0; k < 8; k++) d.revealStep(gate, MIDDLE, MIDDLE, step++);
    await g.p.sleep(TICK_MS);
  }
  if (r) {
    for (let rows = 15; rows > 0; rows--) {
      d.moongate(rows, 'grass', MIDDLE, MIDDLE);
      await g.p.sleep(TICK_MS * 2);
    }
  } else {
    for (let t = GATE_OPEN - 1; t >= GATE_OPEN - 3; t--) {
      d.tile(t, MIDDLE, MIDDLE);
      await g.p.sleep(TICK_MS * 4);
    }
  }
  d.tile(art(GRASS), MIDDLE, MIDDLE);
}

/**
 * The sounds a move asked for, in order: a run of the same one as one sound of so many (a step's clicks: routine 0's
 * argument), and a gate's warble about the view as it stood, then - the view drawn at the far gate (`redraw`) - again
 * (C_2A91). Retro flashes both (1985's). Enhanced, given `gate` (which draws the view with the party on the gate it
 * stepped into), shows the party taken into the gate and the gate sinking as Ultima V's (gateSinks) while the first
 * sounds, waited out, and the second with a moment's pulse; the trip itself as 1985's, already made.
 */
export async function moveSounds(g: U4Game, asked: readonly EffectName[], redraw: () => void, gate?: () => void): Promise<void> {
  for (let i = 0; i < asked.length; ) {
    const name = asked[i];
    let n = 1;
    while (asked[i + n] === name) n++;
    i += n;
    if (name === 'moongate') {
      if (gate && enhanced(g)) {
        const sound = playEffect(g, name);
        gate();
        await gateSinks(g);
        await sound;
      } else await warble(g, name);
      redraw();
      await warble(g, name);
    } else await playEffect(g, name, n);
  }
}
