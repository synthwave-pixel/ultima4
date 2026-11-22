// Ultima IV's icon, rendered at every size it is wanted: the port's ankh (tools/ankh.mjs's drawing, as Ultima V's
// icon has it) in Ultima IV's colours (tools/u4-ankh.ts: the EGA palette's yellow and brown, on its blue), so the two
// games' apps are told apart on a launcher, in a dock and in Steam. The shapes and the files are tools/icons.mjs's,
// which stays Ultima V's as ultima5 has it (this repository runs this one instead):
//   - a tile, square with rounded corners: the desktop apps (desktop/build/icon.png, and the sizes in
//     desktop/build/icons/ that the Linux packages install), the PWA, Apple's touch icon, Android's legacy launcher icon;
//   - a disc: Android's legacy round launcher icon;
//   - the ankh alone in the middle of a larger square: Android's adaptive icon (its foreground, on
//     ic_launcher_background's colour, which this writes too) and the PWA's maskable icon.
// The SVG itself is web/public/icon.svg (the page's favicon). Run `node tools/u4-icons.mjs` in web/.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { CENTRE, GROUND, REACH, ROOT, ankh, ground, writePng } from './ankh.mjs';
import { U4_GROUND, recolour } from './u4-ankh.ts';

/** The ankh centred on a 1024 square, all of it within a circle `safe` of the square's width across. */
const centred = (id, safe) =>
  `<g transform="translate(512 512) scale(${((safe * 512) / REACH).toFixed(4)}) translate(-${CENTRE.x} -${CENTRE.y})">${ankh(id)}</g>`;

const svg = (body) => recolour(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">${body}</svg>`);

/** The tile: the ankh on the ground, a rounded square, no frame; `safe` larger for the smallest sizes. */
const tile = (id, safe) => svg(`${ground(id)}<rect width="1024" height="1024" rx="160" fill="url(#${id}ground)"/>${centred(id, safe)}`);

/** The disc: the ankh on the ground, round. */
const disc = () => svg(`${ground('d')}<circle cx="512" cy="512" r="512" fill="url(#dground)"/>${centred('d', 0.8)}`);

/** The ankh alone within a circle `safe` across (Android keeps 66 of 108 units; a maskable icon 80 in 100). */
const bare = (safe, withGround) =>
  svg(`${withGround ? `${ground('b')}<rect width="1024" height="1024" fill="url(#bground)"/>` : ''}${centred('b', safe)}`);

const TILE = tile('t', 0.78);
const SMALL = tile('s', 0.84);
writeFileSync(join(ROOT, 'web/public/icon.svg'), TILE);
writePng('web/public/pwa-192.png', TILE, 192);
writePng('web/public/pwa-512.png', TILE, 512);
writePng('web/public/pwa-maskable-512.png', bare(0.8 * 0.95, true), 512);
writePng('web/public/apple-touch-icon.png', bare(0.9, true), 180); // iOS rounds its own corners, over a full square
writePng('desktop/build/icon.png', TILE, 1024);
for (const size of [16, 24, 32, 48, 64, 128, 256, 512, 1024])
  writePng(`desktop/build/icons/${size}x${size}.png`, size <= 48 ? SMALL : TILE, size);
const RES = 'mobile/android/app/src/main/res';
const DISC = disc();
const FOREGROUND = bare((66 / 108) * 0.95, false);
for (const [d, k] of Object.entries({ mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 })) {
  writePng(`${RES}/mipmap-${d}/ic_launcher.png`, TILE, 48 * k);
  writePng(`${RES}/mipmap-${d}/ic_launcher_round.png`, DISC, 48 * k);
  writePng(`${RES}/mipmap-${d}/ic_launcher_foreground.png`, FOREGROUND, 108 * k);
}
// The launch screen behind the launcher's icon, and the adaptive icon's background: the ground's colour.
const SPLASH = svg(`<rect width="64" height="64" fill="${GROUND}"/>`).replace('0 0 1024 1024', '0 0 64 64');
for (const d of [
  'drawable',
  ...['land', 'port'].flatMap((o) => ['hdpi', 'mdpi', 'xhdpi', 'xxhdpi', 'xxxhdpi'].map((k) => `drawable-${o}-${k}`)),
])
  writePng(`${RES}/${d}/splash.png`, SPLASH, 64);
const BACKGROUND = join(ROOT, RES, 'values/ic_launcher_background.xml');
writeFileSync(BACKGROUND, readFileSync(BACKGROUND, 'utf8').replace(/#[0-9A-Fa-f]{6}/, U4_GROUND));
console.log("Ultima IV's icons written");
