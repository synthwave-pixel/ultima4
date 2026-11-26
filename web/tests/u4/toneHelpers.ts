import { picture, type Picture } from '../../src/data/images.ts';
import type { Draw, Effects } from '../../src/game/io.ts';
import type { Tiles } from '../../src/game/settings.ts';
import { Framebuffer, HI, HI_WIDTH, type ImageOver } from '../../src/ui/framebuffer.ts';
import { Screen } from '../../src/ui/screen.ts';
import type { PictureKind } from '../../src/ui/standardPictures.ts';

/** 0xRRGGBB as the colour page holds it (RGBA in memory order). */
export const abgr = (rgb: number): number => (0xff000000 | ((rgb & 0xff) << 16) | (rgb & 0xff00) | (rgb >> 16)) >>> 0;

/** Every picture drawn: its style, where, and its size. */
export interface Drawn {
  style: string | undefined;
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * The pen and the pictures routed to a real Framebuffer as the screen routes them in `look` with set `tiles`, the
 * Standard art made: a picture through Screen.styled itself (the screen made bare, its fields set by hand, as
 * awake.test.ts makes one), so a scene is toned or not as the game's screen has it.
 */
export function tonedPage(
  p: { draw: Draw; fx: Effects },
  look: 'standard' | 'original',
  tiles: Tiles,
): { fb: Framebuffer; drawn: Drawn[] } {
  const fb = new Framebuffer(new Uint8Array(1024 * 128), [{ rows: new Uint8Array(128 * 8) }, { rows: new Uint8Array(128 * 8) }]);
  const screen = Object.create(Screen.prototype) as Screen;
  Object.assign(screen, { look, tiles, standard: {}, restyled: new WeakMap(), scenes: new WeakMap() });
  const styled = (
    screen as unknown as { styled: (res: Uint8Array, i: number, v: Picture, s?: PictureKind) => ImageOver | undefined }
  ).styled.bind(screen);
  const d = p.draw;
  Object.defineProperty(d, 'pen', { get: () => fb.pen, set: (c: number) => void (fb.pen = c), configurable: true });
  d.fill = (x1, y1, x2, y2) => fb.fill(x1, y1, x2, y2);
  d.plot = (x, y) => fb.plot(x, y);
  const drawn: Drawn[] = [];
  p.fx.page = (n) => void (fb.page = n);
  p.fx.image = (res, i, x, y, flags = 0, style) => {
    const v = picture(res, i);
    if (!v) return;
    drawn.push({ style, x, y, width: v.width, height: v.height });
    fb.image(v, x, y, flags, styled(res, i, v, style));
  };
  return { fb, drawn };
}

/** The colour page's colour for EGA pixel (x, y) of page 0 - its block all of one colour, or null where it is not. */
export function shownAt(fb: Framebuffer, x: number, y: number): number | null {
  const o = y * HI * HI_WIDTH + x * HI;
  const v = fb.hi[0][o];
  for (let r = 0; r < HI; r++) for (let k = 0; k < HI; k++) if (fb.hi[0][o + r * HI_WIDTH + k] !== v) return null;
  return v;
}

/** The EGA colour of pixel (x, y) of page 0. */
export const egaAt = (fb: Framebuffer, x: number, y: number): number => fb.pages[0][y * 320 + x];
