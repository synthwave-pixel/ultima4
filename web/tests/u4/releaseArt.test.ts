import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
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
});

describe("Ultima IV's key art (tools/u4-key-art.mjs)", () => {
  it("is at the size Steam's library takes", () => {
    expect(pngSize('desktop/build/steam/capsule.png')).toEqual([600, 900]);
    expect(pngSize('desktop/build/steam/wide.png')).toEqual([920, 430]);
    expect(pngSize('desktop/build/steam/hero.png')).toEqual([3840, 1240]);
    expect(pngSize('desktop/build/steam/logo.png')).toEqual([1280, 720]);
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
