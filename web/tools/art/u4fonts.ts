/**
 * u4fonts.ts
 *
 * Writes web/public/graphics/u4-fonts.json: what Ultima IV's lettering takes from Ultima V's fonts (u4/ui/fonts.ts) -
 * the frame's symbols from IBM.CH and the runes from RUNES.CH - from the developer's Ultima V files in
 * ../gamedata/ultima5. Ultima IV's own letters are read from the player's CHARSET.EGA at run time.
 *
 *   npm run u4fonts
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { bakedFonts } from '../../src/u4/ui/fonts.ts';

const U5 = fileURLToPath(new URL('../../../gamedata/ultima5/', import.meta.url));
const OUT = fileURLToPath(new URL('../../public/graphics/u4-fonts.json', import.meta.url));

const baked = bakedFonts(new Uint8Array(readFileSync(U5 + 'IBM.CH')), new Uint8Array(readFileSync(U5 + 'RUNES.CH')));
writeFileSync(OUT, `${JSON.stringify(baked)}\n`);
console.log(`${Object.keys(baked.symbols).length} symbols and the runes written to ${OUT}`);
