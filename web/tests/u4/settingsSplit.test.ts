import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useStore, kept } from '../../src/game/keyStore.ts';
import { charKey, chooseCharacter, newCharacter } from '../../src/game/characters.ts';
import { deleteCharacter } from '../../src/game/storage.ts';
import {
  DEFAULTS,
  SETTINGS_KEY,
  holdGameSettings,
  loadOptions,
  moveToSplit,
  saveOptions,
  useSettingsSplit,
  type Options,
} from '../../src/game/settings.ts';
import { memoryStore } from './magicHelpers.ts';

const SPLIT = { game: ['tiles', 'rules'], machine: ['input', 'musicLevel'], defaults: DEFAULTS } as const;
const read = (key: string): Record<string, unknown> | null => {
  const raw = kept().getItem(key);
  return raw === null ? null : (JSON.parse(raw) as Record<string, unknown>);
};
const charRecord = (id: string): Record<string, unknown> | null => read(charKey(id, 'settings'));

beforeEach(() => {
  memoryStore();
  useSettingsSplit(SPLIT);
  chooseCharacter(null);
});
afterEach(() => {
  holdGameSettings(false);
  useSettingsSplit(null);
  chooseCharacter(null);
  useStore();
});

describe('game settings with the character, machine settings with the machine (the owner’s, 2026-12-15)', () => {
  it('saves each key to its own record', () => {
    const a = newCharacter();
    chooseCharacter(a);
    saveOptions({ ...loadOptions(), tiles: 'c64', input: 'letters' });
    expect(charRecord(a)).toMatchObject({ tiles: 'c64' });
    expect(charRecord(a)).not.toHaveProperty('input');
    expect(read(SETTINGS_KEY)).toMatchObject({ input: 'letters' });
    expect(read(SETTINGS_KEY)).not.toHaveProperty('tiles');
  });

  it('machine settings are shared, game settings are each character’s', () => {
    const a = newCharacter();
    const b = newCharacter();
    chooseCharacter(a);
    saveOptions({ ...loadOptions(), tiles: 'c64', input: 'letters' });
    chooseCharacter(b);
    const o = loadOptions();
    expect(o.input).toBe('letters');
    expect(o.tiles).toBe(DEFAULTS.tiles);
  });

  it('first run keeps machine settings without a character', () => {
    saveOptions({ ...loadOptions(), input: 'letters' });
    const keys = Array.from({ length: kept().length }, (_, i) => kept().key(i)!);
    expect(keys.some((k) => k.includes('.char.'))).toBe(false);
    expect(read(SETTINGS_KEY)).toMatchObject({ input: 'letters' });
  });

  it('held game settings are not written', () => {
    const a = newCharacter();
    chooseCharacter(a);
    saveOptions({ ...loadOptions(), tiles: 'apple2' });
    holdGameSettings(true);
    saveOptions({ ...loadOptions(), tiles: 'c64', input: 'letters' });
    expect(charRecord(a)).toMatchObject({ tiles: 'apple2' });
    expect(read(SETTINGS_KEY)).toMatchObject({ input: 'letters' });
  });

  it('refused storage: the defaults, and nothing thrown', () => {
    const refuse = (): never => {
      throw new Error('refused');
    };
    useStore({ length: 0, key: () => null, getItem: refuse, setItem: refuse, removeItem: refuse, clear: refuse });
    expect(loadOptions()).toEqual({ ...DEFAULTS });
    expect(() => saveOptions({ ...DEFAULTS })).not.toThrow();
  });

  it('moveToSplit takes machine keys from the character in use, once', () => {
    const a = newCharacter();
    chooseCharacter(a);
    kept().setItem(charKey(a, 'settings'), JSON.stringify({ tiles: 'c64', input: 'letters' }));
    kept().setItem(SETTINGS_KEY, JSON.stringify({ input: 'controller' }));
    moveToSplit();
    expect(read(SETTINGS_KEY)).toMatchObject({ input: 'letters', split: 1 });
    kept().setItem(charKey(a, 'settings'), JSON.stringify({ tiles: 'c64', input: 'controller' }));
    moveToSplit();
    expect(read(SETTINGS_KEY)).toMatchObject({ input: 'letters' });
    expect(loadOptions().tiles).toBe('c64');
  });

  it('deleting the last character keeps the machine record', () => {
    const a = newCharacter();
    chooseCharacter(a);
    saveOptions({ ...loadOptions(), tiles: 'c64', input: 'letters' });
    const machine = kept().getItem(SETTINGS_KEY);
    deleteCharacter(a);
    expect(kept().getItem(SETTINGS_KEY)).toBe(machine);
  });

  it('a machine-only change leaves the character’s record unwritten, its missing keys still missing (the final review)', () => {
    const a = newCharacter();
    chooseCharacter(a);
    kept().setItem(charKey(a, 'settings'), JSON.stringify({ tiles: 'c64' }));
    const store = kept();
    const writes = vi.spyOn(store, 'setItem');
    saveOptions({ ...loadOptions(), input: 'letters' });
    expect(writes.mock.calls.map(([key]) => key)).not.toContain(charKey(a, 'settings'));
    expect(charRecord(a)).toEqual({ tiles: 'c64' });
    expect(read(SETTINGS_KEY)).toMatchObject({ input: 'letters' });
  });

  it('a game change writes the character’s record', () => {
    const a = newCharacter();
    chooseCharacter(a);
    kept().setItem(charKey(a, 'settings'), JSON.stringify({ tiles: 'c64' }));
    saveOptions({ ...loadOptions(), rules: 'story' });
    expect(charRecord(a)).toMatchObject({ tiles: 'c64', rules: 'story' });
  });

  it('a refused machine write still keeps the character’s game change (the final review)', () => {
    const a = newCharacter();
    chooseCharacter(a);
    const store = kept();
    const real = store.setItem.bind(store);
    vi.spyOn(store, 'setItem').mockImplementation((key: string, value: string) => {
      if (key === SETTINGS_KEY) throw new Error('quota');
      real(key, value);
    });
    expect(() => saveOptions({ ...loadOptions(), tiles: 'apple2', input: 'letters' })).not.toThrow();
    expect(charRecord(a)).toMatchObject({ tiles: 'apple2' });
  });

  it('no split: as before, the whole of the settings in the character’s record', () => {
    useSettingsSplit(null);
    const a = newCharacter();
    chooseCharacter(a);
    const o: Options = { ...loadOptions(), tiles: 'c64', input: 'letters' };
    saveOptions(o);
    expect(charRecord(a)).toEqual(JSON.parse(JSON.stringify(o)));
  });
});
