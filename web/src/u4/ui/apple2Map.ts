/**
 * apple2Map.ts
 *
 * The Apple II's art for Ultima IV (plan 10b; `docs/u4-looks-audit.md` §1, §5), in one readable place: which of the
 * Apple's tiles draws each of Ultima IV's, the sheets the tool writes them to, how the Apple's hi-res bytes are seen,
 * and which tiles the Apple moved and how (SUBS.s). The tool (tools/art/u4apple2.ts) reads the map when it writes the
 * sheets; the looks (apple2Look.ts) read the rest. To draw a tile from another of the Apple's: add it to
 * TILE_OVERRIDES and run `npm run u4apple2` (from web/).
 *
 * The Apple numbers its 256 tiles as the PC does (u4remasteredA2's include/tiles.i), so the map is the identity but
 * where TILE_OVERRIDES says otherwise. Each tile is SHP0's and SHP1's bytes (the left and right seven pixels) at
 * `line * 256 + tile`, sixteen lines, the low bit of a byte its leftmost pixel and the high bit its palette.
 */

/** The sheets in public/graphics/: the tiles in the Apple's colours, and their lit bits alone (white on black). */
export const APPLE2_TILES_FILE = 'apple2-u4-tiles.png';
export const APPLE2_MONO_FILE = 'apple2-u4-mono.png';
/**
 * The title's two hi-res pages (tools/art/u4apple2.ts), 280 by 384: BGND (its picture) above ANIM (the creatures'
 * frames), each pixel black where dark, white where lit in a byte of palette 0, yellow where lit in a byte of palette 1.
 */
export const APPLE2_TITLE_FILE = 'apple2-u4-title.png';
/** A palette 1 byte's lit pixel on the title's sheet. */
export const TITLE_HIGH = 0xffff00;

/** A tile in the sheets: fourteen of the Apple's pixels across, sixteen down, 32 tiles to a row. */
export const APPLE_W = 14;
export const APPLE_H = 16;
export const APPLE_COLUMNS = 32;

/** Ultima IV's tile -> the Apple tile drawn for it, where they are not the same number. None: the Apple's own. */
export const TILE_OVERRIDES: ReadonlyMap<number, number> = new Map<number, number>([]);

/** The Apple tile drawn for Ultima IV's tile `t` (0-255). */
export const APPLE_TILE_OF = (t: number): number => TILE_OVERRIDES.get(t) ?? t;

/** The Apple II's hi-res colours (0xRRGGBB), as Ultima V's tools/art/apple2.ts and ui/skins.ts APPLE_PALETTE. */
export const BLACK = 0x000000;
export const WHITE = 0xffffff;
export const BLUE = 0x15cffd;
export const ORANGE = 0xff6a3c;
export const GREEN = 0x14f53c;
export const VIOLET = 0xff44fd;

/** The colour of a lit pixel alone at column `x` of a tile (drawn from an odd screen byte), its byte's palette `high`. */
const hue = (x: number, high: number): number => (high ? (x % 2 ? BLUE : ORANGE) : x % 2 ? VIOLET : GREEN);

/**
 * A tile's row (two hi-res bytes) as a colour monitor showed it, Ultima V's rule (tools/art/apple2.ts row): a pixel
 * lit beside another lit is white, one lit alone its column's colour, and a dark pixel between two lit alone takes
 * their colour, as a run of alternate pixels is seen as one colour. Fourteen colours (0xRRGGBB).
 */
export function hiresRow(b0: number, b1: number): number[] {
  return hiresColours(
    bitsOf(b0, b1),
    Array.from({ length: APPLE_W }, (_, x) => (x < 7 ? b0 : b1) >> 7),
  );
}

/**
 * A run of hi-res pixels as a colour monitor showed them (hiresRow's rule): `lit` 1 where lit, `high` each pixel's
 * byte's palette bit, `x0` the run's first column on the screen (its colours alternate by column). 0xRRGGBB each.
 */
export function hiresColours(lit: ArrayLike<number>, high: ArrayLike<number>, x0 = 0): number[] {
  const on = (x: number): boolean => x >= 0 && x < lit.length && lit[x] === 1;
  return Array.from({ length: lit.length }, (_, x) => {
    if (on(x)) return on(x - 1) || on(x + 1) ? WHITE : hue(x0 + x, high[x]);
    return on(x - 1) && on(x + 1) && !on(x - 2) && !on(x + 2) ? hue(x0 + x - 1, high[x - 1]) : BLACK;
  });
}

/** A row's lit bits as a monochrome monitor showed them: fourteen, 1 lit, the low bit of each byte leftmost. */
export function bitsOf(b0: number, b1: number): number[] {
  return Array.from({ length: APPLE_W }, (_, x) => (x < 7 ? b0 >> x : b1 >> (x - 7)) & 1);
}

/** What the Apple moved (SUBS.s): the water and lava a line down a tick (scroll_tiles) - deep, coast, shallow, lava. */
export const SCROLLS: readonly number[] = [0x00, 0x01, 0x02, 0x4c];

/** The four fields, poison, energy, fire, sleep: new random dots each tick (animate_fields). */
export const FIELDS: readonly number[] = [0x44, 0x45, 0x46, 0x47];

/** The campfire, flickering in random bits under the altar's (animate_fields' tile_camp_fire, tile_altar). */
export const CAMPFIRE = 0x4b;
export const ALTAR = 0x4a;

/** A flag: two rows of a tile's halves (0 SHP0's, 1 SHP1's) swapped at random each tick (animate_flags). */
export interface Flag {
  tile: number;
  rows: [number, number];
  halves: number[];
}
export const FLAGS: readonly Flag[] = [
  { tile: 0x0a, rows: [3, 4], halves: [0] }, // the towne
  { tile: 0x0b, rows: [1, 2], halves: [1] }, // the castle
  { tile: 0x12, rows: [2, 3], halves: [0, 1] }, // the ship, east
  { tile: 0x10, rows: [2, 3], halves: [0, 1] }, // the ship, west
  { tile: 0x0e, rows: [1, 2], halves: [0] }, // Lord British's castle
];
