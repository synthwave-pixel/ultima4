import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useStore } from '../../src/game/keyStore.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { ARMOUR, EQUIPMENT, ITEMS, MIXTURES, PAGES, REAGENTS, showZtats, turnPage, WEAPONS, xpMarks } from '../../src/u4/game/ztats.ts';
import { K, Pad } from '../../src/game/io.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { fight } from '../../src/u4/game/combat.ts';
import { memoryStore, party } from './magicHelpers.ts';
import { field } from './fightHelpers.ts';
import { DECEIT, inDungeon } from './dungeonHelpers.ts';
import { drawRetroPage, retroDone } from '../../src/u4/game/ztatsRetro.ts';
import { drawEnhancedPage, fitName, LIST_ROWS, listLines } from '../../src/u4/game/ztatsEnhanced.ts';
import { boxTitle, clearBoxTitle, drawEnhancedFrame, enhancedPanel } from '../../src/u4/game/enhanced.ts';
import { setAura } from '../../src/u4/game/aura.ts';
import { U4_OWN } from '../../src/u4/ui/fonts.ts';
import { Colour } from '../../src/ui/colours.ts';
import { FakePlatform } from '../helpers.ts';
import { u4Files } from './helpers.ts';

/**
 * Ultima IV's Ztats (plan 8b): 1985's pages in Retro (ztatsRetro.ts), Ultima V's Enhanced layout with Ultima IV's
 * content (ztatsEnhanced.ts), and the command driven as Ultima V's (ztats.ts).
 */

const data = loadU4Data(u4Files());

beforeEach(memoryStore);
afterEach(() => useStore());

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

  it('fits three figures (the owner’s 999, after 12d): the count takes its separator’s cell, the equipment three wide', () => {
    const { g, p, cells } = make();
    g.s.weapons[2] = 150;
    g.s.weapons[9] = 999;
    g.s.weapons[6] = 12;
    drawRetroPage(g, WEAPONS);
    expect(cells(2).trimEnd()).toBe('C150DAG');
    expect(cells(3).trimEnd()).toBe('G12-SWD');
    expect(cells(4).trimEnd()).toBe('J999OIL');
    g.s.weapons.fill(999);
    drawRetroPage(g, WEAPONS);
    expect(cells(1)).toBe('A-Hands I999XBO');
    g.s.reagents.fill(0);
    [g.s.reagents[0], g.s.reagents[5], g.s.reagents[7]] = [999, 5, 120];
    drawRetroPage(g, REAGENTS);
    expect(cells(1)).toBe('A999Sulfur Ash ');
    expect(cells(2)).toBe('F-5-Black Pearl');
    expect(cells(3)).toBe('H120Mandrake   ');
    g.s.mixtures.fill(0);
    [g.s.mixtures[0], g.s.mixtures[1], g.s.mixtures[8]] = [999, 7, 120];
    drawRetroPage(g, MIXTURES);
    expect([1, 2, 3].map((r) => cells(r))).toEqual(['A999           ', 'B-07           ', 'I120           ']);
    g.s.mixtures.fill(999);
    drawRetroPage(g, MIXTURES);
    expect(cells(8)).toBe('H999 P999 X999 ');
    Object.assign(g.s, { torches: 999, gems: 5, keys: 120, sextants: 2 });
    drawRetroPage(g, EQUIPMENT);
    expect([1, 2, 3, 4].map((r) => cells(r).trimEnd())).toEqual(['999 Torches', '  5 Gems', '120 Keys', '  2 Sextants']);
    Object.assign(g.s, { torches: 3, gems: 0, keys: 12, sextants: 0 });
    drawRetroPage(g, EQUIPMENT);
    expect(cells(1).trimEnd()).toBe(' 3 Torches'); // 1985's two wide while all are under 100
    for (const page of [WEAPONS, ARMOUR, EQUIPMENT, REAGENTS, MIXTURES]) {
      Object.assign(g.s, { torches: 999, gems: 999, keys: 999, sextants: 99 });
      g.s.weapons.fill(999);
      g.s.reagents.fill(999);
      g.s.mixtures.fill(999);
      drawRetroPage(g, page);
      for (let r = 0; r <= 8; r++) expect(p.rows[r][39], `page ${page} row ${r}`).toBe(' ');
    }
  });

  it('fits three figures in Enhanced too: the lists and the equipment within the panel', () => {
    const { g, p, cells } = make('standard');
    Object.assign(g.s, { torches: 999, gems: 999, keys: 999, sextants: 99 });
    drawEnhancedPage(g, EQUIPMENT, 0);
    expect(cells(5)).toBe(' Torches....999');
    Object.assign(g.s, { gems: 120, keys: 5, sextants: 1 });
    drawEnhancedPage(g, EQUIPMENT, 0);
    // In line: three wide where any passes 99.
    expect([5, 6, 7, 8].map((r) => cells(r))).toEqual([' Torches....999', ' Gems.......120', ' Keys.......  5', ' Sextants...  1']);
    g.s.reagents.fill(999);
    expect(listLines(g, REAGENTS)![0]).toBe('999-Sulf. Ash'); // the name a letter shorter, as Ultima V's arrows
    g.s.weapons.fill(999);
    g.s.mixtures.fill(999);
    for (const page of [WEAPONS, EQUIPMENT, REAGENTS, MIXTURES]) {
      drawEnhancedPage(g, page, 0);
      for (let r = 0; r <= 10; r++) expect(p.rows[r][39], `page ${page} row ${r}`).toBe(' ');
    }
  });

  it('fits four figures in Enhanced’s arms: 999 daggers packed and eight readied are 1007, inside the box', () => {
    const { g, p } = make('standard');
    const DAGGER = 2;
    g.s.size = 8;
    for (const m of g.s.members) m.weapon = DAGGER;
    g.s.weapons.fill(999);
    const lines = listLines(g, WEAPONS)!;
    expect(lines.find((l) => l.startsWith('1007'))).toBe(`1007*${g.data.exe.weaponNames[DAGGER]}`);
    for (const l of lines) expect(l.length, l).toBeLessThanOrEqual(13);
    for (let top = 0; top < lines.length; top++) {
      drawEnhancedPage(g, WEAPONS, top);
      for (let r = 0; r <= 10; r++) expect(p.rows[r][39], `row ${r}`).toBe(' ');
    }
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

  // A look with frame colours of its own draws START in the EGA's blue and white, which the flat frame shows in its
  // two (retroFrame.ts): the strip laid in 1985's light blue and grey stayed on the panel's top, a foreign band.
  it('lays it in the EGA blue and white a look with frame colours of its own recolours, as START is drawn there', () => {
    const { g, fills, lines, fonts } = make();
    g.options.tiles = 'pc-cga';
    drawRetroPage(g, 0);
    expect(fills).toContainEqual([192, 0, 311, 6, Colour.blue]);
    expect(fills).not.toContainEqual([192, 0, 311, 6, Colour.brightBlue]);
    expect([...fonts.values()].filter(([font]) => font === U4_OWN).map(([, fg]) => fg)).not.toContain(Colour.brightBlue);
    fills.length = 0;
    lines.length = 0;
    retroDone(g);
    expect(fills).toContainEqual([192, 0, 311, 6, Colour.blue]);
    expect(lines).toContainEqual([192, 7, 311, 7, Colour.brightWhite]);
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
    g.s.members[0].weapon = 0; // hands: nothing readied to count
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

  it('lists the arms the members hold, marked, so Weapons and Armour are never empty while anyone is armed', () => {
    const { g, cells } = make('standard');
    g.s.size = 2;
    Object.assign(g.s.members[1], { name: 'Iolo', weapon: 6, armour: 2, status: 'G' }); // the Avatar: sword, leather
    g.s.weapons[6] = 1;
    drawEnhancedPage(g, WEAPONS, 0);
    expect(listLines(g, WEAPONS)).toEqual([' 3*Sword']);
    expect(cells(5)).not.toContain(data.exe.items.use.lines.noneOwned);
    expect(listLines(g, ARMOUR)).toEqual([' 2*Leather']);
    g.s.weapons[1] = 4;
    expect(listLines(g, WEAPONS)).toEqual([' 4-Staff', ' 3*Sword']);
    g.s.weapons[15] = 99;
    g.s.members[1].weapon = 15;
    expect(listLines(g, WEAPONS)?.at(-1)).toBe('100*My. Sword'); // three figures: the name a letter shorter (fitName to nine)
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

/**
 * Each step a menu line chosen by its label, the bar moved down to it as the menu moves it - over the lines it steps
 * past, greyed ones not counted (helpers.ts steps counts them) - or a key as it is.
 */
function steps(g: U4Game, p: FakePlatform, script: (string | number)[]): void {
  const queue: number[] = [];
  let i = 0;
  p.next = () => {
    if (queue.length) return queue.shift();
    const s = script[i];
    if (s === undefined) return undefined;
    i++;
    if (typeof s === 'number') return s;
    const shown = g.menuShown;
    const at = (shown?.labels ?? []).indexOf(s);
    if (!shown || at < 0) throw new Error(`no line ${s} in ${JSON.stringify(shown?.labels)}`);
    const downs = shown.enabled.slice(1, at + 1).filter(Boolean).length;
    queue.push(...Array<number>(downs).fill(K.Down), Pad.A);
    return queue.shift();
  };
}

/** The party box's title as row 0 shows it (columns 24-38), its caps left out. */
const titleOf = (p: FakePlatform): string =>
  p.rows[0]
    .slice(24, 39)
    .join('')
    .split('')
    .filter((c) => c.charCodeAt(0) >= 0x20)
    .join('')
    .trim();

/** Each key asked for, what `look` sees first. */
function watching(p: FakePlatform, look: () => string): string[] {
  const seen: string[] = [];
  const next = p.next;
  p.next = () => {
    seen.push(look());
    return next?.();
  };
  return seen;
}

describe('the pages turned (C_4CC1, by Ultima V’s keys)', () => {
  it('turns as 1985 did: after the last member the weapons, before the weapons the last member, round the end', () => {
    expect([turnPage(0, 1, 1), turnPage(WEAPONS, 1, -1), turnPage(MIXTURES, 1, 1), turnPage(0, 1, -1)]).toEqual([WEAPONS, 0, 0, MIXTURES]);
    expect([turnPage(1, 3, 1), turnPage(2, 3, 1), turnPage(WEAPONS, 3, -1), turnPage(ARMOUR, 3, -1)]).toEqual([2, WEAPONS, 2, WEAPONS]);
    expect([turnPage(7, 8, 1), turnPage(WEAPONS, 8, -1), turnPage(REAGENTS, 8, 1)]).toEqual([WEAPONS, 7, MIXTURES]);
    expect(PAGES).toBe(14);
  });

  it('asks whose by a menu and turns the pages by the d-pad, B putting the panel back - by controller alone', async () => {
    const { g, p } = party(3);
    g.options.tileSet = 'standard';
    const moves = g.s.moves;
    steps(g, p, [Pad.A, 'Stats', 'M1', K.Right, K.Right, K.Right, K.Left, Pad.B]);
    const seen = watching(p, () => titleOf(p));
    let menu = '';
    const next = p.next;
    p.next = () => {
      if (g.menuShown?.title.startsWith('Stats')) menu = `${g.menuShown.title}: ${g.menuShown.labels.join()}`;
      return next?.();
    };
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(menu).toBe('Stats for: M0,M1,M2');
    expect(seen.slice(-6)).toEqual(['M1', 'M2', 'Weapons', 'Armour', 'Weapons', '']);
    expect(p.rows[9].slice(24, 26).join('')).toBe('F:');
    expect(g.s.moves - moves).toBe(0); // no turn (the owner's: not 1985's)
    // Named as Ultima V's: the command, then whose, a line each ("Stats for: M1" ran past the log's width).
    expect(p.log.replace(/\s+/g, ' ')).toContain('Stats Player: M1');
    expect(p.log).not.toContain('Ztats');
  });

  it('costs no turn in Britannia: no move counted, no food eaten, the moons, wind and creatures still', async () => {
    const { g, p } = party(3);
    g.s.food = 50000;
    steps(g, p, [Pad.A, 'Stats', 'M0', Pad.B]);
    const state = (): string =>
      JSON.stringify([g.s.moves, g.s.food, g.s.trammel, g.s.felucca, p.rows[23].join(''), [...g.monsters.x], [...g.monsters.y]]);
    const seen = watching(p, state);
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(seen.at(-1)).toBe(seen[0]); // the prompt after Ztats as the one before it
  });

  it('spends no turn where B leaves the member’s menu', async () => {
    const { g, p } = party(3);
    const moves = g.s.moves;
    steps(g, p, [Pad.A, 'Stats', Pad.B]);
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(g.s.moves).toBe(moves);
    expect(p.log).not.toContain(data.exe.ztats.ztatsFor);
  });

  it('goes straight to the Avatar with a party of one, and to no member who is not there', async () => {
    const { g, p } = party(1);
    steps(g, p, [Pad.A, 'Stats', K.Left, 0x32, K.Right, Pad.B]);
    const seen = watching(p, () => titleOf(p));
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(seen.slice(-5)).toEqual(['M0', 'Mixtures', 'Mixtures', 'M0', '']);
  });

  it('scrolls an Enhanced list by Up and Down, its arrows on the band, and turns by Left and Right', async () => {
    const { g, p } = party(1);
    g.s.mixtures.fill(5);
    const look = (): string => `${p.rows[2].slice(25, 27).join('')}${p.rows[2][28]}|${p.rows[10][31]}`;
    steps(g, p, [Pad.A, 'Stats', K.Left, K.Up, K.Down, ...Array<number>(19).fill(K.Down), K.Right, Pad.B]);
    const seen = watching(p, look);
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    const pages = seen.slice(-25);
    expect(pages[1]).toBe(` 5${data.exe.spellNames[0][0]}|\x19`); // Mixtures from A: more below
    expect(pages[2]).toBe(` 5${data.exe.spellNames[0][0]}|\x19`); // Up at the top: nothing
    expect(pages[3]).toBe(` 5${data.exe.spellNames[1][0]}|\x12`); // Down: from B, more both ways
    expect(pages[21]).toBe(` 5${data.exe.spellNames[19][0]}|\x18`); // at the end
    expect(pages[22]).toBe(` 5${data.exe.spellNames[19][0]}|\x18`); // Down there: nothing
    expect(pages[23].endsWith('|\x18')).toBe(false); // Right: the Avatar's page, the band empty
  });

  it('takes the keyboard’s Z, and 0 at the menu for the party’s weapons', async () => {
    const { g, p } = party(3);
    g.options.input = 'letters';
    p.keys.push(0x5a, 0x30);
    const seen = watching(p, () => titleOf(p));
    p.next = (() => {
      const next = p.next!;
      let n = 0;
      return () => (n++ === 0 ? (next(), Pad.B) : next());
    })();
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(seen[0]).toBe('Weapons');
  });

  it('drives Retro alike, 1985’s pages turned by Down too, and lays the border back', async () => {
    const { g, p } = party(3);
    g.options.tileSet = 'original';
    const fills: number[][] = [];
    p.draw.fill = (x1, y1, x2, y2) => void fills.push([x1, y1, x2, y2, p.draw.pen]);
    steps(g, p, [Pad.A, 'Stats', 'M0', K.Right, K.Right, K.Right, K.Down, Pad.B]);
    const seen = watching(p, () => titleOf(p));
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(seen.slice(-6)).toEqual(['M0', 'M1', 'M2', 'Weapons', 'Armour', '']);
    expect(fills).toContainEqual([192, 0, 311, 6, Colour.brightBlue]);
  });

  it('shows the member whose turn it is in a fight, A’s Stats or Classic’s Z, and they keep their turn', async () => {
    for (const [keys, input] of [
      [[K.Space, Pad.A, 'Stats', Pad.B, K.Space], 'controller'],
      [[K.Space, 0x5a, Pad.B, K.Space], 'letters'],
    ] as [(string | number)[], 'controller' | 'letters'][]) {
      const f = field([[8, 5]], 2);
      const { g, p, b } = f;
      g.options.input = input;
      g.s.members[0].name = 'First';
      g.s.members[1].name = 'Second';
      steps(g, p, keys);
      const seen = watching(p, () => `${b.turn}:${titleOf(p)}`);
      await expect(fight(g, f.view)).rejects.toThrow(/ran out of keys/);
      // The first passes; the second looks (their page, B), then acts again (Space); the next round the first's.
      expect(seen.filter((x) => x.endsWith('Second'))).toHaveLength(1);
      expect(seen.at(-2)).toBe('1:'); // the second's own turn again after Ztats, their Space
      expect(seen.at(-1)).toBe('0:'); // the round over: the first's turn
      expect(f.said).toContain('Stats'); // the owner's word for 1985's Ztats (2026-11-22)
    }
  });

  it('is in A’s menu below, and Classic’s Z, no turn either way: no move, the torch unburnt', async () => {
    for (const [keys, input] of [
      [[Pad.A, 'Stats', Pad.B], 'controller'],
      [[0x5a, Pad.B], 'letters'],
    ] as [(string | number)[], 'controller' | 'letters'][]) {
      const it = inDungeon(DECEIT, 1);
      it.g.options.input = input;
      it.g.s.flying = 50;
      const moves = it.g.s.moves;
      steps(it.g, it.p, keys);
      const seen = watching(it.p, () => titleOf(it.p));
      await expect(new U4Play(it.g).run()).rejects.toThrow(/ran out of keys/);
      expect(seen).toContain(it.g.s.members[0].name);
      expect([it.g.s.moves - moves, it.g.s.flying]).toEqual([0, 50]);
    }
  });

  it('turns the page by A, takes 1-8 and 0 on a page, leaves by Escape or Space, and does nothing for another key', async () => {
    const run = async (keys: (string | number)[]): Promise<string[]> => {
      const { g, p } = party(3);
      steps(g, p, keys);
      const seen = watching(p, () => titleOf(p));
      await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
      return seen;
    };
    expect((await run([Pad.A, 'Stats', 'M0', Pad.A, Pad.A, Pad.B])).slice(-4)).toEqual(['M0', 'M1', 'M2', '']);
    expect((await run([Pad.A, 'Stats', 'M0', K.Enter, Pad.B])).slice(-3)).toEqual(['M0', 'M1', '']); // Enter by pad
    expect((await run([Pad.A, 'Stats', 'M0', 0x30, 0x33, Pad.B])).slice(-4)).toEqual(['M0', 'Weapons', 'M2', '']);
    // (K: no button on a keyboard read as a pad - A is the d-pad's left there, a page back: keyboardPad.test.ts.)
    expect((await run([Pad.A, 'Stats', 'M0', 0x4b, K.Escape])).slice(-3)).toEqual(['M0', 'M0', '']);
    expect((await run([Pad.A, 'Stats', 'M0', K.Space])).slice(-2)).toEqual(['M0', '']);
  });

  it('names Climb and Stats plainly, by controller and with letters alike (the owner’s word, 2026-11-22)', async () => {
    for (const input of ['controller', 'letters'] as const) {
      const { g, p } = party(1);
      g.options.input = input;
      p.keys.push(Pad.A);
      await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
      expect(g.menuShown?.labels).toContain('Stats');
      expect(g.menuShown?.labels).not.toContain('Ztats');
      const it = inDungeon(DECEIT, 1);
      it.g.options.input = input;
      it.g.dungeon!.levels[it.g.s.z][it.g.s.y * 8 + it.g.s.x] = 0x10; // a ladder up
      it.g.s.flying = 30; // lit (in the dark the torch leads: dungeonPlay.ts)
      it.p.keys.push(Pad.A);
      await expect(new U4Play(it.g).run()).rejects.toThrow(/ran out of keys/);
      expect(it.g.menuShown?.labels.slice(0, 1)).toEqual(['Climb']);
    }
  });

  it('says the weapons’ title where the keyboard’s 0 asked for the party', async () => {
    const { g, p } = party(3);
    g.options.input = 'letters';
    p.keys.push(0x5a, 0x30, K.Escape);
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    const log = p.log.replace(/\s+/g, ' ');
    expect(log).toContain(`Stats ${data.exe.ztats.weapons}`);
    expect(log).not.toContain('Player: 0');
  });
});

describe('the screen put back after (C_4CC1’s dspl_Stats)', () => {
  it('gives an Enhanced fight back its turn’s bar, food and gold, and the spell at work on the band', async () => {
    const f = field([[8, 5]], 2);
    const { g, p, b } = f;
    g.options.tileSet = 'standard';
    const bg = new Map<string, number>();
    const out = (p.text as unknown as { out: { glyph: (...a: number[]) => void } }).out;
    const glyph = out.glyph.bind(out);
    out.glyph = (font, code, c, r, fgc, bgc, ...rest) => {
      bg.set(`${r},${c}`, bgc);
      glyph(font, code, c, r, fgc, bgc, ...rest);
    };
    drawEnhancedFrame(g);
    setAura(g, 'P', 7);
    b.turn = 0;
    f.view.panel = () => enhancedPanel(g);
    p.keys.push(K.Right, Pad.B);
    await showZtats(g, { ...f.view, panel: () => f.view.panel() }, 0);
    expect(bg.get('1,24')).not.toBe(0); // the turn's bar
    expect(p.rows[9].slice(24, 26).join('')).toBe('F:');
    expect(p.rows[10].join('')).toContain(`${data.exe.spellNames[15]} 7`);
    expect(titleOf(p)).toBe('');
  });
});

describe('XP on the Ztats line (Enhanced; Ultima V’s frame.ts xpNumbers)', () => {
  it('gives each member’s experience over the next level’s, blue where a level is due, within the line', () => {
    const { g } = make('standard');
    const m = g.s.members[0];
    Object.assign(m, { name: 'Avatar', maxHp: 300, xp: 350 });
    expect(xpMarks(g)(0)).toEqual({ text: '350/400', colour: Colour.brightWhite });
    m.xp = 450; // levelFor(450) is 4: Lord British would raise them
    expect(xpMarks(g)(0)).toEqual({ text: '450/400', colour: Colour.levelBlue });
    Object.assign(m, { name: 'Abcdefgh', maxHp: 500, xp: 1650 });
    expect(xpMarks(g)(0)?.text).toBe('1/1.6k');
    Object.assign(m, { name: 'Avatar', maxHp: 800, xp: 6400 });
    expect(xpMarks(g)(0)?.text).toBe('6.4k MAX');
    m.name = 'Abcdefgh';
    expect(xpMarks(g)(0)?.text).toBe('6k MAX');
    Object.assign(m, { status: 'D', maxHp: 300, xp: 350 });
    expect(xpMarks(g)(0)?.colour).toBe(Colour.lightGray);
  });

  it('leaves the space before the numbers (batch 3): fourteen cells less the name, never onto the frame', () => {
    const { g, p } = make('standard');
    const m = g.s.members[0];
    // An eight-letter name leaves six: the experience alone where it and the next level's will not fit.
    Object.assign(m, { name: 'Geoffrey', maxHp: 300, xp: 350, status: 'G' });
    expect(xpMarks(g)(0)?.text).toBe('350');
    Object.assign(m, { name: 'Shamino', maxHp: 500, xp: 1200 });
    expect(xpMarks(g)(0)?.text).toBe('1/1.6k');
    // Drawn: the line ends at column 38, the border's column 39 left clear.
    g.s.size = 1;
    m.name = 'Geoffrey';
    m.maxHp = 300;
    m.xp = 350;
    drawEnhancedFrame(g);
    enhancedPanel(g, xpMarks(g));
    expect(p.rows[1].slice(24, 40).join('')).toBe('Geoffrey    350 ');
  });

  it('shows XP on the panel while A’s bar rests on Ztats, and hit points again off it - by controller alone', async () => {
    for (const tileSet of ['standard', 'original'] as const) {
      const { g, p } = party(3);
      g.options.tileSet = tileSet;
      g.s.members.forEach((m) => (m.xp = 150));
      const seen: string[] = [];
      const look = (): string => `${titleOf(p)}|${p.rows[1].slice(24, 39).join('')}`;
      const queue: number[] = [Pad.A];
      let stage = 0;
      p.next = () => {
        if (queue.length) return queue.shift();
        const shown = g.menuShown;
        if (stage === 0 && shown?.title === 'Commands') {
          const at = shown.labels.indexOf('Stats');
          queue.push(...Array<number>(shown.enabled.slice(1, at + 1).filter(Boolean).length).fill(K.Down));
          stage = 1;
          return queue.shift();
        }
        if (stage === 1) {
          seen.push(look()); // the bar on Ztats
          stage = 2;
          return K.Down;
        }
        if (stage === 2) {
          seen.push(look()); // the bar on the line after
          stage = 3;
          return Pad.B;
        }
        return undefined;
      };
      await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
      if (tileSet === 'standard') expect(seen).toEqual(['XP|M0      150/200', '|M0      100/200']);
      else expect(seen[0]).toBe(seen[1]); // Retro: the panel as 1985's, nothing on the border
    }
  });
});

describe('XP on the Ztats line, in a fight and below', () => {
  /** A, the bar moved onto Ztats (what row 0 and row 1 then read noted), and B twice. */
  function hover(g: U4Game, p: FakePlatform, seen: string[]): void {
    const queue: number[] = [Pad.A];
    let stage = 0;
    p.next = () => {
      if (queue.length) return queue.shift();
      const shown = g.menuShown;
      if (stage === 0 && shown?.title === 'Commands') {
        const at = shown.labels.indexOf('Stats');
        queue.push(...Array<number>(shown.enabled.slice(1, at + 1).filter(Boolean).length).fill(K.Down));
        stage = 1;
        return queue.shift() ?? ((stage = 2), seen.push(titleOf(p)), Pad.B);
      }
      if (stage === 1) {
        seen.push(titleOf(p));
        stage = 2;
        return Pad.B;
      }
      if (stage === 2) {
        seen.push(titleOf(p));
        stage = 3;
        return K.Space;
      }
      return undefined;
    };
  }

  it('names XP on the box over a fight’s menu, and takes it away after', async () => {
    const f = field([[8, 5]], 2);
    const { g, p } = f;
    g.options.tileSet = 'standard';
    drawEnhancedFrame(g);
    f.view.panel = (weigh) => enhancedPanel(g, weigh);
    const seen: string[] = [];
    hover(g, p, seen);
    await expect(fight(g, f.view)).rejects.toThrow(/ran out of keys/);
    expect(seen.slice(0, 2)).toEqual(['XP', '']);
  });

  it('names XP on the box over the menu below', async () => {
    const it = inDungeon(DECEIT, 1);
    it.g.options.input = 'controller';
    it.g.options.tileSet = 'standard';
    const seen: string[] = [];
    hover(it.g, it.p, seen);
    await expect(new U4Play(it.g).run()).rejects.toThrow(/ran out of keys/);
    expect(seen.slice(0, 2)).toEqual(['XP', '']);
  });
});
