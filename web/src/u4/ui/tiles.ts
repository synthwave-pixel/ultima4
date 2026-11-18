/**
 * tiles.ts
 *
 * Ultima IV's tiles as the engine's screen takes a tile set (ui/screen.ts, framebuffer.ts): 4 bits a pixel, the left
 * in the high nibble, 128 bytes a tile - SHAPES.EGA's own packing, so its bytes go in as they are. The screen holds
 * 512 tiles and draws a figure as tile 0x100 + n (Ultima V's actors), so tiles 0-255 are given again from 256: a
 * figure n draws as Ultima IV's tile n.
 */

import type { GameFiles } from '../../data/files.ts';
import { sized } from '../data/shapes.ts';

export const TILE_BYTES = 128;

export function u4Tiles(files: GameFiles): Uint8Array {
  const shapes = sized(files, 'SHAPES.EGA', 256 * TILE_BYTES);
  const tiles = new Uint8Array(512 * TILE_BYTES);
  tiles.set(shapes);
  tiles.set(shapes, 256 * TILE_BYTES);
  return tiles;
}
