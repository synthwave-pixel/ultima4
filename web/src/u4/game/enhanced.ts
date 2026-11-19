/**
 * enhanced.ts
 *
 * Ultima IV's Enhanced screen (the port's, plan 8a; `docs/u4-remastered-audit.md` section 4): Ultima V's Enhanced
 * layout (game/playScreen.ts drawFrame, game/frame.ts drawColumn) in Ultima IV's own geometry - Ultima V's frame.ts is
 * its rules and its Game, so Ultima IV draws its own. The frame in lines, the EGA's blue and white, which the screen's
 * chrome draws as the look has it (PC EGA's flat blue, Remastered's copper); the party panel nine rows tall for eight
 * members; the band; the moons and the wind in the borders, or the dungeon's level and facing.
 *
 * The looks Ultima IV offers: PC EGA alone for now (settings.ts useLooks) - Remastered with plan 8d, the other
 * machines' with plan 10.
 */

import type { GameCore } from '../../game/gameCore.ts';
import type { Tiles } from '../../game/settings.ts';
import type { U4Game } from './game.ts';

/** The looks Ultima IV offers in Appearance (settings.ts useLooks), the first a fresh player's. */
export const U4_LOOKS: readonly Tiles[] = ['pc-ega'];

/** Whether the Enhanced interface is chosen (Gameplay's Interface; settings.ts tileSet 'standard'). */
export const enhanced = (g: GameCore): boolean => g.options.tileSet === 'standard';

/** The text windows: the party panel's and the log's. */
const STATS = 1;
const MESSAGES = 2;
/** The log's first row in Enhanced: under the eight members, food and gold (row 9) and the band (row 10). */
export const ENHANCED_LOG_ROW = 11;

/** The Enhanced screen laid out: the frame and the text windows. */
export function drawEnhancedFrame(g: U4Game): void {
  const t = g.text;
  g.draw.chrome?.(true);
  g.p.fx.page(0);
  t.setWindow(0, 0, 0, 0x27, 0x18);
  t.setWindow(STATS, 0x18, 1, 0x27, 9);
  t.setWindow(MESSAGES, 0x18, ENHANCED_LOG_ROW, 0x27, 0x17);
  t.select(MESSAGES);
}
