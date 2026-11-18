/**
 * animate.ts
 *
 * Ultima IV's tiles moving in place, a tick at a time (the screen's TileEffects, ui/animate.ts): the water, the lava
 * and the four force fields flow down a row each tick (U4_ANIM.C C_34EA, the graphics driver's animFlow), and the
 * figures' copy of the tiles (from 256, tiles.ts) is kept in step. The campfire's flicker and the flags' flutter come
 * with the art they need checking against (the drivers' animSpit and animFlag).
 */

import type { TileEffects } from '../../ui/animate.ts';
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
