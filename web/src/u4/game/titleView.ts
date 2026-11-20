/**
 * titleView.ts
 *
 * The title's view of Britannia as TITLE.EXE plays it (C_05A4): TITLE.EXE's 19 by 5 squares (D_3683) with actors
 * laid over them by a script (D_36E2, C_041A) - a moongate opens before Lord British's castle, a fighter steps out and
 * walks in at the gate, the gate closes, ships sail, creatures come and go - and the actors' frames turned as the
 * map's creatures turn (C_034D), the waters flowing a row each tick. A tick at a time; what is shown (D_3A24) changes
 * only as the script shows a frame. The script comes round, and goes on where it was each time the view comes again.
 */

import type { TitleTables } from '../data/titleExe.ts';

export const VIEW_COLUMNS = 19;
export const VIEW_ROWS = 5;
/** The actors' slots (D_6976's 32). */
const SLOTS = 32;

export class TitleView {
  /** D_3A24: the view as shown, row by row; D_3683's to begin. */
  readonly squares: Uint8Array;
  /** Gra_animFlow's turns: the flowing tiles' rows have run down this many. */
  flow = 0;
  /** The actors (D_6976._npc): each one's tile now (_000), its column (_020), row (_040), and base (_060). */
  private readonly tile = new Uint8Array(SLOTS);
  private readonly x = new Uint8Array(SLOTS);
  private readonly y = new Uint8Array(SLOTS);
  private readonly base = new Uint8Array(SLOTS);
  /** D_00C4, the script's place (the entry last read); D_00C6, the ticks still to wait on the frame shown. */
  private at = -1;
  private wait = 0;

  constructor(private readonly t: TitleTables) {
    this.squares = Uint8Array.from(t.view);
  }

  /** C_034D: each actor's frame from its base - a walker's two by turns, a large creature's four - and the flow on a row. */
  animate(rand: () => number): void {
    for (let i = 0; i < SLOTS; i++) {
      const b = this.base[i];
      if ((b >= 0x84 && b <= 0x8e) || (b >= 0x20 && b <= 0x2e) || (b >= 0x50 && b <= 0x5e)) {
        if (rand() < 0xc0) this.tile[i] = ((this.tile[i] & 1) | b) ^ 1;
      } else if (b >= 0x90) {
        if (rand() < 0xc0) this.tile[i] = ((this.tile[i] + 1) & 3) | b;
      } else if (b !== 0x80) this.tile[i] = b;
    }
    this.flow++;
  }

  /** C_041A: a tick of the frame's wait, or the script read on to its next frame, shown. */
  step(): void {
    if (this.wait) {
      this.wait--;
      return;
    }
    const s = this.t.viewScript;
    const base = this.t.viewBase;
    for (;;) {
      const b = s[++this.at];
      const slot = b & 0xf;
      if (b < 0x70) {
        const next = s[++this.at];
        this.y[slot] = b >> 4;
        this.x[slot] = next & 0x1f;
        this.tile[slot] = base[slot] + (next >> 5);
        // The ship of slot 1 keeps its heading (its base 0x80 turns nothing); every other its tile.
        this.base[slot] = slot === 1 ? base[slot] : this.tile[slot];
      } else if (b < 0x80) {
        this.tile[slot] = this.base[slot] = 0;
      } else if (b < 0x90) {
        this.squares.set(this.t.view);
        for (let i = 0; i < SLOTS; i++) if (this.tile[i]) this.squares[this.y[i] * VIEW_COLUMNS + this.x[i]] = this.tile[i];
        this.wait = slot;
        return;
      } else this.at = -1;
    }
  }

  /** A tick of the view (C_05A4's C_034D and C_041A). */
  tick(rand: () => number): void {
    this.animate(rand);
    this.step();
  }
}
