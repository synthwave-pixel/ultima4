import { describe, expect, it } from 'vitest';
import type { Place } from '../../src/game/io.ts';
import { original } from '../../src/ui/originals.ts';
import { CELL } from '../../src/ui/standardArt.ts';
import { U4Animator, U4TileEffects } from '../../src/u4/ui/animate.ts';
import { ART_MAP, standIns } from '../../src/u4/ui/artMap.ts';
import { bakedTiles } from '../../src/u4/ui/remastered.ts';
import { NEW_TILES_FILE, newTilesFrom } from '../../src/u4/ui/newArt.ts';
import { decodePng } from '../../tools/png.ts';
import { graphic, makeArt } from './remasteredHelpers.ts';

/**
 * The shallows in Remastered (the owner's ruling, 2026-11-22): Ultima IV's 0x02, which no ship sails (u4/game/move.ts
 * sailable), drawn by a lighter tile of the port's own - new art in Ultima V's shallows' place (0x03), so Ultima V's
 * animator rolls it and its shores paint it as they paint Ultima V's.
 */

const [DEEP, WATER, SHALLOWS] = [0x00, 0x01, 0x02];
/** Ultima V's shallows: the place in the buffer the new tile is drawn in. */
const U5_SHALLOWS = 0x03;
const hex = (t: number): string => `0x${t.toString(16)}`;
const bytes = (buf: Uint8Array, t: number): Uint8Array => buf.slice(t * 128, t * 128 + 128);
/** The mean luminance (Rec. 709) of RGBA pixels in memory order. */
const luma = (px: Uint32Array): number =>
  px.reduce((s, v) => s + 0.2126 * (v & 0xff) + 0.7152 * ((v >> 8) & 0xff) + 0.0722 * ((v >> 16) & 0xff), 0) / px.length;
const sheet = decodePng(graphic(NEW_TILES_FILE));
const fresh = newTilesFrom(sheet.data, sheet.width);

describe("the shallows' own tile in Remastered", () => {
  it("reads the shallows' row as new art in Ultima V's shallows' place", () => {
    expect(ART_MAP[SHALLOWS].source).toEqual({ kind: 'new', at: U5_SHALLOWS });
    expect(standIns()[SHALLOWS].source).toEqual({ kind: 'u5', tile: U5_SHALLOWS }); // the dev pages' "before"
  });

  it('draws the shallows clearly lighter than the water a ship sails', () => {
    const r = makeArt();
    expect(r.tileOf[SHALLOWS]).toBe(U5_SHALLOWS);
    const [deep, water, shallows] = [DEEP, WATER, SHALLOWS].map((t) => luma(r.art.figure(r.tileOf[t])));
    expect(shallows / water, `deep ${deep.toFixed(1)}, water ${water.toFixed(1)}, shallows ${shallows.toFixed(1)}`).toBeGreaterThan(1.6);
    expect(water).toBeGreaterThan(deep); // the sea's own steps kept
  });

  it("puts the new tile in Ultima V's shallows' place, drawn as Ultima V's shallows are", () => {
    const r = makeArt();
    expect(bytes(r.tiles, U5_SHALLOWS)).toEqual(bytes(fresh.tiles, SHALLOWS));
    expect(r.art.figure(U5_SHALLOWS)).toEqual(original(r.tiles, U5_SHALLOWS));
  });

  it("keeps Ultima V's shallows where the new sheet is not to be had", () => {
    const baked = decodePng(graphic('u4-u5-tiles.png'));
    const r = makeArt(true, ART_MAP, false);
    expect(r.tileOf[SHALLOWS]).toBe(U5_SHALLOWS);
    expect(bytes(r.tiles, U5_SHALLOWS)).toEqual(bytes(bakedTiles(baked.data, baked.width), U5_SHALLOWS));
  });

  it('rolls the shallows a row a tick, as the water rolls, and draws them again', () => {
    const r = makeArt();
    const animator = new U4Animator(new U4TileEffects(new Uint8Array(512 * 128)));
    animator.animate(r.tiles);
    const [before, water] = [bytes(r.tiles, U5_SHALLOWS), bytes(r.tiles, r.tileOf[WATER])];
    animator.tick();
    r.art.tick();
    // Ultima V's flow: the last row (8 bytes) comes round to the top.
    expect(bytes(r.tiles, U5_SHALLOWS)).toEqual(Uint8Array.from([...before.subarray(120), ...before.subarray(0, 120)]));
    expect(bytes(r.tiles, r.tileOf[WATER])).toEqual(Uint8Array.from([...water.subarray(120), ...water.subarray(0, 120)]));
    expect(r.art.figure(U5_SHALLOWS)).toEqual(original(r.tiles, U5_SHALLOWS, 1));
  });

  it('paints a coast of shallows from the new tile, lighter than a coast of water', () => {
    const r = makeArt();
    /** A square of `sea` with the sea west of it and grass to its east, as Britannia's coasts lie. */
    const coast = (sea: number): Uint32Array => {
      const around = new Uint8Array(25).map((_, i) => (i % 5 >= 3 ? 0x05 : sea));
      const place: Place = { map: 0, x: 40, y: 40, around };
      return r.art.square(sea, undefined, place)!.slice();
    };
    const [shallows, water] = [coast(U5_SHALLOWS), coast(r.tileOf[WATER])];
    // The square's west half, all sea: the shelf and the shore are by the grass.
    const west = (px: Uint32Array): Uint32Array => px.filter((_, i) => i % CELL < CELL / 2);
    expect(luma(west(shallows)) / luma(west(water)), hex(SHALLOWS)).toBeGreaterThan(1.5);
  });

  it("points no other row at Ultima V's shallows, so the new tile changes the shallows alone", () => {
    const at = ART_MAP.filter(
      (r) => (r.source.kind === 'u5' && r.source.tile === U5_SHALLOWS) || (r.source.kind === 'new' && r.source.at === U5_SHALLOWS),
    );
    expect(at.map((r) => r.u4)).toEqual([SHALLOWS]);
  });
});
