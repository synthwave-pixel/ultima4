/**
 * u4pictures.ts
 *
 * The C64 and Apple looks' own story pictures as the sheets they ship (u4/ui/lookPictures.ts LOOK_PICTURE_FILES; the
 * owner's, 2026-12-15: "we should sort out the pictures other than the title"): `npm run u4pictures [-- <C64 Program
 * side .d64> <the Apple's 4am crack folder>]`, by default gamedata/other's, as u4c64.ts and u4apple2.ts read them.
 *
 * Each sheet is the pictures LOOK_PICTURE_NAMES names, 320 by 200 each, top to bottom, laid out as the PC's are (the
 * picture's top rows; TREE's moongate frames at its row 152, ABACUS's beads at its row 186; the cards' files the table
 * with two cards on it, at the machine's own places) - lookPictures.ts reads them, and its PictureLook says where the
 * machine put each piece.
 *
 * The C64's (its Program side, at the offsets of the C64 remaster's files/filemap.txt, reference/u4remastered): the
 * intro's seven pictures (`int0`-`int6`, 0x1D00 bytes each, loaded at $4000: its multicolour bitmap's 18 cell rows,
 * then its screen's colours at +0x1700 and its colour RAM's at +0x1A00), drawn as the C64 draws them, black behind;
 * the cards (`crds`, 0x460 bytes each, their screen colours `col1` 0x90 each), stamped as crea's draw_card does; the
 * gate and the beads as crea draws them (its fill bytes, its beads' bytes). In its colours (c64.ts C64).
 *
 * The Apple's (its Program side): the intro's seven (TREE.SPK ... TABL.SPK, the 1983 Super Packer's runs, unpacked as
 * NEWGAME's spk_unpack does: column by column from the right, each from its foot up, over rows 0-143), its cards
 * (CRDS, 0x460 bytes each, ten bytes by 112 rows) on the table cleared green as fill_green clears it, the gate as
 * portal_appear writes it and the beads as NEWGAME writes them. Its bits, packed as its title's are (apple2Title.ts):
 * each byte eight of the PC's pixels, its seven then one dark, black where dark, white where lit in a byte of palette
 * 0, yellow (TITLE_HIGH) in a byte of palette 1 - what its colour rule needs where a piece lands.
 *
 * Re-run it after any change here or in lookPictures.ts's places.
 */

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { encodePng, newImage, type Image } from '../png.ts';
import { C64 } from './c64.ts';
import { DEFAULT_DISKS, diskSides, dos33Binary, hiresAt } from './u4apple2.ts';
import { TITLE_HIGH } from '../../src/u4/ui/apple2Map.ts';
import { BEADS_Y, GATE_FRAMES_Y, LOOK_PICTURE_FILES, LOOK_PICTURE_NAMES, PICTURE_LOOKS } from '../../src/u4/ui/lookPictures.ts';

/** The inputs' places on the disks. */
export const CONFIG = {
  c64Program: 'Ultima IV - Quest of the Avatar - Disk 1.d64',
  /** filemap.txt int0-int6: the intro's pictures (TREE, PORTAL, OUTSIDE, INSIDE, WAGON, GYPSY, ABACUS). */
  c64Intro: [0x1c300, 0x1e000, 0x1fd00, 0x21a00, 0x23700, 0x25400, 0x10100],
  /** filemap.txt crds and col1: the cards' bitmaps (0x460 each) and their screen colours (0x90 each). */
  c64Cards: 0x0b500,
  c64CardColours: 0x12300,
  /** crea's moongate fill: its three bytes, each row. */
  c64Gate: [0xfa, 0xaa, 0xaf],
  /** crea's beads: chosen, and not. */
  c64Beads: [
    [0x69, ...Array<number>(12).fill(0xaa), 0x69],
    [0x41, ...Array<number>(12).fill(0), 0x41],
  ],
  appleIntro: ['TREE', 'PRTL', 'LOOK', 'FAIR', 'WAGN', 'GYPS', 'TABL'],
  /** portal_appear's gate: three bytes, each row. */
  appleGate: [0xd5, 0xaa, 0xd5],
  /** NEWGAME's beads: white in an even byte, in an odd; black in an even, in an odd (as ABACUS's bytes 0-3). */
  appleBeads: [
    [0x3a, 0x7e, 0x7e, 0x7e, 0x7e, 0x7e, 0x7f, 0x7f, 0x7e, 0x7e, 0x7e, 0x7e, 0x7e, 0x3a],
    [0x5d, ...Array<number>(12).fill(0x7f), 0x5d],
    [0x22, ...Array<number>(12).fill(0), 0x22],
    [0x45, ...Array<number>(12).fill(1), 0x45],
  ],
  /** fill_green's bytes: an even byte's, an odd's. */
  appleGreen: [0x2a, 0x55],
} as const;

/** The table cleared bare (TABLE): rows 8-135, bytes 1-38, inside its rim. */
const BARE = { y1: 8, y2: 135, b1: 1, b2: 38 };

// The C64's.

/** A C64 screen: its bitmap (8000), its screen's colours (1000), its colour RAM (1000); multicolour to `mcRows`. */
interface Screen {
  bm: Uint8Array;
  scr: Uint8Array;
  col: Uint8Array;
}

function c64Intro(d1: Uint8Array, o: number): Screen {
  const s: Screen = { bm: new Uint8Array(8000), scr: new Uint8Array(1000), col: new Uint8Array(1000) };
  s.bm.set(d1.subarray(o, o + 0x1680));
  s.scr.set(d1.subarray(o + 0x1700, o + 0x1700 + 720));
  s.col.set(d1.subarray(o + 0x1a00, o + 0x1a00 + 720));
  return s;
}

/** Bitmap line `l`'s first byte. */
const line = (l: number): number => (l >> 3) * 320 + (l & 7);

/** The screen as the C64 shows it (its first 18 cell rows multicolour, on black): 320 by 200, its colours' numbers. */
function c64Render(s: Screen): Uint8Array {
  const out = new Uint8Array(64000);
  for (let cy = 0; cy < 25; cy++)
    for (let cx = 0; cx < 40; cx++) {
      const cell = cy * 40 + cx;
      const [sc, cr] = [s.scr[cell], s.col[cell] & 15];
      for (let r = 0; r < 8; r++) {
        const b = s.bm[cell * 8 + r];
        for (let x = 0; x < 8; x++)
          out[(cy * 8 + r) * 320 + cx * 8 + x] =
            cy < 18 ? [0, sc >> 4, sc & 15, cr][(b >> (6 - (x & 6))) & 3] : (b >> (7 - x)) & 1 ? sc >> 4 : sc & 15;
      }
    }
  return out;
}

/** A w by h block of `from` at (sx, sy) put in `to` at (dx, dy). */
function block(to: Uint8Array, from: Uint8Array, sx: number, sy: number, w: number, h: number, dx: number, dy: number, width = 320): void {
  for (let y = 0; y < h; y++) to.set(from.subarray((sy + y) * width + sx, (sy + y) * width + sx + w), (dy + y) * width + dx);
}

/** The C64's pictures by name, its colours' numbers. */
export function c64Pictures(d1: Uint8Array): Map<string, Uint8Array> {
  const out = new Map<string, Uint8Array>();
  const names = ['TREE', 'PORTAL', 'OUTSIDE', 'INSIDE', 'WAGON', 'GYPSY', 'ABACUS'];
  names.forEach((name, i) => out.set(name, c64Render(c64Intro(d1, CONFIG.c64Intro[i]))));
  // The moongate: its frame (the gate whole, in its cells' colours) and the ground under it, kept at row 152.
  const { gate } = PICTURE_LOOKS.c64;
  const risen = c64Intro(d1, CONFIG.c64Intro[0]);
  for (let l = gate.y; l < gate.y + gate.rows; l++) CONFIG.c64Gate.forEach((v, k) => (risen.bm[line(l) + (gate.x + k) * 8] = v));
  const tree = out.get('TREE')!;
  const whole = c64Render(risen);
  tree.fill(0, GATE_FRAMES_Y * 320);
  block(tree, whole, gate.x * 8, gate.y, 24, gate.rows, 0, GATE_FRAMES_Y);
  block(tree, tree.slice(), gate.x * 8, gate.y, 24, gate.rows, 24, GATE_FRAMES_Y);
  // The beads, chosen and not, drawn as crea draws them (in the abacus's cells' colours), kept at row 186.
  const { beads } = PICTURE_LOOKS.c64;
  const strung = c64Intro(d1, CONFIG.c64Intro[6]);
  CONFIG.c64Beads.forEach((bytes, k) => bytes.forEach((v, i) => (strung.bm[line(beads.y0 + i) + (16 + k) * 8] = v)));
  const abacus = out.get('ABACUS')!;
  abacus.fill(0, 144 * 320);
  const beadsDrawn = c64Render(strung);
  for (const chosen of [true, false])
    block(abacus, beadsDrawn, (chosen ? 16 : 17) * 8, beads.y0, 8, beads.h, beads.from(chosen, 0) * 8, BEADS_Y);
  // The table bare: inside its rim, its own green.
  const table = out.get('ABACUS')!.slice();
  table.fill(0, 144 * 320);
  const green = table[12 * 320 + 12];
  for (let y = BARE.y1; y <= BARE.y2; y++) table.fill(green, y * 320 + BARE.b1 * 8, y * 320 + (BARE.b2 + 1) * 8);
  out.set('TABLE', table);
  // The cards, two to a file as the PC's: the table with crea's draw_card's two on it, at cell columns 2 and 28.
  for (let pair = 0; pair < 4; pair++) {
    const s = c64Intro(d1, CONFIG.c64Intro[6]);
    [pair * 2, pair * 2 + 1].forEach((card, slot) => {
      const x = [2, 28][slot];
      for (let r = 0; r < 14; r++) {
        for (let k = 0; k < 80; k++) s.bm[(2 + r) * 320 + x * 8 + k] = d1[CONFIG.c64Cards + card * 0x460 + r * 80 + k];
        for (let k = 0; k < 10; k++) s.scr[(2 + r) * 40 + x + k] = d1[CONFIG.c64CardColours + card * 0x90 + r * 10 + k];
      }
    });
    out.set(['HONCOM', 'VALJUS', 'SACHONOR', 'SPIRHUM'][pair], c64Render(s));
  }
  return out;
}

// The Apple's.

/**
 * A Super Packer stream at `at`: its repeat code R and pattern code P first; `R n b` n copies of b (0 256), `P len n
 * <len bytes>` those bytes (which may hold R's triples) n times; any other byte itself.
 */
export function spk(src: Uint8Array, at: number): () => number {
  const [R, P] = [src[at], src[at + 1]];
  let p = at + 2;
  const queue: number[] = [];
  const runs = (bytes: Uint8Array): number[] => {
    const out: number[] = [];
    for (let i = 0; i < bytes.length; )
      if (bytes[i] === R) {
        for (let k = 0; k < (bytes[i + 1] || 256); k++) out.push(bytes[i + 2]);
        i += 3;
      } else out.push(bytes[i++]);
    return out;
  };
  return () => {
    if (queue.length) return queue.shift()!;
    const c = src[p];
    if (c === R) {
      for (let k = 0; k < (src[p + 1] || 256); k++) queue.push(src[p + 2]);
      p += 3;
    } else if (c === P) {
      const [len, n] = [src[p + 1], src[p + 2]];
      const body = runs(src.subarray(p + 3, p + 3 + len));
      p += 3 + len;
      for (let k = 0; k < n; k++) queue.push(...body);
    } else {
      p++;
      return c;
    }
    return queue.shift()!;
  };
}

/** A picture's bytes: 40 a row, 200 rows (as the screen's, not the hi-res page's interleave). */
type Bytes = Uint8Array;

/** An intro picture unpacked as spk_unpack does: columns 39 to 0, each its rows 143 up to 0. */
function appleIntro(a: Uint8Array, name: string): Bytes {
  const f = dos33Binary(a, `${name}.SPK`);
  if (!f) throw new Error(`side A has no ${name}.SPK`);
  const next = spk(f, 0);
  const page = new Uint8Array(0x2000);
  for (let c = 39; c >= 0; c--) for (let r = 143; r >= 0; r--) page[hiresAt(r) + c] = next();
  const out = new Uint8Array(40 * 200);
  for (let y = 0; y < 192; y++) out.set(page.subarray(hiresAt(y), hiresAt(y) + 40), y * 40);
  return out;
}

/** The Apple's pictures by name, their bytes. */
export function applePictures(a: Uint8Array): Map<string, Bytes> {
  const out = new Map<string, Bytes>();
  const names = ['TREE', 'PORTAL', 'OUTSIDE', 'INSIDE', 'WAGON', 'GYPSY', 'ABACUS'];
  names.forEach((name, i) => out.set(name, appleIntro(a, CONFIG.appleIntro[i])));
  // The moongate: its bytes, and the ground's under it, kept at row 152.
  const { gate } = PICTURE_LOOKS.apple;
  const tree = out.get('TREE')!;
  for (let i = 0; i < gate.rows; i++) {
    tree.set(CONFIG.appleGate, (GATE_FRAMES_Y + i) * 40);
    tree.set(tree.subarray((gate.y + i) * 40 + gate.x, (gate.y + i) * 40 + gate.x + 3), (GATE_FRAMES_Y + i) * 40 + 3);
  }
  // The beads (white even, odd; black even, odd) at row 186.
  const abacus = out.get('ABACUS')!;
  CONFIG.appleBeads.forEach((bytes, k) => bytes.forEach((v, i) => (abacus[(BEADS_Y + i) * 40 + k] = v)));
  const green = (p: Bytes, y1: number, y2: number, b1: number, b2: number): void => {
    for (let y = y1; y <= y2; y++) for (let b = b1; b <= b2; b++) p[y * 40 + b] = CONFIG.appleGreen[b & 1];
  };
  const table = abacus.slice();
  table.fill(0, BEADS_Y * 40);
  green(table, BARE.y1, BARE.y2, BARE.b1, BARE.b2);
  out.set('TABLE', table);
  // The cards on the table cleared as fill_green clears it (rows 15-127, bytes 2-11 and 28-37), at bytes 2 and 28.
  const crds = dos33Binary(a, 'CRDS');
  if (!crds) throw new Error('side A has no CRDS');
  for (let pair = 0; pair < 4; pair++) {
    const t = abacus.slice();
    t.fill(0, BEADS_Y * 40);
    green(t, 15, 127, 2, 11);
    green(t, 15, 127, 28, 37);
    [pair * 2, pair * 2 + 1].forEach((card, slot) => {
      for (let r = 0; r < 112; r++) t.set(crds.subarray(card * 0x460 + r * 10, card * 0x460 + r * 10 + 10), (16 + r) * 40 + [2, 28][slot]);
    });
    out.set(['HONCOM', 'VALJUS', 'SACHONOR', 'SPIRHUM'][pair], t);
  }
  return out;
}

// The sheets.

const put = (img: Image, x: number, y: number, c: number): void =>
  img.data.set([c >> 16, (c >> 8) & 0xff, c & 0xff, 0xff], (y * img.width + x) * 4);

/** The C64's sheet: its pictures in its colours. */
export function c64Sheet(pics: Map<string, Uint8Array>): Image {
  const img = newImage(320, 200 * LOOK_PICTURE_NAMES.length);
  LOOK_PICTURE_NAMES.forEach((name, n) => pics.get(name)!.forEach((c, i) => put(img, i % 320, n * 200 + Math.floor(i / 320), C64[c])));
  return img;
}

/** The Apple's sheet: its pictures' bits, packed (each byte eight pixels, the last dark). */
export function appleSheet(pics: Map<string, Bytes>): Image {
  const img = newImage(320, 200 * LOOK_PICTURE_NAMES.length);
  LOOK_PICTURE_NAMES.forEach((name, n) => {
    const p = pics.get(name)!;
    for (let y = 0; y < 200; y++)
      for (let b = 0; b < 40; b++)
        for (let k = 0; k < 8; k++) {
          const v = p[y * 40 + b];
          put(img, b * 8 + k, n * 200 + y, k === 7 || !((v >> k) & 1) ? 0 : v & 0x80 ? TITLE_HIGH : 0xffffff);
        }
  });
  return img;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const c64Path = process.argv[2] ?? fileURLToPath(new URL(`../../../gamedata/other/${CONFIG.c64Program}`, import.meta.url));
  const applePath = process.argv[3] ?? DEFAULT_DISKS;
  for (const p of [c64Path, applePath])
    if (!existsSync(p)) {
      console.error(`usage: npm run u4pictures -- <C64 Program side .d64> <the Apple's 4am crack folder> (none at ${p})`);
      process.exit(1);
    }
  const d1 = new Uint8Array(readFileSync(c64Path));
  if (d1[0] !== 1) throw new Error(`${c64Path}: not the Program side (its first byte ${d1[0]}, not 1)`);
  const program = diskSides(applePath).get('A');
  if (!program) throw new Error(`${applePath}: no side A (Program) in it`);
  for (const [file, img] of [
    [LOOK_PICTURE_FILES.c64, c64Sheet(c64Pictures(d1))],
    [LOOK_PICTURE_FILES.apple, appleSheet(applePictures(program))],
  ] as const) {
    const out = new URL(`../../public/graphics/${file}`, import.meta.url);
    writeFileSync(out, encodePng(img));
    console.log(`${fileURLToPath(out)}: ${LOOK_PICTURE_NAMES.length} pictures, ${img.width} by ${img.height}`);
  }
}
