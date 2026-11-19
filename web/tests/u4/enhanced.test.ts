import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { appearanceLines, settingsMenu } from '../../src/game/menu.ts';
import { useSaves } from '../../src/game/saveCodec.ts';
import { loadOptions, saveOptions, SETTINGS_KEY, useLooks } from '../../src/game/settings.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { drawEnhancedFrame, enhanced, enhancedPanel, U4_LOOKS } from '../../src/u4/game/enhanced.ts';
import { setAura } from '../../src/u4/game/aura.ts';
import type { Battle } from '../../src/u4/game/battle.ts';
import { Colour } from '../../src/ui/colours.ts';
import { inDungeon } from './dungeonHelpers.ts';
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

/** A cell as drawn: its font, code and colours. */
interface Drawn {
  font: number;
  code: number;
  fg: number;
  bg: number;
}

/** A game in Enhanced whose screen keeps each cell's glyph and colours, and the frame's fills and lines. */
function watched(g: U4Game, p: FakePlatform) {
  g.options.tileSet = 'standard';
  const cells = new Map<string, Drawn>();
  const out = (p.text as unknown as { out: { glyph: (...a: number[]) => void } }).out;
  const glyph = out.glyph.bind(out);
  out.glyph = (font, code, c, r, fg, bg, ...rest) => {
    cells.set(`${r},${c}`, { font, code, fg, bg });
    glyph(font, code, c, r, fg, bg, ...rest);
  };
  const fills: number[][] = [];
  const lines: number[][] = [];
  p.draw.fill = (x1, y1, x2, y2) => void fills.push([x1, y1, x2, y2, p.draw.pen]);
  p.draw.line = (x1, y1, x2, y2) => void lines.push([x1, y1, x2, y2, p.draw.pen]);
  const marks: [number, string, number][] = [];
  p.draw.mark = (row, side, code) => void marks.push([row, side, code]);
  const row = (r: number): string => p.rows[r].slice(24, 39).join('');
  const at = (r: number, c: number): Drawn | undefined => cells.get(`${r},${c}`);
  return { cells, fills, lines, marks, row, at };
}

function eight(): { g: U4Game; p: FakePlatform } {
  const { g, p } = make();
  g.s.size = 8;
  g.s.members.forEach((m, i) => Object.assign(m, { name: 'ABCDEFGH', hp: 800, maxHp: 800, status: 'G', cls: i }));
  return { g, p };
}

describe('the Enhanced panel for eight (enhanced.ts)', () => {
  it('fits eight eight-letter names at 800/800 in fifteen cells each, the frame’s edge left clear', async () => {
    const { g, p } = eight();
    const w = watched(g, p);
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    for (let r = 1; r <= 8; r++) {
      expect(w.row(r), `row ${r}`).toBe('ABCDEFGH800/800');
      expect(p.rows[r][39]).toBe(' ');
    }
  });

  it('leaves the rows of the members a party has not empty', async () => {
    const { g, p } = make();
    g.s.members[0].name = 'Mariah';
    const w = watched(g, p);
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(w.row(1).startsWith('Mariah')).toBe(true);
    for (let r = 2; r <= 8; r++) expect(w.row(r).trim(), `row ${r}`).toBe('');
  });

  it('colours a member’s state and their hit points by how low they are', () => {
    const { g, p } = eight();
    const w = watched(g, p);
    const m = g.s.members;
    Object.assign(m[0], { name: 'Low', hp: 7, maxHp: 100 });
    Object.assign(m[1], { name: 'Hurt', hp: 20, maxHp: 100 });
    Object.assign(m[2], { name: 'Sick', hp: 90, maxHp: 100, status: 'P' });
    Object.assign(m[3], { name: 'Asleep', hp: 90, maxHp: 100, status: 'S' });
    Object.assign(m[4], { name: 'Gone', hp: 0, maxHp: 100, status: 'D' });
    drawEnhancedFrame(g);
    enhancedPanel(g);
    expect(w.row(1)).toBe('Low       7/100');
    expect(w.at(1, 24 + 10)?.fg).toBe(Colour.brightRed);
    expect(w.at(1, 24 + 11)?.fg).toBe(Colour.lightGray); // the maximum
    expect(w.at(2, 24 + 9)?.fg).toBe(Colour.brightYellow);
    expect(w.at(3, 24)?.fg).toBe(Colour.brightGreen);
    expect(w.at(4, 24)?.fg).toBe(Colour.lavender);
    expect(w.at(5, 24)?.fg).toBe(Colour.lightGray);
    expect(w.at(5, 24 + 10)?.fg).toBe(Colour.lightGray);
  });

  it('puts food and gold under the party, the hull aboard ship, and the spell at work on the band', async () => {
    const { g, p } = make();
    const w = watched(g, p);
    g.s.food = 12345;
    g.s.gold = 42;
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(w.row(9)).toBe('F:0123   G:0042');
    setAura(g, 'P', 7);
    g.s.transport = 0x12;
    g.s.hull = 7;
    enhancedPanel(g);
    expect(w.row(9)).toBe('F:0123   SHP:07');
    const band = p.rows[10].slice(24, 40).join('');
    expect(band).toContain(`${g.data.exe.spellNames[15]} 7`);
    expect(w.fills.some(([x1, y1, x2, y2, c]) => x1 === 192 && y1 === 81 && x2 === 319 && y2 === 86 && c === Colour.blue)).toBe(true);
  });

  it('draws the frame in lines: the map’s box, the party’s nine rows, the band, the log’s edge', () => {
    const { g, p } = make();
    const w = watched(g, p);
    drawEnhancedFrame(g);
    for (const l of [
      [7, 7, 184, 7],
      [191, 7, 312, 7],
      [312, 7, 312, 80],
      [312, 80, 191, 80],
      [191, 87, 319, 87],
      [191, 191, 191, 87],
    ])
      expect(
        w.lines.some((x) => x.slice(0, 4).join() === l.join() && x[4] === Colour.brightWhite),
        l.join(),
      ).toBe(true);
    for (const f of [
      [0, 0, 319, 6],
      [313, 0, 319, 87],
      [192, 80, 312, 87],
    ])
      expect(
        w.fills.some((x) => x.slice(0, 4).join() === f.join() && x[4] === Colour.blue),
        f.join(),
      ).toBe(true);
  });

  it('shows a weighed mark where the numbers are, the turn’s member as one bar, the state’s letter on the frame', () => {
    const { g, p } = eight();
    g.options.statusLetters = true;
    const w = watched(g, p);
    g.s.members[1].status = 'P';
    g.battle = { turn: 2, solo: 0 } as Battle;
    drawEnhancedFrame(g);
    enhancedPanel(g, (m) => (m === 3 ? { text: '+5', colour: Colour.brightGreen } : null));
    expect(w.row(4)).toBe('ABCDEFGH     +5');
    expect(w.at(4, 37)?.fg).toBe(Colour.brightGreen);
    expect(w.at(3, 24)?.bg).not.toBe(0); // the turn's bar
    expect(w.at(2, 24)?.bg).toBe(0);
    expect(w.marks).toContainEqual([2, 'right', 0x50]); // member 2, poisoned
    expect(w.marks).toContainEqual([1, 'left', 0x1a]); // the one alone (Solo)
  });
});

describe('the Enhanced borders', () => {
  it('shows both moons’ phases in Ultima V’s glyphs on the top border, and the wind’s arrow on the bottom', async () => {
    const { g, p } = make();
    const w = watched(g, p);
    [g.s.trammel, g.s.felucca] = [3, 5];
    const play = new U4Play(g);
    await expect(play.run()).rejects.toThrow(/ran out of keys/);
    expect([w.at(0, 11), w.at(0, 12)].map((d) => [d?.font, d?.code])).toEqual([
      [1, 0x33],
      [1, 0x35],
    ]);
    expect([w.at(0, 10)?.code, w.at(0, 13)?.code]).toEqual([2, 1]); // the caps
    const bottom = p.rows[23].join('');
    expect(bottom).toContain('Wind:');
    const arrow = bottom.indexOf('Wind:') + 5;
    expect(w.at(23, arrow)?.code).toBe([0x1a, 0x19, 0x1b, 0x18][play.wind]);
  });

  it('shows the level and the way faced below ground', async () => {
    const it = inDungeon();
    const w = watched(it.g, it.p);
    [it.g.s.z, it.g.s.facing] = [2, 1];
    await expect(new U4Play(it.g).run()).rejects.toThrow(/ran out of keys/);
    expect(it.p.rows[0].join('')).toContain('L3');
    expect(it.p.rows[23].join('')).toContain(it.g.data.exe.dungeon.dirNames[1].trim());
    expect(it.p.rows[23].join('')).not.toContain('Wind');
    expect(w.at(0, 11)?.font).toBe(0);
  });

  it('leaves Retro’s borders as 1985 drew them: CHARSET’s moons, "Wind" and its name', async () => {
    const { g, p } = make();
    const w = watched(g, p);
    g.options.tileSet = 'original';
    [g.s.trammel, g.s.felucca] = [3, 5];
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect([w.at(0, 11), w.at(0, 12)].map((d) => [d?.font, d?.code])).toEqual([
      [2, 0x16],
      [2, 0x18],
    ]);
    expect(p.rows[23].slice(7, 11).join('')).toBe('Wind');
  });
});
