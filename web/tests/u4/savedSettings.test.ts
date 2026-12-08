import { describe, expect, it, vi } from 'vitest';
import { DEFAULTS, type Options } from '../../src/game/settings.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { parseU4, restoreU4, serializeU4 } from '../../src/u4/game/saves.ts';
import { SAVED_SETTINGS } from '../../src/u4/game/savedSettings.ts';
import { FakePlatform } from '../helpers.ts';
import { u4Files } from './helpers.ts';

type U4Options = Options & { ranged?: 'u4' | 'u5' };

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
    snapTargets: false,
    quickFights: true,
    autoCombat: 'allies',
    font: 'dos',
    dialog: 'log',
    scanlines: true,
    pcScanlines: false,
    smoothMotion: false,
    statusLetters: true,
    dungeonMap: 'full',
    dungeonView: 'full',
  };

  it('keeps every Gameplay and Appearance line but the device', () => {
    expect([...SAVED_SETTINGS].sort()).toEqual(Object.keys(played).sort());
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
    };
    g.options = { ...DEFAULTS, rules: 'modern', quickFights: false };
    restoreU4(g, d, true);
    expect(g.options.rules).toBe('modern');
    expect((g.options as U4Options).ranged).not.toBe('u9');
    expect(g.options.tileSet).toBe('original');
    expect(g.options.tiles).not.toBe('modern-pc');
    expect(g.options.font).toBe(DEFAULTS.font);
    expect(g.options.quickFights).toBe(false);
  });
});
