/**
 * codex.ts
 *
 * The Chamber of the Codex below the Abyss's eighth altar (C_31F4, U4_END.C): reached when the eighth altar is
 * answered with Humility and the black stone (abyss.ts abyssAltar). Plan 9d's: the key, the Word of Passage (three
 * lists of the syllables heard), the party of eight, Avatarhood, the eleven questions and "infinity", the way out
 * (C_2F9D) and the ending (C_3025) - its words are read already (endText.ts `exe.end.codex`). Until then the chamber's
 * first line alone, nothing changed.
 */

import type { U4Game } from './game.ts';
import type { UseView } from './use.ts';

/** C_31F4: into the Codex's chamber (9d). */
export function codexChamber(g: U4Game, view: UseView): Promise<void> {
  view.say(g.data.exe.end.codex.darkness);
  return Promise.resolve();
}
