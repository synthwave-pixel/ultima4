/**
 * c64Lines.ts
 *
 * The C64's line view below ground (plan 10c; `docs/u4-looks-audit.md` §3 "The C64", the owner's answer 4(b)): the
 * C64 remaster's dungeon.s tables and column drawing, less the remaster's own changes.
 *
 * Like lineLooks.ts this file imports nothing of the game or the screen but types, so the C64 look's own file
 * (u4/ui/c64Look.ts) and the table that names every look (u4/ui/periodLooks.ts) can both import it.
 */

import type { LineGeometry, LineLook } from './lineLooks.ts';

/**
 * Where the C64 look's art keeps each tile in the line view's one colour (cell ONE_COLOUR + tile): the C64 drew a thing
 * or a creature below ground as its tile's bits in the view's colour cells, not in the tile's own colour.
 */
export const ONE_COLOUR = 0x200;

/**
 * Whether the C64 look's art, with its one-colour cells, has been made (c64Look.ts c64Made): the screen keeps it once
 * made, and draws it whenever the C64 look is chosen. Till then - its sheet still being fetched, or not to be had -
 * the screen draws the look before, which has no such cells, so a thing is drawn from its own tile there.
 */
export const oneColour = { made: false };

/** Laid into the port's view: the C64's x is its view's own (set_pixel adds 8, its first column), its y the screen's. */
const IN = 8;
const x8 = (xs: number[]): number[] => xs.map((x) => x + IN);

/**
 * The C64 remaster's dungeon.s tables (:2038-2093) and its things' places (draw_tile_3x, _2x, _1x, _half: columns 9,
 * 10, 11 and 11 and a half, rows $88, $70, $60, $60). The walls, the holes' rows and the rungs are the PC's own numbers;
 * the doors, the holes' columns and the ladders' differ by a pixel or a few. 1985's own C64 code is on the Underworld
 * side, not in hand: these are unchecked against it (docs/fixing-1985.md).
 */
export const C64_LINES: LineGeometry = {
  wallX0: [...x8([0, 32, 64, 80, 87]), 0],
  wallX1: [...x8([175, 143, 111, 95, 88]), 0],
  wallY0: [8, 40, 72, 88, 95, 0],
  wallY1: [183, 151, 119, 103, 96, 0],
  lDoorX0: x8([0, 39, 67, 82]),
  lDoorX1: x8([18, 57, 76, 84]),
  rDoorX0: x8([175, 136, 108, 93]),
  rDoorX1: x8([157, 118, 99, 91]),
  doorY0: [52, 72, 86, 94],
  doorY0p: [61, 81, 91, 95],
  doorY1: [183, 144, 116, 101],
  doorY1p: [165, 126, 107, 99],
  holeTopY0: [8, 48, 76, 90],
  holeTopY1: [24, 64, 84, 93],
  holeBotY0: [183, 143, 115, 101],
  holeBotY1: [167, 127, 107, 98],
  holeX0: x8([46 + 3, 63 + 3, 75 + 3, 81 + 3]),
  holeX0p: x8([53 + 3, 70 + 3, 79 + 3, 82 + 3]),
  holeX1: x8([122 + 3, 105 + 3, 93 + 3, 86 + 3]),
  holeX1p: x8([115 + 3, 98 + 3, 89 + 3, 85 + 3]),
  ladderX0: x8([63 + 3, 74 + 3, 81 + 3, 83 + 3]),
  ladderX1: x8([104 + 3, 94 + 3, 87 + 3, 84 + 3]),
  upRungs: [
    [16, 56, 80, 93],
    [48, 72, 86, 94],
    [80, 88, 92, 95],
  ],
  downRungs: [
    [175, 135, 111, 98],
    [143, 119, 105, 97],
    [111, 103, 99, 96],
  ],
  things: [
    { x: 72, y: 136, w: 48, h: 48 },
    { x: 80, y: 112, w: 32, h: 32 },
    { x: 88, y: 96, w: 16, h: 16 },
    { x: 92, y: 96, w: 8, h: 8 },
  ],
  // The pole at $57 (and the next column); a ladder up's to row $5F, down's from $60 - the port's one centre row takes
  // $60, so three of the four ends are the C64's (a pole up runs a row further).
  centre: { x: 0x57 + IN, y: 0x60 },
};

/**
 * The C64's line view: every other column of a face lit (set_or_clear_column), the faces told apart by which columns -
 * the port's inks 1 and 2 are the C64's patterns a and b once its north-first facing is turned to the PC's west-first,
 * so the default parity is the C64's; its faces walked as draw_wall walks them (each edge on its own, its last column drawn); all in the view's one colour, light
 * grey (the C64's colour numbers: the C64 look's skin shows its sixteen in their own order); a field the face's cells
 * in the field's own colour (the C64's tile colours for 0x44-0x47), lit at random on every other column
 * (render_field's `getrand & $55`); a thing or creature its tile lit in the view's colour (ONE_COLOUR). Not the
 * remaster's things in colour, nor its greys as the torch burns out (its Changelog's own changes).
 */
export const C64: LineLook = {
  geometry: C64_LINES,
  walls: 'columns',
  edges: 'apart',
  lastColumn: true,
  inks: [0, 15, 15, 15],
  field: 'dots',
  fieldInks: [5, 6, 8, 4],
  dotLit: (x) => (x & 1) === 1,
  thingTile: (tile) => (oneColour.made ? ONE_COLOUR + tile : tile),
};
