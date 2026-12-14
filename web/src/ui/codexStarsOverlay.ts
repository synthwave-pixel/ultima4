/**
 * The Codex's vision in the stars (u4/game/codexStars.ts; docs/superpowers/specs/2026-12-13-u4-codex-stars-design.md),
 * drawn on its own canvas over the game's as the Scanlines setting is (scanlines.ts): in device pixels, following the
 * game canvas as the window changes, never in the way of a tap, under the virtual controller - and under Scanlines,
 * whose canvas, laid down first, comes after this one. The game's canvas is never drawn to. Through the chunks that
 * have broken away a drifting starfield shows, light streaking through; the log's words and the answer box are drawn
 * again over the stars, light on them; the strokes glow over everything as a vector screen's phosphor does, more at
 * each answer; the infinity's lobes cycle the virtues' colours; and each answer washes the view in its colour.
 */
import { chunkPlan, CYCLE, flashFor, glowFor, STARS_VIEW, type Chunk, type CodexStarsEvent } from '../u4/game/codexStars.ts';
import { drawStars, makeStars } from './starField.ts';

/** What the overlay shows. */
export interface StarsState {
  on: boolean;
  /** 0 before any answer, q + 1 after question q's, 12 once infinity is answered. */
  stage: number;
  strokes: Uint8Array | null;
  flash: { colour: number | 'dark'; at: number } | null;
  infinity: { outline: Uint8Array; interior: Uint8Array } | null;
  /** Under the Pause menu. */
  hidden: boolean;
}

const OFF: StarsState = { on: false, stage: 0, strokes: null, flash: null, infinity: null, hidden: false };

/** The state after event `e` at `now` (ms); a missing state is off. Off, only the start is heard. */
export function nextState(s: StarsState | undefined, e: CodexStarsEvent, now: number): StarsState {
  const was = s ?? OFF;
  if (e.kind === 'end') return { ...OFF };
  if (e.kind === 'start') return { ...OFF, on: true };
  if (!was.on) return was;
  switch (e.kind) {
    case 'answer':
      return { ...was, stage: e.q + 1, strokes: e.strokes, flash: { colour: flashFor(e.q), at: now } };
    case 'whole':
      return { ...was, stage: 12, flash: { colour: 0xffffff, at: now } };
    case 'infinity':
      return { ...was, stage: 12, strokes: null, infinity: { outline: e.outline, interior: e.interior } };
    case 'hidden':
      return { ...was, hidden: e.on };
    case 'shake':
      return was;
  }
}

type Rect = { x: number; y: number; w: number; h: number };

/** A colour flash's rise and fall (ms), and Humility's fade to dark and back. */
const FLASH_MS = 330;
const DARK_MS = 600;
/** How long a stage's new chunks take to give way to the stars (ms). */
const BREAK_MS = 700;
/** How long the infinity's lobes hold each virtue's colour, blending to the next (ms). */
const CYCLE_MS = 1500;
/** The phosphor's halo. */
const HALO = [170, 200, 255];

const PLAN = chunkPlan();
const STARS = makeStars(1400, 0x5ca1ab1e);

const rgb = (c: number, a: number): string => `rgba(${c >> 16},${(c >> 8) & 0xff},${c & 0xff},${a})`;

/** A mask of the view (176x176, 1 lit) as white pixels on a canvas of its size. */
function maskCanvas(mask: Uint8Array): HTMLCanvasElement {
  const side = STARS_VIEW.w;
  const c = document.createElement('canvas');
  c.width = c.height = side;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(side, side);
  mask.forEach((v, i) => {
    if (v) img.data.set([255, 255, 255, 255], i * 4);
  });
  ctx.putImageData(img, 0, 0);
  return c;
}

export class CodexStarsOverlay {
  private readonly overlay = document.createElement('canvas');
  private state: StarsState = { ...OFF };
  private frame = 0;
  private born = 0;
  private sky: HTMLCanvasElement | null = null;
  private glow: { canvas: HTMLCanvasElement; pad: number } | null = null;
  private lobes: { canvas: HTMLCanvasElement; tint: HTMLCanvasElement; pad: number } | null = null;
  private paths: { w: number; stage: number; old: Path2D; fresh: Path2D } | null = null;
  private rims: { w: number; stage: number; old: HTMLCanvasElement; fresh: HTMLCanvasElement } | null = null;

  /** `texts`: the screen's pixels whose words are drawn again over the stars (the log, the answer box). */
  constructor(
    private readonly target: HTMLCanvasElement,
    private readonly texts: () => readonly Rect[],
  ) {
    this.overlay.style.cssText = 'position:absolute;z-index:1;pointer-events:none;display:none;';
    this.overlay.setAttribute('aria-hidden', 'true');
    this.overlay.dataset.overlay = 'codex-stars';
    target.after(this.overlay);
    new ResizeObserver(() => this.layout()).observe(target);
    window.addEventListener('resize', () => this.layout());
  }

  /** What the ending tells it (fx.codexStars). */
  event(e: CodexStarsEvent): void {
    if (e.kind === 'shake') {
      // Moved with the view, as the game's canvas scrolls under it: the stars shake as the walls did.
      const k = this.target.getBoundingClientRect().height / 200;
      this.overlay.style.transform = e.dy ? `translateY(${e.dy * k}px)` : '';
      return;
    }
    const before = this.state;
    this.state = nextState(before, e, performance.now());
    const s = this.state;
    if (e.kind === 'start') this.born = performance.now();
    if (s.strokes !== before.strokes || s.stage !== before.stage || s.infinity !== before.infinity) this.glow = null;
    if (s.infinity !== before.infinity) this.lobes = null;
    const showing = s.on && !s.hidden;
    this.overlay.style.display = showing ? 'block' : 'none';
    if (!s.on) {
      this.overlay.style.transform = '';
      [this.sky, this.glow, this.lobes, this.paths, this.rims] = [null, null, null, null, null];
      this.overlay.getContext('2d')?.clearRect(0, 0, this.overlay.width, this.overlay.height);
    }
    if (showing) {
      this.layout();
      if (!this.frame) this.frame = requestAnimationFrame((t) => this.draw(t));
    } else if (this.frame) {
      cancelAnimationFrame(this.frame);
      this.frame = 0;
    }
  }

  /** Cover the game canvas exactly, on whole device pixels (scanlines.ts layout). */
  private layout(): void {
    if (!this.state.on) return;
    const dpr = window.devicePixelRatio || 1;
    const r = this.target.getBoundingClientRect();
    const left = Math.round((r.left + window.scrollX) * dpr);
    const top = Math.round((r.top + window.scrollY) * dpr);
    const width = Math.max(1, Math.round(r.width * dpr));
    const height = Math.max(1, Math.round(r.height * dpr));
    const o = this.overlay;
    o.style.left = `${left / dpr}px`;
    o.style.top = `${top / dpr}px`;
    o.style.width = `${width / dpr}px`;
    o.style.height = `${height / dpr}px`;
    if (o.width !== width || o.height !== height) {
      [o.width, o.height] = [width, height];
      [this.sky, this.glow, this.lobes, this.paths, this.rims] = [null, null, null, null, null];
    }
  }

  private draw(now: number): void {
    this.frame = 0;
    const s = this.state;
    if (!s.on || s.hidden) return;
    const o = this.overlay;
    const ctx = o.getContext('2d')!;
    const [w, h] = [o.width, o.height];
    const [kx, ky] = [w / 320, h / 200];
    const t = (now - this.born) / 1000;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, w, h);
    const sinceAnswer = s.flash ? now - s.flash.at : Infinity;
    const texts = this.texts();
    if (s.stage > 0) {
      const sky = this.skyAt(w, h, t, kx);
      const paths = this.pathsAt(w, kx, ky, s.stage);
      ctx.save();
      ctx.clip(paths.old);
      ctx.drawImage(sky, 0, 0);
      ctx.restore();
      ctx.save();
      ctx.clip(paths.fresh);
      const broken = Math.min(1, sinceAnswer / BREAK_MS);
      ctx.globalAlpha = broken;
      ctx.drawImage(sky, 0, 0);
      ctx.restore();
      // Light at the broken edges, round the gaps as a whole.
      const rims = this.rimsAt(w, h, kx, ky, s.stage, paths);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.8 + 0.2 * Math.sin(t * 0.9);
      ctx.drawImage(rims.fresh, 0, 0);
      ctx.globalAlpha *= 1 - broken;
      ctx.drawImage(rims.old, 0, 0);
      ctx.restore();
      // The words under the stars, again: the game's own pixels, lighter of the two, so its black lets the stars through.
      for (const r of texts) {
        ctx.save();
        ctx.clip(paths.all);
        ctx.beginPath();
        ctx.rect(r.x * kx, r.y * ky, r.w * kx, r.h * ky);
        ctx.clip();
        ctx.globalCompositeOperation = 'lighten';
        const [sx, sy] = [this.target.width / 320, this.target.height / 200];
        ctx.drawImage(this.target, r.x * sx, r.y * sy, r.w * sx, r.h * sy, r.x * kx, r.y * ky, r.w * kx, r.h * ky);
        ctx.restore();
      }
    }
    // The strokes, or the infinity's outline, glowing; a phosphor's faint flicker. Never over the answer box, which
    // hides the game's own strokes where it lies over them.
    ctx.save();
    const clear = new Path2D();
    clear.rect(0, 0, w, h);
    for (const r of texts) clear.rect(r.x * kx, r.y * ky, r.w * kx, r.h * ky);
    ctx.clip(clear, 'evenodd');
    const glow = this.glowAt(kx, ky);
    if (glow) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.93 + 0.07 * Math.sin(now / 47) * Math.sin(now / 131);
      ctx.drawImage(glow.canvas, STARS_VIEW.x * kx - glow.pad, STARS_VIEW.y * ky - glow.pad);
    }
    const lobes = this.lobesAt(kx, ky);
    if (lobes) {
      const k = now / CYCLE_MS;
      const [a, b] = [CYCLE[Math.floor(k) % CYCLE.length], CYCLE[(Math.floor(k) + 1) % CYCLE.length]];
      const f = k - Math.floor(k);
      const mix = (sh: number) => Math.round(((a >> sh) & 0xff) * (1 - f) + ((b >> sh) & 0xff) * f);
      const tctx = lobes.tint.getContext('2d')!;
      tctx.globalCompositeOperation = 'copy';
      tctx.drawImage(lobes.canvas, 0, 0);
      tctx.globalCompositeOperation = 'source-in';
      tctx.fillStyle = `rgb(${mix(16)},${mix(8)},${mix(0)})`;
      tctx.fillRect(0, 0, lobes.tint.width, lobes.tint.height);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.75;
      ctx.drawImage(lobes.tint, STARS_VIEW.x * kx - lobes.pad, STARS_VIEW.y * ky - lobes.pad);
    }
    ctx.restore();
    ctx.globalAlpha = 1;
    if (s.flash) {
      const dark = s.flash.colour === 'dark';
      const p = sinceAnswer / (dark ? DARK_MS : FLASH_MS);
      if (p < 1) {
        const rise = Math.sin(Math.PI * p);
        if (dark) {
          ctx.globalCompositeOperation = 'source-over';
          ctx.fillStyle = `rgba(0,0,0,${Math.min(1, rise * 1.15)})`;
          ctx.fillRect(0, 0, w, h);
        } else {
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = rgb(s.flash.colour as number, 0.5 * rise);
          ctx.fillRect(STARS_VIEW.x * kx, STARS_VIEW.y * ky, STARS_VIEW.w * kx, STARS_VIEW.h * ky);
        }
      }
    }
    this.frame = requestAnimationFrame((n) => this.draw(n));
  }

  /** The sky behind the chunks at `t` seconds: black, the stars, and light streaking through. */
  private skyAt(w: number, h: number, t: number, kx: number): HTMLCanvasElement {
    let sky = this.sky;
    if (sky?.width !== w || sky.height !== h) {
      sky = this.sky = document.createElement('canvas');
      [sky.width, sky.height] = [w, h];
    }
    const ctx = sky.getContext('2d')!;
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);
    drawStars(ctx, STARS, t, w, h);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const diag = Math.hypot(w, h);
    for (let i = 0; i < 3; i++) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.translate(w * (0.2 + 0.3 * i) + Math.sin(t * 0.05 + i * 2) * w * 0.08, h / 2);
      ctx.rotate(-0.55 + 0.06 * Math.sin(t * 0.07 + i));
      const beam = (14 + i * 9) * kx;
      const g = ctx.createLinearGradient(-beam, 0, beam, 0);
      g.addColorStop(0, 'rgba(180,200,255,0)');
      g.addColorStop(0.5, `rgba(180,200,255,${0.05 + 0.025 * Math.sin(t * 0.3 + i * 1.7)})`);
      g.addColorStop(1, 'rgba(180,200,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(-beam, -diag / 2, beam * 2, diag);
    }
    ctx.restore();
    return sky;
  }

  /** The broken chunks as paths: those of the stages before `stage`, those of `stage` itself, and both. */
  private pathsAt(w: number, kx: number, ky: number, stage: number): { old: Path2D; fresh: Path2D; all: Path2D } {
    const p = this.paths;
    if (p?.w === w && p.stage === stage) return { ...p, all: this.union(p.old, p.fresh) };
    const add = (path: Path2D, c: Chunk): void => {
      // Its rough edge: the corners and sides' middles pushed outward a little, so no crack lies between neighbours.
      let r = c.jag;
      const jit = (): number => {
        r = (r * 1103515245 + 12345) & 0x7fffffff;
        return (r / 0x7fffffff) * 2.5;
      };
      const [x1, y1, x2, y2] = [c.x, c.y, c.x + c.w, c.y + c.h];
      const [mx, my] = [(x1 + x2) / 2, (y1 + y2) / 2];
      const pts = [
        [x1 - jit(), y1 - jit()],
        [mx + jit() - 1, y1 - jit()],
        [x2 + jit(), y1 - jit()],
        [x2 + jit(), my + jit() - 1],
        [x2 + jit(), y2 + jit()],
        [mx + jit() - 1, y2 + jit()],
        [x1 - jit(), y2 + jit()],
        [x1 - jit(), my + jit() - 1],
      ];
      // A chunk of the view stays in it, a chunk of the frame on the screen: the rough edge never crosses the border.
      const inView = x1 >= STARS_VIEW.x && y1 >= STARS_VIEW.y && x2 <= STARS_VIEW.x + STARS_VIEW.w && y2 <= STARS_VIEW.y + STARS_VIEW.h;
      const [lo, hiX, hiY] = inView ? [STARS_VIEW.x, STARS_VIEW.x + STARS_VIEW.w, STARS_VIEW.y + STARS_VIEW.h] : [0, 320, 200];
      const at = ([x, y]: number[]): [number, number] => [
        Math.max(lo, Math.min(hiX, x)) * kx,
        Math.max(inView ? STARS_VIEW.y : 0, Math.min(hiY, y)) * ky,
      ];
      path.moveTo(...at(pts[0]));
      for (const p of pts.slice(1)) path.lineTo(...at(p));
      path.closePath();
    };
    const old = new Path2D();
    const fresh = new Path2D();
    PLAN.slice(1, stage)
      .flat()
      .forEach((c) => add(old, c));
    PLAN[stage].forEach((c) => add(fresh, c));
    this.paths = { w, stage, old, fresh };
    return { old, fresh, all: this.union(old, fresh) };
  }

  /**
   * The rim of light round the gaps: a line along their edges, the part within them rubbed out, so only the outer edge
   * of the gaps as a whole shows (no grid where neighbours meet). `old` the rim before this stage's chunks, `fresh` with them.
   */
  private rimsAt(
    w: number,
    h: number,
    kx: number,
    ky: number,
    stage: number,
    paths: { old: Path2D; fresh: Path2D; all: Path2D },
  ): { old: HTMLCanvasElement; fresh: HTMLCanvasElement } {
    const r = this.rims;
    if (r?.w === w && r.stage === stage) return r;
    const rim = (path: Path2D): HTMLCanvasElement => {
      const c = document.createElement('canvas');
      [c.width, c.height] = [w, h];
      const ctx = c.getContext('2d')!;
      ctx.strokeStyle = 'rgba(190,210,255,0.55)';
      ctx.shadowColor = 'rgba(160,190,255,0.8)';
      ctx.shadowBlur = 3 * kx;
      ctx.lineWidth = 1.6 * Math.min(kx, ky);
      ctx.stroke(path);
      ctx.shadowBlur = 0;
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fill(path);
      return c;
    };
    this.rims = { w, stage, old: rim(paths.old), fresh: rim(paths.all) };
    return this.rims;
  }

  private union(a: Path2D, b: Path2D): Path2D {
    const all = new Path2D(a);
    all.addPath(b);
    return all;
  }

  /** The strokes (or the infinity's outline) as the phosphor shows them at this stage: a halo, then a white core. */
  private glowAt(kx: number, ky: number): { canvas: HTMLCanvasElement; pad: number } | null {
    const s = this.state;
    const mask = s.infinity?.outline ?? s.strokes;
    if (!mask) return null;
    if (this.glow) return this.glow;
    const { halo, strength } = glowFor(s.stage);
    const pad = Math.ceil(Math.max(2, halo * 3) * kx);
    const c = document.createElement('canvas');
    [c.width, c.height] = [Math.round(STARS_VIEW.w * kx) + pad * 2, Math.round(STARS_VIEW.h * ky) + pad * 2];
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    const m = maskCanvas(mask);
    const [dw, dh] = [STARS_VIEW.w * kx, STARS_VIEW.h * ky];
    if (halo > 0) {
      // Wide and soft, then near and bright: the halo grows wider and brighter with each answer.
      for (const [blur, alpha] of [
        [halo * 2.2, 0.55 * strength],
        [halo * 0.8, 0.9 * strength],
      ]) {
        ctx.shadowColor = `rgba(${HALO.join(',')},${alpha})`;
        ctx.shadowBlur = blur * kx;
        ctx.drawImage(m, pad, pad, dw, dh);
      }
    }
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.drawImage(m, pad, pad, dw, dh);
    this.glow = { canvas: c, pad };
    return this.glow;
  }

  /** The infinity's lobes, white and softened, ready to be tinted the colour of the moment. */
  private lobesAt(kx: number, ky: number): { canvas: HTMLCanvasElement; tint: HTMLCanvasElement; pad: number } | null {
    const inf = this.state.infinity;
    if (!inf) return null;
    if (this.lobes) return this.lobes;
    const pad = Math.ceil(6 * kx);
    const c = document.createElement('canvas');
    [c.width, c.height] = [Math.round(STARS_VIEW.w * kx) + pad * 2, Math.round(STARS_VIEW.h * ky) + pad * 2];
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    ctx.shadowColor = 'rgba(255,255,255,0.9)';
    ctx.shadowBlur = 4 * kx;
    ctx.globalAlpha = 0.85;
    ctx.drawImage(maskCanvas(inf.interior), pad, pad, STARS_VIEW.w * kx, STARS_VIEW.h * ky);
    const tint = document.createElement('canvas');
    [tint.width, tint.height] = [c.width, c.height];
    this.lobes = { canvas: c, tint, pad };
    return this.lobes;
  }
}
