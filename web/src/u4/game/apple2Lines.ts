/**
 * apple2Lines.ts
 *
 * The Apple II's line dungeon (plan 10b; `docs/u4-looks-audit.md` §3 "The Apple II (DNGD.s)"), for the line view's
 * renderer (dungeonView.ts) as a LineLook (lineLooks.ts): DNGD's own tables - u4remasteredA2's `underworld/DNGD.s`,
 * checked against the Underworld disk's DNGD by tests/u4/apple2Lines.test.ts - laid into the port's view.
 *
 * The Apple's view is 154 pixels across (screen bytes 1-22, seven pixels each, from x 7) and 176 down (rows 8-0xB7);
 * the port's is 176 square from (8, 8). Its x is laid in at 8/7 (appleX), its y as it is. Laid in, its walls are the
 * PC's (U4_3D.C's) to the pixel; its doors, holes and ladders a pixel or two off them.
 *
 * DNGD draws a face a column at a time, every other column lit with the palette bit set (set_with_color): pattern b
 * (the face ahead, an opening's far face) on the even columns facing north or south and the odd ones facing east or
 * west, pattern a (a wall beside) the other way - blue and orange. A colour monitor shows a run of alternate columns
 * as its colour, solid (the hi-res colour rule, the tiles'); a monochrome one shows the columns. A door is every
 * column lit (white), a doorway underfoot cleared; ladders and holes are white lines. A field is random bytes in a
 * box, masked by kind (render_field: poison and fire the odd columns, energy and sleep the even; the palette bit for
 * energy and fire) - green, blue, orange, violet. Things and creatures are the Apple's own tiles (the look's art) at
 * its four sizes (draw_sprite_0-3). Each of a face's edges is stepped on its own error (draw_wall's top and bottom).
 */

import { PC_LINES, type LineGeometry, type LineLook } from './lineLooks.ts';

/** DNGD.s's tables, by its names: x in the Apple's pixels (field_x1/x2 in screen bytes), y in rows; by depth. */
export const DNGD_TABLES = {
  wall_left_x: [0x07, 0x23, 0x3f, 0x4d, 0x53],
  wall_right_x: [0xa0, 0x84, 0x68, 0x5a, 0x54],
  wall_top_y: [0x08, 0x28, 0x48, 0x58, 0x5f],
  wall_bottom_y: [0xb7, 0x97, 0x77, 0x67, 0x60],
  door_left_start_x: [0x07, 0x2a, 0x43, 0x4f],
  door_left_end_x: [0x15, 0x38, 0x4a, 0x51],
  door_right_start_x: [0xa0, 0x7d, 0x64, 0x58],
  door_right_end_x: [0x92, 0x6f, 0x5d, 0x56],
  door_top_start_y: [0x34, 0x48, 0x56, 0x5a],
  door_top_end_y: [0x3d, 0x51, 0x5b, 0x5f],
  door_bottom_start_y: [0xb7, 0x8f, 0x73, 0x65],
  door_bottom_end_y: [0xa7, 0x7f, 0x6b, 0x62],
  ceiling_hole_top_y: [0x08, 0x30, 0x4c, 0x5a],
  ceiling_hole_bottom_y: [0x18, 0x40, 0x54, 0x5d],
  floor_hole_bottom_y: [0xb7, 0x8f, 0x73, 0x65],
  floor_hole_top_y: [0xa7, 0x7f, 0x6b, 0x62],
  hole_bottom_left_x: [0x2e, 0x3f, 0x4b, 0x51],
  hole_top_left_x: [0x35, 0x46, 0x4f, 0x52],
  hole_bottom_right_x: [0x7a, 0x69, 0x5d, 0x56],
  hole_top_right_x: [0x73, 0x62, 0x59, 0x55],
  ladder_left_x: [0x3f, 0x4a, 0x51, 0x53],
  ladder_right_x: [0x68, 0x5e, 0x57, 0x54],
  ladder_up_top_rung_y: [0x10, 0x38, 0x50, 0x5d],
  ladder_up_middle_rung_y: [0x30, 0x48, 0x56, 0x5e],
  ladder_up_bottom_rung_y: [0x50, 0x58, 0x5c, 0x5f],
  ladder_down_top_rung_y: [0xaf, 0x87, 0x6f, 0x62],
  ladder_down_middle_rung_y: [0x8f, 0x77, 0x69, 0x61],
  ladder_down_bottom_rung_y: [0x6f, 0x67, 0x63, 0x60],
  field_y1: [0x08, 0x28, 0x48, 0x58],
  field_y2: [0xb7, 0x97, 0x77, 0x67],
  field_x1: [0x01, 0x05, 0x09, 0x0b],
  field_x2: [0x16, 0x12, 0x0e, 0x0c],
} as const;

/** The Apple's column `a` (0-279) in the port's view: its 154 columns from 7 laid into 176 from 8. */
export const appleX = (a: number): number => Math.round(8 + ((a - 7) * 8) / 7);

const T = DNGD_TABLES;
const xs = (t: readonly number[]): number[] => t.map(appleX);

/**
 * DNGD's geometry in the port's view. The sprites (draw_sprite_0-3): screen byte 0x0A (x 70) four bytes wide, a
 * source line four times from row 0x70 and twice from 0x68; byte 0x0B (x 77) two bytes, each line once from 0x60 and
 * every other line from 0x60. A ladder seen head-on is a pole at x 0x53-0x54 to row 0x5F.
 */
export const APPLE_LINES: LineGeometry = {
  wallX0: [...xs(T.wall_left_x), 0],
  wallX1: [...xs(T.wall_right_x), 0],
  wallY0: [...T.wall_top_y],
  wallY1: [...T.wall_bottom_y],
  lDoorX0: xs(T.door_left_start_x),
  lDoorX1: xs(T.door_left_end_x),
  rDoorX0: xs(T.door_right_start_x),
  rDoorX1: xs(T.door_right_end_x),
  doorY0: [...T.door_top_start_y],
  doorY0p: [...T.door_top_end_y],
  doorY1: [...T.door_bottom_start_y],
  doorY1p: [...T.door_bottom_end_y],
  holeTopY0: [...T.ceiling_hole_top_y],
  holeTopY1: [...T.ceiling_hole_bottom_y],
  holeBotY0: [...T.floor_hole_bottom_y],
  holeBotY1: [...T.floor_hole_top_y],
  holeX0: xs(T.hole_bottom_left_x),
  holeX0p: xs(T.hole_top_left_x),
  holeX1: xs(T.hole_bottom_right_x),
  holeX1p: xs(T.hole_top_right_x),
  ladderX0: xs(T.ladder_left_x),
  ladderX1: xs(T.ladder_right_x),
  upRungs: [[...T.ladder_up_top_rung_y], [...T.ladder_up_middle_rung_y], [...T.ladder_up_bottom_rung_y]],
  downRungs: [[...T.ladder_down_top_rung_y], [...T.ladder_down_middle_rung_y], [...T.ladder_down_bottom_rung_y]],
  things: [
    { x: appleX(0x0a * 7), y: 0x70, w: 32, h: 64 },
    { x: appleX(0x0a * 7), y: 0x68, w: 32, h: 32 },
    { x: appleX(0x0b * 7), y: 0x60, w: 16, h: 16 },
    { x: appleX(0x0b * 7), y: 0x60, w: 16, h: 8 },
  ],
  centre: { x: appleX(0x53), y: PC_LINES.centre.y },
};

/** render_field's box at depth `e`: screen bytes field_x1 to field_x2 (their last pixel's right edge), rows y1 to y2. */
const fieldBox = (e: number): [number, number, number, number] => [
  appleX(T.field_x1[e] * 7),
  T.field_y1[e],
  appleX(T.field_x2[e] * 7 + 7) - 1,
  T.field_y2[e],
];

/**
 * Apple Color: a face ahead (ink 2 facing north or south, as the port's painter has it) blue and one beside orange
 * (EGA 9 and 12, the Apple skin's blue and orange), solid as a colour monitor showed alternate columns; doors,
 * ladders and holes white (15); the fields poison green (10), energy blue (9), fire orange (12), sleep violet (13).
 */
export const APPLE_COLOUR: LineLook = {
  geometry: APPLE_LINES,
  walls: 'solid',
  inks: [0, 12, 9, 15],
  field: 'dots',
  fieldInks: [10, 9, 12, 13],
  fieldBox,
  edges: 'apart',
};

/** The //e's and //c's monitors: the same, every other column of a face lit (its skin's ink the monitor's colour). */
export const APPLE_MONO: LineLook = { ...APPLE_COLOUR, walls: 'columns' };
