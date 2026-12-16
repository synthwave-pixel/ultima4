import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { decodePng } from '../../tools/png.ts';
import type { Indexed } from '../../src/u4/data/shapes.ts';
import { HI } from '../../src/ui/framebuffer.ts';
import { C64_PALETTE } from '../../src/ui/skins.ts';
import { APPLE_GREEN } from '../../src/ui/skins.ts';
import { TITLE_HIGH } from '../../src/u4/ui/apple2Map.ts';
import {
  APPLE_GREY,
  APPLE_GREY_DARK,
  asLook,
  BEADS_Y,
  GATE_FRAMES_Y,
  LOOK_PICTURE_FILES,
  LOOK_PICTURE_NAMES,
  lookPart,
  lookPicture,
  upgradeRune,
  SHEET_NAMES,
  lookOf,
  PICTURE_LOOKS,
  pictureColours,
  setLookPictures,
  sheetPictures,
  type PictureMachine,
} from '../../src/u4/ui/lookPictures.ts';
import {
  chosenCard,
  dressOf,
  gateRows,
  gateStep,
  greyCard,
  pagePicture,
  placeBead,
  placeCard,
  storyArt,
} from '../../src/u4/ui/storyPicture.ts';
import { u4Files, upgradeFiles } from './helpers.ts';
import { GameFiles } from '../../src/data/files.ts';
import { asResource } from '../../src/u4/ui/titlePicture.ts';
import { drawRune } from '../../src/u4/game/shrine.ts';
import { party } from './magicHelpers.ts';
import { readPicture } from '../../src/u4/data/pictures.ts';

/**
 * The C64 and Apple looks' own story pictures (the owner's, 2026-12-15: "we should sort out the pictures other than
 * the title"): each machine's sheet as its pictures, and the story's steps on them as the machine laid them out - its
 * moongate, its cards within their places, its beads.
 */

const files = u4Files();
const CARDS = ['HONCOM.EGA', 'VALJUS.EGA', 'SACHONOR.EGA', 'SPIRHUM.EGA'];

/** A machine's pictures, each 320 by 200 filled with `fill(name, i)`. */
function pictures(m: PictureMachine, fill: (name: string, i: number) => number): Map<string, Indexed> {
  const out = new Map<string, Indexed>();
  for (const name of SHEET_NAMES[m]) {
    const p: Indexed = { width: 320, height: 200, pixels: new Uint8Array(64000), palette: [] };
    for (let i = 0; i < 64000; i++) p.pixels[i] = fill(name, i);
    out.set(name, asLook(p, PICTURE_LOOKS[m]));
  }
  return out;
}
const at = (p: Indexed, x: number, y: number): number => p.pixels[y * p.width + x];

afterEach(() => {
  setLookPictures('c64', null);
  setLookPictures('apple', null);
});

describe("the machines' own story pictures", () => {
  it("reads a sheet: the C64's colours as its numbers, the Apple's bits (dark, lit, lit in a high byte)", () => {
    const w = 320;
    const px = new Uint8ClampedArray(w * 200 * SHEET_NAMES.apple.length * 4).fill(255);
    const put = (n: number, x: number, y: number, c: number): void =>
      px.set([c >> 16, (c >> 8) & 255, c & 255, 255], ((n * 200 + y) * w + x) * 4);
    for (let i = 0; i < px.length; i += 4) px.set([0, 0, 0, 255], i);
    put(0, 5, 7, C64_PALETTE[13]);
    put(LOOK_PICTURE_NAMES.indexOf('ABACUS'), 319, 199, C64_PALETTE[1]);
    const c64 = sheetPictures(px, w, 'c64');
    expect([...c64.keys()]).toEqual([...SHEET_NAMES.c64]);
    expect(SHEET_NAMES.c64.slice(0, LOOK_PICTURE_NAMES.length)).toEqual([...LOOK_PICTURE_NAMES]);
    expect(at(c64.get('TREE')!, 5, 7)).toBe(13);
    expect(at(c64.get('ABACUS')!, 319, 199)).toBe(1);
    expect(lookOf(c64.get('GYPSY')!)?.machine).toBe('c64');
    put(1, 2, 3, 0xffffff);
    put(1, 3, 3, TITLE_HIGH);
    const apple = sheetPictures(px, w, 'apple');
    expect([at(apple.get('PORTAL')!, 2, 3), at(apple.get('PORTAL')!, 3, 3), at(apple.get('PORTAL')!, 4, 3)]).toEqual([1, 2, 0]);
    expect(lookOf(apple.get('PORTAL')!)?.machine).toBe('apple');
  });

  it('draws the story from them in their looks (the C64, the Apple), the PC’s elsewhere', () => {
    setLookPictures(
      'c64',
      pictures('c64', () => 5),
    );
    setLookPictures(
      'apple',
      pictures('apple', () => 1),
    );
    expect(at(storyArt(files, 'c64')('GYPSY'), 100, 100)).toBe(5);
    for (const tiles of ['apple2', 'apple2e', 'apple2c'] as const) expect(lookOf(storyArt(files, tiles)('TREE'))?.machine).toBe('apple');
    expect(lookOf(storyArt(files, 'pc-ega')('TREE'))).toBeUndefined();
    // A picture the sheet has none of: the PC's (the Apple's has all; the C64's own are its, the rest the EGA's in its colours).
    expect(lookOf(storyArt(files, 'pc-cga')('RUNE_0'))).toBeUndefined();
    expect(lookOf(pagePicture(storyArt(files, 'c64'), 0))?.machine).toBe('c64');
  });

  it('raises the moongate where the machine did, a row a step from its foot (the C64: bytes 6-8, rows 43-69)', () => {
    // TREE: 1 everywhere; its gate's frame (bytes 0-2 at row 152) 7, the ground under it (bytes 3-5) 9.
    const tree = pictures('c64', (_, i) => {
      const [x, y] = [i % 320, Math.floor(i / 320)];
      return y >= GATE_FRAMES_Y && y < GATE_FRAMES_Y + 27 ? (x < 24 ? 7 : x < 48 ? 9 : 0) : 1;
    }).get('TREE')!;
    expect(gateRows(tree)).toBe(27);
    const one = gateStep(tree, 1, true);
    expect([at(one, 48, 69), at(one, 71, 69), at(one, 48, 68), at(one, 47, 69), at(one, 72, 69)]).toEqual([7, 7, 1, 1, 1]);
    const whole = gateStep(tree, 27, true);
    expect([at(whole, 50, 43), at(whole, 50, 69), at(whole, 50, 42)]).toEqual([7, 7, 1]);
    // Sinking: what it leaves from the top down.
    const sink = gateStep(tree, 10, false);
    expect([at(sink, 50, 43), at(sink, 50, 52), at(sink, 50, 53), at(sink, 50, 69)]).toEqual([9, 9, 7, 7]);
    expect(lookOf(sink)?.machine).toBe('c64');
  });

  it('lays its cards in their places, the card within (8, 4) of each, and greys the card alone', () => {
    // The table 5; in each card file the card's own pixels 2 (left, bytes 2-11, rows 16-127) and 6 (right, bytes 28-37).
    const art = pictures('c64', (name, i) => {
      const [x, y] = [i % 320, Math.floor(i / 320)];
      if (!/HONCOM|VALJUS|SACHONOR|SPIRHUM/.test(name) || y < 16 || y > 127) return 5;
      return x >= 16 && x < 96 ? 2 : x >= 224 && x < 304 ? 6 : 5;
    });
    setLookPictures('c64', art);
    const s = storyArt(files, 'c64');
    const pic = pagePicture(s, 23);
    placeCard(pic, s, CARDS, 0, 0);
    placeCard(pic, s, CARDS, 3, 1);
    expect([at(pic, 15, 16), at(pic, 16, 16), at(pic, 95, 127), at(pic, 96, 127)]).toEqual([5, 2, 2, 5]);
    expect([at(pic, 223, 16), at(pic, 224, 16), at(pic, 303, 127)]).toEqual([5, 6, 6]);
    const keep = dressOf(pic).keep!;
    expect([keep[16 * 320 + 16], keep[16 * 320 + 15], keep[15 * 320 + 16]]).toEqual([1, 0, 0]);
    const grey = greyCard(pic, 0);
    expect(at(grey, 16, 16)).toBe(PICTURE_LOOKS.c64.grey(2));
    expect(C64_PALETTE[at(grey, 16, 16)]).toBe(0x444444); // the C64's red-brown (2) its dark grey
    expect([at(grey, 15, 16), at(grey, 224, 16)]).toEqual([5, 6]);
    expect(lookOf(grey)?.machine).toBe('c64');
  });

  it('lays the chosen card alone on the bare table, at the machine’s middle', () => {
    const art = pictures('apple', (name, i) => {
      const [x, y] = [i % 320, Math.floor(i / 320)];
      if (name === 'TABLE') return 2;
      return /HONCOM/.test(name) && y >= 16 && y <= 127 && x >= 16 && x < 96 ? 1 : 0;
    });
    setLookPictures('apple', art);
    const s = storyArt(files, 'apple2');
    const out = chosenCard(pagePicture(s, 23), s, CARDS, 0);
    // The Apple's middle place at x 104: its card at byte 14, an even byte as its left place's is.
    expect([at(out, 111, 16), at(out, 112, 16), at(out, 191, 127), at(out, 192, 127), at(out, 20, 20)]).toEqual([2, 1, 1, 2, 2]);
    expect(lookOf(out)?.machine).toBe('apple');
    // Greyed on the Apple: its lit bits white (APPLE_GREY), its dark ones dark.
    expect(PICTURE_LOOKS.apple.grey(1)).toBe(APPLE_GREY);
    expect(PICTURE_LOOKS.apple.grey(0)).toBe(APPLE_GREY_DARK);
  });

  it("lays the beads as the machine did: 14 rows from row 17 every 16; the Apple's for its column's colours", () => {
    // ABACUS's beads (row BEADS_Y): byte b's pixels b + 1.
    const abacus = pictures('apple', (_, i) => {
      const [x, y] = [i % 320, Math.floor(i / 320)];
      return y >= BEADS_Y && x < 32 ? (x >> 3) + 1 : 0;
    }).get('ABACUS')!;
    const on = asLook({ ...abacus, pixels: new Uint8Array(64000) }, lookOf(abacus));
    placeBead(on, abacus, [], 0, 0, true); // column 16, even: byte 0
    placeBead(on, abacus, [], 1, 2, true); // column 17, odd: byte 1
    placeBead(on, abacus, [], 2, 6, false); // column 18, even: byte 2
    placeBead(on, abacus, [], 3, 1, false); // column 19, odd: byte 3
    expect([at(on, 128, 17), at(on, 128, 30), at(on, 128, 31), at(on, 128, 16)]).toEqual([1, 1, 0, 0]);
    expect([at(on, 136, 49), at(on, 144, 113), at(on, 152, 33)]).toEqual([2, 3, 4]);
  });

  it('shows the C64’s in its colours and the Apple’s by its monitor (its greyed card at half its tint)', () => {
    const c64 = pictures('c64', (_, i) => (i === 0 ? 13 : 0)).get('TREE')!;
    const rgba = (c: number): number => (0xff000000 | ((c & 0xff) << 16) | (c & 0xff00) | ((c >> 16) & 0xff)) >>> 0;
    const cc = pictureColours(c64, 'c64', 2);
    expect([cc.length, cc[0], cc[HI - 1], cc[HI]]).toEqual([320 * HI * 2 * HI, rgba(C64_PALETTE[13]), rgba(C64_PALETTE[13]), rgba(0)]);
    const apple = pictures('apple', (_, i) => (i === 0 ? 1 : i === 1 ? APPLE_GREY : 0)).get('TREE')!;
    const mono = pictureColours(apple, 'apple2e', 1);
    expect([mono[0], mono[Math.ceil((8 * HI) / 7) + 1], mono[3 * HI * 2]]).toEqual([
      rgba(APPLE_GREEN),
      rgba((APPLE_GREEN >> 1) & 0x7f7f7f),
      rgba(0),
    ]);
    // In colour, a greyed card's bits white and black, the colour rule kept off them (no fringe between lit bits).
    const greyed = pictures('apple', (_, i) => (i % 2 === 0 ? APPLE_GREY : APPLE_GREY_DARK)).get('TREE')!;
    const colour = pictureColours(greyed, 'apple2', 1);
    const seen = new Set(colour);
    expect([...seen].sort()).toEqual([rgba(0), rgba(0xffffff)].sort());
  });

  it.each(['c64', 'apple'] as const)("ships the %s's sheet: every picture its machine's own, the story's pieces where they go", (m) => {
    const img = decodePng(new Uint8Array(readFileSync(new URL(`../../public/graphics/${LOOK_PICTURE_FILES[m]}`, import.meta.url))));
    expect([img.width, img.height]).toEqual([320, 200 * SHEET_NAMES[m].length]);
    const pics = sheetPictures(new Uint8ClampedArray(img.data), img.width, m);
    for (const name of SHEET_NAMES[m]) {
      const p = pics.get(name)!;
      expect(new Set(p.pixels).size, name).toBeGreaterThan(1);
      // The Apple's packed: each byte's eighth pixel dark.
      if (m === 'apple') for (let i = 7; i < p.pixels.length; i += 8) expect(p.pixels[i], name).toBe(0);
    }
    // The moongate's frame kept in TREE (row 152), lit; the beads in ABACUS (row 186), the chosen lit.
    const lit = (p: Indexed, x: number, y: number): boolean => at(p, x, y) !== 0;
    expect(lit(pics.get('TREE')!, 2, GATE_FRAMES_Y + 5)).toBe(true);
    expect(lit(pics.get('ABACUS')!, 3, BEADS_Y + 5)).toBe(true);
    // A card on its file at the machine's left place (bytes 2-11, rows 16-127), the table about it.
    const card = pics.get('HONCOM')!;
    let litInCard = 0;
    for (let y = 16; y < 128; y++) for (let x = 16; x < 96; x++) if (lit(card, x, y)) litInCard++;
    expect(litInCard).toBeGreaterThan(1000);
  });

  it("shows a shrine's rune as the machine drew it, in its colours (the C64's and the Apple's own)", () => {
    // RUNE_1: lit (white on the C64) at (80, 90) alone.
    setLookPictures(
      'c64',
      pictures('c64', (name, i) => (name === 'RUNE_1' && i === 90 * 320 + 80 ? 1 : 0)),
    );
    const { g } = party();
    g.options.tiles = 'c64';
    const drawn: (Uint32Array | undefined)[] = [];
    g.p.fx.image = (...a: unknown[]) => void drawn.push(a[8] as Uint32Array | undefined);
    drawRune(g, 0); // Honesty's rune: RUNE_1 (exe.shrine.runes)
    expect(g.data.exe.shrine.runes[0].toUpperCase()).toBe('RUNE_1');
    expect(drawn.length).toBe(1);
    const c = drawn[0]!;
    const w = 176 * HI;
    expect(c[(82 * HI + 1) * w + 72 * HI + 1]).toBe(0xffffffff); // (80, 90) in the view's part from (8, 8)
    expect(c[(82 * HI + 1) * w + 73 * HI + 1]).toBe(0xff000000);
  });

  it("draws the C64's Codex and ending, which it has none of, from the EGA's in its nearest colours", () => {
    setLookPictures(
      'c64',
      pictures('c64', () => 0),
    );
    const ega = readPicture(files, 'HONESTY', 'ega');
    const c64 = lookPicture(files, 'HONESTY', 'c64');
    expect(lookOf(c64)?.machine).toBe('c64');
    const lit = ega.pixels.findIndex((c) => c !== 0);
    expect(C64_PALETTE[c64.pixels[lit]]).not.toBe(0);
    expect(c64.pixels.every((c, i) => (c === 0) === (ega.pixels[i] === 0))).toBe(true);
    // Its runes its own; elsewhere (no sheet, or not the C64) the PC's.
    expect(lookPicture(files, 'RUNE_1', 'c64')).toBe(lookPicture(files, 'RUNE_1', 'c64'));
    expect(lookOf(lookPicture(files, 'HONESTY', 'pc-ega'))).toBeUndefined();
    setLookPictures('c64', null);
    expect(lookOf(lookPicture(files, 'HONESTY', 'c64'))).toBeUndefined();
  });

  it("plots a view's picture see-through where it is drawn black, so the Codex's strokes add up", () => {
    // The Apple's: a lone lit bit (coloured), and a run of lit-dark-lit (its dark bit coloured too, as the Apple's rule).
    const p = pictures('apple', (_, i) => (i === 20 * 320 + 16 || i === 30 * 320 + 16 || i === 30 * 320 + 18 ? 1 : 0)).get('HONESTY')!;
    const { res, colours } = lookPart(p, 'apple2', [8, 8, 183, 183]);
    expect(colours.length).toBe(176 * HI * 176 * HI);
    expect(res).toBeInstanceOf(Uint8Array);
    const black = (x: number, y: number): boolean => colours[((y - 8) * HI + 1) * 176 * HI + (x - 8) * HI + 1] === 0xff000000;
    expect([black(16, 20), black(40, 40)]).toEqual([false, true]);
  });

  it("names the Upgrade's pictures as its AVATAR.EXE does (avpatch.exe): each shrine's own scene, the infinity rune_0", () => {
    const up = new GameFiles([u4Files(), upgradeFiles()].flatMap((f) => f.names().map((n) => [n, f.get(n)] as [string, Uint8Array])));
    // 1985's names: Honesty RUNE_1, Compassion RUNE_2, Valor RUNE_0 ... (the runes' letters, shared); the Upgrade's 1-8.
    expect([0, 1, 2, 3, 4, 5, 6, 7].map((v) => upgradeRune(up, 'pc-vga', v))).toEqual([
      'RUNE_1',
      'RUNE_2',
      'RUNE_3',
      'RUNE_4',
      'RUNE_5',
      'RUNE_6',
      'RUNE_7',
      'RUNE_8',
    ]);
    expect(upgradeRune(up, 'pc-vga', 'symbol')).toBe('RUNE_0');
    expect(lookOf(lookPicture(up, 'RUNE_8', 'pc-vga'))?.machine).toBe('vga');
    // Other looks, or no Upgrade: the game's own names.
    expect(upgradeRune(up, 'pc-ega', 2)).toBeNull();
    expect(upgradeRune(u4Files(), 'pc-vga', 2)).toBeNull();
  });

  it("draws the Upgrade's 256-colour visions, Codex and ending in the VGA look, its story the EGA's as the Upgrade left it", () => {
    const up = new GameFiles([u4Files(), upgradeFiles()].flatMap((f) => f.names().map((n) => [n, f.get(n)] as [string, Uint8Array])));
    const rune = lookPicture(up, 'rune_1', 'pc-vga');
    const vga = readPicture(up, 'RUNE_1', 'vga');
    expect(lookOf(rune)?.machine).toBe('vga');
    expect(rune.pixels).toEqual(vga.pixels);
    const i = vga.pixels.findIndex((c) => c !== 0);
    const [x, y] = [i % 320, Math.floor(i / 320)];
    const rgba = (c: number): number => (0xff000000 | ((c & 0xff) << 16) | (c & 0xff00) | ((c >> 16) & 0xff)) >>> 0;
    expect(pictureColours(rune, 'pc-vga', y + 1)[(y * HI + 1) * 320 * HI + x * HI + 1]).toBe(rgba(vga.palette[vga.pixels[i]]));
    for (const name of ['HONESTY', 'KEY7', 'STONCRCL', 'RUNE_5'])
      expect(lookOf(lookPicture(up, name, 'pc-vga'))?.machine, name).toBe('vga');
    // The Codex's each the strokes so far: the Upgrade's each after Honesty is its change from the one before (XORed
    // over it), the picture whole again each time (its 64 colours), drawn whole (no see-through).
    const raw = (n: string): Uint8Array => readPicture(up, n, 'vga').pixels;
    const truth = lookPicture(up, 'TRUTH', 'pc-vga');
    const upTo = ['HONESTY', 'COMPASSN', 'VALOR', 'JUSTICE', 'SACRIFIC', 'HONOR', 'SPIRIT', 'HUMILITY', 'TRUTH'];
    expect(truth.pixels).toEqual(upTo.map(raw).reduce((a, b) => a.map((v, k) => v ^ b[k])));
    expect(new Set(truth.pixels).size).toBeLessThanOrEqual(64);
    expect(lookPicture(up, 'HONESTY', 'pc-vga').pixels).toEqual(raw('HONESTY'));
    const whole = asResource([{ width: 176, height: 176, pixels: new Uint8Array(176 * 176), palette: [] }]);
    expect(lookPart(truth, 'pc-vga', [8, 8, 183, 183]).res.length).toBe(whole.length);
    // The story's, TITLE.EXE's, the Upgrade left the EGA's; other looks the EGA's.
    expect(lookOf(lookPicture(up, 'TREE', 'pc-vga'))).toBeUndefined();
    // Without the Upgrade's files (Steam's copy): the EGA's.
    expect(lookOf(lookPicture(u4Files(), 'RUNE_1', 'pc-vga'))).toBeUndefined();
    expect(lookOf(lookPicture(up, 'RUNE_1', 'pc-ega'))).toBeUndefined();
  });
});
