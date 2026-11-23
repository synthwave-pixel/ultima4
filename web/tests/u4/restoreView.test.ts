import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { restoreView, type Item } from '../../src/game/menu.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { ask, yesNo } from '../../src/u4/game/shops.ts';
import { yesNo as talkYesNo } from '../../src/u4/game/talk.ts';
import type { FakePlatform } from '../helpers.ts';
import { memoryStore, party } from './magicHelpers.ts';

/**
 * The play screen's part in the shared menus (game/menu.ts restoreView, g.play.restore - Ultima V's playHooks.ts): a
 * menu closed puts the view back as it was, so nothing of it is left beside the next one (the talk's Yes and No box
 * drawn beside the letters of the list before it: the review's u4-talkb0).
 */

beforeEach(memoryStore);
afterEach(() => useStore());

/** The text cells of the view's square (columns and rows 1-22) that hold a letter. */
const lettersInView = (p: FakePlatform): string =>
  p.rows
    .slice(1, 23)
    .map((r) => r.slice(1, 23).join(''))
    .join('')
    .replace(/ /g, '');

describe('the menus put the view back (g.play.restore)', () => {
  it('restore clears what a menu wrote in the view and draws the panel again', async () => {
    const { g, p } = party(2);
    new U4Play(g);
    g.inPlay = true;
    expect(typeof g.play.restore).toBe('function');
    const t = g.text;
    t.select(0);
    t.moveTo(5, 15);
    g.print('LEFTOVER');
    expect(lettersInView(p)).toBe('LEFTOVER');
    await restoreView(g);
    expect(lettersInView(p)).toBe('');
    // The panel drawn: the first member's name on its first row.
    expect(p.rows[1].slice(24, 40).join('')).toContain('M0');
  });

  it("a merchant's long list, then Yes and No: nothing of the list is left beside the box", async () => {
    const { g, p } = party(2);
    new U4Play(g);
    g.inPlay = true;
    const long: Item[] = ['Longswords 300gp', 'Crossbows 225gp', 'Magic Axes 300gp', 'Halberds 1000gp'].map((label) => ({ label }));
    let during = '';
    let keys = [Pad.A];
    p.next = () => {
      if (g.menuShown?.title === 'You say') during = lettersInView(p);
      return keys.shift();
    };
    await ask(g, 'Wares', long);
    keys = [Pad.A];
    await yesNo(g);
    expect(during.replace(/Yes|No/g, '')).toBe('');
  });

  it("a townsman's question after his topics: the same", async () => {
    const { g, p } = party(2);
    new U4Play(g);
    g.inPlay = true;
    let during = '';
    let keys = [Pad.A];
    p.next = () => {
      if (g.menuShown?.title === 'You say') during = lettersInView(p);
      return keys.shift();
    };
    await ask(
      g,
      'Your Interest',
      ['Name', 'Job', 'Health', 'Join', 'Give', 'Take leave'].map((label) => ({ label })),
    );
    keys = [Pad.A];
    await talkYesNo(g);
    expect(during.replace(/Yes|No/g, '')).toBe('');
  });
});
