import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { cacheName, MUSIC_FOLDER } from '../../src/brand.ts';
import { U4_TUNES } from '../../src/u4/audio/tunes.ts';
import { runtimeCaching } from '../../tools/serviceWorker.ts';

/** Ultima IV's own music, as the site serves it. */
const PUBLIC = fileURLToPath(new URL(`../../public/${MUSIC_FOLDER}`, import.meta.url));

/**
 * Ultima IV's service worker (tools/serviceWorker.ts, by brand.ts): its music kept from its own folder in a cache of
 * its own name, never Ultima V's 'music', which the shared origin (github.io) holds for Ultima V's players.
 */
describe("Ultima IV's service-worker caches", () => {
  it("are one, its music's, named for Ultima IV, and never Ultima V's", () => {
    expect(cacheName('music')).toBe('ultima4-music');
    expect(runtimeCaching().map((r) => r.options?.cacheName)).toEqual(['ultima4-music']);
  });

  it("fetch from Ultima IV's own music folder, every render in it, and nothing of Ultima V's", () => {
    expect(MUSIC_FOLDER).toBe(U4_TUNES.folder);
    const pattern = runtimeCaching()[0].urlPattern as RegExp;
    const renders = readdirSync(PUBLIC, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .flatMap((d) => readdirSync(`${PUBLIC}/${d.name}`).map((f) => `/ultima4/${MUSIC_FOLDER}/${d.name}/${f}`))
      .filter((u) => u.endsWith('.ogg'));
    expect(renders.length).toBeGreaterThan(0);
    for (const url of renders) expect(pattern.test(`https://synthwave-pixel.github.io${url}`), url).toBe(true);
    expect(pattern.test('https://synthwave-pixel.github.io/ultima5/music/classical/BRITLAND.3fa9c01d.ogg')).toBe(false);
    expect(pattern.test(`https://synthwave-pixel.github.io/ultima4/${MUSIC_FOLDER}/LARGE.XMI`)).toBe(false);
  });
});
