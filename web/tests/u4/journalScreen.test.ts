import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { K, Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import { visionSeen } from '../../src/u4/game/journal.ts';
import { journalTop } from '../../src/u4/game/journalPages.ts';
import { JOURNAL_KEY, nameOf } from '../../src/u4/game/journalScreen.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { steps } from './helpers.ts';
import { data, memoryStore, party } from './magicHelpers.ts';
import { said } from './shopHelpers.ts';
import { syncEighths } from '../../src/u4/game/karma/engine.ts';

beforeAll(() => useLexicon(u4Lexicon(data)));
beforeEach(memoryStore);
afterEach(() => useStore());

/** A party of one in Britannia, a gem held (the bar steps over a grey line: none on the way down A's menu). */
function inBritannia(): ReturnType<typeof party> {
  const b = party(1);
  b.g.s.gems = 1;
  b.g.s.moves = 300;
  return b;
}

/** Everything printed, without its spaces (a page's lines run together where a word ends at its edge). */
const packed = (p: ReturnType<typeof party>['p']): string => p.log.replace(/\s+/g, '');
const pack = (text: string): string => text.replace(/\s+/g, '');

/** The journal's top line that begins with `name`, as its list shows it. */
const top = (g: ReturnType<typeof party>['g'], name: string): string => journalTop(g).find((l) => l.label.startsWith(name))!.label;

describe("the journal's screen (journalScreen.ts)", () => {
  it('keeps a virtue’s counts behind Y on its page, as the list keeps its hints (the owner’s, 2026-12-02)', async () => {
    const { g, p } = inBritannia();
    syncEighths(g);
    const virtues = top(g, 'Virtues');
    const honesty = journalTop(g).find((l) => l.label.startsWith('Virtues'))!.open!.lines[0].label;
    const pages: string[] = [];
    steps(g, p, [Pad.A, 'Journal', virtues, honesty, Pad.Y, Pad.B, Pad.B, Pad.B]);
    const next = p.next!;
    p.next = () => {
      pages.push(p.rows.map((r) => r.join('')).join('\n'));
      return next();
    };
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    // The page as A opens it (read at the Y): its pools, no counts; after Y, the counts. ("Y: Hint" stands at the page's
    // foot, below the first screen now its quests are listed: journalPages.ts virtueLine.)
    const opened = pages.findIndex((t) => pack(t).includes(pack('In word:')));
    const before = pages[opened];
    const after = pages[opened + 1];
    expect(pack(before)).toContain(pack('In word:'));
    expect(
      journalTop(g)
        .find((l) => l.label.startsWith('Virtues'))!
        .open!.lines[0].read!.at(-1)!.text,
    ).toBe('Y: Hint');
    expect(pack(before)).not.toContain(pack('Vendors dealt'));
    expect(pack(after)).toContain(pack('Vendors dealt'));
    expect(g.s.moves).toBe(300);
  });

  it('opens from A’s menu by controller alone, no turn: a part opened, a hint asked, B out', async () => {
    const { g, p } = inBritannia();
    const runes = top(g, 'Runes');
    const honesty = journalTop(g)[1].open!.lines[0].label;
    const menus: string[] = [];
    steps(g, p, [Pad.A, 'Journal', runes, Pad.Y, Pad.B, Pad.B]);
    const next = p.next!;
    p.next = () => {
      menus.push(g.menuShown?.title ?? '');
      return next();
    };
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(menus).toContain('Journal');
    expect(menus).toContain('Runes');
    expect(g.s.moves).toBe(300);
    // The hint of Honesty's rune, the bar's first line, in the log: who knows, its town only once told (runeHeard).
    expect(honesty.startsWith(data.exe.names[151])).toBe(true);
    expect(said(p)).toMatch(new RegExp(`Hint: [A-Z][a-z]+ of ${data.exe.placeNames[4]} knows where`));
    // Each line's state at the list's foot: the runes' "A mystery...".
    expect(said(p)).toContain('A mystery...');
  });

  it('shows the bar’s line as a card on the panel: its name, its state, and Y: Hint where Y has one - never the hint', async () => {
    const { g, p } = inBritannia();
    const runes = top(g, 'Runes');
    const rune = journalTop(g)[1].open!.lines[0];
    let card = '';
    steps(g, p, [Pad.A, 'Journal', runes, Pad.B, Pad.B]);
    const next = p.next!;
    p.next = () => {
      if (g.menuShown?.title === 'Runes' && !card)
        card = p.rows
          .slice(0, 9)
          .map((r) => r.slice(24, 40).join(''))
          .join('|');
      return next();
    };
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(rune.hint).toBeTruthy();
    expect(card).toContain(nameOf(rune).slice(0, 15));
    expect(card).toContain('Y: Hint');
    expect(card.replace(/[|\s]+/g, ' ')).not.toContain(rune.hint.slice(0, 20));
  });

  it('reads a page: a virtue’s visions', async () => {
    const { g, p } = inBritannia();
    g.options.rules = 'classic'; // (Story's and Modern's page reads the karma's pools first: karmaJournal.test.ts)
    syncEighths(g); // the virtues' lines read the live numbers, as the play loop's first turn leaves them
    visionSeen(g, 0, 1);
    const virtues = top(g, 'Virtues');
    const honesty = journalTop(g)[0].open!.lines[0].label;
    steps(g, p, [Pad.A, 'Journal', virtues, honesty, Pad.B, Pad.B, Pad.B]);
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(packed(p)).toContain(pack(data.exe.shrine.visions[0][0]));
    expect(g.s.moves).toBe(300);
  });

  it('pages a long hint on a page of its own, and the list again after', async () => {
    const { g, p } = inBritannia();
    const virtues = top(g, 'Virtues');
    const menus: string[] = [];
    steps(g, p, [Pad.A, 'Journal', virtues, Pad.Y, K.Down, Pad.B, Pad.B, Pad.B]);
    const next = p.next!;
    p.next = () => {
      menus.push(g.menuShown?.title ?? '');
      return next();
    };
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    // Honesty's hint (what is still open to it, its shrine, who knows its mantra, its rune) runs past the log: a page,
    // the list again.
    expect(packed(p)).toContain(pack('Hint: Still open:'));
    expect(menus.filter((m) => m === 'Virtues').length).toBeGreaterThan(1);
  });

  it('titles a page by the line’s name, its state aside', () => {
    expect(nameOf({ label: 'Spirituality Elevated', name: 'Spirituality', hint: '' })).toBe('Spirituality');
    expect(nameOf({ label: 'Mystery...', hint: '' })).toBe('Mystery...');
  });

  it('opens with ? on the keyboard', async () => {
    const { g, p } = inBritannia();
    g.options.input = 'letters';
    const menus: string[] = [];
    const keys = [JOURNAL_KEY, K.Escape];
    p.next = () => {
      menus.push(g.menuShown?.title ?? '');
      return keys.shift();
    };
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(menus).toContain('Journal');
    expect(g.s.moves).toBe(300);
    expect(said(p)).not.toMatch(/Bad command/);
  });
});
