/**
 * u4build.ts
 *
 * Ultima IV's build (vite.config.ts): Ultima V's music - its sixteen tunes and their renders, some 60 MB in
 * public/music, kept in the tree so that ultima5's changes merge cleanly - left out of what is built and shipped (the
 * web, the apps). Vite copies all of public/ into the build; this takes Ultima V's music out again once it has, and
 * leaves the rest (the effects in sfx/, Ultima IV's own music in u4music/). The dev server still serves it (Ultima
 * V's sound page, sounds.html).
 */

import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import type { Plugin } from 'vite';

/** Ultima V's music, under public/ and so under the build. */
const ULTIMA5_MUSIC = 'music';

/** The plugin; `prune`, what it does to a built folder (the tests'). */
export function withoutUltima5Music(): Plugin & { prune(outDir: string): Promise<void> } {
  const prune = (outDir: string): Promise<void> => rm(join(outDir, ULTIMA5_MUSIC), { recursive: true, force: true });
  return {
    name: 'without-ultima5-music',
    apply: 'build',
    // After the build is written, public/ copied in with it (Vite's prepareOutDir), and before the service worker's
    // precache is listed (vite-plugin-pwa, at the bundle's close).
    writeBundle: {
      order: 'post',
      sequential: true,
      handler: async (options) => {
        if (options.dir) await prune(options.dir);
      },
    },
    prune,
  };
}
