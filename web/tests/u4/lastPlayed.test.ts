import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { isSteamKey, useStore } from '../../src/game/keyStore.ts';
import { charKey, chooseCharacter, LAST_PLAYED_KEY, lastPlayed, markPlayed, newCharacter } from '../../src/game/characters.ts';
import { currentCharacter, deleteCharacter, localSave } from '../../src/game/storage.ts';
import { loadOptions, saveOptions, SETTINGS_KEY, useSettingsSplit } from '../../src/game/settings.ts';
import { GAME_SETTINGS, MACHINE_SETTINGS, U4_DEFAULTS } from '../../src/u4/game/savedSettings.ts';
import { DEFAULTS } from '../../src/game/settings.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { FakePlatform } from '../helpers.ts';
import { u4Files } from './helpers.ts';
import { memoryStore } from './magicHelpers.ts';

const data = loadU4Data(u4Files());

/** A character kept with a save of theirs, written at `when`, and their look. */
function keptCharacter(name: string, when: number, tiles: 'c64' | 'apple2'): string {
  const g = new U4Game(data, new FakePlatform());
  g.options = { ...DEFAULTS };
  g.s.members[0].name = name;
  const id = newCharacter();
  chooseCharacter(id);
  saveOptions({ ...loadOptions(), tiles });
  const realNow = Date.now;
  Date.now = () => when;
  try {
    localSave.write(g);
  } finally {
    Date.now = realNow;
  }
  return id;
}

beforeEach(() => {
  memoryStore();
  useSettingsSplit({ game: GAME_SETTINGS, machine: MACHINE_SETTINGS, defaults: U4_DEFAULTS });
  chooseCharacter(null);
});
afterEach(() => {
  useSettingsSplit(null);
  chooseCharacter(null);
  useStore();
});

describe('the last-played character (the owner’s, 2026-12-15)', () => {
  it('the opening follows the last played, not the newest save', () => {
    const b = keptCharacter('Bea', 1000, 'apple2');
    keptCharacter('Ann', 2000, 'c64');
    markPlayed(b);
    chooseCharacter(null);
    expect(currentCharacter()).toBe(b);
    expect(loadOptions().tiles).toBe('apple2');
  });

  it('a deleted last-played falls back to the newest save', () => {
    const b = keptCharacter('Bea', 1000, 'apple2');
    const a = keptCharacter('Ann', 2000, 'c64');
    markPlayed(b);
    deleteCharacter(b);
    chooseCharacter(null);
    expect(lastPlayed()).toBeNull();
    expect(currentCharacter()).toBe(a);
  });

  it('the mark is the machine’s, the character’s settings Steam’s', () => {
    expect(isSteamKey(LAST_PLAYED_KEY)).toBe(false);
    expect(isSteamKey(SETTINGS_KEY)).toBe(false);
    expect(isSteamKey(charKey('a', 'settings'))).toBe(true);
  });

  it('without a split (Ultima V) the title follows the newest save, not the mark', () => {
    const b = keptCharacter('Bea', 1000, 'apple2');
    const a = keptCharacter('Ann', 2000, 'c64');
    markPlayed(b);
    useSettingsSplit(null);
    chooseCharacter(null);
    expect(currentCharacter()).toBe(a);
  });

  it('browsing characters keeps machine settings', () => {
    const a = keptCharacter('Ann', 2000, 'c64');
    const b = keptCharacter('Bea', 1000, 'apple2');
    saveOptions({ ...loadOptions(), input: 'letters' });
    chooseCharacter(a);
    expect(loadOptions()).toMatchObject({ input: 'letters', tiles: 'c64' });
    chooseCharacter(b);
    expect(loadOptions()).toMatchObject({ input: 'letters', tiles: 'apple2' });
  });
});
