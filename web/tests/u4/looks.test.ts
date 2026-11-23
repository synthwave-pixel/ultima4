import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { GameFiles } from '../../src/data/files.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { loadOptions, SETTINGS_KEY, useLooks } from '../../src/game/settings.ts';
import { vgaPalette } from '../../src/u4/data/shapes.ts';
import { lineLook } from '../../src/u4/game/dungeonView.ts';
import { PC_CGA, PC_EGA, PC_VGA } from '../../src/u4/game/lineLooks.ts';
import { LOOK_ORDER, U4_LOOKS, u4LookNotes, u4LooksOffered } from '../../src/u4/ui/periodLooks.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { remastered } from '../../src/u4/game/enhanced.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { U4Animator, U4TileEffects } from '../../src/u4/ui/animate.ts';
import { U4Looks } from '../../src/u4/ui/looks.ts';
import { ART_MAP } from '../../src/u4/ui/artMap.ts';
import { ownCells } from '../../src/u4/ui/remastered.ts';
import { u4Tiles } from '../../src/u4/ui/tiles.ts';
import { FakePlatform } from '../helpers.ts';
import { steamFiles, u4Files, upgradeFiles } from './helpers.ts';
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
      u4Files(),
      Promise.resolve(null),
      () => told++,
      () => Promise.resolve(loads.shift() ?? null),
    );
    // A rejection, as the screen takes it (Screen.setTileArt): the set not left marked as being made, tried again when chosen again.
    await expect(looks.make('modern-pc')).rejects.toThrow(/Remastered/);
    expect(told).toBe(0);
    expect(await looks.make('modern-pc')).toBe(r.art);
    expect(told).toBe(1);
    expect(await looks.make('x68k')).toBeNull();
  });

  it('makes Remastered: the art told of once, its own cells in the screen’s tiles, its tiles moving with Ultima IV’s', async () => {
    const r = makeArt();
    const screen = u4Tiles(u4Files(), 1024);
    const made: unknown[] = [];
    const looks = new U4Looks(
      screen,
      u4Files(),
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
      if (row.source.kind === 'new' && row.source.at === undefined)
        expect(tile(screen, own.get(row.u4)!), row.u4.toString(16)).toEqual(tile(r.tiles, own.get(row.u4)!));
    const [water, flowing] = [tile(r.tiles, 0x02), tile(screen, 0x00)];
    animator.tick();
    expect(tile(r.tiles, 0x02)).not.toEqual(water); // Ultima V's flow on the baked water
    expect(tile(screen, 0x00)).not.toEqual(flowing); // Ultima IV's on its own
  });

  it('makes PC EGA from the screen’s own tiles, lettered when the lettering comes', async () => {
    const screen = u4Tiles(u4Files(), 1024);
    const font = new Uint8Array(96 * 1024);
    const looks = new U4Looks(screen, u4Files(), Promise.resolve({ font, runes: null, caps: null }), () => {});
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

/** GOG's copy with the Upgrade's files beside it, as the installer keeps them. */
const withUpgrade = (): GameFiles =>
  new GameFiles(
    [...u4Files().names(), ...upgradeFiles().names()].map((n) => [n, n.startsWith('UPGRADE/') ? upgradeFiles().get(n) : u4Files().get(n)]),
  );
const rgb = (v: number): number => ((v & 0xff) << 16) | (v & 0xff00) | ((v >> 16) & 0xff);

describe('the period looks, one row each (periodLooks.ts)', () => {
  it('offers Remastered, PC EGA and PC CGA from any copy, Upgrade VGA only where the Upgrade is installed', () => {
    // The PC's (10b's and 10c's rows tested in their own files).
    const pc = (t: string): boolean => t === 'modern-pc' || t.startsWith('pc-');
    expect(u4LooksOffered(u4Files()).filter(pc)).toEqual(['modern-pc', 'pc-ega', 'pc-cga']);
    expect(u4LooksOffered(steamFiles()).filter(pc)).toEqual(['modern-pc', 'pc-ega', 'pc-cga']);
    expect(u4LooksOffered(withUpgrade()).filter(pc)).toEqual(['modern-pc', 'pc-ega', 'pc-cga', 'pc-vga']);
    expect(U4_LOOKS.filter(pc)).toEqual(['modern-pc', 'pc-ega', 'pc-cga']);
    // In the one order every look is offered in, 10b's and 10c's rows among them.
    expect(LOOK_ORDER).toEqual(['modern-pc', 'pc-ega', 'pc-cga', 'pc-vga', 'apple2', 'apple2e', 'apple2c', 'c64']);
  });

  it('says what each look is in Ultima IV’s own words: 1985’s', () => {
    const notes = u4LookNotes();
    expect(Object.keys(notes).filter((t) => t === 'modern-pc' || t.startsWith('pc-'))).toEqual(['modern-pc', 'pc-ega', 'pc-cga', 'pc-vga']);
    expect(notes['pc-ega']).toBe("PC EGA: the 1985 PC game's own tiles.");
    expect(notes['pc-cga']).toBe("PC CGA: the 1985 PC game's four-colour tiles.");
    expect(notes['pc-vga']).toBe("Upgrade VGA: the fan-made VGA upgrade's 256-colour tiles.");
    for (const n of Object.values(notes)) expect(n.length, n).toBeLessThanOrEqual(3 * 38);
  });

  it('makes PC CGA in the CGA’s colours, and no Upgrade VGA without the Upgrade', async () => {
    const looks = new U4Looks(u4Tiles(u4Files(), 1024), u4Files(), Promise.resolve(null), () => {});
    const cga = await looks.make('pc-cga');
    expect([...new Set([...cga!.square(0x1f)!].map(rgb))].every((c) => [0, 0x00aaaa, 0xaa00aa, 0xaaaaaa].includes(c))).toBe(true);
    expect(await looks.make('pc-vga')).toBeNull();
    expect(await looks.makeSkin('pc-vga')).toBeNull();
    const vga = new U4Looks(u4Tiles(withUpgrade(), 1024), withUpgrade(), Promise.resolve(null), () => {});
    expect((await vga.make('pc-vga'))?.squares).toBe(true);
  });

  it('gives each look its colours alone: none for PC EGA and Remastered, the CGA’s and the Upgrade’s', async () => {
    const looks = new U4Looks(u4Tiles(u4Files(), 1024), u4Files(), Promise.resolve(null), () => {});
    expect(await looks.makeSkin('pc-ega')).toBeNull();
    expect(await looks.makeSkin('modern-pc')).toBeNull();
    const cga = (await looks.makeSkin('pc-cga'))!;
    expect(cga.frame).toEqual({ blue: 0x00aaaa, white: 0xaaaaaa });
    expect([3, 5, 7].map((k) => rgb(cga.ink[k]))).toEqual([0x00aaaa, 0xaa00aa, 0xaaaaaa]);
    expect(cga.piece('DNG1', 0)).toBeNull(); // colours alone: no pictures (Ultima IV's dungeon is drawn in lines)
    const files = withUpgrade();
    const vga = (await new U4Looks(u4Tiles(files, 1024), files, Promise.resolve(null), () => {}).makeSkin('pc-vga'))!;
    const pal = vgaPalette(files);
    expect(vga.frame).toEqual({ blue: pal[9], white: pal[73] });
    expect(vga.frame).toEqual({ blue: 0x4141ff, white: 0xc2c2ff }); // the Upgrade's START, its tubes
    expect([...vga.ink].map(rgb)).toEqual(pal.slice(0, 16));
  });

  it('moves a made look’s own tiles with Ultima IV’s', async () => {
    const screen = u4Tiles(u4Files(), 1024);
    const looks = new U4Looks(screen, u4Files(), Promise.resolve(null), () => {});
    const animator = looks.effects(screen);
    const art = (await looks.make('pc-cga'))!;
    const water = art.square(0x00)!.slice();
    animator.tick();
    art.tick();
    expect(art.square(0x00)).not.toEqual(water);
  });

  it('draws each look’s own line view, in either interface; Remastered’s and an unknown look’s PC EGA’s', () => {
    const g = new U4Game(data, new FakePlatform());
    for (const tileSet of ['standard', 'original'] as const) {
      g.options.tileSet = tileSet;
      for (const [tiles, look] of [
        ['pc-ega', PC_EGA],
        ['pc-cga', PC_CGA],
        ['pc-vga', PC_VGA],
        ['modern-pc', PC_EGA],
        ['x68k', PC_EGA],
      ] as const) {
        g.options.tiles = tiles;
        expect(lineLook(g), `${tileSet} ${tiles}`).toBe(look);
      }
    }
  });
});

describe('a saved look the copy has not', () => {
  let store = new Map<string, string>();
  beforeEach(() => {
    store = new Map();
    useStore({
      get length() {
        return store.size;
      },
      key: (i) => [...store.keys()][i] ?? null,
      getItem: (k) => store.get(k) ?? null,
      setItem: (k, v) => void store.set(k, String(v)),
      removeItem: (k) => void store.delete(k),
      clear: () => store.clear(),
    });
  });
  afterEach(() => {
    useLooks(null);
    useStore();
  });

  it('loads Upgrade VGA where the Upgrade is, and the first look where it is gone', () => {
    store.set(SETTINGS_KEY, JSON.stringify({ tileSet: 'original', tiles: 'pc-vga' }));
    useLooks(u4LooksOffered(withUpgrade()), u4LookNotes());
    expect(loadOptions().tiles).toBe('pc-vga');
    useLooks(u4LooksOffered(steamFiles()), u4LookNotes());
    expect(loadOptions().tiles).toBe('pc-ega');
    store.set(SETTINGS_KEY, JSON.stringify({ tileSet: 'standard', tiles: 'pc-vga' }));
    expect(loadOptions().tiles).toBe('modern-pc');
  });
});
