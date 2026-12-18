/**
 * journalScreen.ts
 *
 * Ultima IV's journal on its own screen (the port's, as Ultima V's journalScreen.ts, which is Ultima V's): the lines of
 * journalPages.ts in the view, a list after menu.ts's `choose` - the d-pad goes up and down them (and a page at a time
 * left and right), each line's state at the list's foot as the bar comes to it; A opens a part onto its own lines, or
 * a page to read (a virtue's visions, a place's clues, a topic's notes: up and down a line, left and right a page), or
 * says the line's state in the log; Y, and Y alone, its hint in the log - a hint is asked for, never given by the button
 * that opens - or, too long for the log, on a page of its own. B goes back, and out to the map as it was. No turn.
 */

import { Pad } from '../../game/io.ts';
import { choose, LEFT_FOR_HOOK, showText, wrap } from '../../game/menu.ts';
import { Colour } from '../../ui/colours.ts';
import type { U4Game } from './game.ts';
import { journalTop, type JournalLine } from './journalPages.ts';
import { clearCard, drawCard } from './panelCard.ts';

/** What the journal needs of the play screen: the log, the view and the panel drawn again after it. */
export interface JournalView {
  say(text: string): void;
  draw(): void;
  panel(): void;
}

/** The log's window (play.ts's MESSAGES). */
const LOG = 2;

/** A line's name, without its count or state ("Bell Book Candle", "Spirituality"); a mystery's label as it is. */
export const nameOf = (line: JournalLine): string => line.name ?? line.label.trim();

export async function journalScreen(g: U4Game, view: JournalView): Promise<void> {
  /** Whether text fits the log, a line kept clear: longer, its beginning would scroll away before it is read. */
  const fits = (text: string): boolean => {
    const w = g.text.windows[LOG];
    return wrap(text, w.right - w.left + 1).length <= w.bottom - w.top;
  };
  /** Text in the log - or, too long for it, on a page headed with the line's name (the list drawn again after). */
  const tell = async (name: string, text: string): Promise<void> => {
    if (!text) return;
    if (fits(text)) view.say(`\n${text}`);
    else await showText(g, name, wrap(text));
  };
  /**
   * A page to read (JournalLine.read), each line wrapped, the greyed ones dark grey. Where it has more (JournalLine.more:
   * a virtue's counts), Y there shows it, in place of the page's last two lines ("Y: Hint" and the gap before it).
   */
  const readPage = async (name: string, read: NonNullable<JournalLine['read']>, more?: JournalLine['more']): Promise<void> => {
    let page = read;
    // The counts in sight once Y shows them: the page opened at the row they begin (a long page's foot, under its quests).
    let start = 0;
    for (;;) {
      const lines: string[] = [];
      const colours: (number | undefined)[] = [];
      for (const l of page)
        for (const w of l.text ? wrap(l.text) : ['']) {
          lines.push(w);
          colours.push(l.dim ? Colour.darkGray : undefined);
        }
      const k = await showText(g, name, lines, colours, start);
      if (!more || page !== read || (k !== Pad.Y && k !== 0x59 && k !== 0x79)) return;
      page = [...read.slice(0, -2), ...more];
      start = read.slice(0, -2).reduce((n, l) => n + (l.text ? wrap(l.text).length : 1), 0);
    }
  };
  /** A hint too long for the log, asked for in a list (Y): shown once the list has been left for it. */
  let pending: { name: string; text: string; at: number } | null = null;
  /** A place to see on the map, asked for in a list (X: View, Ultima V's): the map opened once the list is left. */
  let viewing: { key: string; at: number } | null = null;
  /** A list of the journal's lines, Y giving the hint of the one the bar is on. */
  const list = async (title: string, lines: JournalLine[], at: number): Promise<number> => {
    const key = g.choiceKey;
    const watch = g.choiceWatch;
    // The line under the bar that has a hint or a state: a card on the party panel (panelCard.ts, as Ultima V's
    // journal's), headed with its name, its state under it, "Y: Hint" at its foot where Y gives one - the hint itself
    // only asked for (Y), never shown by the card; on any other line, the party.
    let carded = false;
    g.choiceWatch = (i, shown) => {
      watch?.(i, shown);
      if (shown !== title) return;
      const line = lines[i];
      if (line?.hint || line?.note) {
        const foot = [line.hint ? 'Y: Hint' : '', line.view && g.hooks.showMap ? 'X: View' : ''].filter(Boolean).join(' ');
        drawCard(g, nameOf(line), [{ text: line.note ?? '' }], foot);
        carded = true;
      } else if (carded) {
        clearCard(g, () => view.panel());
        carded = false;
      }
    };
    g.choiceKey = (k, i, shown) => {
      if (shown !== title) return false;
      // X on a place entered: the map, opened on it (the letter too, as Y's hint is, where the keyboard is Classic).
      if (k === Pad.X || k === 0x58 || k === 0x78) {
        const key = lines[i]?.view;
        if (!key || !g.hooks.showMap) return true;
        viewing = { key, at: i };
        return 'leave';
      }
      if (k !== Pad.Y && k !== 0x59 && k !== 0x79) return false;
      const line = lines[i];
      if (!line?.hint) return true;
      const text = `Hint: ${line.hint}`;
      if (fits(text)) {
        view.say(`\n${text}`);
        return true;
      }
      pending = { name: nameOf(line), text, at: i };
      return 'leave';
    };
    try {
      for (;;) {
        const r = await choose(
          g,
          title,
          lines.map((l) => ({ label: l.label, enabled: l.enabled, ...(l.note ? { note: l.note } : {}) })),
          at,
        );
        const seeing = viewing;
        if (r === LEFT_FOR_HOOK && seeing) {
          viewing = null;
          await g.hooks.showMap?.(false, seeing.key);
          view.draw();
          view.panel();
          at = seeing.at;
          continue;
        }
        const long = pending;
        if (r !== LEFT_FOR_HOOK || !long) return r;
        pending = null;
        await tell(long.name, long.text);
        at = long.at;
      }
    } finally {
      g.choiceKey = key;
      g.choiceWatch = watch;
      if (carded) clearCard(g, () => view.panel());
    }
  };
  /** A line chosen: its own lines opened, its page read, or its state said in the log. */
  const act = async (line: JournalLine): Promise<void> => {
    if (line.open) await openPage(line.open);
    else if (line.read) await readPage(nameOf(line), line.read, line.more);
    else await tell(nameOf(line), line.note ?? '');
  };
  /** A part's own lines, A on one of them its own in turn. */
  const openPage = async (page: NonNullable<JournalLine['open']>): Promise<void> => {
    for (let i = 0; (i = await list(page.title, page.lines, i)) >= 0; ) await act(page.lines[i]);
  };
  try {
    for (let at = 0; ; ) {
      // (Drawn afresh each time: what was read may have been greyed, nothing more.)
      const top = journalTop(g);
      const pick = await list('Journal', top, at);
      if (pick < 0) break;
      at = pick;
      await act(top[pick]);
    }
  } finally {
    view.draw();
    view.panel();
  }
}

/** The keyboard's journal key: `?` (every letter is a command of 1985's, and Tab is the command menu's in Ultima V). */
export const JOURNAL_KEY = 0x3f;
