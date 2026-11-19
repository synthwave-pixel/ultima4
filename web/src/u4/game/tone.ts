/**
 * tone.ts
 *
 * The frame's tone by Ultima IV's places (the audit's "My calls"), in Ultima V's tones (game/chromeTone.ts): the
 * overworld's blue out in Britannia - at every hour, for 1985 keeps none - copper in every castle, town and village
 * (Ultima IV has no Shadowlords), a shrine's gold while it is shown, a dungeon's grey, darker on each level down, the
 * Abyss's as any dungeon's. A fight or a camp takes the colour of where it is.
 */

import { dungeonTone, OVERWORLD, SHRINE } from '../../game/chromeTone.ts';
import type { ChromeTone } from '../../ui/framebuffer.ts';
import type { U4Game } from './game.ts';

/** The frame's tone where the party is now; null for the copper as it is. */
export function u4ChromeTone(g: U4Game): ChromeTone | null {
  // A shrine's view up (the play screen's shrine view says so: GameCore.chromePlace, as Ultima V's scenes apart).
  if (g.chromePlace === 'shrine') return SHRINE;
  if (g.inDungeon) return dungeonTone(g.s.z);
  if (g.inTown) return null;
  return OVERWORLD;
}
