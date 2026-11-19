import { describe, expect, it } from 'vitest';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { remastered } from '../../src/u4/game/enhanced.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { U4Animator, U4TileEffects } from '../../src/u4/ui/animate.ts';
import { U4Looks } from '../../src/u4/ui/looks.ts';
import { ART_MAP } from '../../src/u4/ui/artMap.ts';
import { ownCells } from '../../src/u4/ui/remastered.ts';
import { u4Tiles } from '../../src/u4/ui/tiles.ts';
import { FakePlatform } from '../helpers.ts';
import { u4Files } from './helpers.ts';
import { makeArt, testArt } from './remasteredHelpers.ts';

/**
 * Ultima IV's looks made for the screen (u4/ui/looks.ts): PC EGA as plan 8a made it, Remastered from the bake and the
 * player's own tiles (plan 8c), and the tiles moving in both.
 */

const data = loadU4Data(u4Files());
const shapes = u4Files().get('SHAPES.EGA');
const tile = (buf: Uint8Array, t: number): Uint8Array => buf.slice(t * 128, t * 128 + 128);

describe('the Remastered art the game draws in', () => {
  it('is had only in Enhanced, with the Look Remastered, once the art is made', () => {
    const g = new U4Game(data, new FakePlatform());
    const r = testArt();
    Object.assign(g.options, { tileSet: 'standard', tiles: 'modern-pc' });
    expect(remastered(g)).toBeNull(); // not made yet: Ultima IV's own numbers
    g.remastered = r;
    expect(remastered(g)).toBe(r);
    g.options.tiles = 'pc-ega';
    expect(remastered(g)).toBeNull();
    Object.assign(g.options, { tileSet: 'original', tiles: 'modern-pc' });
    expect(remastered(g)).toBeNull();
  });
});

describe("Ultima IV's looks for the screen", () => {
  it('fails to make Remastered where its art is not to be had, telling no one - and makes it when asked again', async () => {
    let told = 0;
    const r = makeArt();
    const loads = [null, r];
    const looks = new U4Looks(
      u4Tiles(u4Files(), 1024),
      shapes,
      Promise.resolve(null),
      () => told++,
      () => Promise.resolve(loads.shift() ?? null),
    );
    // A rejection, as the screen takes it (Screen.setTileArt): the set not left marked as being made, tried again when chosen again.
    await expect(looks.make('modern-pc')).rejects.toThrow(/Remastered/);
    expect(told).toBe(0);
    expect(await looks.make('modern-pc')).toBe(r.art);
    expect(told).toBe(1);
    expect(await looks.make('apple2')).toBeNull();
  });

  it('makes Remastered: the art told of once, its own cells in the screen’s tiles, its tiles moving with Ultima IV’s', async () => {
    const r = makeArt();
    const screen = u4Tiles(u4Files(), 1024);
    const made: unknown[] = [];
    const looks = new U4Looks(
      screen,
      shapes,
      Promise.resolve(null),
      (x) => made.push(x),
      () => Promise.resolve(r),
    );
    const animator = looks.effects(screen);
    expect(await looks.make('modern-pc')).toBe(r.art);
    expect(made).toEqual([r]);
    // The EGA page under a new row's cell is the tile the art drew it from (the new art's), not a read past the buffer.
    const own = ownCells(640);
    for (const row of ART_MAP)
      if (row.source.kind === 'new') expect(tile(screen, own.get(row.u4)!), row.u4.toString(16)).toEqual(tile(r.tiles, own.get(row.u4)!));
    const [water, flowing] = [tile(r.tiles, 0x02), tile(screen, 0x00)];
    animator.tick();
    expect(tile(r.tiles, 0x02)).not.toEqual(water); // Ultima V's flow on the baked water
    expect(tile(screen, 0x00)).not.toEqual(flowing); // Ultima IV's on its own
  });

  it('makes PC EGA from the screen’s own tiles, lettered when the lettering comes', async () => {
    const screen = u4Tiles(u4Files(), 1024);
    const font = new Uint8Array(96 * 1024);
    const looks = new U4Looks(screen, shapes, Promise.resolve({ font, runes: null, caps: null }), () => {});
    const art = await looks.make('pc-ega');
    expect(art?.squares).toBe(true);
    expect(art?.font).toBe(font);
  });

  it('grows the screen’s tiles past Ultima V’s 512, Ultima IV’s own twice and nought beyond', () => {
    const screen = u4Tiles(u4Files(), 1024);
    expect(screen).toHaveLength(1024 * 128);
    expect(screen.subarray(0x8000, 0x10000)).toEqual(shapes);
    expect(screen.subarray(0x10000).every((b) => b === 0)).toBe(true);
  });

  it('animates Ultima IV’s tiles alone till Remastered is made', () => {
    const screen = u4Tiles(u4Files());
    const animator = new U4Animator(new U4TileEffects(screen));
    const own = tile(screen, 0x00);
    animator.tick();
    expect(tile(screen, 0x00)).not.toEqual(own);
  });
});
