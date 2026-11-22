// Ultima IV's key art, for the first release (docs/u4-release-audit.md, decision 4 (b)): made from the port's own
// Remastered screens - Ultima V's tiles and the port's new art, as the game draws Britannia - with no Ultima IV words
// in frame (no title screen, no talk, no sign's lettering, no message panel), under "Ultima IV" set in the port's own
// lettering (tools/ankh.mjs's chrome, in Ultima IV's colours: tools/u4-ankh.ts). Ultima IV's box art is not used.
// Original key art is a piece of its own, later.
//
// The screens are in art/screens/ (its README says how each was taken): Britannia round Lord British's castle as one
// mosaic of the game's views (world.png, its top left the map's square 59,91, 64 pixels a square), the Avatar at the
// castle's gate (avatar.png, the view round 86,108), a town, a castle, a fight, a dungeon and a dungeon's room. They
// are the game's own pixels, so they are only ever drawn at whole multiples, never smoothed.
//
// It is drawn in every shape it is shown in:
//   - Steam's library artwork, for the game added to Steam as a non-Steam game (desktop/steamArt.cjs puts it in place):
//     the portrait capsule (600x900), the wide capsule (920x430), the hero across the top of the game's page
//     (3840x1240, no words: Steam lays the logo over it, the Avatar in its safe zone) and the logo (1280x720, the title
//     alone, on nothing), in desktop/build/steam/;
//   - the boot screen (web/public/boot.jpg, 1600x1000, the game screen's shape) and the link card a shared link shows
//     (web/public/share.jpg, 1200x630, index.html's og:image);
//   - the README's banner (docs/banner.png, 1920x620) and its picture of the game (promo/features.jpg, six scenes
//     captioned in the port's words; the Flatpak's metainfo shows it too);
//   - and each at twice its size, the hero and the banner at 3840 wide, in art/ (its README).
// Run `node tools/u4-key-art.mjs` in web/. The JPEGs are made with macOS's sips, or ImageMagick.
import { execFileSync } from 'node:child_process';
import { readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { ICE, OUTLINE, PALE, ROOT, chromeText, fitText, plainText, writePng } from './ankh.mjs';
import { decodePng, encodePng, newImage } from './png.ts';
import { U4_GROUND, recolour } from './u4-ankh.ts';

const FONT = 'IM FELL English';
const SCREENS = join(ROOT, 'art/screens');
const screen = (name) => decodePng(readFileSync(join(SCREENS, `${name}.png`)));

/** The mosaic's top left on Britannia's map, and a square's size in it. */
const WORLD = { x: 59, y: 91, square: 64 };
/** Where the Avatar stands, at the gate of Lord British's castle. */
const AVATAR = { x: 86, y: 108 };

/** `img`'s pixels within (x, y, w, h), which must lie inside it. */
function crop(img, x, y, w, h) {
  if (x < 0 || y < 0 || x + w > img.width || y + h > img.height)
    throw new Error(`u4-key-art: (${x}, ${y}, ${w}, ${h}) is outside the ${img.width} by ${img.height} screen`);
  const out = newImage(w, h);
  for (let r = 0; r < h; r++) out.data.set(img.data.subarray(((y + r) * img.width + x) * 4, ((y + r) * img.width + x + w) * 4), r * w * 4);
  return out;
}

/** `src` laid over `dst` at (x, y). */
function paste(dst, src, x, y) {
  for (let r = 0; r < src.height; r++)
    dst.data.set(src.data.subarray(r * src.width * 4, (r + 1) * src.width * 4), ((y + r) * dst.width + x) * 4);
}

/** Britannia with the Avatar at the gate: the mosaic, the Avatar's square from his own view laid on it. */
const world = screen('world');
paste(
  world,
  crop(screen('avatar'), 5 * WORLD.square, 5 * WORLD.square, WORLD.square, WORLD.square),
  (AVATAR.x - WORLD.x) * WORLD.square,
  (AVATAR.y - WORLD.y) * WORLD.square,
);

/** Britannia's squares x0..x0+w-1, y0..y0+h-1, as a picture. */
const region = (x0, y0, w, h) =>
  crop(world, (x0 - WORLD.x) * WORLD.square, (y0 - WORLD.y) * WORLD.square, w * WORLD.square, h * WORLD.square);

/** A picture drawn at (x, y), `k` times its size, its pixels kept square and sharp. */
function pixels(img, x, y, k = 1) {
  const uri = `data:image/png;base64,${Buffer.from(encodePng(img)).toString('base64')}`;
  return `<image x="${x}" y="${y}" width="${img.width * k}" height="${img.height * k}" preserveAspectRatio="none" image-rendering="optimizeSpeed" href="${uri}"/>`;
}

/** The ground's colour drawn in from x0 (none) to x1 (all) across the picture, so words can stand on it. */
const shade = (id, w, h, x0, x1, top = 0.15) => `
  <defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${x0}" y1="0" x2="${x1}" y2="0">
    <stop offset="0" stop-color="${U4_GROUND}" stop-opacity="${top}"/><stop offset="1" stop-color="${U4_GROUND}" stop-opacity="0.97"/>
  </linearGradient></defs><rect width="${w}" height="${h}" fill="url(#${id})"/>`;

/** The same downward, from y0 to y1. */
const shadeDown = (id, w, h, y0, y1) => `
  <defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="${y0}" x2="0" y2="${y1}">
    <stop offset="0" stop-color="${U4_GROUND}" stop-opacity="0"/><stop offset="1" stop-color="${U4_GROUND}" stop-opacity="1"/>
  </linearGradient></defs><rect width="${w}" height="${h}" fill="url(#${id})"/>`;

/** Darkness drawn in from the edges, a little. */
const vignette = (id, w, h, strength = 0.55) => `
  <defs><radialGradient id="${id}" cx="${w / 2}" cy="${h / 2}" r="${Math.hypot(w, h) / 2}" gradientUnits="userSpaceOnUse">
    <stop offset="0.6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="${strength}"/>
  </radialGradient></defs><rect width="${w}" height="${h}" fill="url(#${id})"/>`;

/**
 * Under the subtitle, small: "1985 〜 2026" - the 1985 game, made again - in the subtitle's face and colour, outlined as
 * it is; its middle at x, its baseline at y, `size` its type. IM FELL has no wave dash, so the 〜 is drawn: one wave.
 */
function dateline(x, y, size) {
  const half = size * 0.5;
  const gap = half + size * 1.25;
  const year = (text, anchor, at) =>
    `<text x="${at}" y="${y}" font-family="${FONT}" font-size="${size}" text-anchor="${anchor}">${text}</text>`;
  const years = year('1985', 'end', x - gap) + year('2026', 'start', x + gap);
  const [mid, rise] = [y - size * 0.24, size * 0.09];
  const wave =
    `M${x - half} ${mid + rise * 0.4} C${x - half * 0.6} ${mid - rise * 1.6} ${x - half * 0.2} ${mid - rise} ${x} ${mid} ` +
    `S${x + half * 0.6} ${mid + rise * 1.6} ${x + half} ${mid - rise * 0.4}`;
  const line = (colour, width) => `<path d="${wave}" fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round"/>`;
  return `<g fill="${OUTLINE}" stroke="${OUTLINE}" stroke-width="${Math.max(2, size * 0.12)}" stroke-linejoin="round">${years}</g>
  ${line(OUTLINE, size * 0.08 + Math.max(2, size * 0.12))}<g fill="${PALE}">${years}</g>${line(PALE, size * 0.08)}`;
}

/** "Ultima IV" in the chrome, "Quest of the Avatar" under it, and the dateline: centred on x, the title's baseline y. */
function titles(id, x, y, width, tall, gap, subWidth, dated = true) {
  const size = fitText('Ultima IV', width, FONT, tall);
  const sub = fitText('Quest of the Avatar', subWidth, FONT, tall * 0.4);
  const subY = y + gap + sub * 0.7;
  return `${chromeText(id, 'Ultima IV', x, y, size, FONT)}${plainText('Quest of the Avatar', x, subY, sub, PALE, FONT)}${dated ? dateline(x, subY + sub * 0.95, sub * 0.6) : ''}`;
}

const svg = (w, h, body) =>
  recolour(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${body}</svg>`);
const ground = (w, h) => `<rect width="${w}" height="${h}" fill="${U4_GROUND}"/>`;

// The hero: no words (Steam's rule; it lays the logo over it, low on the left unless the player moves it). Britannia
// at twice the game's size, thirty squares across: Lord British's castle with the Avatar at its gate in Steam's safe
// area (the middle 860 by 380, x 1490-2350, y 430-810), the sea, the woods and the river round them.
const hero = svg(3840, 1240, `${ground(3840, 1240)}${pixels(region(71, 104, 30, 10), 0, -20, 2)}${vignette('hv', 3840, 1240, 0.5)}`);

// The logo Steam lays over the hero: the title and subtitle alone, on nothing (no dateline: Steam's rule, the name).
const logo = svg(1280, 720, titles('lt', 640, 400, 1120, 290, 70, 860, false));

// The README's banner: Britannia at twice the game's size, the castle and the Avatar to the left, the title on the
// right where the land is shaded into the ground.
const banner = svg(
  3840,
  1240,
  `${ground(3840, 1240)}${pixels(region(76, 104, 30, 10), 0, -20, 2)}${shade('ns', 3840, 1240, 1700, 2500, 0)}${vignette('nv', 3840, 1240, 0.45)}
  ${titles('nt', 3020, 640, 1250, 330, 90, 1000)}`,
);

// The boot screen, the game screen's shape (16:10): the castle and the Avatar to the left, the title to the right.
const boot = svg(
  1600,
  1000,
  `${ground(1600, 1000)}${pixels(region(82, 104, 13, 8), -96, -12, 2)}${shade('bs', 1600, 1000, 700, 1060, 0)}${vignette('bv', 1600, 1000, 0.45)}
  ${titles('bt', 1210, 470, 640, 170, 48, 520)}`,
);

// The link card (og:image, 1200x630): as the boot screen, the game's own size.
const share = svg(
  1200,
  630,
  `${ground(1200, 630)}${pixels(region(79, 103, 19, 10), -8, -5)}${shade('ss', 1200, 630, 520, 820, 0)}${vignette('sv', 1200, 630, 0.4)}
  ${titles('st', 900, 300, 500, 140, 32, 400)}`,
);

// The wide capsule (920x430): the castle and the Avatar to the left, the title to the right.
const wide = svg(
  920,
  430,
  `${ground(920, 430)}${pixels(region(82, 105, 15, 7), -20, -9)}${shade('ws', 920, 430, 380, 640, 0)}${vignette('wv', 920, 430, 0.4)}
  ${titles('wt', 680, 210, 380, 110, 26, 310)}`,
);

// The portrait capsule (600x900): Britannia above, the Avatar at the gate in the middle, fading into the ground under
// the title.
const capsule = svg(
  600,
  900,
  `${ground(600, 900)}${pixels(region(81, 101, 10, 10), -52, 0)}${shadeDown('cs', 600, 900, 470, 660)}${vignette('cv', 600, 900, 0.4)}
  ${titles('ct', 300, 790, 470, 110, 18, 380)}`,
);

/** An SVG drawn to a JPEG under the repository's root (`width` wide), by way of a PNG beside it. */
function writeJpeg(path, art, width) {
  const png = path.replace(/\.jpg$/, '.tmp.png');
  writePng(png, art, width);
  const [from, to] = [join(ROOT, png), join(ROOT, path)];
  try {
    execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '88', from, '--out', to], { stdio: 'ignore' });
  } catch {
    execFileSync('magick', [from, '-quality', '88', to], { stdio: 'ignore' });
  } finally {
    rmSync(from, { force: true });
  }
}

// The promotional sheet (promo/features.jpg, the README's and the metainfo's): six scenes, three by two, each the
// 500 by 500 of a view at the game's own size (its middle, or from the left where the party stands there), captioned
// in the port's words.
const SCENES = [
  ['avatar', 'Britannia in the Remastered look', 102],
  ['town', 'Towns, and their people about them', 102],
  ['castle', 'Castles and their guards, to talk to', 102],
  ['combat', 'Combat, the party against a band of foes', 102],
  ['dungeon', 'First-person dungeons, lit by torch', 102],
  ['dungeon-room', "A dungeon's rooms, each its own fight", 20],
];
const features = (() => {
  const [W, M, GAP, S] = [1560, 18, 12, 500];
  const top = 64;
  const row = S + 46;
  const text = (s, x, y, size, fill) => `<text x="${x}" y="${y}" font-family="${FONT}" font-size="${size}" fill="${fill}">${s}</text>`;
  let body = `<rect width="${W}" height="${top + 2 * row}" fill="#0B0D12"/>${text('Ultima IV: Quest of the Avatar, remade', M, 44, 34, ICE)}`;
  SCENES.forEach(([name, caption, left], i) => {
    const [x, y] = [M + (i % 3) * (S + GAP), top + Math.floor(i / 3) * row];
    body += pixels(crop(screen(name), left, 102, S, S), x, y) + text(caption, x, y + S + 28, 21, PALE);
  });
  return svg(W, top + 2 * row, body);
})();

// Where they are used, each at the size it is used at.
writePng('desktop/build/steam/capsule.png', capsule, 600);
writePng('desktop/build/steam/wide.png', wide, 920);
writePng('desktop/build/steam/hero.png', hero, 3840);
writePng('desktop/build/steam/logo.png', logo, 1280);
writeJpeg('web/public/boot.jpg', boot, 1600);
writeJpeg('web/public/share.jpg', share, 1200);
writePng('docs/banner.png', banner, 1920);
writeJpeg('promo/features.jpg', features, 1560);
// And at twice that (the hero and the banner at 3840 wide, Steam's own size), in art/.
writePng('art/capsule.png', capsule, 1200);
writePng('art/wide.png', wide, 1840);
writePng('art/hero.png', hero, 3840);
writePng('art/logo.png', logo, 2560);
writePng('art/boot.png', boot, 3200);
writePng('art/share.png', share, 2400);
writePng('art/banner.png', banner, 3840);
console.log(
  "Ultima IV's key art written: Steam's in desktop/build/steam, the boot screen, the link card, the banner, the promo sheet, and art/",
);
