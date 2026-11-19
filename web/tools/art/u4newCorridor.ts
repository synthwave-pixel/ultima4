/**
 * u4newCorridor.ts
 *
 * The corridor's new pieces for Ultima IV's Remastered look (plan 8f): what Ultima V's corridor has no picture for -
 * the orb, the altar, and seven of Ultima IV's creatures (troll, mimic, insects, phantom, orc, skeleton, rogue) - drawn
 * as Ultima V's own are: in the EGA's colours, outlined in black, at Ultima V's sizes, a creature front on and the
 * same both sides so that its left half and that half mirrored make it (MON0-7.16's six halves: two variants, each at
 * depths 1-3, the engine mixing a left of one with a right of the other as it walks), a thing
 * whole at depths 0-3, at 1985's C_AC23 boxes as the corridor places them: newArt.ts NEW_THING_BOXES.
 *
 * Each is a list of shapes in a frame of its own - 0 to 1 across the whole figure and down it - painted in order and
 * drawn at each depth's size, so one drawing serves every depth. `.` paints black (a mouth, an eye's socket); two
 * colours a checker, as Ultima V's pictures dither. Drawn from code alone, never from Ultima IV's tiles.
 *
 * To change one: edit its shapes here, run `node --import ./tools/node-ts.mjs tools/art/u4art.ts` (from web/), and look
 * at it on the preview page (/u4newart.html), at each depth beside 8e's scaled stand-in.
 */

import { pieceAt } from '../../src/ui/skins.ts';
import { NEW_CREATURES, NEW_THINGS, NEW_THING_BOXES, type NewCreature, type NewThing } from '../../src/u4/ui/newArt.ts';
import { EGA } from './u4newTiles.ts';

/** What a piece holds where nothing is drawn: past the EGA's sixteen (u4bake.ts CLEAR). */
export const PIECE_CLEAR = 16;

/** A piece drawn: EGA indices, PIECE_CLEAR where nothing is, `w` by `h`. */
export interface Drawn {
  w: number;
  h: number;
  px: Uint8Array;
}

type Point = readonly [number, number];
/** A shape in the figure's frame (0-1 across and down): an ellipse, a box, a polygon, a line of a width (across). */
type Shape =
  | { e: readonly [cx: number, cy: number, rx: number, ry: number] }
  | { r: readonly [x0: number, y0: number, x1: number, y1: number] }
  | { p: readonly Point[] }
  | { l: readonly [x0: number, y0: number, x1: number, y1: number, w: number] };
/** A shape and its ink: an EGA character (u4newTiles.ts EGA), or two in a checker. */
type Part = readonly [Shape, string];

const E = (cx: number, cy: number, rx: number, ry: number): Shape => ({ e: [cx, cy, rx, ry] });
const R = (x0: number, y0: number, x1: number, y1: number): Shape => ({ r: [x0, y0, x1, y1] });
const P = (...pts: Point[]): Shape => ({ p: pts });
const L = (x0: number, y0: number, x1: number, y1: number, w = 0.04): Shape => ({ l: [x0, y0, x1, y1, w] });

/** A shape mirrored about the figure's middle. */
function flip(s: Shape): Shape {
  if ('e' in s) return E(1 - s.e[0], s.e[1], s.e[2], s.e[3]);
  if ('r' in s) return R(1 - s.r[2], s.r[1], 1 - s.r[0], s.r[3]);
  if ('p' in s) return { p: s.p.map(([x, y]): Point => [1 - x, y]) };
  return L(1 - s.l[0], s.l[1], 1 - s.l[2], s.l[3], s.l[4]);
}

/** A part and its mirror: the two sides of a figure alike. */
const both = (s: Shape, ink: string): Part[] => [
  [s, ink],
  [flip(s), ink],
];

/** Whether pixel (x, y)'s middle, of a piece `w` by `h`, is in `s`. */
function inside(s: Shape, x: number, y: number, w: number, h: number): boolean {
  const [px, py] = [x + 0.5, y + 0.5];
  if ('e' in s) {
    const [cx, cy, rx, ry] = s.e;
    const [ax, ay] = [Math.max(rx * w, 0.5), Math.max(ry * h, 0.5)];
    return ((px - cx * w) / ax) ** 2 + ((py - cy * h) / ay) ** 2 <= 1;
  }
  if ('r' in s) {
    const [x0, y0, x1, y1] = s.r;
    return px >= x0 * w && px <= x1 * w + 0.01 && py >= y0 * h && py <= y1 * h + 0.01;
  }
  if ('p' in s) {
    let odd = false;
    const pts = s.p.map(([a, b]): Point => [a * w, b * h]);
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i];
      const [xj, yj] = pts[j];
      if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) odd = !odd;
    }
    return odd;
  }
  const [x0, y0, x1, y1, lw] = s.l;
  const [ax, ay, bx, by] = [x0 * w, y0 * h, x1 * w, y1 * h];
  const [dx, dy] = [bx - ax, by - ay];
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy)) <= Math.max((lw * w) / 2, 0.6);
}

/** The parts painted at `w` by `h`, in order, then outlined in black where a piece is tall enough to show it. */
function paint(parts: readonly Part[], w: number, h: number): Uint8Array {
  const px = new Uint8Array(w * h).fill(PIECE_CLEAR);
  for (const [s, ink] of parts)
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) if (inside(s, x, y, w, h)) px[y * w + x] = EGA.indexOf(ink.length > 1 && (x + y) & 1 ? ink[1] : ink[0]);
  if (h < 20) return px;
  const out = px.slice();
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (px[y * w + x] !== PIECE_CLEAR) continue;
      const near = [
        [x - 1, y],
        [x + 1, y],
        [x, y - 1],
        [x, y + 1],
      ].some(([nx, ny]) => nx >= 0 && ny >= 0 && nx < w && ny < h && px[ny * w + nx] !== PIECE_CLEAR);
      if (near) out[y * w + x] = 0;
    }
  return out;
}

/** The left half of the parts painted whole at `w` by `h` (the half Ultima V's pieces keep: `w` / 2 across). */
function half(parts: readonly Part[], w: number, h: number): Drawn {
  const whole = paint(parts, w, h);
  const hw = w / 2;
  const px = new Uint8Array(hw * h);
  for (let y = 0; y < h; y++) px.set(whole.subarray(y * w, y * w + hw), y * hw);
  return { w: hw, h, px };
}

// --- The creatures: each a function of its variant (0, 1), both sides alike ------------------------------

const TROLL = (v: number): Part[] => [
  ...both(L(0.4, 0.66, 0.34, 0.95, 0.12), 'r'),
  ...both(E(0.32, 0.96, 0.09, 0.03), 'n'),
  ...both(v ? L(0.3, 0.38, 0.12, 0.1, 0.1) : L(0.3, 0.38, 0.14, 0.74, 0.1), 'r'),
  ...both(v ? E(0.12, 0.08, 0.06, 0.04) : E(0.14, 0.77, 0.06, 0.04), 'R'),
  [E(0.5, 0.5, 0.25, 0.2), 'r'],
  [E(0.5, 0.54, 0.13, 0.12), 'Rr'],
  ...both(E(0.3, 0.37, 0.09, 0.06), 'r'),
  [P([0.28, 0.62], [0.72, 0.62], [0.64, 0.76], [0.36, 0.76]), 'n'],
  [E(0.5, 0.23, 0.14, 0.1), 'r'],
  [R(0.42, 0.27, 0.58, 0.3), '.'],
  ...both(L(0.45, 0.28, 0.45, 0.32, 0.03), 'w'),
  ...both(E(0.44, 0.21, 0.035, 0.02), 'y'),
];

const MIMIC = (v: number): Part[] => {
  const lid = v ? P([0.16, 0.47], [0.84, 0.47], [0.76, 0.22], [0.24, 0.22]) : P([0.15, 0.56], [0.85, 0.56], [0.8, 0.38], [0.2, 0.38]);
  const mouth = v ? R(0.18, 0.47, 0.82, 0.58) : R(0.18, 0.54, 0.82, 0.59);
  const teeth: Part[] = [];
  for (let k = 0; k < 4; k++) {
    const x = 0.22 + k * 0.08;
    const top = v ? 0.47 : 0.55;
    teeth.push(...both(P([x, top], [x + 0.07, top], [x + 0.035, top + 0.05]), 'w'));
    teeth.push(...both(P([x, 0.59], [x + 0.07, 0.59], [x + 0.035, 0.55]), 'w'));
  }
  return [
    [R(0.15, 0.58, 0.85, 0.98), 'n'],
    [R(0.15, 0.64, 0.85, 0.67), 'y'],
    [R(0.15, 0.9, 0.85, 0.93), 'y'],
    [R(0.45, 0.64, 0.55, 0.74), 'y'],
    [R(0.48, 0.68, 0.52, 0.72), '.'],
    [lid, 'n'],
    [v ? R(0.2, 0.3, 0.8, 0.33) : R(0.18, 0.44, 0.82, 0.47), 'y'],
    ...both(v ? E(0.38, 0.38, 0.04, 0.025) : E(0.38, 0.5, 0.04, 0.02), 'R'),
    [mouth, '.'],
    [v ? E(0.5, 0.6, 0.1, 0.05) : E(0.5, 0.585, 0.08, 0.02), 'R'],
    ...teeth,
  ];
};

/** A swarm: insects scattered by a seed, each a body and its wings - the variants two scatterings. */
const INSECTS = (v: number): Part[] => {
  let seed = v ? 0x5eed : 0xbee5;
  const rnd = (): number => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) >>> 16) / 65536;
  const out: Part[] = [];
  for (let k = 0; k < 7; k++) {
    const [x, y] = [0.08 + rnd() * 0.4, 0.15 + rnd() * 0.75];
    out.push(...both(L(x - 0.07, y - 0.035, x + 0.07, y - 0.035, 0.03), v ? 'C' : 'l'));
    out.push(...both(E(x, y, 0.045, 0.03), 'g'));
    out.push(...both(E(x + 0.03, y, 0.02, 0.015), 'y'));
  }
  return out;
};

const PHANTOM = (v: number): Part[] => [
  [P([0.5, 0.08], [0.68, 0.2], [0.72, 0.45], [0.86, 0.95], [0.14, 0.95], [0.28, 0.45], [0.32, 0.2]), 'p'],
  ...[0.18, 0.34, 0.5, 0.66].flatMap((x): Part[] => [[P([x, 0.94], [x + 0.08, 0.94], [x + 0.04, 0.99]), 'p']]),
  ...both(L(0.42, 0.42, 0.34, 0.92, 0.02), 'l'),
  ...both(v ? L(0.3, 0.33, 0.12, 0.1, 0.07) : L(0.3, 0.33, 0.1, 0.5, 0.07), 'p'),
  ...both(v ? E(0.11, 0.08, 0.05, 0.03) : E(0.09, 0.52, 0.05, 0.03), 'l'),
  [E(0.5, 0.18, 0.17, 0.12), 'pl'],
  [E(0.5, 0.21, 0.11, 0.08), '.'],
  ...both(E(0.45, 0.21, 0.03, 0.017), 'R'),
];

const ORC = (v: number): Part[] => [
  ...both(L(0.42, 0.66, 0.38, 0.94, 0.1), 'n'),
  ...both(E(0.36, 0.96, 0.08, 0.03), 'p'),
  ...both(v ? L(0.3, 0.37, 0.14, 0.1, 0.09) : L(0.3, 0.37, 0.16, 0.66, 0.09), 'n'),
  ...both(v ? E(0.13, 0.08, 0.05, 0.03) : E(0.16, 0.69, 0.05, 0.03), 'n'),
  [E(0.5, 0.48, 0.22, 0.2), 'p'],
  [E(0.5, 0.48, 0.12, 0.15), 'pl'],
  [R(0.3, 0.62, 0.7, 0.66), 'n'],
  [R(0.47, 0.62, 0.53, 0.66), 'y'],
  ...both(P([0.37, 0.18], [0.24, 0.12], [0.36, 0.25]), 'n'),
  [E(0.5, 0.22, 0.14, 0.11), 'n'],
  ...both(E(0.44, 0.2, 0.035, 0.02), 'y'),
  [R(0.43, 0.27, 0.57, 0.29), '.'],
  ...both(P([0.43, 0.27], [0.46, 0.27], [0.44, 0.22]), 'w'),
];

const SKELETON = (v: number): Part[] => [
  ...both(L(0.45, 0.62, 0.4, 0.94, 0.04), 'w'),
  ...both(E(0.38, 0.96, 0.06, 0.02), 'l'),
  [L(0.5, 0.26, 0.5, 0.6, 0.05), 'w'],
  ...[0, 1, 2, 3].flatMap((k) => both(L(0.5, 0.31 + k * 0.065, 0.36, 0.33 + k * 0.065, 0.03), 'w')),
  [E(0.5, 0.6, 0.1, 0.04), 'l'],
  ...both(L(0.47, 0.28, 0.35, 0.29, 0.04), 'l'),
  ...both(v ? L(0.35, 0.29, 0.22, 0.08, 0.035) : L(0.35, 0.29, 0.25, 0.57, 0.035), 'w'),
  ...both(v ? E(0.22, 0.07, 0.035, 0.02) : E(0.25, 0.59, 0.035, 0.02), 'l'),
  [E(0.5, 0.15, 0.11, 0.09), 'w'],
  [R(0.44, 0.21, 0.56, 0.25), 'l'],
  ...both(E(0.45, 0.14, 0.035, 0.03), '.'),
  [R(0.49, 0.18, 0.51, 0.2), '.'],
];

const ROGUE = (v: number): Part[] => [
  ...both(L(0.43, 0.66, 0.4, 0.93, 0.09), 'p'),
  ...both(E(0.38, 0.96, 0.07, 0.025), 'n'),
  [P([0.5, 0.12], [0.7, 0.24], [0.76, 0.72], [0.24, 0.72], [0.3, 0.24]), 'g'],
  ...both(L(0.32, 0.3, 0.27, 0.7, 0.02), 'G'),
  [R(0.32, 0.56, 0.68, 0.6), 'n'],
  ...both(v ? L(0.3, 0.32, 0.15, 0.12, 0.08) : L(0.3, 0.32, 0.18, 0.56, 0.08), 'g'),
  ...both(v ? E(0.15, 0.11, 0.04, 0.025) : E(0.18, 0.58, 0.04, 0.025), 'n'),
  ...both(v ? L(0.15, 0.1, 0.17, 0.0, 0.03) : L(0.18, 0.6, 0.14, 0.75, 0.03), 'w'),
  [E(0.5, 0.18, 0.15, 0.11), 'gG'],
  [E(0.5, 0.21, 0.09, 0.07), 'n'],
  [R(0.42, 0.18, 0.58, 0.21), '.'],
  ...both(E(0.45, 0.195, 0.025, 0.012), 'y'),
];

// --- The things: each the same at every depth, both sides alike --------------------------------------------

/** The orb on its stone: a sphere of light, its rays, on a pedestal standing on the floor. */
const ORB: Part[] = [
  [R(0.3, 0.92, 0.7, 1), 'p'],
  [R(0.4, 0.6, 0.6, 0.93), 'l'],
  ...both(L(0.41, 0.6, 0.41, 0.93, 0.02), 'w'),
  [R(0.34, 0.56, 0.66, 0.61), 'w'],
  ...both(L(0.5, 0.42, 0.22, 0.24, 0.02), 'C'),
  ...both(L(0.5, 0.42, 0.2, 0.46, 0.02), 'C'),
  [E(0.5, 0.42, 0.16, 0.14), 'B'],
  [E(0.5, 0.42, 0.12, 0.1), 'CB'],
  [E(0.46, 0.38, 0.05, 0.04), 'w'],
];

/** The altar: a stone block under a slab, a blue cloth over it edged in gold, a candle burning at each end. */
const ALTAR: Part[] = [
  [R(0.08, 0.58, 0.92, 1), 'l'],
  ...both(R(0.08, 0.58, 0.13, 1), 'p'),
  [R(0.02, 0.5, 0.98, 0.6), 'w'],
  [R(0.3, 0.5, 0.7, 0.9), 'b'],
  ...both(R(0.3, 0.5, 0.34, 0.9), 'y'),
  [R(0.3, 0.87, 0.7, 0.9), 'y'],
  [E(0.5, 0.68, 0.07, 0.06), 'y'],
  ...both(L(0.16, 0.36, 0.16, 0.5, 0.06), 'w'),
  ...both(E(0.16, 0.31, 0.04, 0.05), 'y'),
];

const CREATURES: Record<NewCreature, (v: number) => Part[]> = {
  troll: TROLL,
  mimic: MIMIC,
  insects: INSECTS,
  phantom: PHANTOM,
  orc: ORC,
  skeleton: SKELETON,
  rogue: ROGUE,
};
const THINGS: Record<NewThing, Part[]> = { orb: ORB, altar: ALTAR };

/**
 * Every new piece: each creature's six halves in MON's order (variant v at depth d, v * 3 + d - 1, at MON's sizes),
 * each thing's four by depth, whole, at 1985's C_AC23 boxes (NEW_THING_BOXES).
 */
export function drawNewCorridor(): { creatures: Record<NewCreature, Drawn[]>; things: Record<NewThing, Drawn[]> } {
  const creatures = {} as Record<NewCreature, Drawn[]>;
  for (const k of NEW_CREATURES)
    creatures[k] = [0, 1, 2, 3, 4, 5].map((i) => {
      const { w, h } = pieceAt('MON0', i)!;
      return half(CREATURES[k](i < 3 ? 0 : 1), w * 2, h);
    });
  const things = {} as Record<NewThing, Drawn[]>;
  for (const k of NEW_THINGS)
    things[k] = [0, 1, 2, 3].map((d) => {
      const { w, h } = NEW_THING_BOXES[d];
      return { w, h, px: paint(THINGS[k], w, h) };
    });
  return { creatures, things };
}
