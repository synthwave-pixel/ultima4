/**
 * storyScreen.ts
 *
 * The new game's pages as Ultima IV shows them: a picture of 1985's over the screen's top 152 rows, and the page's
 * words in the band below - printed from row 19 as TITLE.EXE's C_271D printed them (Retro, or wherever the look sets
 * nothing), or set anew by the Enhanced look (fx.prose: a paragraph at a time, in the game's lettering). The page is
 * read as Ultima V's pages are (intro.ts readPage): a key goes on a step (a paragraph) and then a page, Left back, B
 * out where the reader allows it - once asked (the owner's ruling, 2026-11-22: "Skip the story?", No the bar, so a
 * stray press cannot skip it; No, or B, the page again as it was).
 */

import { asPad } from '../../game/input.ts';
import { K, Pad } from '../../game/io.ts';
import { choose, restoreView } from '../../game/menu.ts';
import { blinker, waitMark } from '../../game/waitMark.ts';
import type { Indexed } from '../data/shapes.ts';
import { asResource, litOver } from '../ui/titlePicture.ts';
import { dressOf, GATE_BOX, PICTURE_H, storyArt, tabled, type StoryArt } from '../ui/storyPicture.ts';
import { lookOf, pictureColours, pictureUnder } from '../ui/lookPictures.ts';
import { artTile } from './viewArt.ts';
import { enhanced } from './enhanced.ts';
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

/** The moongate risen whole (Remastered: Ultima V's moongate, artMap.ts 0x43). */
const MOONGATE = 0x43;

export class StoryScreen {
  /** Whether the page on show was set by the look (fx.prose), its steps read through fx.proseNext. */
  private prose = false;
  /**
   * The page on show, to draw it again as it was after the question (again): its words, the picture last shown on it
   * (a gate's page's, the gate as it stands), and the step its prose is at.
   */
  private text = '';
  private pic: Indexed | null = null;
  private step = 0;

  /** `art`, the new game's pictures, read once for all its screens (the story, the cards, the abacus). */
  constructor(
    private readonly g: U4Game,
    readonly art: StoryArt = storyArt(g.data.files, g.options.tiles),
  ) {}

  /** The picture over the screen's top 152 rows, the band below left as it is: a scene (toned in Remastered). */
  show(pic: Indexed): void {
    const g = this.g;
    const fx = g.p.fx;
    fx.page(0);
    // As 1985 drew it, then its lit pixels again as a scene (toned in Remastered): its black left the screen's, as the
    // title's is, so a page's dark last row meets the words' band with no seam (the owner's, 2026-11-26). Dressed
    // (storyPicture.ts SceneDress, the owner's, 2026-11-27): what it keeps - the moongate, the cards - left out of the
    // scene, in the PC's colours; the gypsy's table, where Remastered tones it, in the dark green, its shadow grey.
    // A machine's own picture (the C64's, the Apple's: lookPictures.ts), in its colours over the PC's nearest.
    if (lookOf(pic)) {
      fx.image(asResource([pictureUnder(pic)]), 0, 0, 0, 0, undefined, undefined, undefined, pictureColours(pic, g.options.tiles));
      this.pic = pic;
      return;
    }
    const dress = dressOf(pic);
    const toned = enhanced(g) && g.options.tiles === 'modern-pc';
    // The moongate as the game's own tile (Ultima V's, glowing), standing on the ground toned where the gate stood.
    const gate = toned && dress.gate && fx.figureLarge ? dress.gate : null;
    const base = gate ? gate.ground : pic;
    const lit = dress.table && toned ? tabled(base) : base;
    fx.image(asResource([pic]), 0, 0, 0);
    fx.image(litOver([lit], [dress.keep]), 0, 0, 0, 0, 'scene');
    if (gate) fx.figureLarge?.(artTile(g, MOONGATE), GATE_BOX[0], gate.top, 24, [...GATE_BOX]);
    this.pic = pic;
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
    this.text = text;
    this.step = 0;
    this.prose = text !== '' && (fx.prose?.([flowText(text)]) ?? false);
    this.show(pic);
    if (this.prose) {
      while (last && fx.proseMore?.()) this.next();
    } else printRows(g, text);
    return this.prose;
  }

  /** The prose's next step (fx.proseNext), counted. */
  private next(): void {
    this.g.p.fx.proseNext?.();
    this.step++;
  }

  /** The page on show drawn again as it was - its picture as last shown, its words, its prose at the same step. */
  private again(): void {
    const { pic, step } = this;
    if (!pic) return;
    this.page(pic, this.text);
    if (this.prose) for (let i = 0; i < step && this.g.p.fx.proseMore?.(); i++) this.next();
  }

  /**
   * "Skip the story?" in a box over the page, No the bar (the owner's ruling); whether Yes was chosen. The key that
   * asked, held, does not repeat into the box or the page after (a held Escape with Classic input would ask again and
   * again); the box gone after from the text's record and from the screen's frame (its framed box marks the screen as
   * the game's, as newGame.ts lets go before the story), whichever was chosen.
   */
  private async skip(): Promise<boolean> {
    const g = this.g;
    const items = [
      { label: 'Yes', key: 0x59 },
      { label: 'No', key: 0x4e },
    ];
    g.p.breakHolds?.();
    const yes = (await choose(g, 'Skip the story?', items, 1, true)) === 0;
    g.p.breakHolds?.();
    await restoreView(g);
    g.draw.chrome?.(false);
    g.text.clearArea(0, 0, 0x27, LAST_ROW);
    if (!yes) this.again();
    return yes;
  }

  /**
   * The page on show read (Ultima V's readPage): a key on a step, then on ('on'); Left back a step, at the first
   * 'back' where `back` lets it (else nothing); B, Escape, Start or Select 'out' where `leave` lets it, once Yes is
   * chosen at "Skip the story?" (else a key as any other). The port's blinking arrow where the look set the page;
   * Retro's six rows fill the band, and wait as 1985's.
   */
  async read(back = false, leave = true): Promise<'on' | 'back' | 'out'> {
    const g = this.g;
    const fx = g.p.fx;
    for (;;) {
      const more = this.prose && (fx.proseMore?.() ?? false);
      g.p.flushKeys();
      const k = asPad(g, await g.p.waitKey(this.prose ? blinker(g) : () => {}));
      if (this.prose) waitMark(g, false);
      if (leave && (k === Pad.B || k === K.Escape || k === Pad.Start || k === Pad.Select)) {
        if (await this.skip()) return 'out';
        continue;
      }
      if (k === K.Left) {
        const words = this.prose ? (fx.proseBack?.() ?? null) : null;
        if (words !== null) this.step--;
        if (words === null && back) return 'back';
      } else if (!more) return 'on';
      else this.next();
    }
  }
}
