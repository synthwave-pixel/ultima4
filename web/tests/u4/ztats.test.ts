import { describe, expect, it } from 'vitest';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { ARMOUR, EQUIPMENT, ITEMS, MIXTURES, REAGENTS, WEAPONS } from '../../src/u4/game/ztats.ts';
import { drawRetroPage, retroDone } from '../../src/u4/game/ztatsRetro.ts';
import { drawEnhancedPage, fitName, LIST_ROWS, listLines } from '../../src/u4/game/ztatsEnhanced.ts';
import { boxTitle, clearBoxTitle } from '../../src/u4/game/enhanced.ts';
import { U4_OWN } from '../../src/u4/ui/fonts.ts';
import { Colour } from '../../src/ui/colours.ts';
import { FakePlatform } from '../helpers.ts';
import { u4Files } from './helpers.ts';

/**
 * Ultima IV's Ztats (plan 8b): 1985's pages in Retro (ztatsRetro.ts), Ultima V's Enhanced layout with Ultima IV's
 * content (ztatsEnhanced.ts), and the command driven as Ultima V's (ztats.ts).
 */

const data = loadU4Data(u4Files());

/** A game whose screen keeps each cell's font and code, and the fills and lines drawn. */
function make(tileSet: 'original' | 'standard' = 'original') {
  const p = new FakePlatform();
  const g = new U4Game(data, p);
  g.options.input = 'controller';
  g.options.tileSet = tileSet;
  g.s.size = 1;
  Object.assign(g.s.members[0], {
    name: 'Avatar',
    sex: '\x0b',
    cls: 2,
    str: 25,
    dex: 18,
    int: 12,
    mp: 9,
    hp: 145,
    maxHp: 300,
    xp: 450,
    weapon: 6,
    armour: 2,
    status: 'G',
  });
  g.s.weapons.fill(0);
  g.s.armours.fill(0);
  g.s.reagents.fill(0);
  g.s.mixtures.fill(0);
  Object.assign(g.s, { torches: 0, gems: 0, keys: 0, sextants: 0, stones: 0, runes: 0, items: 0 });
  const fonts = new Map<string, [number, number]>();
  const out = (p.text as unknown as { out: { glyph: (...a: number[]) => void } }).out;
  const glyph = out.glyph.bind(out);
  out.glyph = (font, code, c, r, fg, bg, ...rest) => {
    fonts.set(`${r},${c}`, [font, fg]);
    glyph(font, code, c, r, fg, bg, ...rest);
  };
  const fills: number[][] = [];
  const lines: number[][] = [];
  p.draw.fill = (x1, y1, x2, y2) => void fills.push([x1, y1, x2, y2, p.draw.pen]);
  p.draw.line = (x1, y1, x2, y2) => void lines.push([x1, y1, x2, y2, p.draw.pen]);
  /** The panel's fifteen cells of row `r` (columns 24-38). */
  const cells = (r: number): string => p.rows[r].slice(24, 39).join('');
  return { g, p, fonts, fills, lines, cells };
}

describe("1985's pages in Retro (ztatsRetro.ts)", () => {
  it('draws a member’s page as C_4689 did, the name between C_45D6’s brackets', () => {
    const { g, p, fonts, cells } = make();
    drawRetroPage(g, 0);
    expect(cells(1)).toBe('\x0b   Fighter   G');
    expect(fonts.get('1,24')?.[0]).toBe(U4_OWN); // CHARSET's own sign
    expect(cells(2).trim()).toBe('');
    expect(cells(3)).toBe(' MP:09  LV:3   ');
    expect(cells(4)).toBe('STR:25  HP:0145');
    expect(cells(5)).toBe('DEX:18  HM:0300');
    expect(cells(6)).toBe('INT:12  EX:0450');
    expect(cells(7).trimEnd()).toBe('W:Sword');
    expect(cells(8).trimEnd()).toBe('A:Leather');
    expect(cells(0)).toBe('   \x10Avatar\x11    ');
    expect(fonts.get('0,27')).toEqual([U4_OWN, Colour.brightBlue]);
    expect(fonts.get('0,34')).toEqual([U4_OWN, Colour.brightBlue]);
    expect(p.rows[0][39]).toBe(' ');
  });

  it('cuts a long name’s title to twelve letters, its bracket at column 38', () => {
    const { g, p, cells } = make();
    g.s.members[0].name = 'Abcdefghijklmno';
    drawRetroPage(g, 0);
    expect(cells(0)).toBe(' \x10Abcdefghijkl\x11');
    expect(p.rows[0][39]).toBe(' ');
  });

  it('lists the weapons in 1985’s two columns, by the short names', () => {
    const { g, p, cells } = make();
    g.s.weapons[1] = 3;
    g.s.weapons[6] = 12;
    g.s.weapons[15] = 1;
    drawRetroPage(g, WEAPONS);
    expect(cells(0)).toBe('   \x10Weapons\x11   ');
    expect(cells(1).trimEnd()).toBe('A-Hands');
    expect(cells(2).trimEnd()).toBe('B-3-STF');
    expect(cells(3).trimEnd()).toBe('G12-SWD');
    expect(cells(4).trimEnd()).toBe('P-1-^SW');
    expect(cells(5).trim()).toBe('');
    g.s.weapons.fill(1);
    drawRetroPage(g, WEAPONS);
    expect(cells(1)).toBe('A-Hands I-1-XBO');
    expect(cells(2)).toBe('B-1-STF J-1-OIL');
    expect(cells(8)).toBe('H-1-BOW P-1-^SW');
    for (let r = 0; r <= 8; r++) expect(p.rows[r][39], `row ${r}`).toBe(' ');
  });

  it('lists the armour, the equipment (its title one to the left) and the reagents', () => {
    const { g, p, cells } = make();
    g.s.armours[1] = 2;
    drawRetroPage(g, ARMOUR);
    expect(cells(0)).toBe('   \x10Armour\x11    ');
    expect(cells(1)).toBe('A  -No Armour  ');
    expect(cells(2)).toBe('B-2-Cloth      ');
    Object.assign(g.s, { torches: 3, gems: 0, keys: 12 });
    drawRetroPage(g, EQUIPMENT);
    expect(p.rows[0][26]).toBe('\x10');
    expect(cells(0)).toBe('  \x10Equipment\x11  ');
    expect(cells(1).trimEnd()).toBe(' 3 Torches');
    expect(cells(2).trimEnd()).toBe(' 0 Gems');
    expect(cells(3).trimEnd()).toBe('12 Keys');
    expect(cells(4).trim()).toBe('');
    g.s.sextants = 2;
    drawRetroPage(g, EQUIPMENT);
    expect(cells(4).trimEnd()).toBe(' 2 Sextants');
    g.s.reagents[0] = 5;
    g.s.reagents[7] = 11;
    drawRetroPage(g, REAGENTS);
    expect(cells(1)).toBe('A-5-Sulfur Ash ');
    expect(cells(2)).toBe('H11-Mandrake   ');
  });

  it('gives the items line by line, Candl short where the bell and book fill the line', () => {
    const { g, cells } = make();
    Object.assign(g.s, { stones: 0b10000001, runes: 0b11, items: 0x3ff });
    drawRetroPage(g, ITEMS);
    expect(cells(0)).toBe('    \x10Items\x11    ');
    expect([1, 2, 3, 4, 5, 6, 7].map((r) => cells(r).trimEnd())).toEqual([
      'Stones:BB',
      'Runes:HC',
      'Bell Book Candl',
      '3 Part Key:TLC',
      'Horn',
      'Wheel',
      'Skull',
    ]);
    g.s.items &= ~(1 << 3); // no book
    g.s.stones = 0;
    drawRetroPage(g, ITEMS);
    expect(cells(1).trimEnd()).toBe('Runes:HC');
    expect(cells(2).trimEnd()).toBe('Bell Candle');
  });

  it('lays the mixtures in three columns of eight, stopping at X as 1985 did', () => {
    const { g, p, cells } = make();
    g.s.mixtures.fill(7);
    drawRetroPage(g, MIXTURES);
    expect(cells(1)).toBe('A-07 I-07 Q-07 ');
    expect(cells(8)).toBe('H-07 P-07 X-07 ');
    expect(p.rows.map((r) => r.join('')).join('')).not.toMatch(/[YZ]-07/);
  });

  it('lays C_4649’s border back over the title when done, in its two colours', () => {
    const { g, cells, fills, lines } = make();
    drawRetroPage(g, 0);
    fills.length = 0;
    lines.length = 0;
    retroDone(g);
    expect(cells(0).trim()).toBe('');
    for (let r = 1; r <= 8; r++) expect(cells(r).trim(), `row ${r}`).toBe('');
    expect(fills).toContainEqual([192, 0, 311, 6, Colour.brightBlue]);
    expect(lines).toContainEqual([192, 7, 311, 7, Colour.lightGray]);
  });
});

describe("Ultima V's Enhanced layout, Ultima IV's content (ztatsEnhanced.ts)", () => {
  it('lays a member’s page as Ultima V’s memberPage, with Ultima IV’s labels and both arms', () => {
    const { g, p, cells } = make('standard');
    drawEnhancedPage(g, 0, 0);
    expect(cells(1)).toBe('\x0b LV:3 Fighter ');
    expect(cells(2)).toBe('     Good      ');
    expect(cells(3).trim()).toBe('');
    expect(cells(4)).toBe('STR:25  HP: 145');
    expect(cells(5)).toBe('INT:12  HM: 300');
    expect(cells(6)).toBe('DEX:18  EX: 450');
    expect(cells(7).trimEnd()).toBe('    MP: 9');
    expect(cells(8).trimEnd()).toBe('W:Sword');
    expect(cells(9).trimEnd()).toBe('A:Leather');
    // The name on the party box's top border, between Ultima V's caps (codes 2 and 1 where no cap is drawn).
    expect(cells(0)).toBe('   \x02Avatar\x01    ');
    for (let r = 0; r <= 10; r++) expect(p.rows[r][39], `row ${r}`).toBe(' ');
  });

  it('colours a member’s state, and cuts a long name’s title to Ultima V’s thirteen', () => {
    const { g, p, fonts, cells } = make('standard');
    Object.assign(g.s.members[0], { name: 'Abcdefghijklmno', status: 'P' });
    drawEnhancedPage(g, 0, 0);
    expect(cells(2)).toBe('   Poisoned    ');
    expect(fonts.get('2,27')?.[1]).toBe(Colour.brightGreen);
    expect(cells(0)).toBe('\x02Abcdefghijklm\x01');
    expect(p.rows[0][39]).toBe(' ');
  });

  it('puts the box’s top border back, the title gone', () => {
    const { g, fills, lines, cells } = make('standard');
    boxTitle(g, 'Weapons');
    clearBoxTitle(g);
    expect(cells(0).trim()).toBe('');
    expect(fills).toContainEqual([192, 0, 311, 6, Colour.blue]);
    expect(lines).toContainEqual([191, 7, 312, 7, Colour.brightWhite]);
  });

  it('shortens a name past ten letters as Ultima V’s short names are', () => {
    expect(
      ['Magic Sword', 'Mystic Sword', 'Mystic Robe', 'Flaming Oil', 'Spider Silk', 'Black Pearl', 'Sword'].map((n) => fitName(n)),
    ).toEqual(['Mag. Sword', 'Mys. Sword', 'Myst. Robe', 'Flam. Oil', 'Spid. Silk', 'Bla. Pearl', 'Sword']);
    for (const n of data.exe.weaponNames.concat(data.exe.armourNames, data.exe.reagentNames, data.exe.spellNames))
      expect(fitName(n).length, n).toBeLessThanOrEqual(10);
  });

  it('boxes a list as Ultima V’s listBox, what is owned in it', () => {
    const { g, p, cells } = make('standard');
    g.s.weapons[1] = 3;
    g.s.weapons[15] = 1;
    drawEnhancedPage(g, WEAPONS, 0);
    expect(cells(0)).toBe('   \x02Weapons\x01   ');
    expect(cells(1)).toBe(`\x10${'\x11'.repeat(13)}\x13`);
    expect(cells(2)).toBe('\x17 3-Staff     \x17');
    expect(cells(3)).toBe('\x17 1-Mys. Sword\x17');
    expect(cells(4)).toBe(`\x17${' '.repeat(13)}\x17`);
    expect(cells(9)).toBe(`\x14${'\x15'.repeat(13)}\x16`);
    expect(listLines(g, WEAPONS)).toEqual([' 3-Staff', ' 1-Mys. Sword']);
    expect(listLines(g, EQUIPMENT)).toBeNull();
    expect(p.rows[10].slice(30, 33).join('').trim()).toBe(''); // no arrows: it all shows
  });

  it('scrolls a list longer than its box, the arrows on the band', () => {
    const { g, p, cells } = make('standard');
    g.s.mixtures.fill(12);
    expect(listLines(g, MIXTURES)).toHaveLength(26);
    expect(LIST_ROWS).toBe(7);
    drawEnhancedPage(g, MIXTURES, 0);
    expect(cells(2)).toBe(`\x17${'12-Awaken'.padEnd(13)}\x17`);
    expect(cells(8).slice(1, 3)).toBe('12');
    expect(p.rows[10].slice(30, 33).join('')).toBe('\x02\x19\x01');
    drawEnhancedPage(g, MIXTURES, 1);
    expect(p.rows[10].slice(30, 33).join('')).toBe('\x02\x12\x01');
    drawEnhancedPage(g, MIXTURES, 19);
    expect(cells(8)).toBe(`\x17${`12-${data.exe.spellNames[25]}`.padEnd(13)}\x17`);
    expect(p.rows[10].slice(30, 33).join('')).toBe('\x02\x18\x01');
  });

  it('says none owned from the file where a list or the items are empty', () => {
    const { g, cells } = make('standard');
    const none = data.exe.items.use.lines.noneOwned;
    drawEnhancedPage(g, REAGENTS, 0);
    expect(cells(5)).toContain(none);
    drawEnhancedPage(g, ITEMS, 0);
    expect(cells(5)).toContain(none);
  });

  it('lays the equipment as Ultima V’s, food and gold first, and the items in 1985’s lines', () => {
    const { g, cells } = make('standard');
    Object.assign(g.s, { food: 12345, gold: 42, torches: 3, gems: 0, keys: 12, sextants: 0 });
    drawEnhancedPage(g, EQUIPMENT, 0);
    expect(cells(0)).toBe('  \x02Equipment\x01  ');
    expect(cells(2).trimEnd()).toBe(' Food:  123');
    expect(cells(3).trimEnd()).toBe(' Gold:   42');
    expect(cells(5).trimEnd()).toBe(' Torches.... 3');
    expect(cells(6).trimEnd()).toBe(' Gems....... 0');
    expect(cells(7).trimEnd()).toBe(' Keys.......12');
    expect(cells(8).trim()).toBe('');
    g.s.sextants = 2;
    drawEnhancedPage(g, EQUIPMENT, 0);
    expect(cells(8).trimEnd()).toBe(' Sextants... 2');
    Object.assign(g.s, { stones: 0xff, items: 0x3ff });
    drawEnhancedPage(g, ITEMS, 0);
    expect(cells(2)).toBe('Stones:BYRGOPWB');
    expect(cells(3)).toBe('Bell Book Candl');
  });

  it('draws nothing on the frame’s edge, whatever is held', () => {
    const { g, p } = make('standard');
    g.s.size = 8;
    g.s.members.forEach((m) => Object.assign(m, { name: 'Abcdefghijklmno', weapon: 15, armour: 7, status: 'G', sex: '\x0c' }));
    g.s.weapons.fill(99);
    g.s.armours.fill(99);
    g.s.reagents.fill(99);
    g.s.mixtures.fill(99);
    Object.assign(g.s, { torches: 99, gems: 99, keys: 99, sextants: 99, stones: 0xff, runes: 0xff, items: 0x3ff });
    for (let page = 0; page < 14; page++) {
      drawEnhancedPage(g, page, 0);
      for (let r = 0; r <= 10; r++) expect(p.rows[r][39], `page ${page} row ${r}`).toBe(' ');
    }
  });
});
