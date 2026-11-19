import { describe, expect, it } from 'vitest';
import { picture } from '../../src/data/images.ts';
import { readPicture } from '../../src/u4/data/pictures.ts';
import { readTitleExe } from '../../src/u4/data/titleExe.ts';
import { asResource, composeTitle, creatureFrame, FRAME_H, FRAME_W } from '../../src/u4/ui/titlePicture.ts';
import { u4Files } from './helpers.ts';

const files = u4Files();
const t = readTitleExe(files.get('TITLE.EXE'));
const title = readPicture(files, 'TITLE', 'ega');
const at = (p: { width: number; pixels: Uint8Array }, x: number, y: number): number => p.pixels[y * p.width + x];

describe("Ultima IV's title, as TITLE.EXE puts it together", () => {
  const out = composeTitle(title, t);

  it('signs it, cyan, across the top', () => {
    const [x, y] = t.signature[0];
    expect([at(out, x, y), at(out, x + 1, y)]).toEqual([3, 3]);
  });

  it('draws the line under Origin’s name, dark red, from x 86 to 237', () => {
    expect([at(out, 85, 31), at(out, 86, 31), at(out, 237, 31), at(out, 238, 31)]).toEqual([0, 4, 4, 0]);
  });

  it('moves "present" from the picture’s top to between Origin and the logo', () => {
    let moved = 0;
    for (let y = 0; y < 5; y++)
      for (let x = 112; x < 232; x++) {
        // Gone from the top, where only the signature's cyan crosses those rows...
        expect([0, 3]).toContain(at(out, x, y));
        // ...and every pixel of the word below.
        if (at(title, x, y)) {
          expect(at(out, x, y + 33)).toBe(at(title, x, y));
          moved++;
        }
      }
    expect(moved).toBeGreaterThan(50);
  });

  it('keeps the logo whole under "present"', () => {
    for (let y = 34; y <= 37; y++) for (let x = 112; x < 232; x++) if (at(title, x, y)) expect(at(out, x, y)).toBe(at(title, x, y));
  });

  it('raises "Quest of the Avatar" a row, and lays the box below as it is', () => {
    for (let x = 24; x < 288; x++) expect(at(out, x, 80)).toBe(at(title, x, 81));
    for (const [x, y] of [
      [0, 96],
      [160, 100],
      [5, 150],
      [315, 190],
    ])
      expect(at(out, x, y)).toBe(at(title, x, y));
  });
});

describe('the creatures', () => {
  const animate = readPicture(files, 'ANIMATE', 'ega');
  it('cuts a frame out of ANIMATE.EGA: the daemon’s from the left, the dragon’s from the right', () => {
    const daemon = creatureFrame(animate, t, false, 7);
    const dragon = creatureFrame(animate, t, true, 7);
    expect([daemon.width, daemon.height]).toEqual([FRAME_W, FRAME_H]);
    expect(at(daemon, 20, 10)).toBe(at(animate, 7 * 8 + 20, 32 + 10));
    expect(at(dragon, 20, 10)).toBe(at(animate, 0x1c * 8 + 20, 32 + 10));
    expect(daemon.pixels.some((c) => c !== 0) && dragon.pixels.some((c) => c !== 0)).toBe(true);
  });
});

describe('as a picture the engine draws', () => {
  it('reads back pixel for pixel through data/images.ts', () => {
    const out = composeTitle(title, t);
    const frame = creatureFrame(readPicture(files, 'ANIMATE', 'ega'), t, true, 3);
    const res = asResource([out, frame]);
    for (const [i, p] of [out, frame].entries()) {
      const v = picture(res, i)!;
      expect([v.width, v.height, v.mask]).toEqual([p.width, p.height, null]);
      for (let y = 0; y < p.height; y += 7)
        for (let x = 0; x < p.width; x++) expect((v.pixels[y * v.stride + (x >> 1)] >> (x & 1 ? 0 : 4)) & 15).toBe(at(p, x, y));
    }
  });

  it('carries a mask where it is given one: its set bits clear', () => {
    const pic = { width: 10, height: 3, pixels: Uint8Array.from({ length: 30 }, (_, i) => i % 16), palette: [] };
    const mask = Uint8Array.from({ length: 30 }, (_, i) => (i % 7 === 0 ? 1 : 0));
    const res = asResource([pic, pic], [mask, null]);
    const [masked, plain] = [picture(res, 0)!, picture(res, 1)!];
    expect(plain.mask).toBeNull();
    expect([masked.mask?.width, masked.mask?.height]).toEqual([10, 3]);
    for (let i = 0; i < 30; i++) {
      const [x, y] = [i % 10, Math.floor(i / 10)];
      expect((masked.mask!.bits[y * masked.mask!.stride + (x >> 3)] & (0x80 >> (x & 7))) !== 0).toBe(mask[i] === 1);
      expect((masked.pixels[y * masked.stride + (x >> 1)] >> (x & 1 ? 0 : 4)) & 15).toBe(i % 16);
    }
  });
});
