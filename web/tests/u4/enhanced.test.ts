import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { K, Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { appearanceLines, settingsMenu } from '../../src/game/menu.ts';
import { useSaves } from '../../src/game/saveCodec.ts';
import { loadOptions, SETTINGS_KEY, useLooks } from '../../src/game/settings.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { readFileSync } from 'node:fs';
import { glyphPixel, type Font } from '../../src/data/font.ts';
import { drawEnhancedFrame, enhanced, enhancedBorders, enhancedPanel, PHASE_GLYPH } from '../../src/u4/game/enhanced.ts';
import { U4_LOOKS, u4LookNotes, u4LooksOffered } from '../../src/u4/ui/periodLooks.ts';
import { GameFiles } from '../../src/data/files.ts';
import { u4Fonts, type BakedFonts } from '../../src/u4/ui/fonts.ts';
import { drawSpellCard } from '../../src/u4/game/spellCard.ts';
import { castCommand } from '../../src/u4/game/magic.ts';
import { fight } from '../../src/u4/game/combat.ts';
import { field } from './fightHelpers.ts';
import { setAura } from '../../src/u4/game/aura.ts';
import type { Battle } from '../../src/u4/game/battle.ts';
import { Colour } from '../../src/ui/colours.ts';
import { inDungeon } from './dungeonHelpers.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { ultima4Saves } from '../../src/u4/game/saves.ts';
import { FakePlatform } from '../helpers.ts';
import { steps, u4Files, upgradeFiles } from './helpers.ts';

/** GOG's copy with the Upgrade's files beside it, as the installer keeps them. */
const withUpgrade = (): GameFiles =>
  new GameFiles(
    [...u4Files().names(), ...upgradeFiles().names()].map((n) => [n, n.startsWith('UPGRADE/') ? upgradeFiles().get(n) : u4Files().get(n)]),
  );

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
  it('starts a fresh player in Enhanced Remastered, keeps a saved PC EGA, and puts Retro’s Remastered to PC EGA', () => {
    expect(U4_LOOKS.filter((t) => t === 'modern-pc' || t.startsWith('pc-'))).toEqual(['modern-pc', 'pc-ega', 'pc-cga']);
    const fresh = loadOptions();
    expect([fresh.tileSet, fresh.tiles]).toEqual(['standard', 'modern-pc']);
    store.set(SETTINGS_KEY, JSON.stringify({ tiles: 'pc-ega' }));
    expect(loadOptions().tiles).toBe('pc-ega');
    store.set(SETTINGS_KEY, JSON.stringify({ tiles: 'x68k' }));
    expect(loadOptions().tiles).toBe('modern-pc');
    store.set(SETTINGS_KEY, JSON.stringify({ tileSet: 'original', tiles: 'modern-pc' }));
    expect([loadOptions().tileSet, loadOptions().tiles]).toEqual(['original', 'pc-ega']);
    store.set(SETTINGS_KEY, JSON.stringify({ tileSet: 'original', tiles: 'x68k' }));
    expect([loadOptions().tileSet, loadOptions().tiles]).toEqual(['original', 'pc-ega']);
  });

  it('switches the Interface by controller alone, in Settings at the title, and keeps it', async () => {
    const { g, p } = make();
    g.options = loadOptions();
    expect(enhanced(g)).toBe(true);
    // Retro has no Remastered: asked first (the bar on No, down to Yes), then PC EGA.
    steps(g, p, ['Gameplay', 'Interface: Enhanced', K.Down, Pad.A, Pad.B, Pad.B]);
    await settingsMenu(g, true);
    expect(enhanced(g)).toBe(false);
    expect(loadOptions().tileSet).toBe('original');
    expect(loadOptions().tiles).toBe('pc-ega');
    steps(g, p, ['Gameplay', 'Interface: Retro', Pad.B, Pad.B]);
    await settingsMenu(g, true);
    expect(loadOptions().tileSet).toBe('standard');
  });

  it('offers Remastered, PC EGA and PC CGA in Enhanced’s Look by controller alone, saying each in 1985’s words', async () => {
    useLooks(
      U4_LOOKS.filter((t) => t === 'modern-pc' || t.startsWith('pc-')),
      u4LookNotes(),
    ); // the PC's (10b's Apples: apple2Rows.test.ts)
    const { g, p } = make();
    g.options = loadOptions();
    const look = () => appearanceLines(g).find((l) => l.label.startsWith('Look'))!;
    expect(look().label).toBe('Look: Remastered');
    const round: string[] = [];
    for (const name of ['Remastered', 'PC EGA', 'PC CGA']) {
      steps(g, p, ['Appearance', `Look: ${name}`, Pad.B, Pad.B]);
      await settingsMenu(g, true);
      round.push(loadOptions().tiles);
      if (look().label === 'Look: PC CGA') expect(look().note).toBe("PC CGA: the 1985 PC game's four-colour tiles.");
    }
    expect(round).toEqual(['pc-ega', 'pc-cga', 'modern-pc']);
  });

  it('offers PC EGA and PC CGA in Retro’s Look by controller alone, and Upgrade VGA too where the Upgrade is', async () => {
    for (const [files, want] of [
      [u4Files(), ['pc-cga', 'pc-ega']],
      [withUpgrade(), ['pc-cga', 'pc-vga', 'pc-ega']],
    ] as const) {
      useLooks(
        u4LooksOffered(files).filter((t) => t === 'modern-pc' || t.startsWith('pc-')),
        u4LookNotes(),
      );
      store.set(SETTINGS_KEY, JSON.stringify({ tileSet: 'original' }));
      const { g, p } = make();
      g.options = loadOptions();
      const look = () => appearanceLines(g).find((l) => l.label.startsWith('Look'))!;
      expect(look().label).toBe('Look: PC EGA');
      const round: string[] = [];
      for (let i = 0; i < want.length; i++) {
        steps(g, p, ['Appearance', look().label, Pad.B, Pad.B]);
        await settingsMenu(g, true);
        round.push(loadOptions().tiles);
      }
      expect(round).toEqual(want);
    }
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
    expect(chrome).toBe(true); // the game's screen up: no copper in Retro, but a look's frame flat (retroFrame.ts)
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
  it('fits eight eight-letter names at 800/800 in fifteen cells each, a space kept before the hit points (their most dropped), the frame’s edge left clear', async () => {
    const { g, p } = eight();
    const w = watched(g, p);
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    for (let r = 1; r <= 8; r++) {
      expect(w.row(r), `row ${r}`).toBe('ABCDEFGH    800');
      expect(p.rows[r][39]).toBe(' ');
    }
  });

  it('keeps at least a space between a name and the hit points: the most dropped only where it would not fit', () => {
    const { g, p } = eight();
    const w = watched(g, p);
    const m = g.s.members;
    Object.assign(m[0], { name: 'Geoffrey', hp: 600, maxHp: 600 });
    Object.assign(m[1], { name: 'Iolo', hp: 600, maxHp: 600 });
    Object.assign(m[2], { name: 'Jaana', hp: 95, maxHp: 600 });
    Object.assign(m[3], { name: 'Geoffrey', hp: 95, maxHp: 99 });
    drawEnhancedFrame(g);
    enhancedPanel(g);
    expect(w.row(1)).toBe('Geoffrey    600');
    expect(w.row(2)).toBe('Iolo    600/600');
    expect(w.row(3)).toBe('Jaana    95/600');
    expect(w.row(4)).toBe('Geoffrey  95/99');
    // A weighed mark in the numbers' place (a caster's magic over the most they hold) keeps its space too.
    enhancedPanel(g, (i) => (i === 0 ? { text: '50/60', colour: Colour.mana } : null));
    expect(w.row(1)).toBe('Geoffrey  50/60');
    // A mark too long for the name and the space: the name cut, never the line past its fifteen cells.
    enhancedPanel(g, (i) => (i === 0 ? { text: '350/400', colour: Colour.brightWhite } : null));
    expect(w.row(1)).toBe('Geoffre 350/400');
    expect(p.rows[1][39]).toBe(' ');
  });

  it('leaves the rows of the members a party has not empty', () => {
    const { g, p } = eight();
    const w = watched(g, p);
    drawEnhancedFrame(g);
    enhancedPanel(g);
    expect(w.row(8)).toBe('ABCDEFGH    800');
    g.s.size = 1; // the seven gone (as a dead party's raising leaves the Avatar alone)
    enhancedPanel(g);
    expect(w.row(1)).toBe('ABCDEFGH    800');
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
    expect(w.row(9)).toBe('F:123      G:42'); // plain numbers, the gold to the line's end (Ultima V's)
    setAura(g, 'P', 7);
    g.s.transport = 0x12;
    g.s.hull = 7;
    enhancedPanel(g);
    expect(w.row(9)).toBe('F:123     SHP:7');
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

  it('drawn again for a step, draws only the lines that changed; drawn whole, every line', () => {
    const { g, p } = eight();
    g.s.size = 3; // five rows empty
    const w = watched(g, p);
    drawEnhancedFrame(g);
    enhancedPanel(g);
    const drawnRows = (): number[] => [...new Set([...w.cells.keys()].map((k) => Number(k.split(',')[0])))].sort((a, b) => a - b);
    const forget = (): void => {
      w.cells.clear();
      w.marks.length = 0;
      w.fills.length = 0;
    };
    forget();
    enhancedPanel(g, undefined, true);
    expect(drawnRows()).toEqual([]);
    expect(w.marks).toEqual([]);
    expect(w.fills).toEqual([]);
    // A member hurt: their line alone. Food eaten past a hundred: its line alone.
    g.s.members[2].hp = 700;
    enhancedPanel(g, undefined, true);
    expect(drawnRows()).toEqual([3]);
    expect(w.row(3)).toBe('ABCDEFGH    700');
    forget();
    g.s.food -= 100;
    enhancedPanel(g, undefined, true);
    expect(drawnRows()).toEqual([9]);
    // The spell's band, its turns counting down.
    forget();
    setAura(g, 'H', 10);
    enhancedPanel(g, undefined, true);
    expect(drawnRows()).toEqual([10]);
    // Whole (a menu closed, a scene over it): every line, whatever was drawn before.
    forget();
    enhancedPanel(g);
    expect(drawnRows()).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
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
    // Phases a game can save (Felucca keeps pace with Trammel, two phases past three times it at most: moons.ts).
    [g.s.trammel, g.s.felucca] = [1, 5];
    const play = new U4Play(g);
    await expect(play.run()).rejects.toThrow(/ran out of keys/);
    // Spaced as Ultima V's sky (batch 3): cap, space, Trammel, space, Felucca, space, cap - cells 9-15.
    expect([w.at(0, 11), w.at(0, 13)].map((d) => [d?.font, d?.code])).toEqual([
      [1, 0x31],
      [1, 0x35],
    ]);
    expect([w.at(0, 9)?.code, w.at(0, 15)?.code]).toEqual([2, 1]); // the caps
    expect([10, 12, 14].map((c) => p.rows[0][c])).toEqual([' ', ' ', ' ']);
    expect(p.rows[23].join('')).toContain('Wind:');
  });

  it('points the wind’s arrow the way it blows toward, as Ultima V’s (a north wind southward)', () => {
    const { g, p } = make();
    const w = watched(g, p);
    drawEnhancedFrame(g);
    const arrows = [0, 1, 2, 3].map((wind) => {
      enhancedBorders(g, { trammel: 0, felucca: 0, wind });
      return w.at(23, p.rows[23].join('').indexOf('Wind:') + 5)?.code;
    });
    // West, north, east, south: toward the east (→), the south (↓), the west (←), the north (↑).
    expect(arrows).toEqual([0x1a, 0x19, 0x1b, 0x18]);
  });

  it('draws each moon’s phase in Ultima V’s glyph of the same shape as 1985’s (RUNES.CH is CHARSET turned by one)', () => {
    const [, runes, own] = u4Fonts(u4Files(), JSON.parse(readFileSync(BAKED, 'utf8')) as BakedFonts);
    /** A phase's shape against its font's full moon: new, full, or a crescent, half or gibbous lit on the left or right. */
    const shape = (font: Font, code: number, full: number): string => {
      const xs: number[] = [];
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if (glyphPixel(font, full, x, y)) xs.push(x);
      const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
      const [disc, lit] = [
        [0, 0],
        [0, 0],
      ];
      for (let y = 0; y < 8; y++)
        for (let x = 0; x < 8; x++)
          if (glyphPixel(font, full, x, y) && x !== cx) {
            const side = x < cx ? 0 : 1;
            disc[side]++;
            if (glyphPixel(font, code, x, y)) lit[side]++;
          }
      const [l, r] = [lit[0] / disc[0], lit[1] / disc[1]];
      const [bright, dim] = [Math.max(l, r), Math.min(l, r)];
      if (l === r) return bright >= 0.95 ? 'full' : 'new';
      const side = l > r ? 'left' : 'right';
      return `${bright < 0.95 ? 'crescent' : dim > 0.05 ? 'gibbous' : 'half'} ${side}`;
    };
    const enhancedShapes = [0, 1, 2, 3, 4, 5, 6, 7].map((p) => shape(runes, PHASE_GLYPH(p), 0x34));
    const retroShapes = [0, 1, 2, 3, 4, 5, 6, 7].map((p) => shape(own, ((p - 1) & 7) + 0x14, 0x17));
    expect(enhancedShapes).toEqual(retroShapes);
    expect(enhancedShapes[0]).toBe('new');
    expect(enhancedShapes[4]).toBe('full');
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
    [g.s.trammel, g.s.felucca] = [1, 5];
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect([w.at(0, 11), w.at(0, 12)].map((d) => [d?.font, d?.code])).toEqual([
      [2, 0x14],
      [2, 0x18],
    ]);
    expect(p.rows[23].slice(7, 11).join('')).toBe('Wind');
  });
});

/** Ultima V's runes and symbols as baked for Ultima IV (tools/art/u4fonts.ts). */
const BAKED = new URL('../../public/graphics/u4-fonts.json', import.meta.url);

describe('the Enhanced panel under what lies on it', () => {
  it('keeps a spell’s card off the frame’s right edge (column 39), the panel drawn again after it', () => {
    const { g, p } = eight();
    const w = watched(g, p);
    g.s.reagents.fill(99);
    drawEnhancedFrame(g);
    enhancedPanel(g);
    w.cells.clear();
    drawSpellCard(g, 17, -1); // Resurrect: six reagents, the most a card holds
    enhancedPanel(g);
    for (let r = 1; r <= 8; r++) {
      expect(p.rows[r][39], `row ${r}`).toBe(' ');
      expect(w.at(r, 39), `row ${r}`).toBeUndefined();
    }
  });

  it('shows the casters’ magic over the most they hold (Ultima V’s mana), their state by its colour only', async () => {
    const { g, p } = eight();
    const w = watched(g, p);
    g.s.members[1].status = 'P';
    drawEnhancedFrame(g);
    const shown: string[] = [];
    const view = {
      say: () => {},
      draw: () => {},
      panel: (weigh?: Parameters<typeof enhancedPanel>[1]) => {
        enhancedPanel(g, weigh);
        if (weigh) shown.push(w.row(2));
      },
    };
    p.keys.push(Pad.B);
    await castCommand(g, view);
    expect(shown[0]).toMatch(/^ABCDEFGH +(\d+\/\d+|-)$/);
    expect(w.marks).not.toContainEqual([2, 'right', 0x50]); // Status letters off
  });

  it('bars only the member whose turn it is: none while the foes take theirs', async () => {
    const f = field([[8, 5]], 2);
    const { g, p, b } = f;
    const w = watched(g, p);
    drawEnhancedFrame(g);
    const barred = (): number[] => [1, 2, 3, 4, 5, 6, 7, 8].filter((r) => (w.at(r, 24)?.bg ?? 0) !== 0);
    const seen: string[] = [];
    f.view.panel = () => enhancedPanel(g);
    p.keys.push(K.Space, K.Space);
    await fight(g, f.view, async () => {
      f.view.panel();
      seen.push(`theirs ${barred().join()}`);
      b.foes.fill(null);
    });
    expect(seen).toEqual(['theirs ']);
    expect(barred()).toEqual([]);
  });
});
