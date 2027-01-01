import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { K, Pad } from '../../src/game/io.ts';
import { charKey, chooseCharacter, newCharacter } from '../../src/game/characters.ts';
import { kept, useStore } from '../../src/game/keyStore.ts';
import {
  holdGameSettings,
  loadOptions,
  looksOffered,
  saveOptions,
  useLookShaders,
  useSettingsSplit,
  type Options,
} from '../../src/game/settings.ts';
import { readTitleExe } from '../../src/u4/data/titleExe.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { newGame } from '../../src/u4/game/newGame.ts';
import { U4Title } from '../../src/u4/game/title.ts';
import { useSaves } from '../../src/game/saveCodec.ts';
import { ultima4Saves } from '../../src/u4/game/saves.ts';
import { applyPreset, CLASSIC_FIRST_LOOK, type Preset } from '../../src/u4/game/presets.ts';
import { U4_LOOK_SHADERS } from '../../src/u4/game/lookShaders.ts';
import { GAME_SETTINGS, MACHINE_SETTINGS, U4_DEFAULTS } from '../../src/u4/game/savedSettings.ts';
import { FakePlatform } from '../helpers.ts';
import { testArt } from './remasteredHelpers.ts';
import { u4Files } from './helpers.ts';
import { memoryStore } from './magicHelpers.ts';

const files = u4Files();
const data = loadU4Data(files);
const t = readTitleExe(files.get('TITLE.EXE'));
const SKIP_STORY = [Pad.B, K.Up, Pad.A];
const NAME = [K.Down, Pad.A];
const SIR = [K.Right, Pad.A];
/** The story left, Choose thy virtue: Compassion, the farewell's two pages. */
const READING = [...SKIP_STORY, K.Down, Pad.A, K.Down, Pad.A, Pad.A, Pad.A];
/** Classic's reading: the gypsy's seven questions, A each, then the farewell. */
const CARDS = [...SKIP_STORY, ...Array<number>(14).fill(Pad.A), Pad.A, Pad.A];
/** The mirror's Appearance screen, left as it is. */
const MIRROR = [K.Up, Pad.A];

const COMMON = {
  effectsChoice: 'match',
  quickFights: false,
  autoCombat: 'off',
  autoTorches: false,
  font: 'sixtyfour',
  dungeonMap: 'small',
  dungeonView: 'mini',
};
const COLUMNS: Record<Preset, Record<string, unknown>> = {
  modern: {
    ...COMMON,
    tileSet: 'standard',
    rules: 'modern',
    ranged: 'u5',
    autoAim: true,
    tiles: 'modern-pc',
    dialog: 'play',
    shader: 'Aperture grille',
    smoothMotion: true,
    statusLetters: false,
    soundChoice: 'classical',
  },
  story: {
    ...COMMON,
    tileSet: 'standard',
    rules: 'story',
    ranged: 'u5',
    autoAim: true,
    tiles: 'modern-pc',
    dialog: 'play',
    shader: 'Aperture grille',
    smoothMotion: true,
    statusLetters: false,
    soundChoice: 'ambient',
  },
  classic: {
    ...COMMON,
    tileSet: 'original',
    rules: 'classic',
    ranged: 'u4',
    autoAim: false,
    tiles: CLASSIC_FIRST_LOOK,
    dialog: 'log',
    shader: 'Aperture grille',
    smoothMotion: false,
    statusLetters: true,
    soundChoice: 'upgrade',
  },
};

/** A new game driven by `keys`, Remastered made; the menus' titles as they came up, and the list the Look offered. */
function play(keys: number[]) {
  const p = new FakePlatform();
  const g = new U4Game(data, p);
  g.options = { ...loadOptions(), input: 'controller' };
  g.remastered = testArt();
  g.text.select(0);
  const titles: string[] = [];
  let looks: { labels: string[]; at: number } | null = null;
  let last: string | undefined;
  let n = 0;
  let redraws = 0;
  /** The look in use and the title's redraws so far, each time the Look and Thine Adventure read a key. */
  const atLook: { tiles: string; redraws: number }[] = [];
  const atAdventure: { tiles: string; redraws: number }[] = [];
  /** Each menu's frame (its blue's bounds, EGA pixels) as first drawn: the fills since the key before it. */
  const frames: Record<string, [number, number, number, number]> = {};
  let blue: [number, number, number, number][] = [];
  const fill = g.draw.fill.bind(g.draw);
  g.draw.fill = (x1, y1, x2, y2) => {
    if (g.draw.pen === 1) blue.push([x1, y1, x2, y2]);
    fill(x1, y1, x2, y2);
  };
  p.next = () => {
    const shown = g.menuShown;
    if (shown?.title !== last && shown?.title) {
      titles.push(shown.title);
      if (!frames[shown.title] && blue.length)
        frames[shown.title] = [
          Math.min(...blue.map((f) => f[0])),
          Math.min(...blue.map((f) => f[1])),
          Math.max(...blue.map((f) => f[2])),
          Math.max(...blue.map((f) => f[3])),
        ];
    }
    blue = [];
    if (shown?.title === 'Look' && !looks) looks = { labels: [...shown.labels], at: shown.at ?? -1 };
    if (shown?.title === 'Look') atLook.push({ tiles: g.options.tiles, redraws });
    if (shown?.title === 'Thine Adventure' && shown.title !== last) atAdventure.push({ tiles: g.options.tiles, redraws });
    last = shown?.title;
    return keys[n++];
  };
  return {
    g,
    titles,
    atLook,
    atAdventure,
    frames,
    looks: () => looks,
    made: () => newGame(g, t, { clearBox: () => {}, redraw: () => void redraws++ }),
  };
}

beforeEach(() => {
  useLookShaders(U4_LOOK_SHADERS);
  memoryStore();
  useSettingsSplit({ game: GAME_SETTINGS, machine: MACHINE_SETTINGS, defaults: U4_DEFAULTS });
  chooseCharacter(null);
});
afterEach(() => {
  useLookShaders(null);
  holdGameSettings(false);
  useSettingsSplit(null);
  chooseCharacter(null);
  useStore();
});

describe('the three presets (the owner’s, 2026-12-15)', () => {
  it('each preset sets exactly its column', () => {
    for (const p of ['modern', 'story', 'classic'] as const) {
      const o = {
        ...U4_DEFAULTS,
        tiles: 'apple2',
        rules: 'story',
        soundChoice: 'electronic',
        effectsChoice: 'speaker',
        quickFights: true,
        autoTorches: true,
      } as Options;
      applyPreset(o, p);
      const got = Object.fromEntries(GAME_SETTINGS.map((k) => [k, (o as unknown as Record<string, unknown>)[k]]));
      expect(got, p).toEqual(COLUMNS[p]);
    }
  });

  it('Classic asks the look with C64 first and offers Retro’s looks', async () => {
    const s = play([...NAME, ...SIR, K.Down, Pad.A, K.Up, Pad.A, ...CARDS]);
    expect(await s.made()).toBe(true);
    const offered = looksOffered('original');
    expect(s.looks()!.labels).toHaveLength(offered.length);
    expect(offered[s.looks()!.at]).toBe(CLASSIC_FIRST_LOOK);
    const look = offered[offered.indexOf(CLASSIC_FIRST_LOOK) - 1];
    expect(s.g.options.tiles).toBe(look);
    expect(s.g.options.shader).toBe(U4_LOOK_SHADERS.starts[look]); // the look's own shader with it
    expect(s.g.options).toMatchObject({ tileSet: 'original', rules: 'classic', dialog: 'log' });
  });

  it('B at Thine Adventure goes back to Lady/Sir', async () => {
    const s = play([...NAME, ...SIR, Pad.B, K.Left, Pad.A, Pad.A, ...MIRROR, ...READING]);
    expect(await s.made()).toBe(true);
    expect(s.titles.filter((x) => x === 'Thine Adventure')).toHaveLength(2);
    expect(s.g.s.members[0].sex.charCodeAt(0)).toBe(0x0c); // Lady, the second time
  });

  it('B at the Look goes back to Thine Adventure', async () => {
    const s = play([...NAME, ...SIR, K.Down, Pad.A, Pad.B, Pad.A, ...MIRROR, ...READING]);
    expect(await s.made()).toBe(true);
    expect(s.titles.filter((x) => x === 'Thine Adventure')).toHaveLength(2);
    expect(s.g.options).toMatchObject({ rules: 'modern', tiles: 'modern-pc', shader: 'Aperture grille' });
  });

  it('Modern reaches the mirror after Thine Adventure, and B there goes back to it', async () => {
    const s = play([...NAME, ...SIR, Pad.A, Pad.B, Pad.A, ...MIRROR, ...READING]);
    expect(await s.made()).toBe(true);
    const at = s.titles.indexOf('Thine Adventure');
    expect(s.titles.indexOf('Appearance')).toBeGreaterThan(at);
    expect(s.titles.filter((x) => x === 'Thine Adventure')).toHaveLength(2);
  });

  it('the Look shows each look as the bar reaches it: the look applied and the title drawn again in it', async () => {
    const s = play([...NAME, ...SIR, K.Down, Pad.A, K.Up, K.Up, K.Down, Pad.A, ...CARDS]);
    expect(await s.made()).toBe(true);
    const offered = looksOffered('original');
    const at = offered.indexOf(CLASSIC_FIRST_LOOK);
    expect(s.atLook.map((x) => x.tiles)).toEqual([CLASSIC_FIRST_LOOK, offered[at - 1], offered[at - 2], offered[at - 1]]);
    // Drawn again each time the look changed, before the bar was read on it - and not for the look it opened on.
    expect(s.atLook.map((x) => x.redraws)).toEqual([0, 1, 2, 3]);
    expect(s.g.options.tiles).toBe(offered[at - 1]);
  });

  it('B at the Look puts the preset’s look back, the title drawn again for Thine Adventure', async () => {
    const s = play([...NAME, ...SIR, K.Down, Pad.A, K.Up, Pad.B, Pad.A, ...MIRROR, ...READING]);
    expect(await s.made()).toBe(true);
    const again = s.atAdventure[1];
    expect(again.tiles).toBe(CLASSIC_FIRST_LOOK);
    expect(again.redraws).toBe(2); // the look shown, then the title as it was
  });

  it('the Look is boxed over Thine Adventure: its frame from the same top, covering it', async () => {
    const s = play([...NAME, ...SIR, K.Down, Pad.A, Pad.A, ...CARDS]);
    expect(await s.made()).toBe(true);
    const [adventure, look] = [s.frames['Thine Adventure'], s.frames.Look];
    expect(look[1]).toBe(adventure[1]);
    expect(look[0]).toBeLessThanOrEqual(adventure[0]);
    expect(look[2]).toBeGreaterThanOrEqual(adventure[2]);
    expect(look[3]).toBeGreaterThanOrEqual(adventure[3]);
  });

  it('the title drawn again for a look keeps its menu box in the look’s frame (its chrome), as the title menu draws it', async () => {
    const s = play([...NAME, ...SIR, K.Down, Pad.A, K.Up, ...Array<number>(20).fill(Pad.B)]);
    const chromed: unknown[][] = [];
    s.g.draw.chrome = (...a: unknown[]) => void chromed.push(a);
    let lookShown = -1;
    s.g.hooks.applyOptions = () => {
      if (s.g.menuShown?.title === 'Look') lookShown = chromed.length;
    };
    await new U4Title(s.g).content().newCharacter();
    expect(lookShown).toBeGreaterThanOrEqual(0);
    const after = chromed.slice(lookShown);
    const off = after.findIndex((a) => a[0] === false);
    expect(off).toBeGreaterThanOrEqual(0); // the title drawn again: its chrome let go
    expect(after.slice(off).some((a) => a[0] === true && typeof a[1] === 'number' && a[2] === undefined)).toBe(true);
  });

  it('Classic never reaches the mirror', async () => {
    const s = play([...NAME, ...SIR, K.Down, Pad.A, Pad.A, ...CARDS]);
    expect(await s.made()).toBe(true);
    expect(s.titles).not.toContain('Appearance');
  });
});

describe('a new character’s settings, held while they are made', () => {
  it('abandoning a new game leaves the previous character’s record unchanged and no new character', async () => {
    const a = newCharacter();
    chooseCharacter(a);
    saveOptions({ ...loadOptions(), tiles: 'apple2', rules: 'story' });
    const before = kept().getItem(charKey(a, 'settings'));
    holdGameSettings(true);
    const s = play([...NAME, ...SIR, K.Down, Pad.A, Pad.B, Pad.B]);
    await expect(s.made()).rejects.toThrow(/ran out of keys/);
    saveOptions(s.g.options);
    holdGameSettings(false);
    expect(kept().getItem(charKey(a, 'settings'))).toBe(before);
    const ids = Array.from({ length: kept().length }, (_, i) => kept().key(i)!).filter((k) => k.includes('.char.'));
    expect(ids.every((k) => k.includes(`.char.${a}.`))).toBe(true);
  });

  it('a new character never takes the previous character’s settings', async () => {
    const a = newCharacter();
    chooseCharacter(a);
    saveOptions({ ...loadOptions(), dungeonMap: 'full', soundChoice: 'electronic', tiles: 'apple2' });
    const s = play([...NAME, ...SIR, Pad.A, ...MIRROR, ...READING]);
    expect(await s.made()).toBe(true);
    expect(s.g.options).toMatchObject({ dungeonMap: 'small', soundChoice: 'classical', tiles: 'modern-pc' });
  });

  it('backing out at the title gives the preset up: the previous character’s settings again, their record untouched', async () => {
    useSaves(ultima4Saves);
    const a = newCharacter();
    chooseCharacter(a);
    saveOptions({ ...loadOptions(), tiles: 'apple2', rules: 'story' });
    const before = kept().getItem(charKey(a, 'settings'));
    const s = play([...NAME, ...SIR, K.Down, Pad.A, ...Array<number>(20).fill(Pad.B)]); // back through each question, and the name rubbed out
    // A setting kept the moment it is applied, as Settings keeps each.
    s.g.hooks.applyOptions = (o) => saveOptions(o);
    await new U4Title(s.g).content().newCharacter();
    expect(kept().getItem(charKey(a, 'settings'))).toBe(before);
    expect(s.g.options).toMatchObject({ tiles: 'apple2', rules: 'story' });
  });
});
