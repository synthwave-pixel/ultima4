/**
 * c64Lines.ts
 *
 * The C64's line view below ground (plan 10c; `docs/u4-looks-audit.md` §3 "The C64", the owner's answer 4(b)).
 *
 * Like lineLooks.ts this file imports nothing of the game or the screen but types, so the C64 look's own file
 * (u4/ui/c64Look.ts) and the table that names every look (u4/ui/periodLooks.ts) can both import it.
 */

/**
 * Where the C64 look's art keeps each tile in the line view's one colour (cell ONE_COLOUR + tile): the C64 drew a thing
 * or a creature below ground as its tile's bits in the view's colour cells, not in the tile's own colour.
 */
export const ONE_COLOUR = 0x200;
