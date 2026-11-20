import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useStore } from '../../src/game/keyStore.ts';
import { memoryStore } from './magicHelpers.ts';
import { GameFiles } from '../../src/data/files.ts';
import { readPicture } from '../../src/u4/data/pictures.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { recolouredIn, retroFrame } from '../../src/u4/ui/retroFrame.ts';
import { asResource } from '../../src/u4/ui/titlePicture.ts';
import { colourSkin } from '../../src/u4/ui/periodLooks.ts';
import { SKIN_SPECS } from '../../src/ui/skins.ts';
import { EGA_RGBA, Framebuffer, HI, HI_HEIGHT, HI_WIDTH } from '../../src/ui/framebuffer.ts';
import { FakePlatform } from '../helpers.ts';
import { u4Files, upgradeFiles } from './helpers.ts';

/**
 * Retro's frame in every look (owner's answer 3(b)): 1985's PC frame, START.EGA, in each look's two colours - its light
 * blue and light grey drawn as the EGA's blue and white, which the screen's flat frame (skins.ts frameFor,
 * Framebuffer.flatFrame) shows in the look's own; PC EGA's 1985's own.
 */

beforeEach(memoryStore);
afterEach(() => useStore());

const start = readPicture(u4Files(), 'START', 'ega');
const withUpgrade = (): GameFiles =>
  new GameFiles(
    [...u4Files().names(), ...upgradeFiles().names()].map((n) => [n, n.startsWith('UPGRADE/') ? upgradeFiles().get(n) : u4Files().get(n)]),
  );

describe('Retro’s frame, look by look', () => {
  it('is START’s light blue and light grey as the EGA’s blue and white, every white along the blue', () => {
    expect([...new Set(start.pixels)].sort((a, b) => a - b)).toEqual([0, 7, 9]);
    const f = retroFrame(start, true);
    expect([...new Set(f.pixels)].sort((a, b) => a - b)).toEqual([0, 1, 15]);
    const at = (x: number, y: number): number => (x < 0 || y < 0 || x >= 320 || y >= 200 ? 0 : f.pixels[y * 320 + x]);
    for (let y = 0; y < 200; y++)
      for (let x = 0; x < 320; x++)
        if (at(x, y) === 15) {
          let blue = false;
          for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (at(x + dx, y + dy) === 1) blue = true;
          expect(blue, `${x},${y}`).toBe(true);
        }
    expect(retroFrame(start, false)).toBe(start);
  });

  it('is recoloured in each look with colours of its own, not PC EGA’s nor Remastered’s, nor a look the copy has not', () => {
    expect(recolouredIn('pc-ega', u4Files())).toBe(false);
    expect(recolouredIn('modern-pc', u4Files())).toBe(false);
    expect(recolouredIn('pc-cga', u4Files())).toBe(true);
    expect(recolouredIn('pc-vga', u4Files())).toBe(false);
    expect(recolouredIn('pc-vga', withUpgrade())).toBe(true);
    expect(recolouredIn('x68k', u4Files())).toBe(false);
  });

  it('is drawn by play in the look chosen: 1985’s for PC EGA, recoloured for PC CGA', async () => {
    const data = loadU4Data(u4Files());
    for (const [tiles, want] of [
      ['pc-ega', asResource([start])],
      ['pc-cga', asResource([retroFrame(start, true)])],
    ] as const) {
      const p = new FakePlatform();
      const g = new U4Game(data, p);
      Object.assign(g.options, { tileSet: 'original', tiles, input: 'controller' });
      g.s.size = 1;
      const images: Uint8Array[] = [];
      p.fx.image = (res) => void images.push(res);
      // The game's own screen up (the screen's chrome on, its layout's: Retro draws no copper, but a look's frame is
      // shown flat only while the game's screen is - Screen.theme, frameFor), as Ultima V's drawFrame in either.
      const chromes: boolean[] = [];
      p.draw.chrome = (on) => void chromes.push(on);
      await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
      expect(images.length, tiles).toBeGreaterThan(0);
      expect(images[0], tiles).toEqual(want);
      expect(chromes.at(-1), tiles).toBe(true);
    }
  });

  it('shows in the look’s two colours on the screen, none of the EGA’s blue or white left', () => {
    const fb = new Framebuffer(new Uint8Array(512 * 128), [{ rows: new Uint8Array(1024) }, { rows: new Uint8Array(1024) }]);
    const f = retroFrame(start, true);
    for (let y = 0; y < 200; y++) for (let x = 0; x < 320; x++) fb.fill(x, y, x, y, f.pixels[y * 320 + x]);
    const skin = colourSkin('pc-cga', SKIN_SPECS['pc-cga']!.colours);
    fb.frameSkin = skin.frame;
    const image = { data: new Uint8ClampedArray(HI_WIDTH * HI_HEIGHT * 4), width: HI_WIDTH, height: HI_HEIGHT } as ImageData;
    fb.present(image);
    const out = new Uint32Array(image.data.buffer);
    const rgba = (c: number): number => (0xff000000 | ((c & 0xff) << 16) | (c & 0xff00) | (c >> 16)) >>> 0;
    const seen = new Set<number>();
    for (let y = 0; y < 200; y++) for (let x = 0; x < 320; x++) seen.add(out[y * HI * HI_WIDTH + x * HI]);
    expect(seen).toEqual(new Set([EGA_RGBA[0], rgba(0x00aaaa), rgba(0xaaaaaa)]));
  });
});
