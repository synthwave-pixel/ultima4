/**
 * Ultima IV's Remastered art as the app makes it (u4/ui/remastered.ts), from what the repository ships alone - the
 * Standard sheet, the baked Ultima V tiles and the lettering in public/graphics - and the player's own SHAPES.EGA: no
 * Ultima V file read.
 */

import { readFileSync } from 'node:fs';
import { finerFont } from '../../src/ui/loadArt.ts';
import { Framebuffer, HI, HI_WIDTH } from '../../src/ui/framebuffer.ts';
import { CELL, type Manifest } from '../../src/ui/standardArt.ts';
import type { Draw, Effects } from '../../src/game/io.ts';
import { picture } from '../../src/data/images.ts';
import { doubled, restyle, type WallOf } from '../../src/ui/standardPictures.ts';
import { bakedTiles, remasteredArt, type U4Remastered } from '../../src/u4/ui/remastered.ts';
import { makeCorridor, type CorridorTables } from '../../src/u4/ui/corridorArt.ts';
import { ART_MAP, type ArtRow } from '../../src/u4/ui/artMap.ts';
import { NEW_DUNGEON_FILE, NEW_TILES_FILE, newCorridorFrom, newTilesFrom } from '../../src/u4/ui/newArt.ts';
import { decodePng } from '../../tools/png.ts';
import { u4Files } from './helpers.ts';

export const graphic = (file: string): Uint8Array =>
  new Uint8Array(readFileSync(new URL(`../../public/graphics/${file}`, import.meta.url)));
export const manifest = JSON.parse(new TextDecoder().decode(graphic('standard-tiles.json'))) as Manifest;

/**
 * The art made afresh (its own buffers, to animate or change), lettered by the port's font or not, by `map`, with the
 * new art's sheet (u4-new-tiles.png) or without it (every new row its stand-in).
 */
export function makeArt(withLettering = true, map: readonly ArtRow[] = ART_MAP, withNew = true): U4Remastered {
  const png = decodePng(graphic('standard-tiles.png'));
  const baked = decodePng(graphic('u4-u5-tiles.png'));
  const fresh = decodePng(graphic(NEW_TILES_FILE));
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
    map,
    withNew ? newTilesFrom(fresh.data, fresh.width) : null,
  );
}

let made: U4Remastered | undefined;
/** The art, made once for the file's tests that only read it. */
export const testArt = (): U4Remastered => (made ??= makeArt());

/** A Draw's tile, moongate and dressing routed to a real Framebuffer drawing in `r`'s art, as the screen routes them. */
export function framed(draw: Draw, r: U4Remastered, tiles: Uint8Array = new Uint8Array(1024 * 128)): Framebuffer {
  const fb = new Framebuffer(tiles, [{ rows: new Uint8Array(128 * 8) }, { rows: new Uint8Array(128 * 8) }]);
  fb.art = r.art;
  const tile = draw.tile.bind(draw);
  const moongate = draw.moongate.bind(draw);
  const dressAs = draw.dressAs?.bind(draw);
  draw.tile = (t, x, y, ground, place, tint, floor) => {
    tile(t, x, y, ground, place, tint, floor);
    fb.tile(t, 8 + x * 16, 8 + y * 16, undefined, ground, place, tint, floor);
  };
  draw.moongate = (rows, floor, x, y) => {
    moongate(rows, floor, x, y);
    fb.moongateRise(rows, floor === 'brick' ? 0x44 : 0x05, 8 + x * 16, 8 + y * 16);
  };
  draw.dressAs = (d) => {
    dressAs?.(d);
    r.art.dressing = d;
  };
  return fb;
}

/** View square (x, y) as the colour page shows it: CELL by CELL, RGBA in memory order. */
export function squareOf(fb: Framebuffer, x: number, y: number): Uint32Array {
  const out = new Uint32Array(CELL * CELL);
  const page = fb.hi[0];
  const [left, top] = [(8 + x * 16) * HI, (8 + y * 16) * HI];
  for (let r = 0; r < CELL; r++) out.set(page.subarray((top + r) * HI_WIDTH + left, (top + r) * HI_WIDTH + left + CELL), r * CELL);
  return out;
}

let withCorridor: U4Remastered | undefined;
/**
 * The art with its corridor (u4/ui/corridorArt.ts) made from the committed sheet and tables, once: testArt()'s own art
 * and maps, testArt() itself left without one (the line view's tests).
 */
export function testCorridor(): U4Remastered {
  if (!withCorridor) {
    const r = testArt();
    const sheet = decodePng(graphic('u4-u5-dungeon.png'));
    const tables = JSON.parse(new TextDecoder().decode(graphic('u4-u5-dungeon.json'))) as CorridorTables;
    const fresh = decodePng(graphic(NEW_DUNGEON_FILE));
    withCorridor = { ...r, corridor: makeCorridor(r, sheet.data, sheet.width, tables, newCorridorFrom(fresh.data, fresh.width)) };
  }
  return withCorridor;
}

/**
 * Screen.ts's wallOf, copied (screen.ts is shared with Ultima V and keeps it to itself): a wall with a door in it beside
 * the same wall plain, for restyle to find the door. corridorDrawn.test.ts pins the copy to screen.ts's text.
 */
export function wallOf(res: Uint8Array, i: number): WallOf | undefined {
  const twin =
    (i >= 4 && i < 8) || (i >= 0xc && i < 0x10) ? i - 4 : i >= 0x14 && i < 0x18 ? i - 0x14 : i >= 0x18 && i < 0x1c ? i - 0x10 : -1;
  if (twin < 0) return undefined;
  const stone = picture(res, 9);
  if (!stone) return undefined;
  return { plain: picture(res, twin), stone, ahead: (i & 0xf8) === 8 || (i & 0xfc) === 0x18 };
}

/**
 * The view's Draw and Effects routed to a real Framebuffer as the screen routes them below ground in Remastered: the
 * pen's lines, dots and fills; a picture restyled as Screen.styled restyles it (portDungeon: a wall in its dungeon's
 * light, a thing, a creature); the dungeon's light, what gives its own light, the dark.
 */
export function corridorFramed(p: { draw: Draw; fx: Effects }): Framebuffer {
  const fb = new Framebuffer(new Uint8Array(1024 * 128), [{ rows: new Uint8Array(128 * 8) }, { rows: new Uint8Array(128 * 8) }]);
  let tint = 0;
  const d = p.draw;
  Object.defineProperty(d, 'pen', { get: () => fb.pen, set: (c: number) => void (fb.pen = c), configurable: true });
  d.fill = (x1, y1, x2, y2) => fb.fill(x1, y1, x2, y2);
  d.line = (x1, y1, x2, y2) => fb.line(x1, y1, x2, y2);
  d.plot = (x, y) => fb.plot(x, y);
  p.fx.dungeonTint = (n) => void (tint = n);
  p.fx.emit = (on) => fb.emit(on);
  p.fx.darkenUnlit = (x1, y1, x2, y2) => fb.darkenUnlit(x1, y1, x2, y2);
  p.fx.image = (res, i, x, y, flags = 0, style) => {
    const v = picture(res, i);
    if (!v) return;
    if (style === undefined) return fb.image(v, x, y, flags);
    const light = style === 'dungeon' ? tint : 0;
    const px = doubled(restyle(v, style, light, style === 'dungeon' ? wallOf(res, i) : undefined), v.width * 2, v.height * 2);
    fb.image(v, x, y, flags, { kind: 'rgba', px, width: v.width * HI, scale: HI });
  };
  return fb;
}
