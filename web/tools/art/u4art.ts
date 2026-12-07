/**
 * u4art.ts
 *
 * The new art for Ultima IV's Remastered look (plan 8f; the owner, 2026-11-19: "new art for anything missing"): what
 * Ultima V has no art for, drawn by code and written as sheets the app reads (u4/ui/newArt.ts). No game file is read:
 * the drawings are this folder's code alone.
 *
 *   npm run u4art      (from web/; node --import ./tools/node-ts.mjs tools/art/u4art.ts)
 *
 * Inputs: the drawings - tools/art/u4newTiles.ts (the tiles) and tools/art/u4newCorridor.ts (the corridor's pieces).
 * Steps and outputs, in public/graphics/:
 *   1. u4-new-tiles.png - every tile the art map (u4/ui/artMap.ts) calls `new`, sixteen by sixteen at its Ultima IV
 *      number (16 tiles to a row: 256 by 256), as EGA colours in an indexed PNG; every other tile clear.
 *   2. u4-new-dungeon.png - the corridor's new pieces (u4/ui/newArt.ts NEW_PIECES), as EGA colours, clear where
 *      nothing is drawn.
 *
 * To change one piece of new art:
 *   1. Edit its grid or shape in u4newTiles.ts (a tile) or u4newCorridor.ts (a corridor piece). A tile Ultima V has art
 *      for is not drawn here, but by a ruling (the shallows, `new at 03`): move its row in artMap.ts instead (and
 *      `npm run u4bake`, tools/art/u4bake.ts).
 *   2. Run this tool (`npm run u4art`). To draw a tile that is not yet new, change its row in artMap.ts to `new` first and draw it.
 *   3. Look at it on the preview page (`npm run dev`, then /u4newart.html): Ultima IV's own tile, the stand-in it
 *      replaces and the new art side by side; the corridor's pieces at each depth beside 8e's scaled stand-ins.
 * Then the tests check it: tests/u4/newArt.test.ts that the committed sheets are the drawings (it fails naming a
 * tile until step 2 is run), every `new` row drawn, frames apart, and nothing drawn is Ultima IV's own.
 */

import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { EGA_PALETTE } from '../../src/data/tiles.ts';
import { NEW_DUNGEON_FILE, NEW_DUNGEON_H, NEW_DUNGEON_W, NEW_PIECES, NEW_TILES_COLUMNS, NEW_TILES_FILE } from '../../src/u4/ui/newArt.ts';
import { CLEAR, encodeIndexed } from './u4bake.ts';
import { PIECE_CLEAR, drawNewCorridor, type Drawn } from './u4newCorridor.ts';
import { drawNewTiles, type Tile } from './u4newTiles.ts';

const GRAPHICS = fileURLToPath(new URL('../../public/graphics/', import.meta.url));

/** Step 1: the tiles' sheet, each tile at its Ultima IV number (the shots past the 256), the rest clear. */
export function newTilesPng(tiles: ReadonlyMap<number, Tile>): Buffer {
  const W = NEW_TILES_COLUMNS * 16;
  const H = Math.max(W, (Math.floor(Math.max(0, ...tiles.keys()) / NEW_TILES_COLUMNS) + 1) * 16);
  const px = new Uint8Array(W * H).fill(CLEAR);
  for (const [t, tile] of tiles) {
    const [ox, oy] = [(t % NEW_TILES_COLUMNS) * 16, Math.floor(t / NEW_TILES_COLUMNS) * 16];
    for (let y = 0; y < 16; y++) px.set(tile.subarray(y * 16, y * 16 + 16), (oy + y) * W + ox);
  }
  return encodeIndexed(W, H, px, EGA_PALETTE);
}

/** Step 2: the corridor's sheet, each piece at its place (NEW_PIECES), the rest clear. */
export function newDungeonPng(drawn: ReturnType<typeof drawNewCorridor>): Buffer {
  const px = new Uint8Array(NEW_DUNGEON_W * NEW_DUNGEON_H).fill(CLEAR);
  for (const p of NEW_PIECES) {
    const d: Drawn =
      p.kind in drawn.creatures
        ? drawn.creatures[p.kind as keyof typeof drawn.creatures][p.i]
        : drawn.things[p.kind as keyof typeof drawn.things][p.i];
    for (let y = 0; y < p.h; y++)
      for (let x = 0; x < p.w; x++) {
        const v = d.px[y * p.w + x];
        px[(p.y + y) * NEW_DUNGEON_W + p.x + x] = v === PIECE_CLEAR ? CLEAR : v;
      }
  }
  return encodeIndexed(NEW_DUNGEON_W, NEW_DUNGEON_H, px, EGA_PALETTE);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const tiles = drawNewTiles();
  const png = newTilesPng(tiles);
  writeFileSync(GRAPHICS + NEW_TILES_FILE, png);
  console.log(`${NEW_TILES_FILE}: ${tiles.size} new tiles, ${png.length} bytes`);
  const dungeon = newDungeonPng(drawNewCorridor());
  writeFileSync(GRAPHICS + NEW_DUNGEON_FILE, dungeon);
  const kinds = new Set(NEW_PIECES.map((p) => p.kind)).size;
  console.log(
    `${NEW_DUNGEON_FILE}: ${kinds} new corridor pieces (7 creatures in six halves each, the orb and the altar at four depths: ${NEW_PIECES.length} pictures), ${dungeon.length} bytes`,
  );
}
