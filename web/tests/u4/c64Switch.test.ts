import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { appearanceLines, settingsMenu } from '../../src/game/menu.ts';
import { loadOptions, SETTINGS_KEY, useLooks } from '../../src/game/settings.ts';
import { C64 } from '../../src/u4/game/c64Lines.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { lineLook } from '../../src/u4/game/dungeonView.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { U4Looks } from '../../src/u4/ui/looks.ts';
import { LOOK_ORDER, U4_LOOKS, u4LookNotes, u4LooksOffered } from '../../src/u4/ui/periodLooks.ts';
import { u4Tiles } from '../../src/u4/ui/tiles.ts';
import { FakePlatform } from '../helpers.ts';
import { browser } from './c64Helpers.ts';
import { DECEIT, inDungeon } from './dungeonHelpers.ts';
import { steamFiles, steps, u4Files } from './helpers.ts';
import { memoryStore } from './magicHelpers.ts';
import { script } from './menuScript.ts';

/**
 * The C64 look offered and chosen (periodLooks.ts's c64 row; plan 10c): in every copy (it asks nothing of the player's
 * files), by controller alone in both interfaces, its own tiles, colours and line view.
 */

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
});
afterEach(() => {
  useLooks(null);
  useStore();
  vi.unstubAllGlobals();
});

const data = loadU4Data(u4Files());
const rgb = (v: number): number => ((v & 0xff) << 16) | (v & 0xff00) | ((v >> 16) & 0xff);
const ranOut = (play: Promise<unknown>) => expect(play).rejects.toThrow(/ran out of keys/);

describe('the C64 look', () => {
  it('is offered in every copy, GOG’s and Steam’s, last, in 1985’s words', () => {
    expect(u4LooksOffered(u4Files()).at(-1)).toBe('c64');
    expect(u4LooksOffered(steamFiles()).at(-1)).toBe('c64');
    expect(U4_LOOKS.at(-1)).toBe('c64');
    expect(u4LookNotes().c64).toBe("C64: the 1985 Commodore 64 game's own tiles, one colour to a tile.");
  });

  it('is made from the shipped sheet, in the C64’s colours, its frame Ultima V’s C64’s', async () => {
    browser();
    const looks = new U4Looks(u4Tiles(steamFiles(), 1024), steamFiles(), Promise.resolve(null), () => {});
    const art = (await looks.make('c64'))!;
    expect(new Set([...art.square(0x1f)!].map(rgb))).toEqual(new Set([0, 0xffffff]));
    const skin = (await looks.makeSkin('c64'))!;
    expect(skin.frame).toEqual({ blue: 0x352879, white: 0xffffff });
    expect(rgb(skin.ink[15])).toBe(0x959595);
  });

  it('draws its own line view in either interface', () => {
    const g = new U4Game(data, new FakePlatform());
    g.options.tiles = 'c64';
    for (const tileSet of ['standard', 'original'] as const) {
      g.options.tileSet = tileSet;
      expect(lineLook(g)).toBe(C64);
    }
  });

  it('is reached by controller alone on the Look line, in Enhanced and in Retro', async () => {
    for (const tileSet of ['standard', 'original'] as const) {
      useLooks(u4LooksOffered(steamFiles()), u4LookNotes());
      store.set(SETTINGS_KEY, JSON.stringify({ tileSet }));
      const p = new FakePlatform();
      const g = new U4Game(data, p);
      g.options = loadOptions();
      g.options.input = 'controller';
      const look = () => appearanceLines(g).find((l) => l.label.startsWith('Look'))!;
      for (let i = 0; i < LOOK_ORDER.length && loadOptions().tiles !== 'c64'; i++) {
        steps(g, p, ['Appearance', look().label, Pad.B, Pad.B]);
        await settingsMenu(g, true);
      }
      expect(loadOptions().tiles, tileSet).toBe('c64');
      expect(look().label).toBe('Look: C64');
      expect(look().note).toBe("C64: the 1985 Commodore 64 game's own tiles, one colour to a tile.");
    }
  });

  it('switched to below ground in Retro, draws the view at once in the view’s one colour', async () => {
    // The PC's and the C64 (the Apple's, 10b's, between them on the round).
    useLooks(U4_LOOKS.filter((t) => t === 'modern-pc' || t.startsWith('pc-') || t === 'c64'));
    memoryStore();
    const { g, p } = inDungeon(DECEIT);
    Object.assign(g.options, { tileSet: 'original', tiles: 'pc-cga', input: 'controller' });
    g.s.flying = 50; // lit
    const pens: number[] = [];
    p.draw.line = () => void pens.push(p.draw.pen);
    script(g, p, [Pad.Start, 'Appearance', 'Look: PC CGA', Pad.B, Pad.B]);
    let switched = -1;
    const next = p.next!;
    p.next = () => {
      if (switched < 0 && g.options.tiles === 'c64') switched = pens.length;
      return next();
    };
    await ranOut(new U4Play(g).run());
    expect(g.options.tiles).toBe('c64');
    expect(switched).toBeGreaterThan(0);
    const after = new Set(pens.slice(switched));
    expect(after.has(15)).toBe(true);
    // PC CGA's faces in EGA 3 and 5 before; none after (the menus' own lines are in theirs).
    expect(pens.slice(0, switched).some((c) => c === 3 || c === 5)).toBe(true);
    expect(after.has(3) || after.has(5), [...after].join()).toBe(false);
  });
});
