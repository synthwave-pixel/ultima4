import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { charKey, chooseCharacter, markPlayed, newCharacter } from '../../src/game/characters.ts';
import { K } from '../../src/game/io.ts';
import { kept, useStore } from '../../src/game/keyStore.ts';
import { loadOptions, saveOptions, useSettingsSplit, type Options } from '../../src/game/settings.ts';
import { characters, currentCharacter } from '../../src/game/storage.ts';
import { exportText, importGame, type Transfer } from '../../src/game/transfer.ts';
import { serialize } from '../../src/game/ultima5Saves.ts';
import { GAME_SETTINGS, MACHINE_SETTINGS, U4_DEFAULTS } from '../../src/u4/game/savedSettings.ts';
import { newGame } from '../helpers.ts';
import { memoryStore } from './magicHelpers.ts';

const transfer = (text: string): Transfer => ({
  copy: async () => {},
  paste: async () => text,
  save: async (_t, name) => name,
  open: async () => '',
});
/** A game exported with `settings`, or with none. */
const exported = (name: string, settings?: Partial<Options>): string => {
  const { g } = newGame();
  g.s.members[0].name = name;
  return JSON.stringify(settings ? { ...serialize(g), settings } : serialize(g));
};
const record = (id: string): Record<string, unknown> =>
  JSON.parse(kept().getItem(charKey(id, 'settings')) ?? '{}') as Record<string, unknown>;
/** An import from the clipboard, the answer `keys` after the list opens on Cancel. */
async function imported(text: string, ...keys: number[]): Promise<boolean> {
  const { g, p } = newGame();
  g.options = loadOptions(); // the settings in use: the character chosen's, as in play
  g.hooks.transfer = transfer(text);
  p.keys.push(K.Enter, ...keys);
  return importGame(g);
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

describe('import and export, the settings split (the owner’s, 2026-12-15)', () => {
  it('an added import starts from the defaults and the file, not the character in use', async () => {
    const a = newCharacter();
    chooseCharacter(a);
    saveOptions({ ...loadOptions(), tiles: 'apple2', rules: 'story' });
    expect(await imported(exported('Nell', { rules: 'classic' }), K.Up, K.Enter)).toBe(true);
    const nell = characters().find((c) => c.id !== a)!.id;
    expect(record(nell)).toMatchObject({ rules: 'classic', tiles: U4_DEFAULTS.tiles });
  });

  it('an import with no settings starts from the defaults', async () => {
    const a = newCharacter();
    chooseCharacter(a);
    saveOptions({ ...loadOptions(), tiles: 'apple2' });
    expect(await imported(exported('Nell'), K.Up, K.Enter)).toBe(true);
    const nell = characters().find((c) => c.id !== a)!.id;
    expect(record(nell).tiles ?? U4_DEFAULTS.tiles).toBe(U4_DEFAULTS.tiles);
  });

  it('the character imported is the one the title opens in after the reload (the final review)', async () => {
    const a = newCharacter();
    chooseCharacter(a);
    markPlayed(a);
    expect(await imported(exported('Nell', { tiles: 'apple2' }), K.Up, K.Enter)).toBe(true);
    const nell = characters().find((c) => c.id !== a)!.id;
    chooseCharacter(null); // the reload
    expect(currentCharacter()).toBe(nell);
  });

  it('export carries the game’s keys only', () => {
    const { g } = newGame();
    g.inPlay = true;
    g.options = { ...loadOptions(), input: 'letters', tiles: 'c64' };
    const out = JSON.parse(exportText(g)!) as { settings: Record<string, unknown> };
    expect(out.settings).toMatchObject({ tiles: 'c64' });
    expect(out.settings).not.toHaveProperty('input');
  });

  it('replace takes the file’s game keys, the machine’s left alone', async () => {
    expect(await imported(exported('Nell', { tiles: 'apple2' }), K.Up, K.Enter)).toBe(true);
    const nell = characters()[0].id;
    chooseCharacter(nell);
    saveOptions({ ...loadOptions(), input: 'letters' });
    expect(await imported(exported('Nell', { tiles: 'c64', input: 'controller' }), K.Up, K.Up, K.Enter)).toBe(true);
    expect(record(nell)).toMatchObject({ tiles: 'c64' });
    expect(loadOptions().input).toBe('letters');
  });
});
