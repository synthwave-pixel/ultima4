import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useStore } from '../../src/game/keyStore.ts';
import { drawCard } from '../../src/u4/game/panelCard.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { drawSpellCard } from '../../src/u4/game/spellCard.ts';
import { memoryStore, party } from './magicHelpers.ts';

/**
 * Retro's frame down the party panel's right side: START.EGA draws it in column 39, rows 1-8, and 1985 (dspl_Stats,
 * which clears nothing) leaves it be. The panel cleared that column with its own each time it was drawn, so the frame
 * had no right edge there, in any look.
 */

beforeEach(memoryStore);
afterEach(() => useStore());

/** A Retro game with its screen up, and what `draws` clears or prints in column 39 of the panel's rows. */
async function onTheEdge(draws: (g: ReturnType<typeof party>['g'], play: U4Play) => void): Promise<string[]> {
  const { g, p } = party(8);
  g.options.tileSet = 'original';
  const play = new U4Play(g);
  await expect(play.run()).rejects.toThrow(/ran out of keys/);
  const touched: string[] = [];
  const out = (p.text as unknown as { out: Record<'clearCells' | 'drawGlyph', (...a: number[]) => void> }).out;
  const { clearCells } = out;
  out.clearCells = (c1, r1, c2, r2, colour) => {
    if (c2 >= 39 && r1 <= 8 && r2 >= 1) touched.push(`cleared ${c1}-${c2}, ${r1}-${r2}`);
    clearCells(c1, r1, c2, r2, colour);
  };
  for (let r = 1; r <= 8; r++) p.rows[r][39] = '|';
  draws(g, play);
  for (let r = 1; r <= 8; r++) if (p.rows[r][39] !== '|') touched.push(`row ${r} drawn over`);
  return touched;
}

describe('Retro’s frame beside the party panel', () => {
  it('stays when the party is drawn', async () => {
    expect(await onTheEdge((_, play) => (play as unknown as { panel(): void }).panel())).toEqual([]);
  });

  it('stays under a card', async () => {
    const long = 'A long line of the card’s own, its every word kept inside the frame beside it';
    expect(await onTheEdge((g) => drawCard(g, 'A card with a long title', [{ text: long }], 'A foot as long as that'))).toEqual([]);
  });

  it('stays under every spell’s card', async () => {
    expect(
      await onTheEdge((g) => {
        for (let spell = 0; spell < 26; spell++) drawSpellCard(g, spell, 0);
      }),
    ).toEqual([]);
  });
});
