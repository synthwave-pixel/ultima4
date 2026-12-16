/**
 * lookPictures.ts
 *
 * The C64 and Apple looks' own story pictures (the owner's, 2026-12-15: "we should sort out the pictures other than
 * the title"): each machine's from its disks - the story's scenes, the gypsy's table, its cards and its abacus's beads
 * - as a sheet the look ships (LOOK_PICTURE_FILES, made by tools/art/u4pictures.ts), laid out as the PC's pictures are
 * (320 by 200, the picture's top 152 rows shown), so the story's steps (storyPicture.ts) draw them as they draw the
 * PC's: where the machine put a piece otherwise - its moongate, its cards within their places, its beads - its
 * PictureLook says so.
 *
 * The C64's pixels are its colours' numbers (its multicolour pixels each two of the PC's). The Apple's are its bits,
 * packed as its title's are (apple2Title.ts: each of its bytes eight of the PC's pixels, its seven then one dark), so
 * its colours come of its own rule where a piece lands (hiresColours) - a colour monitor's, or a monochrome one's tint.
 */

import type { Indexed } from '../data/shapes.ts';
import type { Tiles } from '../../game/settings.ts';
import { EGA_PALETTE } from '../../data/ega.ts';
import { HI } from '../../ui/framebuffer.ts';
import { C64_PALETTE } from '../../ui/skins.ts';
import { APPLE_TITLE_INK } from './apple2Title.ts';
import { hiresColours, TITLE_HIGH } from './apple2Map.ts';
import { fetchSheet } from './remastered.ts';
import type { GameFiles } from '../../data/files.ts';
import { LZW_PICTURES, readLookPicture, readPicture } from '../data/pictures.ts';
import { asResource } from './titlePicture.ts';

/** The machines with pictures of their own, and the looks that are each's. */
export type PictureMachine = 'c64' | 'apple';
export const machineOf = (tiles: Tiles): PictureMachine | null => (tiles === 'c64' ? 'c64' : tiles in APPLE_TITLE_INK ? 'apple' : null);

/** Each machine's sheet in public/graphics. */
export const LOOK_PICTURE_FILES: Readonly<Record<PictureMachine, string>> = {
  c64: 'c64-u4-pictures.png',
  apple: 'apple2-u4-pictures.png',
};

/**
 * The sheet's pictures, each 320 by 200, top to bottom: the PC's names for them, and TABLE - the gypsy's table bare
 * (the abacus and the cards gone), for the virtue chosen alone on it (storyPicture.ts chosenCard).
 */
export const LOOK_PICTURE_NAMES = [
  'TREE',
  'PORTAL',
  'OUTSIDE',
  'INSIDE',
  'WAGON',
  'GYPSY',
  'ABACUS',
  'TABLE',
  'HONCOM',
  'VALJUS',
  'SACHONOR',
  'SPIRHUM',
] as const;

/** The view's pictures (its place 8-183 each way, as the PC's): the runes the shrines show, as the PC names them. */
export const RUNE_NAMES = ['RUNE_0', 'RUNE_1', 'RUNE_2', 'RUNE_3', 'RUNE_4'] as const;
/** The rest of the view's, the Apple's own (its Underworld side's): the infinity, the Codex's, the key, the stones. */
export const CODEX_NAMES = [
  'RUNE_5',
  'HONESTY',
  'COMPASSN',
  'VALOR',
  'JUSTICE',
  'SACRIFIC',
  'HONOR',
  'SPIRIT',
  'HUMILITY',
  'TRUTH',
  'LOVE',
  'COURAGE',
  'STONCRCL',
  'KEY7',
] as const;

/**
 * Each machine's sheet's pictures, top to bottom: the story's, then the view's it has - the C64's runes (its Codex and
 * ending are on its Underworld side, which we have not: the EGA's then, in its colours), the Apple's all.
 */
export const SHEET_NAMES: Readonly<Record<PictureMachine, readonly string[]>> = {
  c64: [...LOOK_PICTURE_NAMES, ...RUNE_NAMES],
  apple: [...LOOK_PICTURE_NAMES, ...RUNE_NAMES, ...CODEX_NAMES],
};

/** Where the moongate's frames are kept in TREE (as the PC's): its row 152, bytes 0-2 the gate, 3-5 the ground under it. */
export const GATE_FRAMES_Y = 152;
/** Where the beads are kept in ABACUS: its last 14 rows, a byte each (BeadLook.from). */
export const BEADS_Y = 186;

/** A machine's moongate: its bytes' first (three across), its top row and its rows, rising one a step. */
export interface GateLook {
  x: number;
  y: number;
  rows: number;
}

/** A machine's beads: one byte wide, `h` rows; question q's row y0 + q * step, virtue v's byte 16 + v. */
export interface BeadLook {
  y0: number;
  step: number;
  h: number;
  /** The byte (in ABACUS's row BEADS_Y) of the bead drawn in byte column `col`: chosen or not. */
  from: (chosen: boolean, col: number) => number;
}

/** How a machine lays its story's pieces out, where the PC's own places do not hold. */
export interface PictureLook {
  /** Its machine; 'vga' the Upgrade's 256-colour pictures (the view's alone: VGA_LOOK). */
  machine: PictureMachine | 'vga';
  gate: GateLook;
  beads: BeadLook;
  /** The card within its place (96 by 124, CARD_RECTS): x, y, width, height. */
  card: readonly [number, number, number, number];
  /** The middle place's x (the virtue chosen's, alone on the table). */
  middle: number;
  /** Colour `c` greyed: the card not lit while a card is. */
  grey: (c: number) => number;
}

/** The C64's greys, darkest first (black, dark grey, grey, light grey, white). */
const C64_GREYS = [0, 11, 12, 15, 1];
const luma = (rgb: number): number => 0.299 * (rgb >> 16) + 0.587 * ((rgb >> 8) & 0xff) + 0.114 * (rgb & 0xff);

/**
 * The Apple's bits greyed (its card not lit while a card is): a lit one (white, or a monochrome monitor's tint at
 * half) and a dark one (black) - its colours gone, the colour rule kept off them.
 */
export const APPLE_GREY = 3;
export const APPLE_GREY_DARK = 4;

export const PICTURE_LOOKS: Readonly<Record<PictureMachine, PictureLook>> = {
  // The C64's (Program side's crea): the gate filled in at bytes 6-8 from row 69 up to 43; the beads one cell wide,
  // 14 lines from line 17 every 16; its cards at cell columns 2 and 28, rows 16-127, the chosen card's at 15.
  c64: {
    machine: 'c64',
    gate: { x: 6, y: 43, rows: 27 },
    beads: { y0: 17, step: 16, h: 14, from: (chosen) => (chosen ? 0 : 1) },
    card: [8, 4, 80, 112],
    middle: 112,
    grey: (c) => {
      const l = luma(C64_PALETTE[c] ?? 0);
      return C64_GREYS.reduce((a, b) => (Math.abs(luma(C64_PALETTE[b]) - l) < Math.abs(luma(C64_PALETTE[a]) - l) ? b : a));
    },
  },
  // The Apple's (NEWGAME's portal_appear, draw_card, the beads): the gate at bytes 4-6 from row 69 up to 43; the beads
  // a byte wide, 14 rows from row 17 every 16, as their column's colours fall (even or odd); its cards at bytes 2 and
  // 28 - the chosen card's at 14, an even byte as theirs are, for its colours to stay its own.
  apple: {
    machine: 'apple',
    gate: { x: 4, y: 43, rows: 27 },
    beads: { y0: 17, step: 16, h: 14, from: (chosen, col) => (chosen ? 0 : 2) + (col & 1) },
    card: [8, 4, 80, 112],
    middle: 104,
    grey: (c) => (c === 1 || c === 2 || c === APPLE_GREY ? APPLE_GREY : APPLE_GREY_DARK),
  },
};

/** Each look picture's look, kept beside it. */
const looks = new WeakMap<Indexed, PictureLook>();

/**
 * The Upgrade's 256-colour pictures, the VGA look's (its visions, Codex and ending: UPGRADE/<NAME>.EGA, a byte a
 * pixel). Only the view's: the story's are TITLE.EXE's, which the Upgrade left as they were, so its pieces' places
 * (the C64's here) never come to be used.
 */
export const VGA_LOOK: PictureLook = { ...PICTURE_LOOKS.c64, machine: 'vga' };

/** Picture `p`'s colours by its numbers: the C64's always for the C64's, else its own (the Upgrade's). */
const colourOf = (p: Indexed): readonly number[] => (lookOf(p)?.machine === 'c64' ? C64_PALETTE : p.palette);

/** Picture `p`'s machine's look: none for the PC's. */
export const lookOf = (p: Indexed): PictureLook | undefined => looks.get(p);

/** `p` (a copy or piece of a look picture) as of look `look`. */
export function asLook<T extends Indexed>(p: T, look: PictureLook | undefined): T {
  if (look) looks.set(p, look);
  return p;
}

/** The sheet's pixels (RGBA, 320 across) as its pictures by name: the C64's colours' numbers, the Apple's bits. */
export function sheetPictures(px: Uint8ClampedArray, width: number, machine: PictureMachine): Map<string, Indexed> {
  const look = PICTURE_LOOKS[machine];
  const index = new Map<number, number>(C64_PALETTE.map((c, i) => [c, i]));
  const out = new Map<string, Indexed>();
  SHEET_NAMES[machine].forEach((name, n) => {
    const pic: Indexed = { width: 320, height: 200, pixels: new Uint8Array(320 * 200), palette: machine === 'c64' ? C64_PALETTE : [] };
    for (let i = 0; i < 320 * 200; i++) {
      const k = ((n * 200 + Math.floor(i / 320)) * width + (i % 320)) * 4;
      const c = (px[k] << 16) | (px[k + 1] << 8) | px[k + 2];
      pic.pixels[i] = machine === 'c64' ? (index.get(c) ?? 0) : px[k] < 0x80 ? 0 : c === TITLE_HIGH ? 2 : 1;
    }
    out.set(name, asLook(pic, look));
  });
  return out;
}

/** 0xRRGGBB as RGBA in memory order, opaque. */
const rgba = (c: number): number => (0xff000000 | ((c & 0xff) << 16) | (c & 0xff00) | ((c >> 16) & 0xff)) >>> 0;

/**
 * The Apple's colour rule's first column on the screen: its pixel 0's colour as hiresColours has a pixel 1's (its
 * table's tiles are drawn from the screen's byte 1, an odd column; a picture is drawn from the screen's edge).
 */
export const APPLE_SCREEN_X0 = 1;

/**
 * Look picture `p`'s top `rows` rows as look `tiles` shows them, at the colour page's finer grid (HI a PC pixel; RGBA in
 * memory order, 320 * HI across): the C64's in its colours; the Apple's by its colour rule, or in its monitor's tint.
 */
export function pictureColours(p: Indexed, tiles: Tiles, rows = p.height): Uint32Array {
  const w = 320 * HI;
  const out = new Uint32Array(w * rows * HI);
  const look = lookOf(p);
  const line = new Uint32Array(w);
  if (look?.machine !== 'apple') {
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < 320; x++) line.fill(rgba(colourOf(p)[p.pixels[y * p.width + x]] ?? 0), x * HI, (x + 1) * HI);
      for (let k = 0; k < HI; k++) out.set(line, (y * HI + k) * w);
    }
    return out;
  }
  const tint = APPLE_TITLE_INK[tiles] ?? null;
  const [lit, high, grey] = [new Uint8Array(280), new Uint8Array(280), new Uint8Array(280)];
  const on = (v: number): boolean => v === 1 || v === 2 || v === APPLE_GREY;
  // Which of the Apple's 280 pixels each column of the finer grid shows: a byte's 8 * HI columns over its seven.
  const span = 8 * HI;
  const of = Int32Array.from({ length: w }, (_, x) => Math.floor(x / span) * 7 + Math.floor(((x % span) * 7) / span));
  for (let y = 0; y < rows; y++) {
    const rowAt = (ax: number): number => p.pixels[y * p.width + Math.floor(ax / 7) * 8 + (ax % 7)];
    for (let ax = 0; ax < 280; ax++) {
      const v = rowAt(ax);
      grey[ax] = v === APPLE_GREY || v === APPLE_GREY_DARK ? 1 : 0;
      lit[ax] = on(v) && !grey[ax] ? 1 : 0;
      high[ax] = v === 2 ? 1 : 0;
    }
    const half = (c: number): number => (c >> 1) & 0x7f7f7f;
    const colours =
      tint === null
        ? hiresColours(lit, high, APPLE_SCREEN_X0).map((c, ax) => rgba(grey[ax] ? (on(rowAt(ax)) ? 0xffffff : 0) : c))
        : Array.from({ length: 280 }, (_, ax) => rgba(on(rowAt(ax)) ? (grey[ax] ? half(tint) : tint) : 0));
    for (let x = 0; x < w; x++) line[x] = colours[of[x]];
    for (let k = 0; k < HI; k++) out.set(line, (y * HI + k) * w);
  }
  return out;
}

/** The PC's pixels under `pictureColours`': each the EGA's colour nearest its own (the Apple's lit white), else black. */
export function pictureUnder(p: Indexed): Indexed {
  const look = lookOf(p);
  const near = (rgb: number): number => {
    let best = 0;
    let d = Infinity;
    EGA_PALETTE.forEach((e, i) => {
      const dd =
        Math.abs((e >> 16) - (rgb >> 16)) + Math.abs(((e >> 8) & 0xff) - ((rgb >> 8) & 0xff)) + Math.abs((e & 0xff) - (rgb & 0xff));
      if (dd < d) [best, d] = [i, dd];
    });
    return best;
  };
  const egaOf = colourOf(p).map(near);
  // The Apple's: each of the PC's pixels the Apple's it shows (its byte's seven over the PC's eight), lit or not.
  const appleAt = (i: number): number => {
    const x = i % p.width;
    return i - x + (x >> 3) * 8 + Math.floor(((x & 7) * 7) / 8);
  };
  const lit = (v: number): boolean => v === 1 || v === 2 || v === APPLE_GREY;
  const pixels = p.pixels.map((v, i) => (look?.machine === 'apple' ? (lit(p.pixels[appleAt(i)]) ? 15 : 0) : egaOf[v]));
  return { width: p.width, height: p.height, pixels, palette: EGA_PALETTE };
}

/** Each machine's pictures once loaded (null: its sheet not to be had); asked for once. */
const loaded = new Map<PictureMachine, Map<string, Indexed> | null>();
const asked = new Map<PictureMachine, Promise<Map<string, Indexed> | null>>();

/** Look `tiles`' pictures, loaded (null where it has none, or its sheet cannot be had: the PC's then). */
export function loadLookPictures(tiles: Tiles): Promise<Map<string, Indexed> | null> {
  const m = machineOf(tiles);
  if (!m) return Promise.resolve(null);
  let p = asked.get(m);
  if (!p)
    asked.set(
      m,
      (p = fetchSheet(LOOK_PICTURE_FILES[m], true)
        .then(({ px, width }) => sheetPictures(px, width, m))
        .catch(() => null)
        .then((pics) => (loaded.set(m, pics), pics))),
    );
  return p;
}

/** Look `tiles`' pictures as loaded so far (loadLookPictures): none yet, or none to have, the PC's. */
export const lookPictures = (tiles: Tiles): Map<string, Indexed> | null => {
  const m = machineOf(tiles);
  return m ? (loaded.get(m) ?? null) : null;
};

/** For tests: machine `m`'s pictures as given. */
export function setLookPictures(m: PictureMachine, pics: Map<string, Indexed> | null): void {
  loaded.set(m, pics);
  asked.set(m, Promise.resolve(pics));
}

/** The C64's colour nearest each of the EGA's (by its red, green and blue). */
const C64_OF_EGA = EGA_PALETTE.map((e) => {
  let best = 0;
  let d = Infinity;
  C64_PALETTE.forEach((c, i) => {
    const dd = ((e >> 16) - (c >> 16)) ** 2 + (((e >> 8) & 0xff) - ((c >> 8) & 0xff)) ** 2 + ((e & 0xff) - (c & 0xff)) ** 2;
    if (dd < d) [best, d] = [i, dd];
  });
  return best;
});

/** The C64's pictures it has none of, the EGA's made once each (by the player's files). */
const inC64 = new WeakMap<GameFiles, Map<string, Indexed>>();

/**
 * Picture `name` as look `tiles` shows it: the machine's own where its sheet has it (lookPictures); in the C64 look, one
 * it has none of the EGA's in the C64's nearest colours (the retro looks' report §2: its Codex and ending are on its
 * Underworld side, which we have not); else as readLookPicture has it (the CGA's own in the CGA look, the EGA's).
 */
export function lookPicture(files: GameFiles, name: string, tiles: Tiles): Indexed {
  // (Its name as the PC's files have it, whatever case the game's tables give it in: rune_1, RUNE_1.)
  const own = lookPictures(tiles)?.get(name.toUpperCase());
  if (own) return own;
  if (tiles === 'pc-vga') return vgaPicture(files, name);
  if (tiles !== 'c64' || !lookPictures(tiles)) return readLookPicture(files, name, tiles);
  let byName = inC64.get(files);
  if (!byName) inC64.set(files, (byName = new Map<string, Indexed>()));
  let p = byName.get(name.toUpperCase());
  if (!p) {
    const ega = readLookPicture(files, name, tiles);
    byName.set(
      name.toUpperCase(),
      (p = asLook({ ...ega, pixels: ega.pixels.map((c) => C64_OF_EGA[c]), palette: C64_PALETTE }, PICTURE_LOOKS.c64)),
    );
  }
  return p;
}

/** The Upgrade's picture `name` where it has one (none of TITLE.EXE's), else the EGA's; read once each. */
const inVga = new WeakMap<GameFiles, Map<string, Indexed>>();
function vgaPicture(files: GameFiles, name: string): Indexed {
  const upper = name.toUpperCase();
  if (LZW_PICTURES.includes(upper) || !files.has(`UPGRADE/${upper}.EGA`) || !files.has('UPGRADE/U4VGA.PAL'))
    return readPicture(files, name, 'ega');
  let byName = inVga.get(files);
  if (!byName) inVga.set(files, (byName = new Map<string, Indexed>()));
  let p = byName.get(upper);
  if (!p) {
    // The Codex's: the Upgrade's each after Honesty its change from the one before, XORed over it - the strokes so far
    // whole each time (its own of them read each).
    const upTo = CODEX_STROKES.indexOf(upper);
    const pic = readPicture(files, name, 'vga');
    for (let k = 0; k < upTo; k++) {
      const before = readPicture(files, CODEX_STROKES[k], 'vga').pixels;
      pic.pixels = pic.pixels.map((v, i) => v ^ before[i]);
    }
    byName.set(upper, (p = asLook(pic, VGA_LOOK)));
  }
  return p;
}

/**
 * The Upgrade's name for shrine `v`'s vision or the ending's infinity ('symbol') in the VGA look, where its files are
 * had; else null (the game's own names). Its avpatch.exe renames them in AVATAR.EXE (seven bytes: the infinity's
 * rune_5 to rune_0 at 0xFB85, the shrines' from Valor on to rune_3 ... rune_8 at 0x17564-0x17587): a scene of each
 * shrine's own, where 1985's shared their runes' letters.
 */
export function upgradeRune(files: GameFiles, tiles: Tiles, v: number | 'symbol'): string | null {
  const name = v === 'symbol' ? 'RUNE_0' : `RUNE_${v + 1}`;
  return tiles === 'pc-vga' && files.has(`UPGRADE/${name}.EGA`) && files.has('UPGRADE/U4VGA.PAL') ? name : null;
}

/** The Codex's pictures in the order they are drawn (the questions', end.pictures 0-10). */
const CODEX_STROKES: readonly string[] = CODEX_NAMES.slice(1, 12);

/**
 * Look picture `p`'s part (x1, y1)-(x2, y2) (inclusive) as a picture resource (Effects.image's) - its black
 * see-through, so a picture is plotted over what is there (Gra_16), its strokes adding up - and its colours there
 * (Effects.image's `colours`).
 */
export function lookPart(
  p: Indexed,
  tiles: Tiles,
  [x1, y1, x2, y2]: readonly [number, number, number, number],
): { res: Uint8Array; colours: Uint32Array } {
  const under = pictureUnder(p);
  const [w, h] = [x2 - x1 + 1, y2 - y1 + 1];
  const part: Indexed = { width: w, height: h, pixels: new Uint8Array(w * h), palette: EGA_PALETTE };
  for (let y = 0; y < h; y++) part.pixels.set(under.pixels.subarray((y1 + y) * p.width + x1, (y1 + y) * p.width + x1 + w), y * w);
  const all = pictureColours(p, tiles, y2 + 1);
  const colours = new Uint32Array(w * HI * h * HI);
  for (let y = 0; y < h * HI; y++)
    colours.set(all.subarray(((y1 * HI + y) * 320 + x1) * HI, ((y1 * HI + y) * 320 + x1 + w) * HI), y * w * HI);
  // See-through where it is drawn black (its colour at the middle of each pixel; the Apple's colour is of its bits and
  // their neighbours', a dark bit between lit ones coloured too), its pixel under lit else.
  const BLACK = 0xff000000;
  const dark = (i: number): boolean => {
    const [x, y] = [i % w, Math.floor(i / w)];
    return colours[(y * HI + (HI >> 1)) * w * HI + x * HI + (HI >> 1)] === BLACK;
  };
  for (let i = 0; i < w * h; i++) if (!dark(i) && part.pixels[i] === 0) part.pixels[i] = 15;
  // The Upgrade's drawn whole, each a scene of its own (the Codex's its strokes so far): none of it see-through.
  if (lookOf(p)?.machine === 'vga') return { res: asResource([part]), colours };
  return { res: asResource([part], [part.pixels.map((_, i) => (dark(i) ? 1 : 0))]), colours };
}
