/**
 * gypsyCards.ts
 *
 * The gypsy's reading on her cards, as TITLE.EXE asks it (C_2C12): seven questions, each two virtues' cards laid on
 * the table either side of her abacus (the lower virtue's on the left), a page saying whose they are, then the
 * dilemma - its answer A the left card's virtue, B the right's - and a bead threaded on the abacus for each, white for
 * the chosen, black for the other (C_2B2A). No way back within the reading (1985's).
 *
 * Answered per look, as Ultima V's gypsy is (intro.ts dilemma, chooseBowl): in Retro (or wherever the look sets
 * nothing) the dilemma printed as 1985 printed it, A or B typed, a controller's A answering A and its B answering B -
 * or its d-pad lighting a card and A taking it, as Enhanced's (the owner's, 2026-12-15);
 * in Enhanced the question and its answers set anew in the band under the cards (fx.choice, Ultima IV's layout), the
 * d-pad lighting a card - its answer white, the card in colour and the other in greys (both in greys till one is lit,
 * as their answers are dim: the owner's, 2026-11-27, no fire on it, nearer 1985's) - and A taking it; A or B typed with letters input answer at once; B at a card nothing.
 */

import { splitQuestion } from '../../game/intro.ts';
import { asPad, upper } from '../../game/input.ts';
import { padKey } from './keyboardPad.ts';
import { K, Pad } from '../../game/io.ts';
import type { ChoiceLayout } from '../../ui/storyText.ts';
import type { Indexed } from '../data/shapes.ts';
import { str, type TitleTables } from '../data/titleExe.ts';
import { asTable, greyCard, pagePicture, placeBead, placeCard, STORY_PAGES } from '../ui/storyPicture.ts';
import type { U4Game } from './game.ts';
import { rounds, type Reading } from './newGame.ts';
import type { StoryScreen } from './storyScreen.ts';

/**
 * Ultima IV's choice (Ultima V's ChoiceLayout): the question across the band's top under the cards and the abacus,
 * the answers under it, each across its half of the band - the left card's on the left, the right's on the right,
 * meeting under the abacus - the band under the pictures cleared first. The band is shared as fits each dilemma best
 * (`split`: the question's box ending on row 170 to 188), so all are set as large as they go (the owner's, 2026-11-27:
 * larger, the answers flowing in toward the middle); `question` and `answers` where nothing fits.
 */
export const U4_CHOICE: ChoiceLayout = {
  columns: [
    [4, 156],
    [164, 316],
  ],
  answers: [178, 199],
  question: [4, 152, 316, 176],
  clear: [0, 152, 319, 199],
  split: [170, 188],
};

/** The cards' page's words (STR(0x35), STR(0x36), STR(0x37), then STR(0x38)); the names from STR(0x39). */
const FIRST_CARDS = 0x35;
const MORE_CARDS = 0x36;
const LAST_CARDS = 0x37;
const UPON_THE_TABLE = 0x38;
const NAMES = 0x39;
/** The d-pad's frames, 33 ms; the moment the card taken is shown, the other grey, before the beads (Ultima V's chooseBowl's). */
const FRAME_MS = 33;
const TAKEN_MS = 14 * FRAME_MS;

const A = 0x41;
const B = 0x42;

/**
 * A press made this soon after a dilemma appears is taken for one meant for the page before it - an A pressed on
 * through the story's pages and the cards' own (the tester's report): let go, so the answer is a fresh press. As long
 * as a held key's first repeat waits (ui/holds.ts HOLD_FIRST_MS).
 */
export const CARD_SETTLE_MS = 400;

/** When the dilemma was shown, by the page's clock; null where nothing runs in time (the tests' platform, by default). */
const shownAt = (g: U4Game): number | null => g.p.now?.() ?? null;

/** Whether the key just read was pressed once the dilemma shown at `shown` had settled (CARD_SETTLE_MS). */
function fresh(g: U4Game, shown: number | null): boolean {
  if (shown === null) return true;
  const at = g.p.pressedAt?.() ?? g.p.now?.() ?? shown;
  return at - shown >= CARD_SETTLE_MS;
}

/** What the band says in the question's place for a while where A is pressed with no card lit (the port's). */
export const CARD_HINT = 'Left or right to choose a card, then A.';
/** How long it says it: frames of FRAME_MS (about a second and a half), the question again after. */
const HINT_FRAMES = 45;

/**
 * The Enhanced look's answer: the d-pad lights a card (its answer white, the card in colour, the other in greys; both
 * in greys while none is lit), A (or Return, or Z) takes the one lit - with none lit, a hint for a while in the question's place (CARD_HINT); A or B typed with letters input
 * takes that card at once. 0 the left, 1 the right.
 */
async function chooseCard(g: U4Game, s: StoryScreen, pic: Indexed, question: string, left: string, right: string): Promise<number> {
  const fx = g.p.fx;
  let lit = -1;
  let taken = false;
  let hint = 0;
  // The answers as they are, lit or not: no arrows toward the cards, so nothing moves as one is lit (the owner's,
  // 2026-11-27); no card lit for the player, which would lean the reading.
  const show = (q: string): void => void fx.choice?.(q, left, right, lit, U4_CHOICE);
  // The cards as the lit one leaves them: the other in greys - both, while none is lit.
  const lay = (): void =>
    s.show(lit < 0 ? greyCard(greyCard(pic, 0, g.options.tiles), 1, g.options.tiles) : greyCard(pic, lit ? 0 : 1, g.options.tiles));
  // The keys held or waiting from the pages before let go, and a press as the cards appear (fresh), as typeAnswer's.
  g.p.breakHolds?.();
  g.p.flushKeys();
  lay();
  show(question);
  const shown = shownAt(g);
  for (;;) {
    const raw = g.p.pollKey();
    if (raw && fresh(g, shown)) {
      const typed = upper(raw);
      if (g.options.input !== 'controller' && (typed === A || typed === B)) {
        lit = typed - A;
        taken = true;
        lay();
        show(question);
      } else {
        const k = asPad(g, raw);
        const to = k === K.Left ? 0 : k === K.Right ? 1 : lit;
        const a = k === Pad.A || k === K.Enter || upper(k) === 0x5a;
        if (to !== lit) {
          lit = to;
          hint = 0;
          lay();
          show(question);
        } else if (a && lit >= 0) taken = true;
        else if (a) {
          // A with no card lit: how to answer, for a while, in the question's place.
          hint = HINT_FRAMES;
          show(CARD_HINT);
        }
      }
    }
    if (hint > 0 && --hint === 0) show(question);
    if (taken) break;
    await g.p.sleep(FRAME_MS);
  }
  await g.p.sleep(TAKEN_MS);
  return lit;
}

/**
 * 1985's answer: the dilemma printed (or set as a page by the look), A or B taken - the letters the page names, typed,
 * in either input (as Ultima V's yes-or-no keeps Y and N on a keyboard read as a pad); a controller's A and B, and a
 * keyboard's read as one in Controller input (keyboardPad.ts: Z or Enter A, X or Space B); Z and X with Classic input
 * as ever. The keys pressed before the page are let go, and one pressed as it appears (fresh): a Space held past the
 * cards is no answer, nor an A pressed on from the page before. And as Enhanced's (the owner's, 2026-12-15, for a
 * controller): the d-pad (or the arrows) lights a card, the other in greys, the words kept; A (Z, Return) takes the
 * one lit, B at it nothing - with none lit, A and B as 1985's.
 */
async function typeAnswer(g: U4Game, s: StoryScreen, pic: Indexed, dilemma: string): Promise<number> {
  s.page(pic, dilemma);
  g.p.breakHolds?.();
  g.p.flushKeys();
  const shown = shownAt(g);
  let lit = -1;
  for (;;) {
    const raw = await g.p.waitKey(() => {});
    if (!fresh(g, shown)) continue;
    if (upper(raw) === A || upper(raw) === B) return upper(raw) - A;
    const k = upper(padKey(g, raw));
    const to = k === K.Left ? 0 : k === K.Right ? 1 : lit;
    if (to !== lit) {
      lit = to;
      s.show(greyCard(pic, lit ? 0 : 1, g.options.tiles));
      continue;
    }
    if (k === Pad.A || k === 0x5a || (k === K.Enter && (lit >= 0 || g.options.input === 'controller'))) return Math.max(lit, 0);
    if (lit < 0 && (k === Pad.B || k === 0x58)) return 1;
  }
}

/** The seven questions on the cards (C_2C12); the reading, and the abacus's picture as it ends. */
export async function consultGypsy(g: U4Game, t: TitleTables, s: StoryScreen): Promise<{ reading: Reading; pic: Indexed }> {
  const art = s.art;
  const abacus = art('ABACUS');
  const pic = pagePicture(art, STORY_PAGES - 1);
  const asking = rounds(t, (n) => g.random(0, n - 1));
  let r = asking.next(0);
  for (let q = 0; !r.done; q++) {
    const [a, b] = r.value;
    placeCard(pic, art, t.cardFiles, a, 0);
    placeCard(pic, art, t.cardFiles, b, 1);
    const lead = str(t, q === 0 ? FIRST_CARDS : q === 6 ? LAST_CARDS : MORE_CARDS);
    const dilemma = str(t, t.dilemmaAt[a] + b);
    const split = splitQuestion(dilemma.replace(/\n/g, ' '));
    const told = s.page(pic, lead + str(t, UPON_THE_TABLE) + str(t, NAMES + a) + t.cardsAnd + str(t, NAMES + b) + t.sheSays);
    // Where the look sets the page (and so the cards' choice after it: chooseCard), the pair laid in greys already, as
    // the question will show them till one is lit (the exploratory pass, 2026-11-27: in colour, then grey).
    if (told && split) s.show(greyCard(greyCard(pic, 0, g.options.tiles), 1, g.options.tiles));
    await s.read(false, false);
    let side: number;
    if (split) {
      s.page(pic, '');
      side = g.p.fx.choice?.(split.question, split.a, split.b, -1, U4_CHOICE)
        ? await chooseCard(g, s, pic, split.question, split.a, split.b)
        : await typeAnswer(g, s, pic, dilemma);
    } else side = await typeAnswer(g, s, pic, dilemma);
    const won = side === 0 ? a : b;
    placeBead(pic, abacus, t.beadRows, won, q, true);
    placeBead(pic, abacus, t.beadRows, won === a ? b : a, q, false);
    s.show(pic);
    r = asking.next(won);
  }
  return { reading: r.value, pic };
}

/** The abacus (ABACUS.EGA whole) threaded with the beads of a reading made without the cards (Choose thy virtue). */
export function threadBeads(abacus: Indexed, t: TitleTables, reading: Reading): Indexed {
  const pic: Indexed = asTable({ ...abacus, height: 152, pixels: abacus.pixels.slice(0, 320 * 152) });
  reading.asked.forEach((q, i) => {
    placeBead(pic, abacus, t.beadRows, q.won, i, true);
    placeBead(pic, abacus, t.beadRows, q.won === q.a ? q.b : q.a, i, false);
  });
  return pic;
}
