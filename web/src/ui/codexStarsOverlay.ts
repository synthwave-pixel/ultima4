/**
 * The Codex's vision in the stars (u4/game/codexStars.ts; docs/superpowers/specs/2026-12-13-u4-codex-stars-design.md),
 * drawn on its own canvas over the game's as the Scanlines setting is (scanlines.ts): in device pixels, following the
 * game canvas as the window changes, never in the way of a tap, under the virtual controller - and under Scanlines,
 * whose canvas, laid down first, comes after this one. The game's canvas is never drawn to. The screen burns through
 * in ragged tears on its own pixels, fringed as the lava's edge is (an ember, the crust, its specks), a drifting
 * starfield shining through; the log's words and the answer box's are drawn again over the stars, light on them; the
 * strokes glow over everything as a vector screen's phosphor does, more at each answer; the infinity's lobes cycle the
 * virtues' colours; each answer washes the view in its colour; and at the voice's end all fades to black, then away.
 */
import { CRUST } from './lavaEdges.ts';
import {
  burnTimes,
  CYCLE,
  FADE_MS,
  flashFor,
  KEY_FLASH_MS,
  glowFor,
  STARS_VIEW,
  TEAR,
  tears,
  WHITE_FALL_MS,
  WHITE_HOLD_MS,
  WHITE_PEAK_MS,
  type CodexStarsEvent,
} from '../u4/game/codexStars.ts';
import { drawStars, makeStars } from './starField.ts';

/** What the overlay shows. */
export interface StarsState {
  on: boolean;
  /** 0 before any answer, q + 1 after question q's, 12 once infinity is answered. */
  stage: number;
  strokes: Uint8Array | null;
  /** An answer's flash: its virtue's colour, Humility's dark, or Infinity's white (flashAt). */
  /** `whole`: over the whole screen (the principles', the owner's, 2026-12-13). */
  flash: { colour: number | 'dark' | 'white'; at: number; whole?: boolean } | null;
  infinity: { outline: Uint8Array; interior: Uint8Array; quietLog?: boolean } | null;
  /** Under the Pause menu. */
  hidden: boolean;
  /** When the fade to black began, at the voice's end. */
  fade: number | null;
  /** The key's arms lit as the Word is said (0-3), before the questions: its glow grows with each. */
  keyLit: number;
  /** When the lit key began to strobe, passage granted (keyFlashAt). */
  keyFlash: number | null;
  /** The log's words left out, told (the din's question and Infinity's), as under the infinity's quietLog. */
  quietLog: boolean;
  /** When the return home's story page came (the black, the view and the words), or null. */
  story: number | null;
}

const OFF: StarsState = {
  on: false,
  stage: 0,
  strokes: null,
  flash: null,
  infinity: null,
  hidden: false,
  fade: null,
  keyLit: 0,
  keyFlash: null,
  quietLog: false,
  story: null,
};

/** The state after event `e` at `now` (ms); a missing state is off. Off, only the start is heard. */
export function nextState(s: StarsState | undefined, e: CodexStarsEvent, now: number): StarsState {
  const was = s ?? OFF;
  if (e.kind === 'end') return { ...OFF };
  if (e.kind === 'start') return { ...OFF, on: true };
  if (!was.on) return was;
  switch (e.kind) {
    case 'answer':
      return { ...was, stage: e.q + 1, strokes: e.strokes, keyLit: 0, flash: { colour: flashFor(e.q), at: now, whole: e.q >= 8 } };
    case 'whole':
      return { ...was, stage: 12, flash: { colour: 'white', at: now } };
    case 'infinity':
      return { ...was, stage: 12, strokes: null, infinity: { outline: e.outline, interior: e.interior, quietLog: e.quietLog ?? false } };
    case 'hidden':
      return { ...was, hidden: e.on };
    case 'quietLog':
      return { ...was, quietLog: e.on };
    case 'story':
      return { ...was, story: now, quietLog: e.quietLog, infinity: null, strokes: null, fade: null, flash: null, keyFlash: null };
    case 'fade':
      return { ...was, fade: now };
    case 'key':
      return { ...was, strokes: e.n ? e.lit : null, keyLit: e.n, keyFlash: e.n ? was.keyFlash : null };
    case 'keyFlash':
      return { ...was, keyFlash: now };
    case 'shake':
      return was;
  }
}

type Rect = { x: number; y: number; w: number; h: number };

/** A colour flash's rise and fall (ms), and Humility's fade to dark and back. */
const FLASH_MS = 330;
const DARK_MS = 600;
/**
 * A flash `ms` after it began, null once over: where it is laid and how strongly. A virtue's colour washes the view, over
 * the Codex; Humility's black darkens all the rest of the screen, under the Codex and the stars, which shine on in it;
 * Infinity's white covers the whole screen, all white at its peak, held, then gone (the owner's, 2026-12-13).
 */
export function flashAt(
  colour: number | 'dark' | 'white',
  ms: number,
  whole = false,
): { area: 'view' | 'under' | 'screen'; blend: 'lighter' | 'source-over'; colour: number; alpha: number } | null {
  const t = Math.max(0, ms);
  if (colour === 'white') {
    const end = WHITE_PEAK_MS + WHITE_HOLD_MS + WHITE_FALL_MS;
    if (t >= end) return null;
    const alpha =
      t < WHITE_PEAK_MS
        ? ease(t / WHITE_PEAK_MS)
        : t < WHITE_PEAK_MS + WHITE_HOLD_MS
          ? 1
          : 1 - ease((t - WHITE_PEAK_MS - WHITE_HOLD_MS) / WHITE_FALL_MS);
    return { area: 'screen', blend: 'source-over', colour: 0xffffff, alpha };
  }
  const p = t / (colour === 'dark' ? DARK_MS : FLASH_MS);
  if (p >= 1) return null;
  const rise = Math.sin(Math.PI * p);
  if (colour === 'dark') return { area: 'under', blend: 'source-over', colour: 0, alpha: Math.min(1, rise * 1.15) };
  return { area: whole ? 'screen' : 'view', blend: 'lighter', colour, alpha: 0.5 * rise };
}

/**
 * The lit key's strobe `ms` after it began: how much brighter its glow is laid again (0-1), as a vector screen's beam
 * flares - four bright beats, each falling away; null once KEY_FLASH_MS is over.
 */
export function keyFlashAt(ms: number): number | null {
  if (ms < 0 || ms >= KEY_FLASH_MS) return null;
  const beat = ((ms / KEY_FLASH_MS) * 4) % 1;
  return Math.pow(1 - beat, 2);
}

/** Where a shake moved the drawing `off` pixels (down, positive), the sky drawn again at this height to fill the edge opened. */
export function edgeCopy(off: number, h: number): number | null {
  return off > 0 ? -h : off < 0 ? h : null;
}

/** The words drawn again over the stars: the log's and the boxes', the log's left out while a quiet infinity shows. */
export function shownWords(s: StarsState, t: { log: Rect; boxes: readonly Rect[] }): Rect[] {
  return s.quietLog || s.infinity?.quietLog ? [...t.boxes] : [t.log, ...t.boxes];
}

/** How long an answer's burning takes to eat through to where it stops (ms), and how often the tears are worked out. */
const BURN_MS = 1500;
const TEAR_STEP_MS = 50;
/** The plain screen coming back out of the black, once the vision is over (ms). */
const UNFADE_MS = 600;
/** How long the infinity's lobes hold each virtue's colour, blending to the next (ms). */
const CYCLE_MS = 1500;
/** The phosphor's halo. */
const HALO = [170, 200, 255];
/** The ember's glowing pixels (RGBA in memory order, as lavaEdges.ts's CRUST): bright, hot, dull. */
const rgba = (r: number, g: number, b: number): number => (0xff000000 | (b << 16) | (g << 8) | r) >>> 0;
const EMBER = [rgba(255, 196, 92), rgba(255, 136, 40), rgba(214, 78, 24)];

const STARS = makeStars(1400, 0x5ca1ab1e);
let times: Float32Array | null = null;

const rgb = (c: number, a: number): string => `rgba(${c >> 16},${(c >> 8) & 0xff},${c & 0xff},${a})`;
const ease = (k: number): number => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));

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

/** A canvas of the screen's 320 by 200 pixels. */
function screenCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  [c.width, c.height] = [320, 200];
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
  /** How far the burning has eaten (in answers): from, to, and since when. */
  private burn = { from: 0, to: 0, at: 0 };
  /** The tears as last worked out: the holes, the fringe, the ember alone (screen pixels). */
  private torn: { at: number; when: number; holes: HTMLCanvasElement; fringe: HTMLCanvasElement; ember: HTMLCanvasElement } | null = null;
  /** The plain screen coming back out of the black: since when. */
  private unfade: number | null = null;
  /** The view shaken: how far moved, in the screen's pixels (codex.ts shake). */
  private shake = 0;

  /** `texts`: the screen's pixels whose words are drawn again over the stars: the log's, the boxes' (shownWords). */
  constructor(
    private readonly target: HTMLCanvasElement,
    private readonly texts: () => { log: Rect; boxes: readonly Rect[] },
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
      // Moved with the view, as the game's canvas scrolls under it: the stars shake as the walls did - drawn moved within
      // the overlay, the edge opened filled with the sky (edgeCopy), so none of the screen under it shows (the owner's,
      // 2026-12-13).
      this.shake = e.dy;
      return;
    }
    const before = this.state;
    const now = performance.now();
    this.state = nextState(before, e, now);
    const s = this.state;
    if (e.kind === 'start') {
      this.born = now;
      this.burn = { from: 0, to: 0, at: now };
      this.unfade = null;
    }
    if (s.stage !== before.stage) this.burn = { from: this.burnt(now), to: Math.min(11, s.stage), at: now };
    if (s.strokes !== before.strokes || s.stage !== before.stage || s.infinity !== before.infinity) this.glow = null;
    if (s.infinity !== before.infinity) this.lobes = null;
    // Over after the fade to black: the black kept a moment more, lifting off the plain screen.
    if (e.kind === 'end' && before.on && before.fade !== null) this.unfade = now;
    const showing = (s.on && !s.hidden) || this.unfade !== null;
    this.overlay.style.display = showing ? 'block' : 'none';
    if (!s.on) {
      this.shake = 0;
      [this.sky, this.glow, this.lobes, this.torn] = [null, null, null, null];
      if (this.unfade === null) this.overlay.getContext('2d')?.clearRect(0, 0, this.overlay.width, this.overlay.height);
    }
    if (showing) {
      this.layout();
      if (!this.frame) this.frame = requestAnimationFrame((t) => this.draw(t));
    } else if (this.frame) {
      cancelAnimationFrame(this.frame);
      this.frame = 0;
    }
  }

  /** How far the burning has eaten at `now`, in answers. */
  private burnt(now: number): number {
    const b = this.burn;
    return b.from + (b.to - b.from) * ease((now - b.at) / BURN_MS);
  }

  /** Cover the game canvas exactly, on whole device pixels (scanlines.ts layout). */
  private layout(): void {
    if (!this.state.on && this.unfade === null) return;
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
      [this.sky, this.glow, this.lobes] = [null, null, null];
    }
  }

  private draw(now: number): void {
    this.frame = 0;
    const o = this.overlay;
    const ctx = o.getContext('2d')!;
    const [w, h] = [o.width, o.height];
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, w, h);
    if (this.unfade !== null) {
      const k = (now - this.unfade) / UNFADE_MS;
      if (k >= 1) {
        this.unfade = null;
        this.overlay.style.display = 'none';
        return;
      }
      ctx.fillStyle = `rgba(0,0,0,${1 - ease(k)})`;
      ctx.fillRect(0, 0, w, h);
      this.frame = requestAnimationFrame((n) => this.draw(n));
      return;
    }
    const s = this.state;
    if (!s.on || s.hidden) return;
    const [kx, ky] = [w / 320, h / 200];
    if (s.story !== null) return this.storyPage(ctx, now, s.story, kx, ky);
    // A shake: all drawn moved, what is laid over the whole screen reaching the edge opened too.
    const off = Math.round(this.shake * ky);
    ctx.translate(0, off);
    const all = [0, -Math.abs(off), w, h + 2 * Math.abs(off)] as const;
    const edge = edgeCopy(off, h);
    const t = (now - this.born) / 1000;
    const sinceAnswer = s.flash ? now - s.flash.at : Infinity;
    const texts = shownWords(s, this.texts());
    const burnt = this.burnt(now);
    const consumed = burnt >= 11 - 1e-6;
    let sky: HTMLCanvasElement | null = null;
    if (burnt > 0) {
      const torn = this.tornAt(burnt, now);
      // The stars, kept to the holes.
      sky = this.skyAt(w, h, t, kx);
      const sc = sky.getContext('2d')!;
      sc.save();
      sc.globalCompositeOperation = 'destination-in';
      sc.imageSmoothingEnabled = false;
      sc.drawImage(torn.holes, 0, 0, w, h);
      sc.restore();
      ctx.drawImage(sky, 0, 0);
      if (edge !== null) ctx.drawImage(sky, 0, edge);
      // The fringe on the screen's own pixels, then the ember's glow, flickering.
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(torn.fringe, 0, 0, w, h);
      ctx.imageSmoothingEnabled = true;
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.45 + 0.2 * Math.sin(now / 90) * Math.sin(now / 237);
      ctx.drawImage(torn.ember, 0, 0, w, h);
      ctx.globalAlpha = 1;
      // The words over it all again, never under a tear's edge.
      if (!consumed) this.words(ctx, texts, kx, ky, true);
    }
    // Humility's black: all of the screen dark but the stars and the Codex - the stars drawn again over it, the
    // Codex's glow after.
    const flash = s.flash ? flashAt(s.flash.colour, sinceAnswer, s.flash.whole) : null;
    if (flash?.area === 'under') {
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = rgb(flash.colour, flash.alpha);
      ctx.fillRect(...all);
      if (sky) ctx.drawImage(sky, 0, 0);
      if (sky && edge !== null) ctx.drawImage(sky, 0, edge);
    }
    // The strokes, or the infinity's outline, glowing; a phosphor's faint flicker. Not over the answer box while any
    // of the screen is left, which hides the game's own strokes where it lies over them; once all is consumed, the
    // whole of the Codex among the stars, the words over it.
    ctx.save();
    if (!consumed) {
      const clear = new Path2D();
      clear.rect(0, 0, w, h);
      for (const r of texts) clear.rect(r.x * kx, r.y * ky, r.w * kx, r.h * ky);
      ctx.clip(clear, 'evenodd');
    }
    const glow = this.glowAt(kx, ky);
    if (glow) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.93 + 0.07 * Math.sin(now / 47) * Math.sin(now / 131);
      ctx.drawImage(glow.canvas, STARS_VIEW.x * kx - glow.pad, STARS_VIEW.y * ky - glow.pad);
      // Passage granted: the key's glow laid again, strobing (keyFlashAt).
      const strobe = s.keyFlash === null ? null : keyFlashAt(now - s.keyFlash);
      if (strobe) {
        ctx.globalAlpha = strobe;
        ctx.drawImage(glow.canvas, STARS_VIEW.x * kx - glow.pad, STARS_VIEW.y * ky - glow.pad);
        ctx.drawImage(glow.canvas, STARS_VIEW.x * kx - glow.pad, STARS_VIEW.y * ky - glow.pad);
      }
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
    if (consumed) this.words(ctx, texts, kx, ky, true);
    if (flash && flash.area !== 'under') {
      ctx.globalCompositeOperation = flash.blend;
      ctx.fillStyle = rgb(flash.colour, flash.alpha);
      if (flash.area === 'view') ctx.fillRect(STARS_VIEW.x * kx, STARS_VIEW.y * ky, STARS_VIEW.w * kx, STARS_VIEW.h * ky);
      else ctx.fillRect(...all);
    }
    // The voice's end: all of it, stars, symbol and words, into the black.
    if (s.fade !== null) {
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = `rgba(0,0,0,${ease((now - s.fade) / FADE_MS)})`;
      ctx.fillRect(...all);
    }
    this.frame = requestAnimationFrame((n) => this.draw(n));
  }

  /**
   * The return home as a story page (the owner's, 2026-12-13): the screen black but for the view (the dark, the stone
   * circle) and the words beside it, coming up out of the fade's black.
   */
  private storyPage(ctx: CanvasRenderingContext2D, now: number, since: number, kx: number, ky: number): void {
    const [w, h] = [this.overlay.width, this.overlay.height];
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);
    const v = STARS_VIEW;
    const [sx, sy] = [this.target.width / 320, this.target.height / 200];
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.target, v.x * sx, v.y * sy, v.w * sx, v.h * sy, v.x * kx, v.y * ky, v.w * kx, v.h * ky);
    ctx.imageSmoothingEnabled = true;
    this.words(ctx, shownWords(this.state, this.texts()), kx, ky, false);
    const k = (now - since) / UNFADE_MS;
    if (k < 1) {
      ctx.fillStyle = `rgba(0,0,0,${1 - ease(k)})`;
      ctx.fillRect(0, 0, w, h);
    }
    this.frame = requestAnimationFrame((n) => this.draw(n));
  }

  /**
   * The words over what the overlay has drawn: the game's own pixels in `texts`, the lighter of the two, so their
   * black lets the stars, the embers and the glow through. (Where nothing has burnt, they are what shows anyway.)
   * `scrim`: half black under them first, so the fire and the glow behind do not crowd them (the owner's, 2026-12-13).
   */
  private words(ctx: CanvasRenderingContext2D, texts: readonly Rect[], kx: number, ky: number, scrim: boolean): void {
    if (scrim) {
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      for (const r of texts) ctx.fillRect(r.x * kx, r.y * ky, r.w * kx, r.h * ky);
    }
    ctx.globalCompositeOperation = 'lighten';
    const [sx, sy] = [this.target.width / 320, this.target.height / 200];
    for (const r of texts) ctx.drawImage(this.target, r.x * sx, r.y * sy, r.w * sx, r.h * sy, r.x * kx, r.y * ky, r.w * kx, r.h * ky);
    ctx.globalCompositeOperation = 'source-over';
  }

  /** The sky behind the tears at `t` seconds: black, the stars, and light streaking through. */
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

  /**
   * The tears at `burnt` answers on the screen's pixels: the holes as a mask, the fringe in the lava's colours (the
   * ember's pixels hot, hotter or dull by a hash of where they lie, the crust and its specks the lava's own), and the
   * ember alone, for its glow. Worked out again only as the burning moves, a few times a second.
   */
  private tornAt(burnt: number, now: number): { holes: HTMLCanvasElement; fringe: HTMLCanvasElement; ember: HTMLCanvasElement } {
    const was = this.torn;
    if (was && (was.at === burnt || now - was.when < TEAR_STEP_MS)) return was;
    times ??= burnTimes();
    const l = tears(times, burnt);
    const holes = was?.holes ?? screenCanvas();
    const fringe = was?.fringe ?? screenCanvas();
    const ember = was?.ember ?? screenCanvas();
    const fill = (c: HTMLCanvasElement, of: (k: number, i: number) => number): void => {
      const cx = c.getContext('2d')!;
      const img = cx.createImageData(320, 200);
      const px = new Uint32Array(img.data.buffer);
      l.forEach((k, i) => (px[i] = of(k, i)));
      cx.putImageData(img, 0, 0);
    };
    const hot = (i: number): number => EMBER[(Math.imul(i, 2654435761) >>> 29) % 3];
    fill(holes, (k) => (k === TEAR.hole ? 0xffffffff : 0));
    fill(fringe, (k, i) => (k === TEAR.ember ? hot(i) : k === TEAR.crust ? CRUST[0] : k === TEAR.speck ? CRUST[1] : 0));
    fill(ember, (k, i) => (k === TEAR.ember ? hot(i) : 0));
    this.torn = { at: burnt, when: now, holes, fringe, ember };
    return this.torn;
  }

  /** The strokes (or the infinity's outline) as the phosphor shows them at this stage: a halo, then a white core. */
  private glowAt(kx: number, ky: number): { canvas: HTMLCanvasElement; pad: number } | null {
    const s = this.state;
    const mask = s.infinity?.outline ?? s.strokes;
    if (!mask) return null;
    if (this.glow) return this.glow;
    const { halo, strength } = glowFor(Math.max(s.stage, s.keyLit * 4));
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
