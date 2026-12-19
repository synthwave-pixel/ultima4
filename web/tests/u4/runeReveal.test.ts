import { describe, expect, it } from 'vitest';
import { glowCells, WORD_COLUMN, WORD_ROW, wordSlots } from '../../src/u4/game/runeReveal.ts';

const none = (): boolean[] => Array<boolean>(8).fill(false);

describe('the rune reveal’s word (runeReveal.ts)', () => {
  it('lays the eight letters a space apart from column 4 on row 21, in the virtues’ order', () => {
    const slots = wordSlots(none(), 0);
    expect(slots.map((s) => s.column)).toEqual([4, 6, 8, 10, 12, 14, 16, 18]);
    expect([WORD_COLUMN, WORD_ROW]).toEqual([4, 21]);
  });

  it('shows the letters earned grey, the new one new, and the rest blank', () => {
    const elevated = none();
    [elevated[0], elevated[1], elevated[2]] = [true, true, true]; // Valor elevated now, after Honesty and Compassion
    expect(wordSlots(elevated, 2).map((s) => s.state)).toEqual(['earned', 'earned', 'new', 'blank', 'blank', 'blank', 'blank', 'blank']);
  });

  it('keeps each letter in its virtue’s place whatever the order elevated', () => {
    const elevated = none();
    [elevated[7], elevated[3]] = [true, true]; // Humility first, Justice now
    expect(wordSlots(elevated, 3).map((s) => s.state)).toEqual(['blank', 'blank', 'blank', 'new', 'blank', 'blank', 'blank', 'earned']);
  });

  it('lights the whole word at the eighth', () => {
    const elevated = Array<boolean>(8).fill(true);
    expect(wordSlots(elevated, 5).map((s) => s.state)).toEqual(Array(8).fill('whole'));
  });

  it('counts the virtue elevated now as earned even if not yet recorded', () => {
    expect(wordSlots(none(), 6).map((s) => s.state)[6]).toBe('new');
  });

  it('glows the new letter alone, or the whole word, as EGA rectangles of their cells', () => {
    const elevated = none();
    [elevated[0], elevated[2]] = [true, true];
    expect(glowCells(wordSlots(elevated, 2))).toEqual([[64, 168, 8, 8]]);
    const all = glowCells(wordSlots(Array<boolean>(8).fill(true), 0));
    expect(all).toHaveLength(8);
    expect(all[0]).toEqual([32, 168, 8, 8]);
    expect(all[7]).toEqual([144, 168, 8, 8]);
  });
});
