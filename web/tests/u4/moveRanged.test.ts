import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { kept, useStore } from '../../src/game/keyStore.ts';
import { charKey, chooseCharacter, newCharacter } from '../../src/game/characters.ts';
import { loadOptions, moveToSplit, SETTINGS_KEY, useSettingsSplit } from '../../src/game/settings.ts';
import { U4_SPLIT } from '../../src/u4/game/savedSettings.ts';
import { memoryStore } from './magicHelpers.ts';

/** A character kept from before the split, their record as it was (or none). */
function oldCharacter(record: Record<string, unknown> | null): string {
  const id = newCharacter();
  if (record) kept().setItem(charKey(id, 'settings'), JSON.stringify(record));
  return id;
}
const ranged = (id: string): unknown => {
  chooseCharacter(id);
  return (loadOptions() as { ranged?: unknown }).ranged;
};

beforeEach(() => {
  memoryStore();
  chooseCharacter(null);
  kept().setItem(SETTINGS_KEY, JSON.stringify({ input: 'letters' }));
});
afterEach(() => {
  useSettingsSplit(null);
  chooseCharacter(null);
  useStore();
});

describe('the once-only move keeps each character’s fights (final review, 2026-12-15)', () => {
  it('a character who never chose Ranged keeps Ultima IV’s, as they read before the move', () => {
    const plain = oldCharacter({ tiles: 'c64' });
    const none = oldCharacter(null);
    const modern = oldCharacter({ ranged: 'u5' });
    useSettingsSplit(U4_SPLIT);
    moveToSplit();
    expect(ranged(plain)).toBe('u4');
    expect(ranged(none)).toBe('u4');
    expect(ranged(modern)).toBe('u5');
  });

  it('a character made after the move starts at the defaults', () => {
    useSettingsSplit(U4_SPLIT);
    moveToSplit();
    const fresh = newCharacter();
    expect(ranged(fresh)).toBe('u5');
  });
});
