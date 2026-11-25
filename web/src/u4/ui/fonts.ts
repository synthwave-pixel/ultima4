/**
 * fonts.ts
 *
 * Ultima IV's lettering for the screen: the letters, digits and signs from the player's CHARSET.EGA, and what the
 * engine's frame draws that Ultima IV's set has not - the control-code symbols (the cursor's turns, the arrows) and the
 * frame's corners and bars (0x7b-0x7f) - with the runes as a second font. Those come baked from Ultima V's IBM.CH and
 * RUNES.CH (tools/art/u4fonts.ts, into web/public/graphics/u4-fonts.json), as the owner allows for Ultima V's art.
 */

import type { GameFiles } from '../../data/files.ts';
import type { Font } from '../../data/font.ts';
import { readCharset } from '../data/shapes.ts';

/** The codes taken from Ultima V's font: below the space, and the frame's pieces at the top. */
export const SYMBOL_CODES: readonly number[] = [...Array.from({ length: 0x20 }, (_, i) => i), 0x7b, 0x7c, 0x7d, 0x7e, 0x7f];

/** What is baked: each symbol's 8 rows, and the runes font's 1024 bytes. */
export interface BakedFonts {
  symbols: Record<number, number[]>;
  runes: number[];
}

/** The baked fonts made from Ultima V's IBM.CH and RUNES.CH (the tool's work). */
export function bakedFonts(ibm: Uint8Array, runes: Uint8Array): BakedFonts {
  const symbols: Record<number, number[]> = {};
  for (const c of SYMBOL_CODES) symbols[c] = [...ibm.subarray(c * 8, c * 8 + 8)];
  return { symbols, runes: [...runes.subarray(0, 1024)] };
}

/**
 * Ultima IV's own lettering, untouched, the screen's third font: for its own signs below the space that the engine's
 * symbols take the place of in the first - the moons' phases (0x14-0x1b) and the prompt (0x10).
 */
export const U4_OWN = 2;

/** Ultima IV's own lettering from the player's CHARSET.EGA, untouched (the world map's legend: worldMap.ts). */
export function charsetFont(files: GameFiles): Font {
  const rows = new Uint8Array(1024);
  readCharset(files, 'ega').forEach((glyph, c) => {
    for (let y = 0; y < 8; y++) {
      let row = 0;
      for (let x = 0; x < 8; x++) if (glyph.pixels[y * 8 + x] !== 0) row |= 0x80 >> x;
      rows[c * 8 + y] = row;
    }
  });
  return { rows };
}

/** The fonts the screen draws in: Ultima IV's lettering with the baked symbols, the runes, and Ultima IV's own. */
export function u4Fonts(files: GameFiles, baked: BakedFonts): [Font, Font, Font] {
  const { rows } = charsetFont(files);
  const own = rows.slice();
  for (const [c, glyph] of Object.entries(baked.symbols)) rows.set(glyph, Number(c) * 8);
  return [{ rows }, { rows: Uint8Array.from(baked.runes) }, { rows: own }];
}
