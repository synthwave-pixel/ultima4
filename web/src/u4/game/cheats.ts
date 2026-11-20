/**
 * cheats.ts
 *
 * Ultima IV's Cheats page (the port's; 1985 had none), on its Pause menu after Settings (pause.ts), as Ultima V's port
 * has its Cheats: for now Add word alone (docs/u4-endgame-audit.md section 3, "When a needed word is not learnt") -
 * Ultima V's line, its letter picker and its answers (game/cheats.ts, game/menu.ts cheatsMenu), Ultima V's own being
 * typed to its Game. A word from a guide, or remembered from another game, made known as if heard, so the lists offer
 * it where it may be said; only a word Ultima IV answers to is kept (u4Lexicon.ts). The Word of Passage, kept whole,
 * marks its three syllables heard - the journal shows them and the Codex's lists offer them (codex.ts) - and
 * "infinity" is offered whole at the top of the Codex's last list.
 */

import { choose, letterPicker, showText, wrap } from '../../game/menu.ts';
import { key } from '../../game/words.ts';
import type { U4Game } from './game.ts';

/** Add word's answer for the word `typed`: learnt where Ultima IV answers to it (Ultima V's words). */
export function addWord(g: U4Game, typed: string): string {
  const word = typed.trim().toLowerCase();
  if (!word) return 'No word added.';
  const before = new Set(g.words.all());
  g.words.learn(g, word);
  const added = g.words.all().filter((w) => !before.has(w));
  const passage = g.data.exe.codex.passage;
  // The Word whole: its syllables heard, by principle (journal.ts), as the three lords would have given them.
  const thePassage = key(word) === key(passage) && g.words.knows(passage);
  if (thePassage) for (const i of [0, 1, 2]) if (!g.journal.syllables.includes(i)) g.journal.syllables.push(i);
  const syllables = thePassage ? ' Its three syllables are in the journal.' : '';
  if (added.length)
    return `Known now: ${added.join(', ')}. ${added.length === 1 ? 'It is offered where it' : 'They are offered where they'} may be said.${syllables}`;
  return g.words.knows(word) ? `${word} is known already.${syllables}` : `Nobody in Britannia answers to ${word}.`;
}

/** The Cheats page: a cheat picked, what it did shown; B leaves it. */
export async function cheatsMenu(g: U4Game): Promise<void> {
  let at = 0;
  for (;;) {
    at = await choose(g, 'Cheats', [{ label: 'Add word' }], at);
    if (at < 0) return;
    const typed = String.fromCharCode(...(await letterPicker(g, false, true, true)).filter((c) => c >= 0x20 && c < 0x7f));
    await showText(g, 'Cheats', wrap(addWord(g, typed)));
  }
}
