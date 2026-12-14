/**
 * A starfield of our own, drawn by code (the Codex's vision: u4/game/codexStars.ts, ui/codexStarsOverlay.ts): stars
 * at depths, most faint, white and blue-white with a few red, each a bright core in a soft glow with thin spikes, as
 * a telescope's long exposure shows them; the field turning and drifting slowly, a full turn taking minutes.
 */

export interface Star {
  /** Where it stands, -1.5 to 1.5 across and down, and how deep (0.5 near, 2 far). */
  x: number;
  y: number;
  z: number;
  /** 0 faint to 1 bright. */
  bright: number;
  rgb: number;
  /** Where its gentle twinkle starts (radians). */
  phase: number;
}

/** A small seeded generator (mulberry32). */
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

const WHITE = 0xf4f4ff;
const BLUE_WHITE = 0xc8d8ff;
const RED = 0xffb090;

/** `n` stars from `seed`, the same every time. */
export function makeStars(n: number, seed: number): Star[] {
  const rnd = seeded(seed);
  return Array.from({ length: n }, () => {
    const kind = rnd();
    return {
      x: rnd() * 3 - 1.5,
      y: rnd() * 3 - 1.5,
      z: 0.5 + rnd() * 1.5,
      bright: Math.pow(rnd(), 6),
      rgb: kind < 0.65 ? WHITE : kind < 0.92 ? BLUE_WHITE : RED,
      phase: rnd() * Math.PI * 2,
    };
  });
}

/** Seconds for the field's full turn. */
const TURN = 480;

/** Where star `s` is at `t` seconds on a `w` by `h` canvas, and its glow's radius; null off the canvas. */
export function starAt(s: Star, t: number, w: number, h: number): { x: number; y: number; r: number } | null {
  const a = (t / TURN) * Math.PI * 2;
  const [c, sn] = [Math.cos(a), Math.sin(a)];
  const x = s.x * c - s.y * sn + 0.04 * Math.sin(t / 37);
  const y = s.x * sn + s.y * c + 0.04 * Math.cos(t / 53);
  const scale = Math.min(w, h) * 0.5;
  const px = w / 2 + (x / s.z) * scale;
  const py = h / 2 + (y / s.z) * scale;
  const r = (Math.min(w, h) / 600) * (1 + s.bright * 5) * (1.4 - s.z * 0.3);
  if (px < -r * 4 || py < -r * 4 || px > w + r * 4 || py > h + r * 4) return null;
  return { x: px, y: py, r };
}

/** The haze's patches: where (a share of the canvas), how wide, what colour at the heart. */
const HAZE: [number, number, number, string][] = [
  [0.28, 0.3, 0.45, 'rgba(70,40,120,0.16)'],
  [0.7, 0.62, 0.5, 'rgba(30,60,130,0.14)'],
  [0.55, 0.15, 0.3, 'rgba(120,50,80,0.08)'],
];

const SPRITE = 64;
const sprites = new Map<number, HTMLCanvasElement>();

/** A star of colour `rgb` as a 64-pixel sprite: the core, the glow round it, and its four thin spikes. */
function sprite(rgb: number): HTMLCanvasElement {
  let c = sprites.get(rgb);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = c.height = SPRITE;
  const ctx = c.getContext('2d')!;
  const [r, g, b] = [rgb >> 16, (rgb >> 8) & 0xff, rgb & 0xff];
  const m = SPRITE / 2;
  const glow = ctx.createRadialGradient(m, m, 0, m, m, m);
  glow.addColorStop(0, 'rgba(255,255,255,1)');
  glow.addColorStop(0.06, `rgba(${r},${g},${b},0.9)`);
  glow.addColorStop(0.18, `rgba(${r},${g},${b},0.25)`);
  glow.addColorStop(1, `rgba(${r},${g},${b},0)`);
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, SPRITE, SPRITE);
  for (const [dx, dy] of [
    [1, 0],
    [0, 1],
  ]) {
    const spike = ctx.createLinearGradient(m - dx * m, m - dy * m, m + dx * m, m + dy * m);
    spike.addColorStop(0, `rgba(${r},${g},${b},0)`);
    spike.addColorStop(0.5, `rgba(${r},${g},${b},0.55)`);
    spike.addColorStop(1, `rgba(${r},${g},${b},0)`);
    ctx.fillStyle = spike;
    ctx.fillRect(dx ? 0 : m - 0.5, dy ? 0 : m - 0.5, dx ? SPRITE : 1, dy ? SPRITE : 1);
  }
  sprites.set(rgb, c);
  return c;
}

/** The stars at `t` seconds on a `w` by `h` canvas, added to what is there; a faint haze behind them. */
export function drawStars(ctx: CanvasRenderingContext2D, stars: Star[], t: number, w: number, h: number): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  // A faint haze, as of far nebulae, drifting with the field.
  for (const [cx, cy, r, c] of HAZE) {
    const x = w * (cx + 0.03 * Math.sin(t / 41 + cx * 9));
    const y = h * (cy + 0.03 * Math.cos(t / 59 + cy * 7));
    const haze = ctx.createRadialGradient(x, y, 0, x, y, Math.max(w, h) * r);
    haze.addColorStop(0, c);
    haze.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = haze;
    ctx.fillRect(0, 0, w, h);
  }
  for (const s of stars) {
    const p = starAt(s, t, w, h);
    if (!p) continue;
    const size = p.r * 8;
    ctx.globalAlpha = Math.min(1, 0.25 + s.bright * 0.9) * (0.85 + 0.15 * Math.sin(t * 1.3 + s.phase));
    ctx.drawImage(sprite(s.rgb), p.x - size / 2, p.y - size / 2, size, size);
  }
  ctx.restore();
}
