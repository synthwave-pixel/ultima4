import { describe, expect, it } from 'vitest';
import { picture } from '../../src/data/images.ts';
import { Pad } from '../../src/game/io.ts';
import type { Tiles } from '../../src/game/settings.ts';
import { readTitleExe, str } from '../../src/u4/data/titleExe.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { StoryScreen } from '../../src/u4/game/storyScreen.ts';
import { U4Title } from '../../src/u4/game/title.ts';
import { gateStep, pagePicture, storyArt, U4_SCENE_TONES } from '../../src/u4/ui/storyPicture.ts';
import { blank, sceneOver, VIEW_RECT } from '../../src/u4/ui/titlePicture.ts';
import { EGA_RGBA } from '../../src/ui/framebuffer.ts';
import { TONED } from '../../src/ui/originals.ts';
import { toned as tonedPicture, useSceneTones } from '../../src/ui/standardPictures.ts';
import { FakePlatform } from '../helpers.ts';
import { u4Files } from './helpers.ts';
import { abgr, egaAt, shownAt, tonedPage } from './toneHelpers.ts';

/**
 * Ultima IV's scenes in Remastered's toned colours (the owner's, 2026-11-26): the story's pages, the gate, the cards,
 * the abacus, the title and its creatures, the opening - each pixel where it was, its EGA colour's toned one in
 * Remastered, the EGA's own in every other look; the title's box (the copper's blue, the menu's black) the EGA's.
 */

const files = u4Files();
const t = readTitleExe(files.get('TITLE.EXE'));

const REMASTERED = ['standard', 'modern-pc'] as const;
const PC_EGA = ['standard', 'pc-ega'] as const;
const RETRO = ['original', 'pc-ega'] as const;

function game(look: 'standard' | 'original', tiles: Tiles) {
  const p = new FakePlatform();
  const g = new U4Game(loadU4Data(files), p);
  g.options.input = 'controller';
  Object.assign(g.options, { tileSet: look, tiles });
  return { g, p, ...tonedPage(p, look, tiles) };
}

/** The pixels of box (x1, y1)-(x2, y2) whose colour page is not `want(ega)` (a few named, and how many). */
function off(fb: ReturnType<typeof game>['fb'], box: number[], want: (c: number) => number): string[] {
  const out: string[] = [];
  for (let y = box[1]; y <= box[3]; y++)
    for (let x = box[0]; x <= box[2]; x++) if (shownAt(fb, x, y) !== want(egaAt(fb, x, y))) out.push(`${x},${y}`);
  return out;
}
const toned = (c: number): number => abgr(TONED[c]);
const ega = (c: number): number => EGA_RGBA[c];
/** The title's: its colours toned, its black the screen's (the EGA's, as the box's and the menu's). */
const lit = (c: number): number => (c ? toned(c) : ega(0));

describe("Ultima IV's own scene tones (useSceneTones)", () => {
  it("lays its grass a step darker - the light green as Remastered's dark, the dark darker - and its sky's cyan blue", () => {
    expect(U4_SCENE_TONES).toEqual({ 2: 0x24481e, 3: 0x3a6cb0, 10: TONED[2] });
    const pic = { width: 4, height: 1, pixels: Uint8Array.from([0xa2, 0x39]), stride: 2, mask: null };
    try {
      useSceneTones(U4_SCENE_TONES);
      expect([...tonedPicture(pic)]).toEqual([abgr(TONED[2]), abgr(0x24481e), abgr(0x3a6cb0), abgr(TONED[9])]);
    } finally {
      useSceneTones({});
    }
    expect([...tonedPicture(pic)]).toEqual([10, 2, 3, 9].map((c) => abgr(TONED[c])));
  });
});

describe("the story's pages", () => {
  const page = (look: 'standard' | 'original', tiles: Tiles, pic = pagePicture(storyArt(files), 0)) => {
    const it = game(look, tiles);
    new StoryScreen(it.g).page(pic, str(t, 0x1d));
    return it;
  };

  it('in Remastered: the picture in toned colours, pixel for pixel, its black the band’s; the band below as ever', () => {
    const { fb, drawn } = page(...REMASTERED);
    expect(drawn.map((d) => d.style)).toContain('scene');
    // Black is the screen's (the owner's, 2026-11-26): the picture's dark edge meets the band's black with no seam.
    expect(off(fb, [0, 0, 319, 151], lit)).toEqual([]);
    expect(off(fb, [0, 151, 319, 152], (c) => (c ? toned(c) : ega(0)))).toEqual([]);
    expect(off(fb, [0, 152, 319, 199], ega)).toEqual([]);
    // Not the EGA's: the willow's greens are another colour.
    expect(shownAt(fb, 160, 100)).not.toBe(ega(egaAt(fb, 160, 100)));
  });

  it('a page with black on its last row (17-19): that black the band’s, not toned - no seam above the words', () => {
    const pic = pagePicture(storyArt(files), 17);
    const blacks = Array.from(pic.pixels.subarray(320 * 151, 320 * 152)).filter((c) => c === 0).length;
    expect(blacks).toBeGreaterThan(100);
    const { fb } = page(...REMASTERED, pic);
    expect(off(fb, [0, 0, 319, 152], lit)).toEqual([]);
  });

  it('in PC EGA, Enhanced or Retro: the EGA’s own colours', () => {
    for (const [look, tiles] of [PC_EGA, RETRO]) expect(off(page(look, tiles).fb, [0, 0, 319, 199], ega)).toEqual([]);
  });

  it('the gate’s frames toned as pages are, where the screen draws no tile for it (storyDress.test.ts: where it does)', () => {
    const art = storyArt(files);
    const gate = page(...REMASTERED, gateStep(art('TREE'), 12, true));
    expect(off(gate.fb, [0, 0, 319, 151], lit)).toEqual([]);
  });
});

describe('the title', () => {
  /** The title drawn whole in `look` (Enhanced's box in Enhanced). */
  const title = (look: 'standard' | 'original', tiles: Tiles) => {
    const it = game(look, tiles);
    new U4Title(it.g).draw();
    return it;
  };

  it('in Remastered: the art above the box toned, the creatures too, on the screen’s black; the box the EGA’s', () => {
    const { fb, drawn } = title(...REMASTERED);
    expect(off(fb, [0, 0, 319, 95], lit)).toEqual([]);
    expect(off(fb, [0, 96, 319, 199], ega)).toEqual([]);
    // The border in the frame's blue on both pages, as the copper finds it; the inside black.
    expect([egaAt(fb, 100, 97), shownAt(fb, 100, 97)]).toEqual([1, EGA_RGBA[1]]);
    expect(shownAt(fb, 160, 150)).toBe(EGA_RGBA[0]);
    // The creatures in the top corners, as scenes.
    const scenes = drawn.filter((d) => d.style === 'scene');
    expect(scenes.map((d) => [d.x, d.y, d.width, d.height])).toEqual([
      [0, 0, 320, 96],
      [0, 0, 48, 32],
      [272, 0, 48, 32],
    ]);
  });

  it('in PC EGA and in Retro: the EGA’s own colours', () => {
    for (const [look, tiles] of [PC_EGA, RETRO]) expect(off(title(look, tiles).fb, [0, 0, 319, 199], ega)).toEqual([]);
  });

  it('the opening: each frame the screen as drawn, its art and the view in the box toned over it', async () => {
    const { g, p, fb, drawn } = game(...REMASTERED);
    let polls = 0;
    p.pollKey = () => (++polls > 400 ? Pad.A : 0);
    await (new U4Title(g) as unknown as { playOpening: () => Promise<boolean> }).playOpening();
    const frames = drawn.filter((d) => d.width === 320 && d.height === 200).length;
    const overs = drawn.filter((d) => d.style === 'scene' && d.width === 320 && d.height === VIEW_RECT[3] + 1).length;
    expect(frames).toBeGreaterThan(50);
    expect(overs).toBe(frames - 1); // each but the title's whole at the end (its art over it alone)
    // Drawn whole at the end (the title): the art toned on the screen's black, the box the EGA's.
    expect(off(fb, [0, 0, 319, 95], lit)).toEqual([]);
    expect(off(fb, [0, 96, 319, 199], ega)).toEqual([]);
  });
});

describe('sceneOver', () => {
  it('is the screen above the box, and with `view` the view in it; the rest of the box, and black, see-through', () => {
    const screen = blank(320, 200, []);
    screen.pixels.forEach((_, i) => (screen.pixels[i] = i % 16));
    for (const view of [false, true]) {
      const v = picture(sceneOver(screen, view), 0)!;
      expect([v.width, v.height]).toEqual([320, view ? VIEW_RECT[3] + 1 : 96]);
      for (let y = 0; y < v.height; y++)
        for (let x = 0; x < 320; x++) {
          const clear = (v.mask!.bits[y * v.mask!.stride + (x >> 3)] & (0x80 >> (x & 7))) !== 0;
          const inView = view && x >= VIEW_RECT[0] && x <= VIEW_RECT[2] && y >= VIEW_RECT[1];
          expect(clear, `${x},${y}`).toBe((y >= 96 && !inView) || screen.pixels[y * 320 + x] === 0);
          if (!clear) expect((v.pixels[y * v.stride + (x >> 1)] >> (x & 1 ? 0 : 4)) & 15).toBe(screen.pixels[y * 320 + x]);
        }
    }
  });
});
