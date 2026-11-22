/**
 * u4-ankh.ts
 *
 * Ultima IV's colours for the port's drawings (tools/u4-icons.mjs, tools/u4-key-art.mjs): the ankh and the lettering
 * that tools/ankh.mjs draws in the chrome of Ultima V's box, drawn instead in colours after the EGA palette Ultima
 * IV's PC version draws in - its yellow running down to its brown, on its blue taken nearly to black. The drawing is
 * ankh.mjs's, the port's own (no Ultima IV release's ankh or lettering); only its colours change, by `recolour` over
 * the SVG it writes, so Ultima V's tools stay as ultima5 has them.
 */

/** The ankh's and the lettering's gold: the chrome's bright band, after EGA's yellow. */
export const U4_GOLD = '#FFD84A';
/** The ground: after EGA's blue, nearly black (the icon's tile, Android's adaptive background and launch screen). */
export const U4_GROUND = '#00062A';

/** Ultima V's colour in ankh.mjs (its name there) -> Ultima IV's. */
const COLOURS: Record<string, string> = {
  '#E4F5F7': '#FFFFE0', // ICE: the top of the chrome, a white with yellow in it
  '#A3DDF0': '#FFEE99', // PALE: the subtitle's colour, and the chrome's light at the foot
  '#67CBEC': U4_GOLD, // SKY
  '#2E464D': '#4A2606', // HORIZON: the dark line across the chrome, brown nearly black
  '#3064BC': '#AA5500', // DEEP: EGA's brown
  '#349CE2': '#E8A33C', // BLUE: amber, between the brown and the yellow
  '#0B1D24': '#120800', // OUTLINE
  '#071315': U4_GROUND, // GROUND
  '#11303A': '#0A1E66', // GROUND_LIT: the ground lit, towards EGA's blue
};

/** `svg` with every one of ankh.mjs's Ultima V colours in Ultima IV's. */
export function recolour(svg: string): string {
  return svg.replace(/#[0-9A-Fa-f]{6}\b/g, (hex) => COLOURS[hex.toUpperCase()] ?? hex);
}

/** Ultima IV's colour for one of ankh.mjs's (its exported constants), as recolour gives it. */
export const u4Colour = (hex: string): string => COLOURS[hex.toUpperCase()] ?? hex;
