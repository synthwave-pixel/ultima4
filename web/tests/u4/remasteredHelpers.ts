/**
 * Ultima IV's Remastered art as the app makes it (u4/ui/remastered.ts), from what the repository ships alone - the
 * Standard sheet, the baked Ultima V tiles and the lettering in public/graphics - and the player's own SHAPES.EGA: no
 * Ultima V file read.
 */

import { readFileSync } from 'node:fs';
import { finerFont } from '../../src/ui/loadArt.ts';
import type { Manifest } from '../../src/ui/standardArt.ts';
import { bakedTiles, remasteredArt, type U4Remastered } from '../../src/u4/ui/remastered.ts';
import { decodePng } from '../../tools/png.ts';
import { u4Files } from './helpers.ts';

export const graphic = (file: string): Uint8Array =>
  new Uint8Array(readFileSync(new URL(`../../public/graphics/${file}`, import.meta.url)));
export const manifest = JSON.parse(new TextDecoder().decode(graphic('standard-tiles.json'))) as Manifest;

/** The art made afresh (its own buffers, to animate or change), lettered by the port's font or not. */
export function makeArt(withLettering = true): U4Remastered {
  const png = decodePng(graphic('standard-tiles.png'));
  const baked = decodePng(graphic('u4-u5-tiles.png'));
  const glyphs = decodePng(graphic('standard-font.png'));
  const count = Math.floor(glyphs.width / 16);
  const raw = new Uint8Array(count * 256);
  for (let g = 0; g < count; g++)
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < 16; x++) raw[g * 256 + y * 16 + x] = glyphs.data[(y * glyphs.width + g * 16 + x) * 4 + 3] > 127 ? 1 : 0;
  const lettering = withLettering ? { font: finerFont(raw, count), runes: null, caps: null } : null;
  return remasteredArt(
    new Uint32Array(png.data.buffer.slice(0)),
    png.width,
    manifest,
    bakedTiles(baked.data, baked.width),
    u4Files().get('SHAPES.EGA'),
    lettering,
  );
}

let made: U4Remastered | undefined;
/** The art, made once for the file's tests that only read it. */
export const testArt = (): U4Remastered => (made ??= makeArt());
