/**
 * tintFlash.ts
 *
 * Ultima IV's coloured flash in Enhanced (u4/game/sounding.ts colourFlash): the view, or the whole screen, washed in a
 * colour that rises and falls away, as a Codex answer's flash is (codexStarsOverlay.ts flashAt) - the Bell, the Book
 * and the Candle in their principles' colours, the Skull's purple (the owner's, 2026-12-14). A canvas of its own over
 * the game's, its colour added as light (plus-lighter; Humility's dark laid over), shown only while a flash lasts.
 */

import { STARS_VIEW } from '../u4/game/codexStars.ts';
import { flashAt } from './codexStarsOverlay.ts';

export class TintFlash {
  private readonly overlay = document.createElement('canvas');
  private flash: { colour: number | 'dark'; whole: boolean; at: number } | null = null;
  private frame = 0;

  constructor(private readonly target: HTMLCanvasElement) {
    this.overlay.style.cssText = 'position:absolute;z-index:1;pointer-events:none;display:none;';
    this.overlay.setAttribute('aria-hidden', 'true');
    this.overlay.dataset.overlay = 'tint-flash';
    target.after(this.overlay);
  }

  /** A flash of `colour` (0xRRGGBB, or 'dark': Humility's fade to black and back) over the view, or the whole screen. */
  show(colour: number | 'dark', whole: boolean): void {
    this.flash = { colour, whole, at: performance.now() };
    // Light added, as the Codex's flashes are; the dark laid over.
    this.overlay.style.mixBlendMode = colour === 'dark' ? 'normal' : 'plus-lighter';
    this.layout();
    this.overlay.style.display = 'block';
    if (!this.frame) this.frame = requestAnimationFrame((t) => this.draw(t));
  }

  /** Cover the game canvas exactly, on whole device pixels (codexStarsOverlay.ts layout). */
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
    if (o.width !== width || o.height !== height) [o.width, o.height] = [width, height];
  }

  private draw(now: number): void {
    this.frame = 0;
    const o = this.overlay;
    const ctx = o.getContext('2d');
    const f = this.flash;
    const at = f ? flashAt(f.colour, now - f.at, f.whole) : null;
    ctx?.clearRect(0, 0, o.width, o.height);
    if (!f || !at || !ctx) {
      this.flash = null;
      o.style.display = 'none';
      return;
    }
    const [kx, ky] = [o.width / 320, o.height / 200];
    const c = at.colour;
    ctx.fillStyle = `rgba(${c >> 16},${(c >> 8) & 0xff},${c & 0xff},${at.alpha})`;
    // ('under', the Codex's dark under its stars, is the view's here: nothing over it to keep.)
    if (at.area === 'screen' || (at.area === 'under' && f.whole)) ctx.fillRect(0, 0, o.width, o.height);
    else ctx.fillRect(STARS_VIEW.x * kx, STARS_VIEW.y * ky, STARS_VIEW.w * kx, STARS_VIEW.h * ky);
    this.frame = requestAnimationFrame((t) => this.draw(t));
  }
}
