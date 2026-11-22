/**
 * Ultima IV's boot screen (web/public/boot.jpg, step 13d's) shown while the game loads, as Ultima V's start-up shows
 * its own (web/src/main.ts): appStart.ts bootScreen drawn over the Loading notice at once, and let go - it waits out
 * its moment on screen - before the game's screen is made and draws over it. The start-up is the page's, so its order
 * is read from u4/main.ts as written.
 */

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (path: string): string => readFileSync(new URL(path, import.meta.url), 'utf8');

describe("Ultima IV's boot screen", () => {
  it('is drawn as soon as the Loading notice is, and let go before the screen is made, as in Ultima V', () => {
    for (const [game, src] of [
      ['Ultima IV', read('../../src/u4/main.ts')],
      ['Ultima V', read('../../src/main.ts')],
    ]) {
      const notice = src.indexOf("canvasNotice(canvas, 'Loading...')");
      const drawn = src.indexOf('const boot = bootScreen(canvas)');
      const letGo = src.search(/await \(\s*await boot\s*\)\(\)/);
      const screen = src.indexOf('new Screen(');
      expect(notice, game).toBeGreaterThan(0);
      expect(drawn, game).toBeGreaterThan(notice);
      expect(letGo, game).toBeGreaterThan(drawn);
      expect(screen, game).toBeGreaterThan(letGo);
    }
  });
});
