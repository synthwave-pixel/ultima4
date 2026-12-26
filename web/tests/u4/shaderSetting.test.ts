import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { appearanceLines, interfaceLine, WIDTH, wrap } from '../../src/game/menu.ts';
import { chooseCharacter, charKey, newCharacter } from '../../src/game/characters.ts';
import { kept, useStore } from '../../src/game/keyStore.ts';
import {
  ALL_TILES,
  DEFAULTS,
  loadOptions,
  normaliseOptions,
  saveOptions,
  SHADER_CHOICES,
  shaderOf,
  takeLook,
  useLookShaders,
  useSettingsSplit,
  type Options,
  type ShaderChoice,
  type Tiles,
} from '../../src/game/settings.ts';
import { SHADER_NAMES, SHADERS, VERTEX_SOURCE } from '../../src/shaders/index.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { U4_LOOK_SHADERS } from '../../src/u4/game/lookShaders.ts';
import { parseU4, restoreU4, serializeU4 } from '../../src/u4/game/saves.ts';
import { U4_DEFAULTS, U4_SPLIT } from '../../src/u4/game/savedSettings.ts';
import { FakePlatform } from '../helpers.ts';
import { u4Files } from './helpers.ts';
import { memoryStore } from './magicHelpers.ts';

const data = loadU4Data(u4Files());
const APPLE: Tiles[] = ['apple2', 'apple2e', 'apple2c'];

beforeEach(() => useLookShaders(U4_LOOK_SHADERS));
afterEach(() => {
  useLookShaders(null);
  useSettingsSplit(null);
  chooseCharacter(null);
  useStore();
});

const game = (o: Partial<Options> = {}): U4Game => {
  const g = new U4Game(data, new FakePlatform());
  g.options = { ...U4_DEFAULTS, ...o };
  return g;
};
const line = (g: U4Game, name: string) => appearanceLines(g).find((l) => l.label.startsWith(`${name}:`))!;

describe('the shaders', () => {
  it('are GLSL ES 3.00 fragment programs with the inputs the overlay sets', () => {
    expect(VERTEX_SOURCE.startsWith('#version 300 es')).toBe(true);
    for (const name of SHADER_NAMES) {
      const source: string = SHADERS[name];
      expect(source.startsWith('#version 300 es'), name).toBe(true);
      for (const input of ['u_game', 'u_letters', 'u_hasLetters', 'u_gameSize', 'u_grid', 'o_color']) expect(source, name).toContain(input);
    }
  });
});

/** Each look starts with its own shader, and another can be chosen after (the owner's, 2026-12-25; Ultima III's). */
describe('the Shader setting', () => {
  it('starts each look with its own', () => {
    expect(U4_LOOK_SHADERS.starts).toEqual({
      'modern-pc': 'Aperture grille',
      'pc-ega': 'Hyllian CRT',
      apple2: 'Hyllian CRT',
      'pc-cga': 'Sameboy LCD',
      'pc-vga': 'Soft glow',
      c64: 'Aperture grille',
      apple2e: 'Aperture grille',
      apple2c: 'Aperture grille',
      x68k: 'Aperture grille',
      'x68k-original': 'Aperture grille',
    });
    expect(Object.keys(U4_LOOK_SHADERS.starts).sort()).toEqual([...ALL_TILES].sort());
    expect(U4_DEFAULTS.shader).toBe(U4_LOOK_SHADERS.starts[U4_DEFAULTS.tiles]);
  });

  it('changing the look brings its shader, whatever was chosen before', () => {
    const g = game({ shader: 'Soft glow' });
    for (let i = 0; i < ALL_TILES.length; i++) {
      void line(g, 'Look').act?.();
      expect(g.options.shader, g.options.tiles).toBe(U4_LOOK_SHADERS.starts[g.options.tiles]);
    }
  });

  it('another is chosen after, through every choice, under any look', () => {
    for (const tiles of [...APPLE, 'c64', 'modern-pc'] as Tiles[]) {
      const g = game({ tiles, shader: 'Off' });
      const seen = SHADER_CHOICES.map(() => {
        const now = line(g, 'Shader');
        expect(now.note).toBeTruthy();
        void now.act?.();
        return now.label;
      });
      expect(seen, tiles).toEqual(SHADER_CHOICES.map((c) => `Shader: ${c === 'Aperture grille' ? 'Aperture' : c}`));
      expect(g.options.shader, tiles).toBe('Off');
      expect(g.options.tiles).toBe(tiles);
    }
  });

  it("fits the menu: each choice's line whole, its note in the four rows under the list", () => {
    for (const shader of SHADER_CHOICES) {
      const l = line(game({ shader }), 'Shader');
      expect(l.label.length, l.label).toBeLessThanOrEqual(WIDTH);
      expect(wrap(l.note ?? '').length, l.note).toBeLessThanOrEqual(4);
    }
  });

  it('is in place of Scanlines, which a game with no shaders keeps', () => {
    expect(line(game(), 'Scanlines')).toBeUndefined();
    useLookShaders(null);
    expect(line(game(), 'Shader')).toBeUndefined();
    expect(line(game(), 'Scanlines').label).toBe('Scanlines: Off');
  });

  it('offers and shows only Off and Scanlines where the shaders cannot run, the choice itself kept', () => {
    const g = game({ tiles: 'c64', shader: 'Aperture grille' });
    g.hooks.shadersRun = () => false;
    expect(line(g, 'Shader').label).toBe('Shader: Scanlines');
    expect(g.options.shader).toBe('Aperture grille');
    void line(g, 'Shader').act?.();
    expect(g.options.shader).toBe('Off');
    void line(g, 'Shader').act?.();
    expect(g.options.shader).toBe('Scanlines');
  });

  it('is one for both interfaces: switching keeps it, unless the look changes too', async () => {
    const g = game({ tiles: 'c64', shader: 'Soft glow' });
    await interfaceLine(g).act?.();
    expect(g.options).toMatchObject({ tileSet: 'original', tiles: 'c64', shader: 'Soft glow' });
    const o = { ...U4_DEFAULTS };
    takeLook(o, 'pc-ega');
    expect(o).toMatchObject({ tiles: 'pc-ega', shader: 'Hyllian CRT' });
    o.shader = 'CRT';
    takeLook(o, 'pc-ega'); // the look it has already: nothing changed
    expect(o.shader).toBe('CRT');
  });
});

/** Settings from before the Shader setting: each player goes on seeing what they saw (the owner's, 2026-12-25). */
describe('a player from before the Shader setting', () => {
  const was = (o: Partial<Options>) => normaliseOptions(o).shader;

  it('keeps the scanlines they had, on or off, by the interface they are in', () => {
    expect(was({ tileSet: 'original', tiles: 'c64', scanlines: false, pcScanlines: true })).toBe('Scanlines');
    expect(was({ tileSet: 'original', tiles: 'c64', scanlines: true, pcScanlines: false })).toBe('Off');
    expect(was({ tileSet: 'standard', tiles: 'c64', scanlines: false, pcScanlines: true })).toBe('Off');
    expect(was({ tileSet: 'standard', tiles: 'modern-pc', scanlines: true, pcScanlines: false })).toBe('Scanlines');
  });

  it('keeps them under the Apple looks, which always had them', () => {
    for (const tiles of APPLE) expect(was({ tileSet: 'original', tiles, scanlines: false, pcScanlines: false }), tiles).toBe('Scanlines');
  });

  it('a choice kept is kept; one this build has not is as if none were', () => {
    expect(was({ tileSet: 'original', tiles: 'c64', pcScanlines: true, shader: 'Off' })).toBe('Off');
    expect(was({ tileSet: 'original', tiles: 'c64', pcScanlines: false, shader: 'Vectrex' as ShaderChoice })).toBe('Off');
  });

  it('settings that say nothing of the look say nothing of the shader; nor does a game with no shaders', () => {
    expect(normaliseOptions({ rules: 'story' })).toEqual({ rules: 'story' });
    useLookShaders(null);
    expect(was({ tileSet: 'original', tiles: 'c64', pcScanlines: true })).toBeUndefined();
  });

  it("a character's record is read so, and a change of look then brings the look's own", () => {
    memoryStore();
    useSettingsSplit(U4_SPLIT);
    const id = newCharacter();
    chooseCharacter(id);
    const { shader: _none, ...old } = { ...U4_DEFAULTS, tileSet: 'original' as const, tiles: 'c64' as const };
    kept().setItem(charKey(id, 'settings'), JSON.stringify(old));
    const o = loadOptions();
    expect(shaderOf(o)).toBe('Scanlines');
    takeLook(o, 'pc-cga');
    saveOptions(o);
    expect(loadOptions()).toMatchObject({ tiles: 'pc-cga', shader: 'Sameboy LCD' });
  });

  it("a save's copy never overrides what the character's old record shows", () => {
    memoryStore();
    useSettingsSplit(U4_SPLIT);
    const id = newCharacter();
    chooseCharacter(id);
    const g = game({ tileSet: 'original', tiles: 'c64', shader: 'Soft glow' });
    const d = parseU4(JSON.stringify(serializeU4(g)));
    const { shader: _none, ...old } = { ...U4_DEFAULTS, tileSet: 'original' as const, tiles: 'c64' as const };
    kept().setItem(charKey(id, 'settings'), JSON.stringify(old));
    g.options = loadOptions();
    restoreU4(g, d, true);
    expect(g.options.shader).toBe('Scanlines');
  });

  // Remastered's own is the grille for new players (the owner's, 2026-12-26); it was plain for those who had it before.
  it('in Remastered goes on plain: by the character’s record, or by an old save alone', () => {
    memoryStore();
    useSettingsSplit(U4_SPLIT);
    const { shader: _none, ...old } = { ...U4_DEFAULTS };
    const id = newCharacter();
    chooseCharacter(id);
    kept().setItem(charKey(id, 'settings'), JSON.stringify(old));
    expect(shaderOf(loadOptions())).toBe('Off');
    kept().removeItem(charKey(id, 'settings'));
    expect(shaderOf(loadOptions())).toBe('Aperture grille'); // a new player's
    const g = game();
    const d = parseU4(JSON.stringify(serializeU4(g)));
    (d as { settings?: unknown }).settings = old;
    restoreU4(g, d, true);
    expect(g.options).toMatchObject({ tiles: 'modern-pc', shader: 'Off' });
  });

  it('an old save alone gives what it was played with', () => {
    const g = game();
    const d = parseU4(JSON.stringify(serializeU4(g)));
    const { shader: _none, ...old } = { ...U4_DEFAULTS, tileSet: 'original', tiles: 'apple2e', pcScanlines: false };
    (d as { settings?: unknown }).settings = old;
    restoreU4(g, d, true);
    expect(g.options).toMatchObject({ tiles: 'apple2e', shader: 'Scanlines' });
  });
});

describe('what is shown', () => {
  it('is the shader chosen, or the scanlines setting in a game with none', () => {
    expect(shaderOf({ ...U4_DEFAULTS, tiles: 'c64', shader: 'CRT' })).toBe('CRT');
    useLookShaders(null);
    expect(shaderOf({ ...DEFAULTS, tileSet: 'original' })).toBe('Scanlines');
    expect(shaderOf({ ...DEFAULTS, tileSet: 'original', pcScanlines: false })).toBe('Off');
    expect(shaderOf({ ...DEFAULTS, scanlines: true })).toBe('Scanlines');
  });
});
