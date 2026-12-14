/**
 * The Codex's vision in the stars, in Remastered (docs/superpowers/specs/2026-12-13-u4-codex-stars-design.md): as the
 * eleven are answered, the dungeon and then the interface break away into a drifting starfield, the symbol's strokes
 * glowing more at each, as a vector screen's phosphor glows, and each answer flashing its virtue's colour (Humility
 * fading to black). This is what the screen's overlay (ui/codexStarsOverlay.ts) is told, and what can be settled
 * without a canvas: the colours, the glow at each stage, the strokes and the infinity's lobes as masks of the view,
 * and the fixed plan of the chunks that break away. Stage 0 is the bare corridor; stage q + 1 follows the answer to
 * question q (0-10); stage 12 the whole, infinity answered.
 */
import type { Indexed } from '../data/shapes.ts';
import { enhanced } from './enhanced.ts';
import type { U4Game } from './game.ts';

/** The view, in the screen's pixels (codex.ts VIEW: 8,8 to 0xb7,0xb7). */
export const STARS_VIEW = { x: 8, y: 8, w: 176, h: 176 } as const;
const SIDE = STARS_VIEW.w;

/** The log's window in the Enhanced interface (enhanced.ts: columns 0x18-0x26, rows ENHANCED_LOG_ROW-0x17). */
export const TEXT_PANEL = { x: 0x18 * 8, y: 11 * 8, w: (0x26 - 0x18 + 1) * 8, h: (0x17 - 11 + 1) * 8 } as const;

/** What the ending tells the overlay (fx.codexStars); masks are the view's 176x176 pixels, 1 lit. */
export type CodexStarsEvent =
  | { kind: 'start' }
  | { kind: 'answer'; q: number; strokes: Uint8Array }
  | { kind: 'whole' }
  /** `quietLog`: the log's words not shown while it is up, the voice speaking in its box (the owner's, 2026-12-13). */
  | { kind: 'infinity'; outline: Uint8Array; interior: Uint8Array; quietLog?: boolean }
  | { kind: 'hidden'; on: boolean }
  /**
   * The return home a story page, after the fade (the owner's, 2026-12-13): black but for the view and the words,
   * the log's among them unless `quietLog`; over only as the game goes to the title.
   */
  | { kind: 'story'; quietLog: boolean }
  /** The log's words not shown, the voice asking in its box (the din's question and Infinity's: the owner's, 2026-12-13). */
  | { kind: 'quietLog'; on: boolean }
  /** Passage granted: the lit key strobing for KEY_FLASH_MS before it is put out (the owner's, 2026-12-13). */
  | { kind: 'keyFlash' }
  /** The view shaken (codex.ts shake): moved `dy` screen pixels, 0 put back. */
  | { kind: 'shake'; dy: number }
  /** The voice's last page before home: all into the black, over FADE_MS, before the plain screen comes back. */
  | { kind: 'fade' }
  /** The Key of Three Parts as the Word is said: `n` of its arms lit (keyArms), `lit` their mask; 0 none. */
  | { kind: 'key'; lit: Uint8Array; n: number }
  | { kind: 'end' };

/**
 * The Key of Three Parts' picture (the view's mask) parted into its arms, lit one at a time as the Word is said (the
 * owner's, 2026-12-13): by their angle from the key's middle, a third of the turn each - the stem first, straight up,
 * then clockwise, the lower right and the lower left.
 */
export function keyArms(mask: Uint8Array, side = STARS_VIEW.w): Uint8Array[] {
  let [cx, cy, n] = [0, 0, 0];
  mask.forEach((v, i) => {
    if (!v) return;
    cx += i % side;
    cy += Math.floor(i / side);
    n++;
  });
  [cx, cy] = [cx / Math.max(1, n), cy / Math.max(1, n)];
  const arms = [0, 1, 2].map(() => new Uint8Array(mask.length));
  mask.forEach((v, i) => {
    if (!v) return;
    // Clockwise from straight up, in turns (0-1); the stem's third centred on 0.
    const turn = (Math.atan2((i % side) - cx, cy - Math.floor(i / side)) / (2 * Math.PI) + 1 + 1 / 6) % 1;
    arms[Math.min(2, Math.floor(turn * 3))][i] = 1;
  });
  return arms;
}

/** The fade to black at the voice's end (ms), and the black held after it before home. */
export const FADE_MS = 1000;
/**
 * Infinity's white over the whole screen (the owner's, 2026-12-13): how long it takes to rise to all white, and holds
 * there - the Codex turned to the infinity under it at its peak (codex.ts ending) - then falls away.
 */
export const WHITE_PEAK_MS = 450;
/** The lit key's strobe as passage is granted, before it goes (the owner's, 2026-12-13). */
export const KEY_FLASH_MS = 1000;
export const WHITE_HOLD_MS = 250;
export const WHITE_FALL_MS = 700;
export const FADE_HOLD_MS = 400;

/** Whether the vision is shown: the Look Remastered, in the Enhanced interface (enhanced.ts remastered's test). */
export const starsShown = (g: U4Game): boolean => enhanced(g) && g.options.tiles === 'modern-pc';

/** The eight stones' colours, as light (the stones: blue, yellow, red, green, orange, purple, white; black). */
const STONES = [0x4070ff, 0xffe048, 0xff3a30, 0x38d060, 0xff8a24, 0xa850ff, 0xffffff] as const;

/** Question q's flash: its virtue's stone, Humility's black a fade to dark; the principles Truth, Love, Courage. */
export function flashFor(q: number): number | 'dark' {
  if (q === 7) return 'dark';
  return q < 7 ? STONES[q] : STONES[q - 8];
}

/** The infinity's colours in turn: the eight virtues', Humility's black a dim moment rather than a hole. */
export const CYCLE: readonly number[] = [...STONES, 0x202028];

/** The strokes' glow at a stage: its halo's reach in the screen's pixels and its strength, growing to the whole. */
export function glowFor(stage: number): { halo: number; strength: number } {
  const k = Math.max(0, Math.min(12, stage)) / 12;
  return k === 0 ? { halo: 0, strength: 0 } : { halo: 6 * Math.pow(k, 0.8), strength: k };
}

/** A picture's lit pixels in the view. */
export function viewMask(p: Indexed): Uint8Array {
  const out = new Uint8Array(SIDE * SIDE);
  for (let y = 0; y < SIDE; y++)
    for (let x = 0; x < SIDE; x++) out[y * SIDE + x] = p.pixels[(STARS_VIEW.y + y) * p.width + STARS_VIEW.x + x] ? 1 : 0;
  return out;
}

/** The unlit pixels the mask's border can't reach through unlit pixels, side to side: what an outline encloses. */
export function interiorOf(outline: Uint8Array, w: number, h: number): Uint8Array {
  const outside = new Uint8Array(w * h);
  const stack: number[] = [];
  const reach = (i: number): void => {
    if (!outline[i] && !outside[i]) {
      outside[i] = 1;
      stack.push(i);
    }
  };
  for (let x = 0; x < w; x++) {
    reach(x);
    reach((h - 1) * w + x);
  }
  for (let y = 0; y < h; y++) {
    reach(y * w);
    reach(y * w + w - 1);
  }
  while (stack.length) {
    const i = stack.pop()!;
    const x = i % w;
    if (x > 0) reach(i - 1);
    if (x < w - 1) reach(i + 1);
    if (i >= w) reach(i - w);
    if (i < w * (h - 1)) reach(i + w);
  }
  return outline.map((v, i) => (v || outside[i] ? 0 : 1));
}

const hash = (x: number, y: number, s: number): number =>
  (((Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(s, 83492791)) >>> 0) % 10007) / 10007;

/** A smooth noise over the screen's pixels, features about `scale` apart, from -1 to 1 (lavaEdges.ts's). */
function noise(seed: number, scale: number): (x: number, y: number) => number {
  const ease = (t: number): number => t * t * (3 - 2 * t);
  return (x, y) => {
    const [fx, fy] = [x / scale, y / scale];
    const [i, j] = [Math.floor(fx), Math.floor(fy)];
    const [u, v] = [ease(fx - i), ease(fy - j)];
    const h = (a: number, b: number): number => hash(a & 0xffff, b & 0xffff, seed) * 2 - 1;
    return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v;
  };
}

const W = 320;
const H = 200;

/**
 * When each of the screen's pixels burns through to the stars, in answers (0-11: a pixel whose time is under the
 * answers given is a hole). The view first, from the middle of the Codex outward; the frame and the
 * status panel from the fourth, spreading out from the view; the log - the text panel, where the questions are asked
 * - from the eighth; all of it before the eleventh is done, so the last question, infinity's, is asked among the stars.
 * The front wanders by the lava's noise, broad and fine, so each tear is ragged; within each part the pixels are
 * ranked, so how much has burnt by each answer is the same whatever the noise.
 */
export function burnTimes(): Float32Array {
  // From the middle of the Codex (the view's) outward (the owner's, 2026-12-13).
  const origins = [[STARS_VIEW.x + STARS_VIEW.w / 2, STARS_VIEW.y + STARS_VIEW.h / 2]];
  const broad = noise(0x1a7a, 11);
  const fine = noise(0x2b8b, 3);
  const v = STARS_VIEW;
  const t = TEXT_PANEL;
  const parts: number[][] = [[], [], []];
  const score = new Float32Array(W * H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const rough = broad(x, y) * 14 + fine(x, y) * 4;
      const inView = x >= v.x && x < v.x + v.w && y >= v.y && y < v.y + v.h;
      const inText = x >= t.x && x < t.x + t.w && y >= t.y && y < t.y + t.h;
      let d: number;
      if (inView) d = Math.min(...origins.map(([ox, oy]) => Math.hypot(x - ox, y - oy)));
      else if (inText)
        d = Math.min(x - t.x, t.x + t.w - 1 - x, t.y + t.h - 1 - y, y - t.y); // in from its edges
      else d = Math.hypot(Math.max(v.x - x, 0, x - (v.x + v.w - 1)), Math.max(v.y - y, 0, y - (v.y + v.h - 1)));
      score[i] = d + rough;
      parts[inView ? 0 : inText ? 2 : 1].push(i);
    }
  /** Each part's pixels ranked by score, and given times from `from` to `to`, the share burnt growing as a power. */
  const out = new Float32Array(W * H);
  const spread = (part: number[], from: number, to: number, power: number): void => {
    part.sort((a, b) => score[a] - score[b]);
    part.forEach((i, k) => (out[i] = from + (to - from) * Math.pow(k / part.length, 1 / power)));
  };
  spread(parts[0], 0.5, 10.6, 1.1);
  spread(parts[1], 4.1, 10.8, 1);
  spread(parts[2], 8.2, 10.9, 1);
  return out;
}

/** A pixel's part in a tear: still the screen, a hole to the stars, the ember at its edge, the crust, the crust's specks. */
export const TEAR = { whole: 0, hole: 1, ember: 2, crust: 3, speck: 4 } as const;

/**
 * The tears at `answers` (burnTimes' times): the lava's edge (lavaEdges.ts) with the stars where the lava was - each
 * hole ringed a whole pixel at a time by a glowing ember, then the cooled crust, then its specks here and there, the
 * screen beyond.
 */
export function tears(times: Float32Array, answers: number): Uint8Array {
  const out = new Uint8Array(W * H);
  for (let i = 0; i < out.length; i++) if (times[i] < answers) out[i] = TEAR.hole;
  const ring = (inner: number, outer: number, keep: (i: number) => boolean): void => {
    const add: number[] = [];
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        if (out[i] !== TEAR.whole) continue;
        let by = false;
        for (let dy = -1; dy <= 1 && !by; dy++)
          for (let dx = -1; dx <= 1 && !by; dx++) {
            const [nx, ny] = [x + dx, y + dy];
            by = nx >= 0 && ny >= 0 && nx < W && ny < H && out[ny * W + nx] === inner;
          }
        if (by && keep(i)) add.push(i);
      }
    for (const i of add) out[i] = outer;
  };
  ring(TEAR.hole, TEAR.ember, () => true);
  ring(TEAR.ember, TEAR.crust, () => true);
  ring(TEAR.crust, TEAR.speck, (i) => hash(i % W, Math.floor(i / W), 59) < 0.55);
  return out;
}
