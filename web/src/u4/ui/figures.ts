/**
 * figures.ts
 *
 * Ultima IV's own mirror figures (the owner's, 2026-12-07; docs/superpowers/specs/2026-12-07-u4-figures-design.md): the
 * druid, the tinker, the paladin and the ranger - the trades Ultima V has no figure for, which walked as its Avatar -
 * and two women's figures, a gown and a dress. Each four walking frames in cells of its own from FIGURE_CELLS_AT
 * (remastered.ts puts them there); added to the mirror's figures after Ultima V's five as this module loads, so a saved
 * look naming one keeps it (appearance.ts addFigures).
 *
 * The four trades are built from Ultima V's own figures (the owner, 2026-12-07: they should stand and walk as Ultima
 * V's do, straight on and turning at the hip): the druid from the bard, his lute taken away, his legs closed in a robe
 * to the ankle and a staff with a snake about it in his right hand; the tinker the townsman with a hammer in his right
 * hand, swung as the fighter swings his sword; the paladin the fighter with a plain shield, flat on top and pointed
 * below, for the round one; the ranger the fighter with a bow for the shield and no sword, turned to carry it in his
 * right hand. Their regions are Ultima V's, changed with them (derive). The gown and the dress are drawn as new art
 * (tools/art/u4newTiles.ts, newArt.ts NEW_FIGURES), their regions worked out from their colours (figureMask). The
 * mirror dresses each through a mask of its regions (avatarRegions.ts addMask).
 */

import { addFigures, type Figure } from '../../game/appearance.ts';
import { labels, type Region } from '../../ui/avatarRegions.ts';
import { indices } from '../../ui/originals.ts';
import { NEW_FIGURES } from './newArt.ts';

/** The first cell of the six figures' (four each): fixed, as a figure's base is (no other cell of Ultima IV's reaches it). */
export const FIGURE_CELLS_AT = 0x340;

/** The six as the mirror lists them, after Ultima V's five. */
export const U4_FIGURES: readonly Figure[] = NEW_FIGURES.map((f, k) => ({ name: f.name, base: FIGURE_CELLS_AT + 4 * k }));

addFigures(U4_FIGURES);

/** A box: x0, x1, y0, y1, inclusive. */
type Box = readonly [number, number, number, number];

/**
 * A region's rule: `colours` are `region` within `box` (the whole square where none), outside every `unless` box, in
 * the `frames` listed (all where none). The first rule a pixel meets is its region; one it meets none of is as drawn.
 */
interface RegionRule {
  region: Exclude<Region, '.'>;
  colours: readonly number[];
  frames?: readonly number[];
  box?: Box;
  unless?: readonly Box[];
}

/** The drawn figures' rules (tools/art/u4newTiles.ts draws them so), by name. */
export const FIGURE_REGIONS: Readonly<Record<string, readonly RegionRule[]>> = {
  // The gown: the long yellow hair, the face and hands, the gown, its gold bodice and hem the trim.
  Gown: [
    { region: 'h', colours: [14], box: [0, 15, 0, 4] },
    { region: 's', colours: [6] },
    { region: 'm', colours: [5, 13] },
    { region: 't', colours: [14] },
  ],
  // The dress: the dark hair, the face and arms, the blue dress, the white apron the trim; the shoes as drawn.
  Dress: [
    { region: 'h', colours: [8], box: [0, 15, 0, 4] },
    { region: 's', colours: [6] },
    { region: 'm', colours: [1, 9] },
    { region: 't', colours: [15] },
  ],
};

const inside = (b: Box, x: number, y: number): boolean => x >= b[0] && x <= b[1] && y >= b[2] && y <= b[3];

/**
 * Drawn figure `name`'s frame `frame` (0 to 3) masked by FIGURE_REGIONS from `px`, its 256 EGA colours: sixteen rows of
 * sixteen, a region's letter, `.` as drawn, a space where it is black (see-through), as avatarRegions.ts MASKS has them.
 */
export function figureMask(px: Uint8Array, name: string, frame: number): string[] {
  const rules = FIGURE_REGIONS[name];
  const at = (i: number): string => {
    const c = px[i];
    if (c === 0) return ' ';
    const [x, y] = [i & 15, i >> 4];
    const r = rules.find(
      (r) =>
        r.colours.includes(c) &&
        (!r.frames || r.frames.includes(frame)) &&
        (!r.box || inside(r.box, x, y)) &&
        !r.unless?.some((b) => inside(b, x, y)),
    );
    return r?.region ?? '.';
  };
  return Array.from({ length: 16 }, (_, y) => Array.from({ length: 16 }, (_, x) => at(y * 16 + x)).join(''));
}

// --- The four built from Ultima V's ---------------------------------------------------------------------------------

/** A frame being built: its EGA colours and its regions, a pair to a pixel. */
interface Frame {
  px: Uint8Array;
  lab: Region[];
}

/** EGA colours by letter, as the art tool draws them (tools/art/u4newTiles.ts): a space in a sprite leaves the pixel be. */
const EGA = '.bgcrmnlpBGCRMyw';
const [GREEN, LIGHT_GREEN, YELLOW] = [2, 10, 14];

/**
 * `sprite` laid on `f` with its top left at (`x0`, `y0`), each pixel in its region (`region`, by colour); `under`, only
 * where `f` is see-through - behind what is drawn there.
 */
function stamp(f: Frame, sprite: readonly string[], x0: number, y0: number, region: (c: number) => Region, under = false): void {
  sprite.forEach((row, dy) =>
    [...row].forEach((ch, dx) => {
      const [x, y] = [x0 + dx, y0 + dy];
      if (ch === ' ' || x < 0 || x > 15 || y < 0 || y > 15) return;
      const i = y * 16 + x;
      if (under && f.px[i] !== 0) return;
      const c = EGA.indexOf(ch);
      f.px[i] = c;
      f.lab[i] = region(c);
    }),
  );
}

/** `f` turned left to right. */
function mirror(f: Frame): void {
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 8; x++) {
      const [i, j] = [y * 16 + x, y * 16 + 15 - x];
      [f.px[i], f.px[j]] = [f.px[j], f.px[i]];
      [f.lab[i], f.lab[j]] = [f.lab[j], f.lab[i]];
    }
}

/** Every pixel of `f` in region `r` taken away (see-through). */
function clear(f: Frame, r: Region): void {
  f.lab.forEach((l, i) => {
    if (l === r && f.px[i] !== 0) [f.px[i], f.lab[i]] = [0, '.'];
  });
}

/** The paladin's shield: flat on top, pointed below, plain plate (the owner: no marks on it), lit from the left. */
const SHIELD = ['wwwwww', 'wlllll', 'wllllp', 'wllllp', 'wllllp', ' wllp ', ' wlpp ', '  pp  '];
/** Where it sits in each frame: the round one's place (the fighter's walk takes it a pixel right in his second). */
const SHIELD_AT: readonly (readonly [number, number])[] = [
  [0, 4],
  [1, 4],
  [0, 4],
  [0, 4],
];

/**
 * The ranger's bow, held out from the shoulder by its grip, its string (dark, so the arm does not cross it as a bar)
 * toward him; the arm one sleeve wide, the hand on the grip.
 */
const BOW = ['  np  ', ' n p  ', ' n p  ', 'n  p  ', 'n  p  ', 'nnllll', 'n  p  ', 'n  p  ', ' n p  ', ' n p  ', '  np  '];
const BOW_AT: readonly (readonly [number, number])[] = [
  [0, 1],
  [1, 1],
  [0, 1],
  [0, 0],
];

/**
 * The tinker's hammer in his right hand, swung through his walk as the fighter swings his sword: held up, thrust
 * forward, hanging down, rising again. Each frame's sprite and its top left.
 */
const HAMMER: readonly (readonly [readonly string[], number, number])[] = [
  [['lwl', 'ppp', ' n ', ' n ', ' n '], 12, 5],
  [[' w', 'nl', ' p'], 14, 9],
  [[' n ', ' n ', 'lwl', 'ppp'], 11, 11],
  [[' lw', ' pp', ' n ', 'n  '], 13, 6],
];

/**
 * The fighter's sword, by frame, taken from the ranger (the owner: the bow alone): its blade, guard and pommel. In his
 * second frame he carries it across his body, its blade over his belt: there the belt is drawn in its place (BELT).
 */
const SWORD: readonly (readonly (readonly [number, number])[])[] = [
  [
    [13, 0],
    [13, 1],
    [13, 2],
    [13, 3],
    [13, 4],
    [13, 5],
    [12, 6],
    [14, 6],
    [13, 9],
  ],
  [
    [11, 7],
    [11, 8],
    [11, 9],
    [12, 8],
    [13, 8],
    [14, 8],
  ],
  [
    [12, 10],
    [13, 10],
    [14, 10],
    [13, 11],
    [13, 12],
    [13, 13],
    [13, 14],
    [13, 15],
  ],
  [
    [15, 0],
    [15, 1],
    [14, 2],
    [14, 3],
    [13, 4],
    [13, 5],
    [12, 6],
    [11, 6],
    [13, 7],
    [12, 9],
  ],
];
const BELT: readonly (readonly [number, number])[] = [
  [7, 8],
  [8, 8],
  [9, 8],
  [10, 8],
];

/** The druid's staff (column 1) and the snake wound about it, its head and red tongue at the top: behind his hand. */
const STAFF = [' Gg', ' GR', 'gn ', ' G ', ' ng', ' G ', 'gn ', ...Array<string>(9).fill(' n ')];

/**
 * The bard made a druid: his hat a hood of the robe's green; what he carries taken away, the hands that held it kept as
 * skin; the rest of his body the robe, his legs closed in it to the ankle, its hem the trim; the staff behind his right
 * hand.
 */
function druid(f: Frame): void {
  const { px, lab } = f;
  for (let i = 0; i < 256; i++) {
    const [x, y, c] = [i & 15, i >> 4, px[i]];
    if (c === 0) continue;
    if (lab[i] === 'g') [px[i], lab[i]] = [c === EGA.indexOf('p') ? GREEN : LIGHT_GREEN, 'm'];
    else if (lab[i] !== '.') continue;
    else if (x < 5 || (x > 12 && y < 10)) [px[i], lab[i]] = c === EGA.indexOf('n') ? [c, 's'] : [0, '.'];
    else if (y >= 3 && y <= 9) [px[i], lab[i]] = ['pnr'.includes(EGA[c]) ? GREEN : LIGHT_GREEN, 'm'];
  }
  for (let y = 10; y <= 14; y++) {
    const xs = [5, 6, 7, 8, 9, 10, 11, 12].filter((x) => px[y * 16 + x]);
    if (!xs.length) continue;
    const [lo, hi] = [xs[0], xs.at(-1)!];
    for (let x = lo; x <= hi; x++)
      [px[y * 16 + x], lab[y * 16 + x]] = y === 14 ? [YELLOW, 't'] : [x <= (lo + hi) >> 1 ? GREEN : LIGHT_GREEN, 'm'];
  }
  stamp(f, STAFF, 13, 0, () => '.', true);
}

/** How each of the four is made from its Ultima V figure's frame `k`. */
const DERIVE: Readonly<Record<string, (f: Frame, k: number) => void>> = {
  Druid: druid,
  Tinker: (f, k) => stamp(f, ...HAMMER[k], () => '.'),
  Paladin: (f, k) => {
    clear(f, 't');
    stamp(f, SHIELD, ...SHIELD_AT[k], () => 't');
  },
  Ranger: (f, k) => {
    clear(f, 't');
    for (const [x, y] of SWORD[k]) [f.px[y * 16 + x], f.lab[y * 16 + x]] = [0, '.'];
    if (k === 1) for (const [x, y] of BELT) [f.px[y * 16 + x], f.lab[y * 16 + x]] = [EGA.indexOf('p'), 'm'];
    stamp(f, BOW, ...BOW_AT[k], (c) => (c === EGA.indexOf('l') ? 'm' : '.'));
    mirror(f);
  },
};

/**
 * Figure `name`'s four frames (newArt.ts NEW_FIGURES `from`) built from its Ultima V figure's in `tiles` (the baked
 * tiles, by Ultima V's numbers): each frame's 256 EGA colours and its mask (as figureMask's).
 */
export function derive(tiles: Uint8Array, name: string): { px: Uint8Array; mask: string[] }[] {
  const from = NEW_FIGURES.find((f) => f.name === name)?.from;
  if (from === undefined) throw new Error(`figures: ${name} is not built from Ultima V's`);
  return [0, 1, 2, 3].map((k) => {
    const f: Frame = { px: indices(tiles, from + k), lab: labels(tiles, from, k) };
    DERIVE[name](f, k);
    const mask = Array.from({ length: 16 }, (_, y) =>
      Array.from({ length: 16 }, (_, x) => (f.px[y * 16 + x] ? f.lab[y * 16 + x] : ' ')).join(''),
    );
    return { px: f.px, mask };
  });
}

/** EGA colours `px` (256) packed two to a byte, the left pixel high, as the tiles hold them. */
export function packed(px: Uint8Array): Uint8Array {
  return Uint8Array.from({ length: 128 }, (_, i) => (px[2 * i] << 4) | px[2 * i + 1]);
}
