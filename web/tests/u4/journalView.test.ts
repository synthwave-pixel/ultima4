import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { K, Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { journalTop } from '../../src/u4/game/journalPages.ts';
import { journalScreen } from '../../src/u4/game/journalScreen.ts';
import { memoryStore, party } from './magicHelpers.ts';

/**
 * The journal's View (Ultima V's journalScreen.ts X; the owner's, 2026-11-27): on a place or dungeon the party has
 * entered, X opens the map on it, and the list again after. Not on one not yet entered - the map gives nothing away.
 */

beforeEach(memoryStore);
afterEach(() => useStore());

const MOONGLOW = 5;

describe('the journal opens the map on a place', () => {
  it('its line carries the place to view, once entered', () => {
    const { g } = party();
    const places = () => journalTop(g).find((l) => l.name === 'Places' || l.label.startsWith('Places'))!.open!.lines;
    expect(places()[MOONGLOW - 1].view).toBeUndefined();
    g.journal.entered.push(MOONGLOW);
    expect(places()[MOONGLOW - 1].view).toBe(`place:${MOONGLOW}`);
  });

  it('X on it opens the map there, then the list again', async () => {
    const { g, p } = party();
    g.journal.entered.push(MOONGLOW);
    const shown: (string | undefined)[] = [];
    g.hooks.showMap = async (_under: boolean, focus?: string) => void shown.push(focus);
    const view = { say: () => {}, draw: () => {}, panel: () => {} };
    let i = 0;
    let pageAt = -1;
    let keys = 0;
    p.next = () => {
      if (++keys > 100) return undefined; // (X doing nothing: no loop for ever)
      const m = g.menuShown;
      if (!m) return undefined;
      if (m.title === 'Journal') {
        if (i > 0) return undefined; // back at the top after: done
        const at = m.labels.findIndex((l) => l.startsWith('Places'));
        if (m.at !== at) return K.Down;
        i++;
        return Pad.A;
      }
      if (m.title === 'Places') {
        if (shown.length) return pageAt === m.at ? Pad.B : undefined;
        if (m.at !== MOONGLOW - 1) return K.Down;
        pageAt = m.at;
        return Pad.X;
      }
      return undefined;
    };
    await journalScreen(g, view).catch(() => {});
    expect(shown).toEqual([`place:${MOONGLOW}`]);
  });
});
