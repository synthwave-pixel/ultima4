/**
 * storyScreen.ts
 *
 * The new game's pages as Ultima IV shows them: a picture of 1985's over the screen's top 152 rows, and the page's
 * words in the band below - printed from row 19 as TITLE.EXE's C_271D printed them (Retro, or wherever the look sets
 * nothing), or set anew by the Enhanced look (fx.prose: a paragraph at a time, in the game's lettering). The page is
 * read as Ultima V's pages are (intro.ts readPage): a key goes on a step (a paragraph) and then a page, Left back, B
 * out where the reader allows it.
 */

import { asPad } from '../../game/input.ts';
import { K, Pad } from '../../game/io.ts';
import { blinker, waitMark } from '../../game/waitMark.ts';
import type { Indexed } from '../data/shapes.ts';
import { asResource } from '../ui/titlePicture.ts';
import { PICTURE_H, storyArt, type StoryArt } from '../ui/storyPicture.ts';
import type { U4Game } from './game.ts';

/** The words' first row (C_271D: txt_Y 19), and the screen's last. */
const TEXT_ROW = 19;
const LAST_ROW = 24;

/**
 * 1985's words as prose (for fx.prose): its lines run together; a line ending in a hyphen joined to the next where
 * the word may be broken ('_', storyText.ts); a line begun with spaces (the History's title) a paragraph of its own.
 */
export function flowText(text: string): string {
  let out = '';
  text
    .replace(/^\n+/, '')
    .split('\n')
    .forEach((line, i) => {
      const body = line.trim();
      if (i === 0) out = body;
      else if (/^ {2,}/.test(line)) out += `\n${body}`;
      else if (out.endsWith('-')) out = `${out.slice(0, -1)}_${body}`;
      else out += ` ${body}`;
    });
  return out;
}

/**
 * `text` printed from row 19 as u4_puts printed it, a line to a row; a line's 40th letter printed in place, the cursor
 * not moved on past the screen's edge (where it would scroll the screen under the last row).
 */
export function printRows(g: U4Game, text: string): void {
  const t = g.text;
  text.split('\n').forEach((line, i) => {
    if (TEXT_ROW + i > LAST_ROW) return;
    t.moveTo(0, TEXT_ROW + i);
    g.print(line.slice(0, 39));
    if (line.length < 40) return;
    t.advance = false;
    g.printChar(line.charCodeAt(39));
    t.advance = true;
  });
}

export class StoryScreen {
  /** Whether the page on show was set by the look (fx.prose), its steps read through fx.proseNext. */
  private prose = false;

  /** `art`, the new game's pictures, read once for all its screens (the story, the cards, the abacus). */
  constructor(
    private readonly g: U4Game,
    readonly art: StoryArt = storyArt(g.data.files),
  ) {}

  /** The picture over the screen's top 152 rows, the band below left as it is. */
  show(pic: Indexed): void {
    const fx = this.g.p.fx;
    fx.page(0);
    fx.image(asResource([pic]), 0, 0, 0);
  }

  /**
   * A page: the picture, and its words - set by the look in the band under the picture (its rows filled lit first,
   * so the band is the page's clearest space), else printed from row 19; at its last step where `last` (read back to
   * from the page after). Whether the look set them.
   */
  page(pic: Indexed, text: string, last = false): boolean {
    const g = this.g;
    const d = g.draw;
    const fx = g.p.fx;
    const t = g.text;
    fx.page(0);
    t.select(0);
    t.setWindow(0, 0, 0, 0x27, 0x18);
    t.clearArea(0, TEXT_ROW, 0x27, LAST_ROW);
    d.pen = 0;
    d.fill(0, PICTURE_H, 319, 199);
    d.pen = 1;
    d.fill(0, 0, 319, PICTURE_H - 1);
    this.prose = text !== '' && (fx.prose?.([flowText(text)]) ?? false);
    this.show(pic);
    if (this.prose) {
      while (last && fx.proseMore?.()) fx.proseNext?.();
    } else printRows(g, text);
    return this.prose;
  }

  /**
   * The page on show read (Ultima V's readPage): a key on a step, then on ('on'); Left back a step, at the first
   * 'back' where `back` lets it (else nothing); B or Escape 'out' where `leave` lets it (else a key as any other). The
   * port's blinking arrow where the look set the page; Retro's six rows fill the band, and wait as 1985's.
   */
  async read(back = false, leave = true): Promise<'on' | 'back' | 'out'> {
    const g = this.g;
    const fx = g.p.fx;
    for (;;) {
      const more = this.prose && (fx.proseMore?.() ?? false);
      g.p.flushKeys();
      const k = asPad(g, await g.p.waitKey(this.prose ? blinker(g) : () => {}));
      if (this.prose) waitMark(g, false);
      if (leave && (k === Pad.B || k === K.Escape)) return 'out';
      if (k === K.Left) {
        const words = this.prose ? (fx.proseBack?.() ?? null) : null;
        if (words === null && back) return 'back';
      } else if (!more) return 'on';
      else fx.proseNext?.();
    }
  }
}
