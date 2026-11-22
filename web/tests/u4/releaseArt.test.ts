import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { decodePng } from '../../tools/png.ts';
import { U4_GOLD, U4_GROUND } from '../../tools/u4-ankh.ts';

/**
 * Ultima IV's pictures (docs/u4-release-audit.md, decision 4): the ankh icon in Ultima IV's colours at every size each
 * platform takes (tools/u4-icons.mjs), and the library art, boot screen, link card, banner and promo sheet made from
 * the port's Remastered screens (tools/u4-key-art.mjs), each at the size it is used at.
 */

const ROOT = join(import.meta.dirname, '..', '..', '..');
const read = (path: string): Buffer => readFileSync(join(ROOT, path));

/** A PNG's width and height, from its header. */
function pngSize(path: string): [number, number] {
  const b = read(path);
  expect(b.subarray(1, 4).toString('latin1'), path).toBe('PNG');
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
}

/** A JPEG's width and height, from its first frame header. */
function jpegSize(path: string): [number, number] {
  const b = read(path);
  for (let i = 2; i < b.length; ) {
    const marker = b[i + 1];
    const length = b.readUInt16BE(i + 2);
    if (marker >= 0xc0 && marker <= 0xc3) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
    i += 2 + length;
  }
  throw new Error(`${path}: no frame header`);
}

/** Ultima V's chrome (tools/ankh.mjs): the ice and sky of its lettering, its near-black ground. */
const ULTIMA5_COLOURS = /#E4F5F7|#67CBEC|#071315/i;

/** Ultima V's pictures under the same names (as this repository had them before step 13d), by sha256. */
const ULTIMA5_PICTURES: Record<string, string> = {
  'desktop/build/icon.png': 'fabdd18d2c3e6a8992b8d76bb3473ec991747a8d664d8bf834363d0f40ad8977',
  'desktop/build/steam/capsule.png': '5ee8a4db28131abfc9927a1843bc67443e29d17190a4cbda7f392c4c62b06d64',
  'desktop/build/steam/wide.png': '66c0dd8c1df2af91302d8c2744181d8f3e357ff1b3ec84605c94e341681be20f',
  'desktop/build/steam/hero.png': 'd44f5e5d5cc46f4f54e383b9959dd3a59a6eee23a9b868e81df66b0ba4fe6d92',
  'desktop/build/steam/logo.png': 'fbb141222e2602db2a516d44c3c0df54a1d92b6f1627ca2096747c771c6ae7ab',
  'web/public/boot.jpg': '3c4c95fece3e5f37c9324815de78402a99ee287435f4b66735c9b6a57c1a803c',
  'web/public/share.jpg': 'ae5f4c99578b36416d362bb7c0c2a2f3acf2932a18e3e708b532d005be9815e4',
  'docs/banner.png': 'dcd8815b7790a83c9bf48dfb0ca6da0c21633fa5d1eef7a56bfd62f496132904',
  'promo/features.jpg': '2426c15ff86460fe1dba499b2b2781de68de15a6151074ead06d3a9d4ebb578c',
  'web/public/pwa-512.png': '7ceef24aea00a23f19fdcb7e198ed27c1aef7ad4c58dc89214a8145c0d5de98d',
  'web/public/apple-touch-icon.png': '909559fdad3ad9ebde21af5d3fc67fd6aba4ca8032960efff87bd764902e4be3',
  'mobile/android/app/src/main/res/mipmap-xxxhdpi/ic_launcher.png': '2cc6e6eddbc1b8d6f573fdda9f91c6b9672a47c5a266fed210097ff4e72b64c3',
};

/** A PNG's pixel at (x, y), as [r, g, b, a]. */
function pixel(path: string, x: number, y: number): number[] {
  const img = decodePng(read(path));
  const i = (y * img.width + x) * 4;
  return [...img.data.subarray(i, i + 4)];
}

/** `hex` as [r, g, b]. */
const rgb = (hex: string): number[] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

describe("Ultima IV's pictures", () => {
  it("are none of Ultima V's", () => {
    for (const [path, hash] of Object.entries(ULTIMA5_PICTURES))
      expect(createHash('sha256').update(read(path)).digest('hex'), path).not.toBe(hash);
  });
});

describe("Ultima IV's icon (tools/u4-icons.mjs)", () => {
  it('is drawn at every size the desktop, the page and Android take', () => {
    const sizes: [string, number][] = [
      ['web/public/pwa-192.png', 192],
      ['web/public/pwa-512.png', 512],
      ['web/public/pwa-maskable-512.png', 512],
      ['web/public/apple-touch-icon.png', 180],
      ['desktop/build/icon.png', 1024],
      ...[16, 24, 32, 48, 64, 128, 256, 512, 1024].map((n): [string, number] => [`desktop/build/icons/${n}x${n}.png`, n]),
      ...Object.entries({ mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 }).flatMap(([d, k]): [string, number][] => [
        [`mobile/android/app/src/main/res/mipmap-${d}/ic_launcher.png`, 48 * k],
        [`mobile/android/app/src/main/res/mipmap-${d}/ic_launcher_round.png`, 48 * k],
        [`mobile/android/app/src/main/res/mipmap-${d}/ic_launcher_foreground.png`, 108 * k],
      ]),
    ];
    for (const [path, n] of sizes) expect(pngSize(path), path).toEqual([n, n]);
  });

  it("is the ankh in Ultima IV's colours, none of Ultima V's", () => {
    const svg = read('web/public/icon.svg').toString('utf8');
    expect(svg.toUpperCase()).toContain(U4_GOLD.toUpperCase());
    expect(svg).not.toMatch(ULTIMA5_COLOURS);
    const background = read('mobile/android/app/src/main/res/values/ic_launcher_background.xml').toString('utf8');
    expect(background).toContain(U4_GROUND);
    expect(background).not.toMatch(ULTIMA5_COLOURS);
    expect(read('desktop/build/icon.png').equals(read('desktop/build/icons/1024x1024.png'))).toBe(true);
  });

  it('is a gold ankh on the blue ground', () => {
    // The stem, below the crossbar, and the tile's ground beside it.
    const [r, g, b] = pixel('desktop/build/icon.png', 512, 760);
    expect(r).toBeGreaterThan(180);
    expect(r).toBeGreaterThan(b + 80);
    expect(g).toBeGreaterThan(b);
    const ground = pixel('desktop/build/icon.png', 200, 900);
    expect(ground[2]).toBeGreaterThan(ground[0]);
    expect(ground[0]).toBeLessThan(40);
  });
});

describe("Ultima IV's key art (tools/u4-key-art.mjs)", () => {
  it("is at the size Steam's library takes", () => {
    expect(pngSize('desktop/build/steam/capsule.png')).toEqual([600, 900]);
    expect(pngSize('desktop/build/steam/wide.png')).toEqual([920, 430]);
    expect(pngSize('desktop/build/steam/hero.png')).toEqual([3840, 1240]);
    expect(pngSize('desktop/build/steam/logo.png')).toEqual([1280, 720]);
  });

  it("lays the title on Ultima IV's ground: the banner's right edge, the capsule's foot", () => {
    const near = (got: number[], want: number[]): void => got.slice(0, 3).forEach((c, i) => expect(Math.abs(c - want[i])).toBeLessThan(24));
    near(pixel('docs/banner.png', 1915, 20), rgb(U4_GROUND));
    near(pixel('desktop/build/steam/capsule.png', 4, 895), rgb(U4_GROUND));
  });

  it('makes the boot screen, the link card, the banner and the promo sheet', () => {
    expect(jpegSize('web/public/boot.jpg')).toEqual([1600, 1000]);
    expect(jpegSize('web/public/share.jpg')).toEqual([1200, 630]);
    expect(pngSize('docs/banner.png')).toEqual([1920, 620]);
    const [w, h] = jpegSize('promo/features.jpg');
    expect(w).toBe(1560);
    expect(h).toBeGreaterThan(600);
  });

  it("is the page's link card", () => {
    const html = read('web/index.html').toString('utf8');
    expect(html).toContain('<meta property="og:image" content="https://synthwave-pixel.github.io/ultima4/share.jpg" />');
    expect(html).toContain('<meta name="twitter:card" content="summary_large_image" />');
  });

  it('keeps its screens, the Remastered look with no words, beside the art', () => {
    const readme = read('art/README.md').toString('utf8');
    expect(readme).not.toMatch(/Loubet|box's painting|Ultima V\b/);
    for (const name of ['world', 'avatar', 'town', 'castle', 'combat', 'dungeon', 'dungeon-room'])
      expect(readme, name).toContain(`screens/${name}`);
  });
});
