/**
 * tone.ts
 *
 * The frame's tone by Ultima IV's places (the audit's "My calls"), in Ultima V's tones (game/chromeTone.ts): the
 * overworld's blue out in Britannia - at every hour, for 1985 keeps none - copper in every castle, town and village
 * (Ultima IV has no Shadowlords), a shrine's gold while it is shown, a dungeon's grey, darker on each level down, the
 * Abyss's as any dungeon's. A fight or a camp takes the colour of where it is. Before play (the title, a new
 * character's questions) the title's box is grey, the questions asked over it in their own blue (menu.ts
 * TITLE_DIALOG) to draw the eye (the owner's, 2026-12-01); The Reading's in the copper (inTone).
 */

import { dungeonTone, OVERWORLD, SHRINE } from '../../game/chromeTone.ts';
import type { GameCore } from '../../game/gameCore.ts';
import type { ChromeTone } from '../../ui/framebuffer.ts';
import type { U4Game } from './game.ts';

/** The title's own box before play: a grey, the dungeons' a little lighter. */
export const TITLE_BASE: ChromeTone = { sat: 0, value: 0.72 };
/** The copper as it is, as a tone: a box framed in it keeps it whatever the screen's tone is. */
export const COPPER: ChromeTone = { sat: 1, value: 1 };

/** The frame's tone where the party is now; null for the copper as it is. */
export function u4ChromeTone(g: U4Game): ChromeTone | null {
  // A shrine's view up (the play screen's shrine view says so: GameCore.chromePlace, as Ultima V's scenes apart).
  if (!g.inPlay) return TITLE_BASE;
  if (g.chromePlace === 'shrine') return SHRINE;
  if (g.inDungeon) return dungeonTone(g.s.z);
  if (g.inTown) return null;
  return OVERWORLD;
}

/**
 * `ask` with each dialog box it frames in `tone`, not the title's blue (menu.ts framed): its box keeps the tone while
 * it stays on screen, under any box asked after it (The Reading's copper, Thy Virtue's blue over it).
 */
export async function inTone<T>(g: GameCore, tone: ChromeTone, ask: () => Promise<T>): Promise<T> {
  const d = g.draw;
  const was = Object.getOwnPropertyDescriptor(d, 'chrome');
  const chrome = d.chrome?.bind(d);
  if (!chrome) return ask();
  d.chrome = (on, fromRow, only, own) => chrome(on, fromRow, only, only ? tone : own);
  try {
    return await ask();
  } finally {
    if (was) Object.defineProperty(d, 'chrome', was);
    else delete d.chrome;
  }
}
