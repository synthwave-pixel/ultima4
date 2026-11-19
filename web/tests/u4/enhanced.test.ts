import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { appearanceLines, settingsMenu } from '../../src/game/menu.ts';
import { useSaves } from '../../src/game/saveCodec.ts';
import { loadOptions, saveOptions, SETTINGS_KEY, useLooks } from '../../src/game/settings.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { enhanced, U4_LOOKS } from '../../src/u4/game/enhanced.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { ultima4Saves } from '../../src/u4/game/saves.ts';
import { FakePlatform } from '../helpers.ts';
import { steps, u4Files } from './helpers.ts';

/**
 * Ultima IV's Enhanced screen (plan 8a): the Interface setting honoured, PC EGA the one look offered, and the screen
 * Ultima IV draws for it (enhanced.ts) - Retro the 1985 screen as ever.
 */

const data = loadU4Data(u4Files());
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
  useLooks(U4_LOOKS);
});
afterEach(() => {
  useLooks(null);
  useStore();
});

function make(): { g: U4Game; p: FakePlatform } {
  const p = new FakePlatform();
  const g = new U4Game(data, p);
  g.options.input = 'controller';
  g.s.size = 1;
  return { g, p };
}

describe('the Interface and the Look, for Ultima IV', () => {
  it('starts a fresh player in Enhanced PC EGA, and puts a look it does not offer to PC EGA', () => {
    expect(U4_LOOKS).toEqual(['pc-ega']);
    const fresh = loadOptions();
    expect([fresh.tileSet, fresh.tiles]).toEqual(['standard', 'pc-ega']);
    store.set(SETTINGS_KEY, JSON.stringify({ tiles: 'modern-pc' }));
    expect(loadOptions().tiles).toBe('pc-ega');
    store.set(SETTINGS_KEY, JSON.stringify({ tileSet: 'original', tiles: 'c64' }));
    expect([loadOptions().tileSet, loadOptions().tiles]).toEqual(['original', 'pc-ega']);
  });

  it('switches the Interface by controller alone, in Settings at the title, and keeps it', async () => {
    const { g, p } = make();
    g.options = loadOptions();
    expect(enhanced(g)).toBe(true);
    steps(g, p, ['Gameplay', 'Interface: Enhanced', Pad.B, Pad.B]);
    await settingsMenu(g, true);
    expect(enhanced(g)).toBe(false);
    expect(loadOptions().tileSet).toBe('original');
    steps(g, p, ['Gameplay', 'Interface: Retro', Pad.B, Pad.B]);
    await settingsMenu(g, true);
    expect(loadOptions().tileSet).toBe('standard');
  });

  it('offers PC EGA alone in Appearance’s Look', () => {
    const { g } = make();
    g.options = loadOptions();
    const look = () => appearanceLines(g).find((l) => l.label.startsWith('Look'))!;
    expect(look().label).toBe('Look: PC EGA');
    void look().act?.();
    expect(look().label).toBe('Look: PC EGA');
    saveOptions(g.options);
  });

  it('draws 1985’s screen in Retro (START.EGA) and its own frame in lines in Enhanced', async () => {
    const retro = make();
    retro.g.options.tileSet = 'original';
    const images: number[] = [];
    retro.p.fx.image = () => void images.push(1);
    let chrome: boolean | undefined;
    retro.p.draw.chrome = (on) => void (chrome = on);
    await expect(new U4Play(retro.g).run()).rejects.toThrow(/ran out of keys/);
    expect(images.length).toBeGreaterThan(0);
    expect(chrome).toBe(false);
    const enh = make();
    enh.g.options.tileSet = 'standard';
    const drawn: number[] = [];
    enh.p.fx.image = () => void drawn.push(1);
    enh.p.draw.chrome = (on) => void (chrome = on);
    await expect(new U4Play(enh.g).run()).rejects.toThrow(/ran out of keys/);
    expect(drawn).toEqual([]);
    expect(chrome).toBe(true);
  });
});
