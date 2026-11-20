import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { GameFiles } from '../../src/data/files.ts';
import { Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { appearanceLines, settingsMenu } from '../../src/game/menu.ts';
import { useSaves } from '../../src/game/saveCodec.ts';
import { loadOptions, SETTINGS_KEY, useLooks } from '../../src/game/settings.ts';
import { APPLE_GREEN, APPLE_WHITE } from '../../src/ui/skins.ts';
import { APPLE_COLOUR, APPLE_MONO } from '../../src/u4/game/apple2Lines.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { lineLook } from '../../src/u4/game/dungeonView.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { ultima4Saves } from '../../src/u4/game/saves.ts';
import { U4Looks } from '../../src/u4/ui/looks.ts';
import { LOOK_ORDER, PERIOD_LOOKS, U4_LOOKS, u4LookNotes, u4LooksOffered } from '../../src/u4/ui/periodLooks.ts';
import { u4Tiles } from '../../src/u4/ui/tiles.ts';
import { FakePlatform } from '../helpers.ts';
import { DECEIT, inDungeon } from './dungeonHelpers.ts';
import { steps, steamFiles, u4Files, upgradeFiles } from './helpers.ts';
import { script } from './menuScript.ts';

/**
 * The Apple II's three looks as rows of PERIOD_LOOKS (plan 10b): offered in every copy (their art ships with the
 * port), in the Apple's words, its colours and line dungeon, and chosen by controller alone in either interface.
 */

const APPLES = ['apple2', 'apple2e', 'apple2c'] as const;
const data = loadU4Data(u4Files());
const rgb = (v: number): number => ((v & 0xff) << 16) | (v & 0xff00) | ((v >> 16) & 0xff);
const withUpgrade = (): GameFiles =>
  new GameFiles(
    [...u4Files().names(), ...upgradeFiles().names()].map((n) => [n, n.startsWith('UPGRADE/') ? upgradeFiles().get(n) : u4Files().get(n)]),
  );

let store = new Map<string, string>();
beforeEach(() => {
  store = new Map();
  useStore({
    get length() {
      return store.size;
    },
    key: (i) => [...store.keys()][i] ?? null,
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => void store.set(k, String(v)),
    removeItem: (k) => void store.delete(k),
    clear: () => store.clear(),
  });
  useSaves(ultima4Saves);
});
afterEach(() => {
  useLooks(null);
  useStore();
});

describe('the Apple II’s rows', () => {
  it('are offered in every copy - GOG’s, Steam’s, with the Upgrade - after the PC’s, in the one order', () => {
    for (const files of [u4Files(), steamFiles(), withUpgrade()]) {
      const offered = u4LooksOffered(files);
      expect(offered.filter((t) => (APPLES as readonly string[]).includes(t))).toEqual([...APPLES]);
      expect(offered.indexOf('apple2')).toBeGreaterThan(offered.indexOf(files.has('UPGRADE/SHAPES.VGA') ? 'pc-vga' : 'pc-cga'));
    }
    expect(U4_LOOKS).toEqual(expect.arrayContaining([...APPLES]));
    expect(LOOK_ORDER.indexOf('apple2')).toBeLessThan(LOOK_ORDER.indexOf('apple2c'));
  });

  it('say what each is, in three lines at most', () => {
    const notes = u4LookNotes();
    expect(notes.apple2).toBe("Apple Color: the 1985 Apple II game's own tiles, in colour.");
    expect(notes.apple2e).toBe("Apple //e: the Apple II's tiles on the //e's green monitor.");
    expect(notes.apple2c).toBe("Apple //c: the Apple II's tiles on the //c's white monitor.");
    for (const t of APPLES) expect(notes[t]!.length).toBeLessThanOrEqual(3 * 38);
  });

  it('give each its colours: the Apple’s blue and white frame, a monitor’s tint and its half', async () => {
    const looks = new U4Looks(u4Tiles(u4Files(), 1024), u4Files(), Promise.resolve(null), () => {});
    const colour = (await looks.makeSkin('apple2'))!;
    expect(colour.frame).toEqual({ blue: 0x15cffd, white: 0xffffff });
    expect([9, 12, 15, 10, 13].map((k) => rgb(colour.ink[k]))).toEqual([0x15cffd, 0xff6a3c, 0xffffff, 0x14f53c, 0xff44fd]);
    expect(colour.piece('DNG1', 0)).toBeNull();
    const e = (await looks.makeSkin('apple2e'))!;
    expect(e.frame.white).toBe(APPLE_GREEN);
    expect([...e.ink].slice(1).every((v) => rgb(v) === APPLE_GREEN)).toBe(true);
    const c = (await looks.makeSkin('apple2c'))!;
    expect(c.frame.white).toBe(APPLE_WHITE);
  });

  it('draw the Apple’s line dungeon, in colour or on a monitor, in either interface', () => {
    const g = new U4Game(data, new FakePlatform());
    for (const tileSet of ['standard', 'original'] as const) {
      g.options.tileSet = tileSet;
      for (const [tiles, look] of [
        ['apple2', APPLE_COLOUR],
        ['apple2e', APPLE_MONO],
        ['apple2c', APPLE_MONO],
      ] as const) {
        g.options.tiles = tiles;
        expect(lineLook(g), `${tileSet} ${tiles}`).toBe(look);
      }
    }
    for (const t of APPLES) expect(PERIOD_LOOKS[t]!.installed).toBeUndefined();
  });
});

describe('the Apple II’s looks chosen by controller alone', () => {
  const make = () => {
    const p = new FakePlatform();
    const g = new U4Game(data, p);
    g.options.input = 'controller';
    g.s.size = 1;
    g.options = { ...loadOptions(), input: 'controller' };
    return { g, p };
  };
  const round = async (files: GameFiles, tileSet: 'standard' | 'original', n: number): Promise<string[]> => {
    useLooks(u4LooksOffered(files), u4LookNotes());
    store.set(SETTINGS_KEY, JSON.stringify({ tileSet }));
    const { g, p } = make();
    const look = () => appearanceLines(g).find((l) => l.label.startsWith('Look'))!;
    const seen: string[] = [];
    for (let i = 0; i < n; i++) {
      steps(g, p, ['Appearance', look().label, Pad.B, Pad.B]);
      await settingsMenu(g, true);
      seen.push(look().label);
    }
    return seen;
  };

  it('in Retro: PC EGA, PC CGA, then the three Apples, and round', async () => {
    expect(await round(steamFiles(), 'original', 5)).toEqual([
      'Look: PC CGA',
      'Look: Apple Color',
      'Look: Apple //e',
      'Look: Apple //c',
      expect.stringMatching(/^Look: (PC EGA|C64)$/), // 10c's C64 after the Apples, where it is
    ]);
  });

  it('in Enhanced: from Remastered through the PC’s to the three Apples', async () => {
    expect((await round(u4Files(), 'standard', 5)).slice(0, 5)).toEqual([
      'Look: PC EGA',
      'Look: PC CGA',
      'Look: Apple Color',
      'Look: Apple //e',
      'Look: Apple //c',
    ]);
  });

  it('in a dungeon in Retro: the view drawn again at once in the Apple’s blue, orange and white, none of the EGA’s', async () => {
    useLooks(U4_LOOKS);
    const { g, p } = inDungeon(DECEIT);
    Object.assign(g.options, { tileSet: 'original', tiles: 'pc-ega', input: 'controller' });
    g.s.flying = 50;
    const pens: number[] = [];
    p.draw.line = () => void pens.push(p.draw.pen);
    script(g, p, [Pad.Start, 'Appearance', 'Look: PC EGA', 'Look: PC CGA', Pad.B, Pad.B]);
    let switched = -1;
    const next = p.next!;
    p.next = () => {
      if (switched < 0 && g.options.tiles === 'apple2') switched = pens.length;
      return next();
    };
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(g.options.tiles).toBe('apple2');
    expect(switched).toBeGreaterThan(0);
    const after = new Set(pens.slice(switched));
    expect(after.has(9) && after.has(12)).toBe(true);
    expect(after.has(1) || after.has(2)).toBe(false);
  });
});
