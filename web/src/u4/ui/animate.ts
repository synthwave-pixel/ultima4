/**
 * animate.ts
 *
 * Ultima IV's tiles moving in place, a tick at a time (the screen's TileEffects, ui/animate.ts): the water, the lava
 * and the four force fields flow down a row each tick (U4_ANIM.C C_34EA, the graphics driver's animFlow), and the
 * figures' copy of the tiles (from 256, tiles.ts) is kept in step. The campfire's flicker and the flags' flutter come
 * with the art they need checking against (the drivers' animSpit and animFlag).
 */

import { TileAnimator, type TileEffects } from '../../ui/animate.ts';
import { TILE_BYTES } from './tiles.ts';

/** Deep, shallow and shoal water, the four fields (poison, energy, fire, sleep), and lava. */
export const FLOWING = [0x00, 0x01, 0x02, 0x44, 0x45, 0x46, 0x47, 0x4c];

const ROW = TILE_BYTES / 16;

export class U4TileEffects implements TileEffects {
  constructor(private readonly tiles: Uint8Array) {}

  tick(): void {
    const t = this.tiles;
    for (const n of FLOWING) {
      const at = n * TILE_BYTES;
      // The bottom row comes round to the top.
      const last = t.slice(at + 15 * ROW, at + 16 * ROW);
      t.copyWithin(at + ROW, at, at + 15 * ROW);
      t.set(last, at);
      t.copyWithin(256 * TILE_BYTES + at, at, at + TILE_BYTES);
    }
  }

  /** Ultima IV's tiles hold no clock. */
  setClock(): void {}
}

/**
 * A look's own tiles, a byte a pixel (256 to a tile: pcLooks.ts tilePixels), flowing as U4TileEffects flows the EGA's -
 * the same tiles, a row down at each tick, ticked with it (U4Animator) so the two stay in step: the look's art draws a
 * tile again when the EGA's changes (StandardArt.useDerived), from these.
 */
export class PixelFlow implements TileEffects {
  constructor(private readonly pixels: Uint8Array) {}

  tick(): void {
    const t = this.pixels;
    for (const n of FLOWING) {
      const at = n * 256;
      const last = t.slice(at + 15 * 16, at + 256);
      t.copyWithin(at + 16, at, at + 15 * 16);
      t.set(last, at);
    }
  }

  setClock(): void {}
}

/**
 * The screen's animator for Ultima IV (Screen's `animator`): Ultima IV's own effects on the screen's tiles, and once
 * Remastered is made Ultima V's own (ui/animate.ts TileAnimator) beside them, on the buffer Remastered's originals are
 * derived from (U4Remastered.tiles) - its waters, lava and fields moving as Ultima V's Remastered moves them.
 */
export class U4Animator implements TileEffects {
  private remastered: TileAnimator | null = null;
  /** The period looks' own tiles, each made look's (looks.ts), moving in step with Ultima IV's. */
  private readonly looks: TileEffects[] = [];

  constructor(private readonly own: TileEffects) {}

  /** Remastered's tiles moving too, from now on: `baked`, the buffer its originals are drawn from. */
  animate(baked: Uint8Array): void {
    this.remastered = new TileAnimator(baked);
  }

  /** A made look's own tiles moving too, from now on (PixelFlow, 10b's and 10c's own). */
  add(effects: TileEffects): void {
    this.looks.push(effects);
  }

  tick(): void {
    this.own.tick();
    for (const e of this.looks) e.tick();
    this.remastered?.tick();
  }

  setClock(hour: number, minute: number): void {
    this.own.setClock(hour, minute);
    for (const e of this.looks) e.setClock(hour, minute);
    this.remastered?.setClock(hour, minute);
  }
}
