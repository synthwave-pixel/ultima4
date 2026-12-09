/**
 * playList.ts
 *
 * The lists of play as boxes (the port's, as Ultima V's offers.ts playRows): the Commands menus, the spells, the
 * things to use and the arms to ready, a shrine's questions - framed low in the view as a talk's menu is (game/menu.ts
 * choose's talk rows), scrolling, the map going on round them and the party in sight above; in a fight, where the
 * member whose turn it is stands in the field's lower half, at the top instead, so as never to hide them. Ultima V's
 * playRows reads Ultima V's fight; this is Ultima IV's.
 *
 * A box low in the view draws no notes at its foot (choose's): a line's note is shown as a card on the party panel
 * while the bar is on it (panelCard.ts), so nothing a line explained is lost.
 */

import { Pad } from '../../game/io.ts';
import { choose, restoreView, type Item, type TalkRows } from '../../game/menu.ts';
import { TALK_WIDTH } from '../../game/speech.ts';
import { Colour } from '../../ui/colours.ts';
import type { U4Game } from './game.ts';
import { clearCard, drawCard } from './panelCard.ts';

/**
 * What a command gives back where B was pressed at its first question, asked from a Commands menu: that menu opened
 * again, its bar where it was (B one level back, the port's) - not the prompt.
 */
export const BACK = 'back';
export type Back = typeof BACK;

/**
 * Where the lists go: the talk's rows at the view's foot (14-21), or in a fight its top (2-9) - see the file's head.
 * In a shrine its top too, above the altar: at the foot the box hid the Avatar seated before it (the owner's,
 * 2026-12-09).
 */
export function playRows(g: U4Game): TalkRows {
  if (g.chromePlace === 'shrine') return { first: 2, last: 9 };
  const b = g.battle;
  const at = b && b.turn >= 0 ? b.party[b.turn] : null;
  // (At the top, its frame below the map's top border, as a townsman's box is: speech.ts placement.)
  return at && at.y >= 6 ? { first: 2, last: 9 } : { first: 14, last: 21 };
}

/**
 * How many letters a line of these lists has: the box's width less the two columns its scroll marks take, and two more
 * where the line has its letter (Classic input).
 */
export function listWidth(g: U4Game, lettered: boolean): number {
  return TALK_WIDTH - 2 - (lettered && g.options.input === 'letters' ? 2 : 0);
}

/**
 * A line fitted to `width`: as it is; else its count without brackets ("Peer at a gem x12"), then its way ("Pick lock
 * east x2"), "Auto" alone for Auto combat, then without its count; else cut.
 */
export function fitLine(label: string, width: number): string {
  const steps = [
    (l: string) => l.replace(/ \(x(\d+)\)$/, ' x$1'),
    (l: string) => l.replace(/ \((north|east|south|west)\)/, ' $1'),
    (l: string) => l.replace(/^Auto combat: /, 'Auto: '),
    (l: string) => l.replace(/ x\d+$/, ''), // the count, before the words are cut
  ];
  let l = label;
  for (const step of steps) {
    if (l.length <= width) return l;
    l = step(l);
  }
  return l.slice(0, width);
}

/**
 * `items` chosen from in a box low in the view (playRows), each line fitted to it; the bar's note, where its line has
 * one, a card on the panel (`panel` draws the panel again after). The view is put back once it is answered (menu.ts
 * restoreView). The index chosen, or -1 for B (choose's).
 */
export async function chooseInPlay(g: U4Game, title: string, items: Item[], start = 0, panel?: () => void): Promise<number> {
  const lettered = items.some((it) => it.key);
  const width = listWidth(g, lettered);
  // A greyed line with a note the bar may rest on, that the note says why (the exploratory pass, 2026-11-27: Classic's
  // "Dismount first!", a dungeon's "Only on foot!" could not be read) - as the Pause menu's grey lines; A there nothing.
  const fitted = items.map((it) => ({
    ...it,
    label: fitLine(it.label, width),
    ...(it.enabled === false && it.note && it.rest === undefined ? { rest: true } : {}),
  }));
  const noted = panel !== undefined && items.some((it) => it.note);
  const watch = g.choiceWatch;
  let carded = false;
  if (noted)
    g.choiceWatch = (at, shown) => {
      const note = shown === title ? items[at]?.note : undefined;
      // The card taken off before the menu's other watchers draw (the XP on Ztats: ztats.ts watchXp), and drawn after
      // theirs, over whatever they put on the panel.
      if (!note && carded) {
        clearCard(g, panel);
        carded = false;
      }
      watch?.(at, shown);
      if (!note) return;
      drawCard(g, fitted[at].label, [{ text: note, colour: items[at].enabled === false ? Colour.lightGray : undefined }]);
      carded = true;
    };
  let at: number;
  try {
    at = await choose(g, title, fitted, start, false, playRows(g));
  } finally {
    g.choiceWatch = watch;
    if (carded) clearCard(g, panel!);
  }
  await restoreView(g);
  return at;
}

/** How soon after a B away from the prompt a B at it is taken for the same press come twice (ms: Ultima V's input.ts). */
const BACK_TWICE = 250;

/**
 * Whether `k` at the prompt is the B that just backed out of a menu, come twice - a hand's bounce or a double tap
 * (Ultima V's getCommandKey, by g.backAt, which the shared menuKey notes): ignored, not a turn passed. Never where the
 * page keeps no clock (the tests', the simulator's).
 */
export function bounced(g: U4Game, k: number): boolean {
  if (k !== Pad.B) return false;
  const now = g.p.now?.();
  return now !== undefined && now - g.backAt < BACK_TWICE;
}

/**
 * A Commands line that spends something, with how many the party holds (Ultima V's offers.ts: "Ignite torch (x4)"):
 * none, the line as it is (it is grey for it).
 */
export const counted = (label: string, n: number): string => (n > 0 ? `${label} (x${n})` : label);
