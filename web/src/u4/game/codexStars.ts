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
  | { kind: 'infinity'; outline: Uint8Array; interior: Uint8Array }
  | { kind: 'hidden'; on: boolean }
  /** The view shaken (codex.ts shake): moved `dy` screen pixels, 0 put back. */
  | { kind: 'shake'; dy: number }
  | { kind: 'end' };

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

/** A piece of the screen that breaks away to the stars (screen pixels); `jag` seeds its rough edge. */
export interface Chunk {
  x: number;
  y: number;
  w: number;
  h: number;
  jag: number;
}

/** A small seeded generator (mulberry32): the same chunks every time. */
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CELL = 16;
/** Of the interface outside the view and the log, the share that never breaks: a hint of the frame stays. */
const UI_KEPT = 0.15;

/**
 * The chunks added at each stage (0-12): the view's first, spreading from a few places as cracks do, all gone by the
 * whole; the frame and the status panel's from the fifth; the log's - the text panel, where the questions are asked -
 * last, from the ninth. A grid of 16-pixel squares laid on the view's corner, so none straddles the view's edge.
 */
export function chunkPlan(): Chunk[][] {
  const rnd = seeded(0xc0de5);
  const plan: Chunk[][] = Array.from({ length: 13 }, () => []);
  const view: Chunk[] = [];
  const ui: Chunk[] = [];
  const text: Chunk[] = [];
  const t = TEXT_PANEL;
  for (let y0 = STARS_VIEW.y - CELL; y0 < 200; y0 += CELL)
    for (let x0 = STARS_VIEW.x - CELL; x0 < 320; x0 += CELL) {
      const x = Math.max(0, x0);
      const y = Math.max(0, y0);
      const c: Chunk = { x, y, w: Math.min(320, x0 + CELL) - x, h: Math.min(200, y0 + CELL) - y, jag: Math.floor(rnd() * 1e9) };
      const inView = x >= 8 && y >= 8 && x + c.w <= 184 && y + c.h <= 184;
      const inText = x < t.x + t.w && t.x < x + c.w && y < t.y + t.h && t.y < y + c.h;
      (inView ? view : inText ? text : ui).push(c);
    }
  // Above where the answer box lies, low in the view: the first breaks seen.
  const origins = [0, 1, 2].map(() => [24 + rnd() * 144, 16 + rnd() * 72]);
  const order = (cells: Chunk[], around: number[][]): Chunk[] =>
    cells
      .map((c) => {
        const d = Math.min(...around.map(([ox, oy]) => Math.hypot(c.x + c.w / 2 - ox, c.y + c.h / 2 - oy)));
        return { c, key: d + rnd() * 48 };
      })
      .sort((a, b) => a.key - b.key)
      .map((k) => k.c);
  /** `cells` in order, dealt to stages `from`-`to`, the share by each stage growing as (k)^power, all by `share`. */
  const deal = (cells: Chunk[], from: number, to: number, power: number, share: number): void => {
    const n = Math.round(cells.length * share);
    let at = 0;
    for (let s = from; s <= to; s++) {
      const upto = Math.max(at + 1, Math.round(n * Math.pow((s - from + 1) / (to - from + 1), power)));
      plan[s].push(...cells.slice(at, Math.min(n, upto)));
      at = Math.min(n, upto);
    }
  };
  deal(order(view, origins), 1, 12, 1.2, 1);
  deal(order(ui, [[184, 100]]), 5, 11, 1, 1 - UI_KEPT);
  deal(order(text, [[t.x + t.w / 2, t.y + t.h]]), 9, 12, 1, 1);
  return plan;
}
