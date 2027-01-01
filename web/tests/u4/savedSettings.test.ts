import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULTS, loadOptions, saveOptions, useSettingsSplit, type Options } from '../../src/game/settings.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { chooseCharacter, newCharacter } from '../../src/game/characters.ts';
import { memoryStore } from './magicHelpers.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { parseU4, restoreU4, serializeU4 } from '../../src/u4/game/saves.ts';
import { GAME_SETTINGS, MACHINE_SETTINGS, U4_DEFAULTS } from '../../src/u4/game/savedSettings.ts';
import { FakePlatform } from '../helpers.ts';
import { u4Files } from './helpers.ts';

type U4Options = Options & { ranged?: 'u4' | 'u5'; autoTorches?: boolean };

const newGame = (): U4Game => {
  const g = new U4Game(loadU4Data(u4Files()), new FakePlatform());
  g.options = { ...DEFAULTS };
  return g;
};

/** The game's own settings - Gameplay's and Appearance's, the device's left out - kept with a save and taken up with it (the owner's, 2026-12-07). */
describe("a save's settings", () => {
  const played: Partial<U4Options> = {
    rules: 'classic',
    ranged: 'u5',
    tileSet: 'original',
    tiles: 'pc-cga',
    autoAim: false,
    quickFights: true,
    autoCombat: 'allies',
    autoTorches: true,
    font: 'dos',
    dialog: 'log',
    shader: 'Soft glow',
    smoothMotion: false,
    statusLetters: true,
    dungeonMap: 'full',
    dungeonView: 'full',
    soundChoice: 'upgrade',
    effectsChoice: 'classical',
  };

  it('keeps every Gameplay and Appearance line but the device', () => {
    expect([...GAME_SETTINGS].sort()).toEqual(Object.keys(played).sort());
  });

  it('switches to the settings it was saved under, silently', () => {
    const g = newGame();
    Object.assign(g.options, played);
    const d = parseU4(JSON.stringify(serializeU4(g)));
    g.options = { ...DEFAULTS };
    const apply = vi.fn();
    g.hooks.applyOptions = apply;
    restoreU4(g, d, true);
    for (const [k, v] of Object.entries(played)) expect((g.options as U4Options)[k as keyof U4Options], k).toBe(v);
    expect(apply).toHaveBeenCalledWith(g.options);
    expect(g.notes.some((n) => /setting/i.test(JSON.stringify(n)))).toBe(false);
  });

  it("leaves the device's own lines as the player set them", () => {
    const g = newGame();
    Object.assign(g.options, {
      input: 'letters',
      keyboard: 'azerty',
      maxInput: 'fast',
      autoPause: true,
      musicLevel: 3,
      batterySaver: true,
    });
    const d = parseU4(JSON.stringify(serializeU4(g)));
    g.options = { ...DEFAULTS };
    restoreU4(g, d, true);
    expect(g.options.input).toBe(DEFAULTS.input);
    expect(g.options.keyboard).toBe(DEFAULTS.keyboard);
    expect(g.options.maxInput).toBe(DEFAULTS.maxInput);
    expect(g.options.autoPause).toBe(DEFAULTS.autoPause);
    expect(g.options.musicLevel).toBe(DEFAULTS.musicLevel);
    expect(g.options.batterySaver).toBe(DEFAULTS.batterySaver);
  });

  it('changes nothing for a save from before settings were kept', () => {
    const g = newGame();
    const d = parseU4(JSON.stringify(serializeU4(g)));
    delete (d as { settings?: unknown }).settings;
    g.options = { ...DEFAULTS, rules: 'story', tiles: 'pc-ega', tileSet: 'original' };
    const before = { ...g.options };
    restoreU4(g, d, true);
    expect(g.options).toEqual(before);
  });

  it('takes nothing it cannot use: a value this build does not have, a look the interface does not offer', () => {
    const g = newGame();
    const d = parseU4(JSON.stringify(serializeU4(g)));
    (d as { settings?: unknown }).settings = {
      rules: 'nightmare',
      ranged: 'u9',
      tileSet: 'original',
      tiles: 'modern-pc',
      font: 'comic',
      quickFights: 'yes',
      autoTorches: 'yes',
    };
    g.options = { ...DEFAULTS, rules: 'modern', quickFights: false };
    restoreU4(g, d, true);
    expect(g.options.rules).toBe('modern');
    expect((g.options as U4Options).ranged).not.toBe('u9');
    expect(g.options.tileSet).toBe('original');
    expect(g.options.tiles).not.toBe('modern-pc');
    expect(g.options.font).toBe(DEFAULTS.font);
    expect(g.options.quickFights).toBe(false);
    expect((g.options as U4Options).autoTorches).not.toBe('yes');
  });
});

/** Approach A (the owner's, 2026-12-15): the game's settings are the character's; a save's copy fills only what they lack. */
describe('settings kept with the character', () => {
  const split = (): string => {
    memoryStore();
    useSettingsSplit({ game: GAME_SETTINGS, machine: MACHINE_SETTINGS, defaults: U4_DEFAULTS });
    const id = newCharacter();
    chooseCharacter(id);
    return id;
  };
  afterEach(() => {
    useSettingsSplit(null);
    chooseCharacter(null);
    useStore();
  });

  it('lists the game keys and the machine keys, Snap targets in neither, Ranged Ultima V by default', () => {
    expect([...GAME_SETTINGS]).toEqual([
      'tileSet',
      'rules',
      'ranged',
      'autoAim',
      'quickFights',
      'autoCombat',
      'autoTorches',
      'tiles',
      'font',
      'dialog',
      'shader',
      'statusLetters',
      'smoothMotion',
      'dungeonMap',
      'dungeonView',
      'soundChoice',
      'effectsChoice',
    ]);
    expect([...MACHINE_SETTINGS]).toEqual(['input', 'keyboard', 'maxInput', 'autoPause', 'musicLevel', 'effectsLevel', 'batterySaver']);
    expect([...GAME_SETTINGS, ...MACHINE_SETTINGS]).not.toContain('snapTargets');
    expect(U4_DEFAULTS.ranged).toBe('u5');
  });

  it("a save never overrides the character's look", () => {
    split();
    const g = newGame();
    g.options = { ...loadOptions(), tiles: 'apple2' };
    const d = parseU4(JSON.stringify(serializeU4(g)));
    g.options = { ...loadOptions(), tiles: 'c64' };
    saveOptions(g.options);
    restoreU4(g, d, true);
    expect(g.options.tiles).toBe('c64');
  });

  it('a save fills what the record lacks', () => {
    split();
    const g = newGame();
    g.options = { ...loadOptions(), dialog: 'log' };
    const d = parseU4(JSON.stringify(serializeU4(g)));
    g.options = loadOptions();
    restoreU4(g, d, true);
    expect(g.options.dialog).toBe('log');
    expect(loadOptions().dialog).toBe('log');
  });

  it('a change in play survives quitting without a save', () => {
    split();
    saveOptions({ ...loadOptions(), tiles: 'c64' });
    expect(loadOptions().tiles).toBe('c64');
  });
});
