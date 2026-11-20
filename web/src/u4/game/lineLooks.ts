/**
 * lineLooks.ts
 *
 * The line view below ground, machine by machine (`docs/u4-looks-audit.md` §3, "What the renderer needs per machine"):
 * one renderer (dungeonView.ts) and a table per look - its geometry (where the walls, doors, holes, ladders and things
 * stand at each depth), how a wall's face is filled (solid, the PC's; every other column lit, the Apple's and the
 * C64's), how a field's face is drawn (its tile, the PC's; random dots in its kind's colour, the Apple's; its kind's
 * colour filling it, the C64's) and its inks.
 *
 * The inks are EGA colour numbers, shown through the look's skin while the view is drawn (Skin.ink, fx.viewInk): PC
 * CGA's 3, 5 and 7 come out the CGA's cyan, magenta and light grey; the Upgrade's green, blue and grey its palette's.
 *
 * This file imports nothing of the game or the screen, so a look's own file (10b's Apple, 10c's C64) can import it and
 * the table that names every look (u4/ui/periodLooks.ts) can import that without a cycle.
 */

/** U4_3D.C's tables, by depth 0-3 (the walls' also 4 and 5), in the view's pixels (320x200, the view 8-0xB7). */
export interface LineGeometry {
  wallX0: number[];
  wallX1: number[];
  wallY0: number[];
  wallY1: number[];
  lDoorX0: number[];
  lDoorX1: number[];
  rDoorX0: number[];
  rDoorX1: number[];
  doorY0: number[];
  doorY0p: number[];
  doorY1: number[];
  doorY1p: number[];
  /** The holes above (and a ladder up's top) and below: D_2DAC, D_2DB0, D_2DB4, D_2DB8; x D_2DBC-D_2DC8. */
  holeTopY0: number[];
  holeTopY1: number[];
  holeBotY0: number[];
  holeBotY1: number[];
  holeX0: number[];
  holeX0p: number[];
  holeX1: number[];
  holeX1p: number[];
  ladderX0: number[];
  ladderX1: number[];
  /** A ladder's three rungs, up (D_2DD4-D_2DDC) and down (D_2DE0-D_2DE8), each by depth. */
  upRungs: number[][];
  downRungs: number[][];
  /** C_AC23's things by depth: where a tile is drawn, and how big (the thing sizes). */
  things: { x: number; y: number; w: number; h: number }[];
  /**
   * The view's middle: a ladder seen head-on is a pole at columns x and x + 1 down to (or up from) row y, and a ladder's
   * stiles run to row y (going down) or y - 1 (going up). The PC's 0x5F.
   */
  centre: { x: number; y: number };
}

/** U4_3D.C:9-38 (D_2D74-D_2DEB, pinned against the player's AVATAR.EXE), C_AC23's boxes (Gra_01's widths: CGA_DRV.ASM). */
export const PC_LINES: LineGeometry = {
  wallX0: [0x08, 0x28, 0x48, 0x58, 0x5f, 0x00],
  wallX1: [0xb7, 0x97, 0x77, 0x67, 0x60, 0x00],
  wallY0: [0x08, 0x28, 0x48, 0x58, 0x5f, 0x00],
  wallY1: [0xb7, 0x97, 0x77, 0x67, 0x60, 0x00],
  lDoorX0: [0x08, 0x30, 0x4c, 0x5a],
  lDoorX1: [0x18, 0x40, 0x54, 0x5c],
  rDoorX0: [0xb7, 0x8f, 0x72, 0x64],
  rDoorX1: [0xa7, 0x7f, 0x6a, 0x62],
  doorY0: [0x34, 0x48, 0x56, 0x5a],
  doorY0p: [0x3d, 0x51, 0x5b, 0x5f],
  doorY1: [0xb7, 0x8f, 0x73, 0x65],
  doorY1p: [0xa7, 0x7f, 0x6b, 0x62],
  holeTopY0: [0x08, 0x30, 0x4c, 0x5a],
  holeTopY1: [0x18, 0x40, 0x54, 0x5d],
  holeBotY0: [0xb7, 0x8f, 0x73, 0x65],
  holeBotY1: [0xa7, 0x7f, 0x6b, 0x62],
  holeX0: [0x35, 0x48, 0x55, 0x5c],
  holeX0p: [0x3c, 0x50, 0x5a, 0x5d],
  holeX1: [0x8b, 0x78, 0x6a, 0x62],
  holeX1p: [0x83, 0x70, 0x65, 0x61],
  ladderX0: [0x48, 0x54, 0x5c, 0x5f],
  ladderX1: [0x77, 0x6b, 0x63, 0x60],
  upRungs: [
    [0x10, 0x38, 0x50, 0x5d],
    [0x30, 0x48, 0x56, 0x5e],
    [0x50, 0x58, 0x5c, 0x5f],
  ],
  downRungs: [
    [0xaf, 0x87, 0x6f, 0x62],
    [0x8f, 0x77, 0x69, 0x61],
    [0x6f, 0x67, 0x63, 0x60],
  ],
  // Gra_01(tile, row, y, x / 4, widening): 48 rows thrice each, 32 twice, the tile itself (Gra_02), 8 of every other row.
  things: [
    { x: 0x50, y: 0x70, w: 32, h: 48 },
    { x: 0x50, y: 0x68, w: 32, h: 32 },
    { x: 0x58, y: 0x60, w: 16, h: 16 },
    { x: 0x58, y: 0x60, w: 16, h: 8 },
  ],
  centre: { x: 0x5f, y: 0x5f },
};

/** How a wall's face is filled: solid in its ink (the PC's), or every other column lit (the Apple's, the C64's). */
export type WallStyle = 'solid' | 'columns';

/**
 * How a field's face is drawn: its tile over the face (the PC's, C_A7F2); random dots of its kind's ink in a box, new
 * at each draw (the Apple's render_field); its kind's colour filling the box (the C64's).
 */
export type FieldStyle = 'tile' | 'dots' | 'colour';

/** A look's line view. */
export interface LineLook {
  geometry: LineGeometry;
  walls: WallStyle;
  /**
   * For 'columns' walls: whether column `x` of a face in ink `ink` (1 or 2, the faces by facing) is lit. None: by the
   * ink's parity, ((x + ink) & 1) === 0 - the two faces' columns apart, as the Apple's patterns a and b.
   */
  lit?: (x: number, ink: number) => boolean;
  /** Ink 0 black; 1 and 2 the faces by the facing's parity; 3 doors, ladders and holes. EGA colour numbers. */
  inks: [number, number, number, number];
  field: FieldStyle;
  /** The fields' inks by kind (poison, energy, fire, sleep), for 'dots' and 'colour'. EGA colour numbers. */
  fieldInks?: [number, number, number, number];
  /** A field's box at depth `e` (x0, y0, x1, y1, inclusive), for 'dots' and 'colour'; none, the face's own. */
  fieldBox?: (e: number) => [number, number, number, number];
  /** A face's last column drawn too (the C64's draw_wall, 10c); none, the walk stops short of it (Gra_18). */
  lastColumn?: boolean;
  /** The art's cell a thing or creature is drawn from below ground (the C64's in one colour, 10c); none, its tile. */
  thingTile?: (tile: number) => number;
  /**
   * For 'dots': whether column `x` may hold a dot of field kind `kind` (0-3). None: by the kind's parity,
   * (x & 1) === (kind & 1) - the Apple's masks 0x55 and 0xAA by kind, in the port's columns.
   */
  dotLit?: (x: number, kind: number) => boolean;
  /**
   * How a face's top and bottom edges step from column to column: 'together' on the bottom's error, the PC's Gra_18
   * (none: this); 'apart' each on its own, reaching its own end (the Apple's draw_wall, 10b).
   */
  edges?: 'together' | 'apart';
}

/** PC EGA: EGA.DRV's inks at 0x1F3 (green, blue, light grey), as Peer's dots (peer.ts VISION_COLOURS). */
export const PC_EGA: LineLook = {
  geometry: PC_LINES,
  walls: 'solid',
  inks: [0, 2, 1, 7],
  field: 'tile',
};

/**
 * PC CGA: the same AVATAR.EXE, Gra_18 taking colours 1-3 straight to the CGA's pixel values (CGA_DRV.ASM:68,
 * :1055-1060) - cyan, magenta, light grey: EGA 3, 5 and 7, which the CGA skin's ink shows as those three.
 */
export const PC_CGA: LineLook = { ...PC_EGA, inks: [0, 3, 5, 7] };

/**
 * Upgrade VGA: the Upgrade left the dungeon to EGA.DRV's drawing ("black, blue, white and green", its readme), so the
 * EGA's inks, shown in its palette's first sixteen by its skin.
 */
export const PC_VGA: LineLook = { ...PC_EGA };
