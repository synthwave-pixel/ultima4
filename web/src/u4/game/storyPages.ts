/**
 * storyPages.ts
 *
 * The story TITLE.EXE tells a new Avatar (C_2883): its 24 pages (STR(0x1D)-STR(0x34)), each under its picture - the
 * willow (TREE), the moongate rising out of the ground on the fourth page and sinking on the sixth, the portal's
 * gifts (PORTAL), the willow again, the fair (OUTSIDE, INSIDE), the gypsy's wagon, the gypsy, her table (ABACUS) -
 * a key a page (a paragraph in Enhanced), Left back (the port's: 1985 only went on), B (or Start) to the gypsy's table
 * once Yes is chosen at "Skip the story?" (the port's; the owner's ruling of 2026-11-22: storyScreen.ts). And the two
 * farewell pages after the reading (C_271D: STR(0x42), STR(0x43)), over the abacus as the reading left it.
 *
 * The music (music.ts): silent, until the Apple II's towne tune once the fair's page (STR(0x2B)) is shown.
 */

import { TICK_MS } from '../../game/effects.ts';
import type { Indexed } from '../data/shapes.ts';
import { str, type TitleTables } from '../data/titleExe.ts';
import { gateRows, gateStep, pagePicture, STORY_PAGES } from '../ui/storyPicture.ts';
import type { U4Game } from './game.ts';
import { musicForStoryPage } from './music.ts';
import type { StoryScreen } from './storyScreen.ts';

/** The story's first page (STR(0x1D)); the farewell's two (STR(0x42), STR(0x43)). */
const FIRST_PAGE = 0x1d;
const FAREWELL = [0x42, 0x43];
/** The pages the moongate rises on and sinks on, once their words are printed (C_273E, C_27E0). */
const GATE_RISES = 3;
const GATE_SINKS = 5;

/** The gate moved, step by step, on the screen; the keys pressed meanwhile let go (C_2883's u_kbflush). */
async function moveGate(g: U4Game, s: StoryScreen, tree: Indexed, rising: boolean): Promise<void> {
  // Its steps (the PC's 24, a machine's own rows: gateRows), the last its whole, each half a tick.
  for (let k = 1; k <= gateRows(tree); k++) {
    s.show(gateStep(tree, k, rising));
    await g.p.sleep(TICK_MS / 2);
  }
  g.p.flushKeys();
}

/** The story to the gypsy's table: read through, or left by B or Start and Yes (its picture then shown, the band empty). */
export async function tellStory(g: U4Game, t: TitleTables, s: StoryScreen): Promise<void> {
  const art = s.art;
  let i = 0;
  let last = false;
  let ahead = true;
  while (i < STORY_PAGES) {
    const text = str(t, FIRST_PAGE + i);
    const gate = ahead && (i === GATE_RISES || i === GATE_SINKS);
    // Come to on, the gate's page shows the willow as it stood until its words are printed, and then the gate moves.
    s.page(pagePicture(art, gate ? i - 1 : i), text, last);
    musicForStoryPage(g, FIRST_PAGE + i); // silent till the fair, then Towns (music.ts)
    if (gate) await moveGate(g, s, art('TREE'), i === GATE_RISES);
    const read = await s.read(i > 0, true);
    if (read === 'out') {
      s.page(pagePicture(art, STORY_PAGES - 1), '');
      musicForStoryPage(g, FIRST_PAGE + STORY_PAGES - 1); // at the gypsy's table, past the fair (music.ts)
      return;
    }
    ahead = read === 'on';
    last = !ahead;
    i += ahead ? 1 : -1;
  }
}

/** The farewell's two pages over the abacus as the reading left it: a key each, Left back to the first. */
export async function farewell(t: TitleTables, s: StoryScreen, pic: Indexed): Promise<void> {
  let last = false;
  for (let i = 0; i < FAREWELL.length; ) {
    s.page(pic, str(t, FAREWELL[i]), last);
    last = (await s.read(i > 0, false)) === 'back';
    i += last ? -1 : 1;
  }
}
