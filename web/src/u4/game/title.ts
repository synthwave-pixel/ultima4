/**
 * title.ts
 *
 * Ultima IV's title around the engine's title menu (game/titleMenu.ts TitleContent): TITLE.EXE's picture
 * (ui/titlePicture.ts), the daemon and the dragon in its top corners going through their frames as the menu waits
 * (t_callback), "In another world, in a time to come." over the menu, the copyright in the box's bottom border, and the
 * game's two lines - Journey Onward and Initiate New Game, TITLE.EXE's words - above the port's.
 *
 * The opening plays first (C_068C, ui/opening.ts), then the view of Britannia (C_05A4, titleView.ts) in the box until
 * a press; left idle, or by its own line Return to the view, the view again. Towns plays from the opening (music.ts).
 */

import { newVirtueState } from './virtue.ts';
import { newJournalState } from './journal.ts';
import { chooseCharacter, markPlayed, newCharacter } from '../../game/characters.ts';
import type { Effects } from '../../game/io.ts';
import { titleShown } from '../../game/menu.ts';
import { holdGameSettings, loadOptions, saveOptions } from '../../game/settings.ts';
import { localSave } from '../../game/storage.ts';
import type { TitleContent } from '../../game/titleMenu.ts';
import { readCgaPicture, readPicture } from '../data/pictures.ts';
import { readTitleExe, type TitleTables } from '../data/titleExe.ts';
import type { U4Game } from './game.ts';
import { playSetPiece } from './music.ts';
import { newGame } from './newGame.ts';
import {
  asResource,
  blank,
  BOX_Y,
  composeTitle,
  creatureFrame,
  DAEMON_X,
  DRAGON_X,
  FRAME_H,
  litOver,
  sceneOver,
  VIEW_RECT,
  viewPicture,
  PC_LAYOUT,
  type TitleLayout,
} from '../ui/titlePicture.ts';
import { EGA_PALETTE, readShapes, type Indexed } from '../data/shapes.ts';
import { openingSteps } from '../ui/opening.ts';
import { recolouredIn } from '../ui/retroFrame.ts';
import {
  APPLE_LAYOUT,
  APPLE_TITLE_INK,
  appleTables,
  appleTitle,
  loadApplePages,
  titleColours,
  underColours,
  type ApplePages,
} from '../ui/apple2Title.ts';
import { c64Colours, C64_LAYOUT, c64Title, c64Under, loadC64Pages, type C64Pages } from '../ui/c64Title.ts';
import { TICK_MS } from '../../game/effects.ts';
import { TitleView, VIEW_COLUMNS, VIEW_ROWS } from './titleView.ts';
import { enhanced, remastered } from './enhanced.ts';
import { artTile, sceneSquare } from './viewArt.ts';
import { playEffect } from '../audio/effects.ts';

/** The box's top border, its last row inside, and its bottom border (text rows; the box is pixels 96-191). */
const TOP_BORDER = 12;
const LAST_ROW = 22;
const BOTTOM_BORDER = 23;
/** The box's border's colour in TITLE.EGA: light blue (EGA 9). */
const BORDER = 9;
/** The line over the menu (C_0B45). */
const TAGLINE = 'In another world, in a time to come.';
/** The title's own line (C_0B45's R, D_0130). */
const RETURN = 'Return to the view';
/** The box's bottom border: 1985's year in every look, the year Ultima IV first came out (the owner's, 2026-12-15). */
const COPYRIGHT = 'Copyright 1985 Lord British';
/** The menu's prompt in the box's top border, and the cursor after it (Ultima V's "Select:"). */
const PROMPT = 'Options: ';
/** The creatures go on to their next frames every this many of the menu's ticks. */
const FRAME_TICKS = 3;

/** The moongate rising and risen (C_39BA's gate tile), as the view's script opens it before the castle. */
const GATE = 0x40;
const GATE_RISEN = 0x43;

/**
 * How the title's view is drawn (2026-11-23), as the screen draws the look chosen: 'ega', 1985's picture, where the
 * screen draws the EGA's own tiles (PC EGA in either interface; Remastered chosen in Retro, or not yet made);
 * 'remastered', Remastered's art; 'look', a period look's own tiles (CGA, VGA, the Apple's, the C64's...).
 */
export function titleScene(g: U4Game): 'ega' | 'remastered' | 'look' {
  if (remastered(g)) return 'remastered';
  return g.options.tiles === 'pc-ega' || g.options.tiles === 'modern-pc' ? 'ega' : 'look';
}

/**
 * A new character's game forgets the last one's own: its notes, tips given, the virtues' state, the journal and the
 * dungeons' maps, and the land seen (the world map's fog). The karma record is already the new character's, begun
 * from the gypsy's reading (newGame.ts), which comes before this.
 */
export function forgetCharacter(g: U4Game): void {
  g.notes = [];
  g.tipsShown = new Set();
  g.virtue = newVirtueState();
  g.journal = newJournalState();
  g.mapped = {};
  g.fog.clear();
}

/** How a look colours a piece of its own title: `bytes` by `rows` of `p` from byte `byte0`, row `y0`, shown at byte `at`, row `atY`. */
type Paint = (p: Indexed, byte0: number, y0: number, bytes: number, rows: number, at: number, atY: number) => Uint32Array;

/**
 * A machine's own title laid out (apple2Title.ts, c64Title.ts): its art and tables for the opening's steps, the title
 * whole, its creatures' frames, and the PC's pixels put under the colours drawn over each (`underOf` makes them).
 */
interface OwnTitle {
  art: { title: Indexed; animate: Indexed; layout: TitleLayout };
  tables: TitleTables;
  whole: Indexed;
  under: Uint8Array;
  frames: { daemon: Indexed[]; dragon: Indexed[] };
  under48: { daemon: Uint8Array; dragon: Uint8Array };
  underOf: (p: Indexed, byte0: number, y0: number, bytes: number, rows: number) => Indexed;
}

/** A machine's title (`title`, its picture above the box) and creatures' page (`anim`) laid out by `tables`. */
function layOwn(title: Indexed, anim: Indexed, tables: TitleTables, layout: TitleLayout, underOf: OwnTitle['underOf']): OwnTitle {
  const whole = composeTitle(title, tables, layout);
  const frames = (dragon: boolean): Indexed[] => Array.from({ length: 18 }, (_, f) => creatureFrame(anim, tables, dragon, f));
  const [daemon, dragon] = [frames(false), frames(true)];
  const under = (fs: Indexed[]): Uint8Array => asResource(fs.map((f) => underOf(f, 0, 0, 6, FRAME_H)));
  return {
    art: { title, animate: anim, layout },
    tables,
    whole,
    under: asResource([underOf(whole, 0, 0, 40, BOX_Y)]),
    frames: { daemon, dragon },
    under48: { daemon: under(daemon), dragon: under(dragon) },
    underOf,
  };
}

/** The title's pieces from its picture: whole, its box's borders apart, in each interface's way; its art; its creatures. */
interface TitleArt {
  /** The title whole, then its box's bottom border and its top border on their own: 1985's (Retro), Enhanced's. */
  retroTitle: Uint8Array;
  /**
   * Retro's in a look with frame colours of its own (retroFrame.ts recolouredIn): the box's border in the EGA's blue
   * and its light grey white, as START is drawn there, for the screen's flat frame to show in the look's two.
   */
  flatTitle: Uint8Array;
  enhancedTitle: Uint8Array;
  enhancedFlatTitle: Uint8Array;
  /** The title's art above the box, drawn over the title as a scene (sceneOver: Remastered tones it). */
  art: Uint8Array;
  daemon: Uint8Array;
  dragon: Uint8Array;
  /** The creatures' frames again, to be drawn over them as scenes (litOver). */
  daemonLit: Uint8Array;
  dragonLit: Uint8Array;
}

/** TitleArt from the title `whole` (composed: composeTitle) and the creatures' picture `animate`. */
function titleArt(tables: TitleTables, whole: Indexed, animate: Indexed): TitleArt {
  // The box's borders on their own too, to be put back after the menu's lines have cleared their rows.
  const pieces = (p: Indexed): Uint8Array => {
    const row = (r: number): Indexed => ({ ...p, height: 8, pixels: p.pixels.slice(r * 8 * 320, (r + 1) * 8 * 320) });
    return asResource([p, row(BOTTOM_BORDER), row(TOP_BORDER)]);
  };
  // Enhanced's: the box's border in the frame's blue (index 1), which the copper bevels, as Ultima V's box is drawn;
  // 1985's light blue (Retro's) is not the frame's, and stood flat beside the copper.
  const box = whole.pixels.slice();
  for (let i = BOX_Y * 320; i < (BOTTOM_BORDER + 1) * 8 * 320; i++) if (box[i] === BORDER) box[i] = 1;
  const enhancedTitle = pieces({ ...whole, pixels: box });
  // Enhanced's in a look with frame colours of its own: its light grey line the frame's white too, as Retro's.
  for (let i = BOX_Y * 320; i < (BOTTOM_BORDER + 1) * 8 * 320; i++) if (box[i] === 7) box[i] = 15;
  const enhancedFlatTitle = pieces({ ...whole, pixels: box });
  const flat = whole.pixels.slice();
  for (let i = BOX_Y * 320; i < (BOTTOM_BORDER + 1) * 8 * 320; i++)
    if (flat[i] === BORDER) flat[i] = 1;
    else if (flat[i] === 7) flat[i] = 15;
  const frames = (dragon: boolean): Indexed[] => Array.from({ length: 18 }, (_, f) => creatureFrame(animate, tables, dragon, f));
  return {
    retroTitle: pieces(whole),
    flatTitle: pieces({ ...whole, pixels: flat }),
    enhancedTitle,
    enhancedFlatTitle,
    art: sceneOver(whole, false),
    daemon: asResource(frames(false)),
    dragon: asResource(frames(true)),
    daemonLit: litOver(frames(false)),
    dragonLit: litOver(frames(true)),
  };
}

export class U4Title {
  readonly tables: TitleTables;
  /** The title's pieces, made from the EGA's pictures and (for the CGA look, where installed) the CGA's. */
  private readonly arts = new Map<'ega' | 'cga', TitleArt>();
  private daemonAt = 0;
  private dragonAt = 0;
  private ticks = 0;
  /** The view of Britannia and its script, for the title's life: it goes on where it was each time it comes (D_00C4). */
  readonly view: TitleView;
  /** SHAPES.EGA's tiles, the view's in every look. */
  private readonly tiles: Indexed[];
  /**
   * The machines' own titles (apple2Title.ts, c64Title.ts): their pages laid out by TITLE.EXE's steps - once their
   * sheets have come (none till then, or where one cannot be had: the EGA's art then).
   */
  private readonly owned: { apple?: OwnTitle; c64?: OwnTitle & { cells: Uint32Array } } = {};
  /** The colours drawn of them, made once each, by machine, look and piece. */
  private readonly ownColours = new Map<string, Uint32Array>();
  /** Their sheets asked for, the titles laid out from them as they come. */
  private readonly ownCame: Promise<void>;

  constructor(private readonly g: U4Game) {
    const files = g.data.files;
    this.tables = readTitleExe(files.get('TITLE.EXE'));
    this.view = new TitleView(this.tables);
    this.tiles = readShapes(files, 'ega');
    this.arts.set(
      'ega',
      titleArt(this.tables, composeTitle(readPicture(files, 'TITLE', 'ega'), this.tables), readPicture(files, 'ANIMATE', 'ega')),
    );
    const pc = (): Indexed => readPicture(files, 'TITLE', 'ega');
    this.ownCame = Promise.all([
      loadApplePages().then((pages: ApplePages | null) => {
        if (pages) this.owned.apple = layOwn(appleTitle(pages, pc()), pages.anim, appleTables(this.tables), APPLE_LAYOUT, underColours);
      }),
      loadC64Pages().then((pages: C64Pages | null) => {
        if (pages) this.owned.c64 = { ...layOwn(c64Title(pages, pc()), pages.anim, this.tables, C64_LAYOUT, c64Under), cells: pages.cells };
      }),
    ]).then(() => undefined);
  }

  /**
   * The look's own title where it has one and its sheet has come - the Apple's (APPLE_TITLE_INK: in colour or a
   * monitor's tint), the C64's (in its cells' colours) - with how its pieces are coloured; else undefined.
   */
  private get own(): { laid: OwnTitle; key: string; paint: Paint } | undefined {
    const tiles = this.g.options.tiles;
    const { apple, c64 } = this.owned;
    if (apple && tiles in APPLE_TITLE_INK) {
      const ink = APPLE_TITLE_INK[tiles] as number | null;
      return { laid: apple, key: `apple:${ink}`, paint: (p, b, y, n, r, at) => titleColours(p, b, y, n, r, ink, at) };
    }
    if (c64 && tiles === 'c64')
      return { laid: c64, key: 'c64', paint: (p, b, y, n, r, at, aty) => c64Colours(p, b, y, n, r, c64.cells, at, aty) };
    return undefined;
  }

  /** The colours of `key`, made once by `make`. */
  private ownColoured(key: string, make: () => Uint32Array): Uint32Array {
    let c = this.ownColours.get(key);
    if (!c) this.ownColours.set(key, (c = make()));
    return c;
  }

  private get fx(): Effects {
    return this.g.p.fx;
  }

  /**
   * The title's picture in the interface's way (Enhanced's box border bevelled, Retro's 1985's - in a look with frame
   * colours of its own, in them, its light grey line their white in either; the owner's, 2026-12-15).
   */
  private get title(): Uint8Array {
    const flat = recolouredIn(this.g.options.tiles, this.g.data.files);
    const a = this.ta;
    if (enhanced(this.g)) return flat ? a.enhancedFlatTitle : a.enhancedTitle;
    return flat ? a.flatTitle : a.retroTitle;
  }

  /** The opening's pictures, as drawn (ta): the CGA's above the box in the CGA look, the box the EGA's; else the EGA's. */
  private openingPictures(): { title: Indexed; animate: Indexed; layout?: TitleLayout } {
    const files = this.g.data.files;
    const title = readPicture(files, 'TITLE', 'ega');
    if (this.ta === this.arts.get('ega')) return { title, animate: readPicture(files, 'ANIMATE', 'ega') };
    title.pixels.set(readCgaPicture(files, 'TITLE').pixels.subarray(0, BOX_Y * 320));
    return { title, animate: readCgaPicture(files, 'ANIMATE'), layout: { ...PC_LAYOUT, barInPicture: true } };
  }

  /**
   * The title's pieces for the look: the CGA's own picture and creatures above the box in the CGA look (TITLE.PIC,
   * ANIMATE.PIC; the owner's, 2026-12-15), the box itself the EGA's, which the frame is read from; else the EGA's.
   */
  private get ta(): TitleArt {
    const files = this.g.data.files;
    if (this.g.options.tiles !== 'pc-cga' || !files.has('TITLE.PIC') || !files.has('ANIMATE.PIC')) return this.arts.get('ega')!;
    let a = this.arts.get('cga');
    if (!a) {
      const ega = composeTitle(readPicture(files, 'TITLE', 'ega'), this.tables);
      const title = { ...ega, pixels: ega.pixels.slice() };
      title.pixels.set(
        composeTitle(readCgaPicture(files, 'TITLE'), this.tables, { ...PC_LAYOUT, barInPicture: true }).pixels.subarray(0, BOX_Y * 320),
      );
      this.arts.set('cga', (a = titleArt(this.tables, title, readCgaPicture(files, 'ANIMATE'))));
    }
    return a;
  }

  /**
   * The title's picture: whole as 1985's, and its art above the box again over it as a scene - toned in Remastered, the
   * box left the EGA's (its border the copper's blue in Enhanced, its black the menu's).
   */
  private picture(): void {
    this.fx.image(this.title, 0, 0, 0);
    this.fx.image(this.ta.art, 0, 0, 0, 0, 'scene');
    // A look's own title's: its art over it, in the look's colours (apple2Title.ts, c64Title.ts).
    const own = this.own;
    if (!own) return;
    const a = own.laid;
    const colours = this.ownColoured(`${own.key}:art`, () => own.paint(a.whole, 0, 0, 40, BOX_Y, 0, 0));
    this.fx.image(a.under, 0, 0, 0, 0, undefined, undefined, undefined, colours);
  }

  /** The title whole: the picture, the creatures as they now are, the line over the menu. */
  draw(): void {
    const g = this.g;
    g.draw.chrome?.(false);
    this.fx.page(0);
    this.picture();
    this.creatures();
    const t = g.text;
    t.select(0);
    t.setWindow(0, 0, 0, 0x27, 0x18);
    t.moveTo((40 - TAGLINE.length) >> 1, 14);
    g.print(TAGLINE);
    titleShown();
  }

  /** The daemon and the dragon in their present frames (t_callback). */
  private creatures(): void {
    const t = this.tables;
    const own = this.own;
    if (own) {
      // A look's own title's: its own frames, in the look's colours (apple2Title.ts, c64Title.ts).
      const a = own.laid;
      for (const [dragon, f, x] of [
        [false, t.daemonFrames[this.daemonAt], DAEMON_X],
        [true, t.dragonFrames[this.dragonAt], DRAGON_X],
      ] as const) {
        const frame = (dragon ? a.frames.dragon : a.frames.daemon)[f];
        const colours = this.ownColoured(`${own.key}:${dragon ? 'dragon' : 'daemon'}${f}`, () =>
          own.paint(frame, 0, 0, 6, FRAME_H, x / 8, 0),
        );
        this.fx.image(dragon ? a.under48.dragon : a.under48.daemon, f, x, 0, 0, undefined, undefined, undefined, colours);
      }
      return;
    }
    const a = this.ta;
    this.fx.image(a.daemon, t.daemonFrames[this.daemonAt], DAEMON_X, 0);
    this.fx.image(a.dragon, t.dragonFrames[this.dragonAt], DRAGON_X, 0);
    // Again over themselves as scenes (toned in Remastered), their black the screen's.
    this.fx.image(a.daemonLit, t.daemonFrames[this.daemonAt], DAEMON_X, 0, 0, 'scene');
    this.fx.image(a.dragonLit, t.dragonFrames[this.dragonAt], DRAGON_X, 0, 0, 'scene');
  }

  /** The creatures' next frames, every few of the menu's ticks. */
  private tick(): void {
    if (++this.ticks < FRAME_TICKS) return;
    this.ticks = 0;
    this.daemonAt = (this.daemonAt + 1) & 0x7f;
    this.dragonAt = (this.dragonAt + 1) & 0x3f;
    this.creatures();
  }

  /**
   * The opening (C_068C, opening.ts): its steps drawn on a screen of 1985's pixels, shown a tick at a time as the
   * time owed comes to one, a key polled after each tick; a key has the rest drawn whole at once, and is spent. Then
   * the title whole; the creatures go on from the frames the opening played. Whether it ran its course (the view then
   * follows, the title menu's attract).
   */
  private async playOpening(): Promise<boolean> {
    const g = this.g;
    playSetPiece(g, 'title'); // Towns from the start, the Apple II's (music.ts)
    g.draw.chrome?.(false);
    // A look's own title's art, its sheet given a moment to come (it is small, and cached once fetched).
    const tiles = g.options.tiles;
    if (tiles in APPLE_TITLE_INK || tiles === 'c64') await Promise.race([this.ownCame, new Promise((r) => setTimeout(r, 2000))]);
    const own = this.own;
    const screen = blank(320, 200, EGA_PALETTE);
    const art = own ? { ...own.laid.art, tiles: this.tiles } : { ...this.openingPictures(), tiles: this.tiles };
    const steps = openingSteps(screen, art, own?.laid.tables ?? this.tables, this.view, this.rand);
    // Each frame the screen as drawn, its art and the view in the box over it as a scene (toned in Remastered) - a
    // look's own title's art in its colours over all (apple2Title.ts, c64Title.ts).
    const show = (): void => {
      this.fx.image(asResource([screen]), 0, 0, 0);
      this.fx.image(sceneOver(screen, true), 0, 0, 0, 0, 'scene');
      if (!own) return;
      const under = asResource([own.laid.underOf(screen, 0, 0, 40, BOX_Y)]);
      this.fx.image(under, 0, 0, 0, 0, undefined, undefined, undefined, own.paint(screen, 0, 0, 40, BOX_Y, 0, 0));
    };
    let owed = 0;
    let cut = false;
    let r = steps.next(false);
    let dissolving = false;
    while (!r.done) {
      if (r.value.piece === 'ultima' && !dissolving) void playEffect(g, 'dissolve'); // GR_B_EGA's clicks
      dissolving ||= r.value.piece === 'ultima';
      owed += r.value.ms;
      while (!cut && owed >= TICK_MS) {
        show();
        await g.p.sleep(TICK_MS);
        owed -= TICK_MS;
        cut = g.p.pollKey() !== 0;
      }
      r = steps.next(cut);
    }
    this.daemonAt = this.dragonAt = r.value;
    this.draw();
    return !cut;
  }

  /** A byte of chance (u_rand_b). */
  private readonly rand = (): number => this.g.random(0, 0xff);

  /**
   * The view as it now stands, in the box: as the look draws (2026-11-23) - 1985's picture where the screen draws the
   * EGA's tiles, else square by square through the screen's look (Ultima V's attract mode, drawScene): Remastered's
   * art (a figure over the view's own square, a thing over the ground round it, each square's place for the shores) or
   * a period look's own tiles - the water flowing by the screen's animator, a row a tick (every other in Remastered,
   * at the map's pace, as Ultima V's).
   */
  private drawView(): void {
    const v = this.view;
    const g = this.g;
    const how = titleScene(g);
    if (how === 'ega') {
      this.fx.image(asResource([viewPicture(v.squares, this.tiles, v.flow)]), 0, VIEW_RECT[0], VIEW_RECT[1]);
      return;
    }
    if (how === 'look' || (v.flow & 1) === 0) g.p.animateTiles();
    const base = this.tables.view;
    // Beyond the view's edge, its edge's square (mirror.ts's view).
    const inView = (x: number, y: number): number =>
      base[Math.max(0, Math.min(VIEW_ROWS - 1, y)) * VIEW_COLUMNS + Math.max(0, Math.min(VIEW_COLUMNS - 1, x))];
    const r = remastered(g);
    for (let y = 0; y < VIEW_ROWS; y++)
      for (let x = 0; x < VIEW_COLUMNS; x++) {
        const shown = v.squares[y * VIEW_COLUMNS + x];
        const [px, py] = [VIEW_RECT[0] + x * 16, VIEW_RECT[1] + y * 16];
        if (!r) {
          this.fx.tilePx(shown, px, py);
          continue;
        }
        const rows = shown >= GATE && shown <= GATE_RISEN ? (r.rows(shown) ?? 16) : 16;
        if (rows < 16) {
          this.fx.moongatePx(rows, px, py);
          continue;
        }
        const s = sceneSquare(g, inView, x, y);
        // Someone or something laid on the view's own square: over it, and over the ground round it if it is a thing.
        if (shown !== inView(x, y)) this.fx.tilePx(artTile(g, shown), px, py, s.tile, s.ground, s.place);
        else this.fx.tilePx(s.tile, px, py, s.ground, undefined, s.place);
      }
  }

  /**
   * The view (C_05A4): its script a tick each of the engine's ticks, in the box (in Enhanced the box's copper, the
   * view's hole cut in it, as Ultima V's view), the creatures going on above, until any press; then the title whole.
   */
  private async playView(): Promise<void> {
    const g = this.g;
    g.draw.chrome?.(true, BOX_Y);
    g.draw.chromeHole?.(VIEW_RECT);
    // The box's words gone (the tagline, the menu's lines, the prompt and the copyright in its borders), that a repaint
    // of the text does not bring them back over it; its borders as the picture has them, as 1985's view had them.
    g.text.clearArea(0, TOP_BORDER, 0x27, BOTTOM_BORDER);
    this.picture();
    this.creatures();
    g.p.flushKeys();
    try {
      for (;;) {
        this.view.tick(this.rand);
        this.drawView();
        this.tick();
        if (g.p.pollKey() !== 0) break;
        await g.p.sleep(TICK_MS);
      }
    } finally {
      g.draw.chromeHole?.(null);
    }
    this.draw();
    this.banner();
  }

  /** The box emptied inside, for the new game's questions - and its top border of the menu's prompt and spinner. */
  private clearBox(): void {
    const d = this.g.draw;
    d.pen = 0;
    d.fill(8, BOX_Y + 8, 311, (LAST_ROW + 1) * 8 - 1);
    this.g.text.clearArea(0, TOP_BORDER, 0x27, TOP_BORDER);
    this.fx.image(this.title, 2, 0, TOP_BORDER * 8);
  }

  /** The copyright, in the box's bottom border. */
  private banner(): void {
    this.bottom(COPYRIGHT);
  }

  /** `text` in the box's bottom border (put back first: the menu's lines clear its row) - the copyright, or none (the mirror's). */
  private bottom(text: string): void {
    const g = this.g;
    const t = g.text;
    t.clearArea(0, BOTTOM_BORDER, 0x27, BOTTOM_BORDER);
    this.fx.image(this.title, 1, 0, BOTTOM_BORDER * 8);
    if (!text) return;
    t.moveTo((40 - text.length - 2) >> 1, BOTTOM_BORDER);
    g.print(` ${text} `);
  }

  private prompt(): void {
    const g = this.g;
    const t = g.text;
    const at = (40 - PROMPT.length - 2) >> 1;
    t.moveTo(at, TOP_BORDER);
    g.print(` ${PROMPT} `);
    t.moveTo(at + PROMPT.length, TOP_BORDER);
  }

  private spin(n: number): void {
    const t = this.g.text;
    t.advance = false;
    this.g.printChar(5 + (n & 3));
    t.advance = true;
  }

  /** A new character: the questions; made, the game is kept as a new character's, as Ultima V's is (createCharacter). */
  private async newCharacter(): Promise<void> {
    const g = this.g;
    g.titleIdle = () => this.tick();
    let made = false;
    // The preset chosen is the new character's, not the one still chosen's: held from their record until made.
    holdGameSettings(true);
    try {
      // (The menu's box in its frame again, as the title menu draws it: draw lets the chrome go.)
      const redraw = (): void => {
        this.draw();
        this.banner();
        g.draw.chrome?.(true, BOX_Y);
      };
      made = await newGame(g, this.tables, { clearBox: () => this.clearBox(), redraw, banner: (n) => this.bottom(n) });
    } finally {
      g.titleIdle = null;
      holdGameSettings(false);
      // Backed out (or failed): the settings in use again, the preset's given up.
      if (!made) {
        g.options = loadOptions();
        g.hooks.applyOptions?.(g.options);
      }
    }
    if (made) {
      forgetCharacter(g);
      const id = newCharacter();
      chooseCharacter(id);
      markPlayed(id);
      saveOptions(g.options);
      localSave.write(g);
    }
    this.draw();
  }

  /** The title around the engine's menu. */
  content(): TitleContent {
    return {
      gameKeys: 'JCR',
      // Left waiting, the view (1985 waited for ever; the engine's title goes to its view, as Ultima V's).
      idleKey: 'R',
      menuRow: BOX_Y,
      // Its top border is the menu's first row (the copper's too), so a dialog is kept a row clear above it.
      boxTop: BOX_Y,
      gameLine: (key) => {
        const text = key === 'J' ? 'Journey Onward' : key === 'C' ? 'Initiate New Game' : key === 'R' ? RETURN : null;
        return text ? [(0x28 - text.length - 2) >> 1, text] : undefined;
      },
      opening: () => this.playOpening(),
      attract: () => this.playView(),
      drawTitle: () => {
        this.draw();
        return Promise.resolve();
      },
      banner: () => this.banner(),
      prompt: () => this.prompt(),
      spin: (n) => this.spin(n),
      idle: () => this.tick(),
      playTheme: () => playSetPiece(this.g, 'title'),
      quiet: () => {},
      newCharacter: () => this.newCharacter(),
      line: (key) => (key === 'R' ? this.playView() : Promise.resolve()),
    };
  }
}
