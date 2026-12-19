/**
 * runeGlow.ts
 *
 * Ultima IV's rune revealed at an elevation, in Enhanced (u4/game/runeReveal.ts; the owner's, 2026-12-18): the rune in
 * the view glowing as the Codex's strokes glow (codexStarsOverlay.ts glowAt: the same halo, a white core), and the
 * letters of the word under it that are lit - the new one, or the whole word at the eighth - glowing round the text
 * layer's own letters and strobing as the Codex's lit key does (keyFlashAt). A canvas of its own over the game's, as
 * tintFlash.ts is, shown while the reveal lasts. What glows is read off the game's canvas - the rune at the view's
 * own pixels, the letters at the screen's - so it is whatever the look and the Font setting drew. In the Remastered
 * look the view is veiled besides (viewVeil): faded to black and back, the rune up from black first and its letters
 * after (the event's reveal).
 */

import { glowFor, KEY_FLASH_MS, STARS_VIEW } from '../u4/game/codexStars.ts';
import { WORD_ROW, type RuneGlowEvent } from '../u4/game/runeReveal.ts';
import { keyFlashAt } from './codexStarsOverlay.ts';

/** The Codex's halo (codexStarsOverlay.ts HALO). */
const HALO = [170, 200, 255];
/** How long the glow is read again off the game's canvas, while the reveal's drawing reaches the screen (ms). */
const SETTLE_MS = 300;
/** How bright a pixel counts as lit (its brightest channel, 0-255). */
const LIT = 48;

interface Layers {
  /** The halo round the rune; the rune's white core; the lit letters' halo. */
  rune: HTMLCanvasElement | null;
  core: HTMLCanvasElement | null;
  letters: HTMLCanvasElement;
  pad: number;
}

/** Black over the view, going from `from` to `to` (0-1) over `ms` from `at`. */
interface Veil {
  from: number;
  to: number;
  at: number;
  ms: number;
}

const clamp = (k: number): number => Math.max(0, Math.min(1, k));
const veilAt = (v: Veil | null, now: number): number => (v ? v.from + (v.to - v.from) * clamp(v.ms > 0 ? (now - v.at) / v.ms : 1) : 0);

export class RuneGlow {
  private readonly overlay = document.createElement('canvas');
  private shown: { e: RuneGlowEvent; at: number } | null = null;
  private veiled: Veil | null = null;
  private layers: Layers | null = null;
  private frame = 0;

  constructor(private readonly target: HTMLCanvasElement) {
    this.overlay.style.cssText = 'position:absolute;z-index:1;pointer-events:none;display:none;';
    this.overlay.setAttribute('aria-hidden', 'true');
    this.overlay.dataset.overlay = 'rune-glow';
    target.after(this.overlay);
  }

  /** The reveal's glow (the rune, the letters' cells in EGA pixels), or null to put it away (the veil kept). */
  show(e: RuneGlowEvent | null): void {
    const now = performance.now();
    this.shown = e ? { e, at: now } : null;
    this.layers = null;
    // Remastered's: the view up from black as the rune comes.
    if (e?.reveal) this.veiled = { from: 1, to: 0, at: now, ms: e.reveal.runeMs };
    this.run();
  }

  /** The view to black (1) or back from it (0) over `ms`, from wherever it stands. */
  veil(to: 0 | 1, ms: number): void {
    const now = performance.now();
    this.veiled = { from: veilAt(this.veiled, now), to, at: now, ms };
    this.run();
  }

  private run(): void {
    this.layout();
    this.overlay.style.display = 'block';
    if (!this.frame) this.frame = requestAnimationFrame((t) => this.draw(t));
  }

  /** Cover the game canvas exactly, on whole device pixels (tintFlash.ts layout). */
  private layout(): void {
    const dpr = window.devicePixelRatio || 1;
    const r = this.target.getBoundingClientRect();
    const o = this.overlay;
    const width = Math.max(1, Math.round(r.width * dpr));
    const height = Math.max(1, Math.round(r.height * dpr));
    o.style.left = `${Math.round((r.left + window.scrollX) * dpr) / dpr}px`;
    o.style.top = `${Math.round((r.top + window.scrollY) * dpr) / dpr}px`;
    o.style.width = `${width / dpr}px`;
    o.style.height = `${height / dpr}px`;
    if (o.width !== width || o.height !== height) {
      [o.width, o.height] = [width, height];
      this.layers = null;
    }
  }

  private draw(now: number): void {
    this.frame = 0;
    const o = this.overlay;
    const ctx = o.getContext('2d');
    const veil = veilAt(this.veiled, now);
    const s = this.shown;
    if (!ctx || (!s && veil <= 0)) {
      this.veiled = null;
      o.style.display = 'none';
      ctx?.clearRect(0, 0, o.width, o.height);
      return;
    }
    this.layout();
    const k = o.width / 320;
    const view: [number, number, number, number] = [STARS_VIEW.x * k, STARS_VIEW.y * k, STARS_VIEW.w * k, STARS_VIEW.h * k];
    ctx.clearRect(0, 0, o.width, o.height);
    ctx.save();
    ctx.beginPath();
    ctx.rect(...view);
    ctx.clip();
    if (s) this.drawGlow(ctx, s, now, k);
    // The veil over all of it: the view to black, or up from it.
    if (veil > 0) {
      ctx.fillStyle = `rgba(0,0,0,${veil})`;
      ctx.fillRect(...view);
    }
    ctx.restore();
    this.frame = requestAnimationFrame((t) => this.draw(t));
  }

  /** The rune's glow, and the letters' - up from black after the rune's hold where the reveal fades, then strobing. */
  private drawGlow(ctx: CanvasRenderingContext2D, s: { e: RuneGlowEvent; at: number }, now: number, k: number): void {
    const since = now - s.at;
    if (!this.layers || since < SETTLE_MS) this.layers = this.build(s.e);
    const { rune, core, letters, pad } = this.layers;
    const [x, y] = [STARS_VIEW.x * k - pad, STARS_VIEW.y * k - pad];
    const r = s.e.reveal;
    const lettersAt = r ? r.runeMs + r.holdMs : 0;
    const shown = r ? clamp((since - lettersAt) / r.lettersMs) : 1;
    const strobeAt = r ? lettersAt + r.lettersMs : 0;
    if (rune) ctx.drawImage(rune, x, y);
    if (core) ctx.drawImage(core, x, y);
    // The letters' halo laid twice (the font's strokes, finer than the rune's, give a halo less to spread from), and
    // again strobing, as passage granted lights the Codex's key.
    const beat = since >= strobeAt && since - strobeAt < KEY_FLASH_MS ? keyFlashAt(since - strobeAt) : null;
    ctx.globalAlpha = shown;
    ctx.drawImage(letters, x, y);
    ctx.drawImage(letters, x, y);
    if (beat) {
      ctx.globalAlpha = beat * shown;
      ctx.drawImage(letters, x, y);
      ctx.drawImage(letters, x, y);
    }
    ctx.globalAlpha = 1;
    // The word's row still dark till its letters fade in.
    if (shown < 1) {
      ctx.fillStyle = `rgba(0,0,0,${1 - shown})`;
      ctx.fillRect(STARS_VIEW.x * k, WORD_ROW * 8 * k, STARS_VIEW.w * k, 8 * k);
    }
  }

  /** The glow's layers at the overlay's size, from what the game's canvas shows now. */
  private build(e: RuneGlowEvent): Layers {
    const o = this.overlay;
    const k = o.width / 320;
    const { halo: reach, strength } = glowFor(12);
    const pad = Math.ceil(reach * 3 * k);
    const [w, h] = [Math.round(STARS_VIEW.w * k), Math.round(STARS_VIEW.h * k)];
    const rune = e.rune ? this.runeShape(w, h) : null;
    const glowOf = (shape: HTMLCanvasElement): HTMLCanvasElement => {
      const c = canvas(w + pad * 2, h + pad * 2);
      const g = c.getContext('2d')!;
      // The shadow alone (the shape drawn off the canvas, its shadow on it): the halo round what the game drew.
      g.shadowOffsetX = c.width;
      for (const [blur, alpha] of [
        [reach * 2.2, 0.55 * strength],
        [reach * 0.8, 0.9 * strength],
      ]) {
        g.shadowColor = `rgba(${HALO.join(',')},${alpha})`;
        g.shadowBlur = blur * k;
        g.drawImage(shape, pad - c.width, pad);
      }
      return c;
    };
    let core: HTMLCanvasElement | null = null;
    if (rune) {
      core = canvas(w + pad * 2, h + pad * 2);
      core.getContext('2d')!.drawImage(rune, pad, pad);
    }
    return { rune: rune && glowOf(rune), core, letters: glowOf(this.letterShape(e.letters, w, h)), pad };
  }

  /** The rune's lit pixels, white, at the view's own pixels (176 square) grown to `w` x `h`: the word's row left out. */
  private runeShape(w: number, h: number): HTMLCanvasElement {
    const t = this.target;
    const [tx, ty] = [t.width / 320, t.height / 200];
    const small = canvas(STARS_VIEW.w, STARS_VIEW.h);
    const sc = small.getContext('2d', { willReadFrequently: true })!;
    sc.imageSmoothingEnabled = false;
    sc.drawImage(t, STARS_VIEW.x * tx, STARS_VIEW.y * ty, STARS_VIEW.w * tx, STARS_VIEW.h * ty, 0, 0, STARS_VIEW.w, STARS_VIEW.h);
    const img = sc.getImageData(0, 0, STARS_VIEW.w, STARS_VIEW.h);
    const [r1, r2] = [WORD_ROW * 8 - STARS_VIEW.y, WORD_ROW * 8 - STARS_VIEW.y + 8];
    whiten(img, (_x, y) => y < r1 || y >= r2);
    sc.putImageData(img, 0, 0);
    const big = canvas(w, h);
    const bc = big.getContext('2d')!;
    bc.imageSmoothingEnabled = false;
    bc.drawImage(small, 0, 0, w, h);
    return big;
  }

  /** The lit letters as the game's canvas shows them, white, at `w` x `h` over the view. */
  private letterShape(cells: RuneGlowEvent['letters'], w: number, h: number): HTMLCanvasElement {
    const t = this.target;
    const [tx, ty] = [t.width / 320, t.height / 200];
    const out = canvas(w, h);
    const oc = out.getContext('2d')!;
    const k = w / STARS_VIEW.w;
    for (const [cx, cy, cw, ch] of cells) {
      const [sx, sy, sw, sh] = [Math.round(cx * tx), Math.round(cy * ty), Math.round(cw * tx), Math.round(ch * ty)];
      const cell = canvas(sw, sh);
      const c = cell.getContext('2d', { willReadFrequently: true })!;
      c.drawImage(t, sx, sy, sw, sh, 0, 0, sw, sh);
      const img = c.getImageData(0, 0, sw, sh);
      whiten(img, () => true);
      c.putImageData(img, 0, 0);
      oc.drawImage(cell, (cx - STARS_VIEW.x) * k, (cy - STARS_VIEW.y) * k, cw * k, ch * k);
    }
    return out;
  }
}

function canvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  [c.width, c.height] = [Math.max(1, w), Math.max(1, h)];
  return c;
}

/** Lit pixels (where `keep` says) white and opaque, the rest clear. */
function whiten(img: ImageData, keep: (x: number, y: number) => boolean): void {
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const p = i / 4;
    const lit = Math.max(d[i], d[i + 1], d[i + 2]) > LIT && keep(p % img.width, Math.floor(p / img.width));
    d[i] = d[i + 1] = d[i + 2] = 255;
    d[i + 3] = lit ? 255 : 0;
  }
}
