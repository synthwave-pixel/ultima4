/**
 * ztatsEnhanced.ts
 *
 * Ztats in the Enhanced interface: Ultima V's Enhanced layout (game/zstats.ts) with Ultima IV's content. The page over
 * the party panel's nine rows (1-9) and its title on the party box's top border (frame.ts borderTitle); a member's
 * page as Ultima V's memberPage lays one, with Ultima IV's labels and its two arms (Ultima V's second page is its six
 * slots); the equipment as equipmentPage; the lists - weapons, armour, reagents, mixtures - in Ultima V's box
 * (listBox), what is owned, seven lines at a time, scrolling with the arrows on the band (listPage, borderChar). The
 * items are 1985's lines, unboxed: they are fifteen wide, more than the box holds. Every word is the player's
 * AVATAR.EXE's but the states' names and Food and Gold, the port's own.
 */

import { Colour } from '../../ui/colours.ts';
import { bandMark, boxTitle, STATE_COLOUR } from './enhanced.ts';
import type { U4Game } from './game.ts';
import { ARMOUR, EQUIPMENT, ITEMS, MIXTURES, REAGENTS, WEAPONS } from './ztats.ts';
import { itemLines, putl } from './ztatsRetro.ts';

/** The panel's first column and its width (the frame's edge is the sixteenth, column 39). */
const LEFT = 24;
const WIDTH = 15;
/** The lines a list's box shows (listPage: rows 2-8 inside its top and foot). */
export const LIST_ROWS = 7;
/** The width of Ultima V's short names ("Myst. Armr", armNames.ts), which a box's line holds after its count. */
const SHORT = 10;
/** The box's inside: its thirteen cells between the sides. */
const INSIDE = 13;
/** Ultima V's box pieces (IBM.CH's, in font 0 below the space): top, foot and sides. */
const BOX = { tl: 0x10, top: 0x11, tr: 0x13, side: 0x17, bl: 0x14, foot: 0x15, br: 0x16 };
/** The band's arrows (borderChar): none, more below, more above, both. */
const ARROWS = [0, 0x19, 0x18, 0x12];
/** The states by name (the port's: AVATAR.EXE has none), as Ultima V's page names them. */
const STATES: Record<string, string> = { G: 'Good', P: 'Poisoned', S: 'Asleep', D: 'Dead' };

/**
 * A name in the room Ultima V's short names have: past ten letters, its first word cut to the letters that leave the
 * rest room - four at most - and a point ("Mys. Sword", "Myst. Robe"), as Ultima V's own are ("Myst. Armr"); a name
 * still too long cut.
 */
export function fitName(name: string, width = SHORT): string {
  if (name.length <= width) return name;
  const [first, ...rest] = name.split(' ');
  const tail = rest.join(' ');
  const room = Math.min(4, width - tail.length - 2);
  if (rest.length && room >= 1) return `${first.slice(0, room)}. ${tail}`;
  return name.slice(0, width);
}

/**
 * A boxed list's lines (listLine): what is owned, each its count two wide, a mark and its name; null off a list. The
 * arms count those the members hold readied as well as the party's stock - what the party has, as Ultima V counts its
 * armaments - marked * where any are readied (else -), so the list is never empty while anyone is armed.
 */
export function listLines(g: U4Game, page: number): string[] | null {
  const s = g.s;
  const exe = g.data.exe;
  // (Three figures where the stock and the readied pass 99, as Ultima V's arrows do: the name a letter shorter; four
  // where they pass 999 - 999 daggers packed and eight readied - a letter shorter again, inside the box.)
  const line = (n: number, worn: boolean, name: string): string => {
    const count = putl(n, 2, ' ');
    return `${count}${worn ? '*' : '-'}${fitName(name, INSIDE - count.length - 1)}`;
  };
  const lines = (counts: number[], names: string[], from = 0, held: (i: number) => number = () => 0): string[] =>
    counts.flatMap((n, i) => (i >= from && n + held(i) > 0 ? [line(n + held(i), held(i) > 0, names[i] ?? '')] : []));
  const members = s.members.slice(0, s.size);
  const readied = (arm: 'weapon' | 'armour') => (i: number) => members.filter((m) => m[arm] === i).length;
  if (page === WEAPONS) return lines(s.weapons, exe.weaponNames, 1, readied('weapon'));
  if (page === ARMOUR) return lines(s.armours, exe.armourNames, 1, readied('armour'));
  if (page === REAGENTS) return lines(s.reagents, exe.reagentNames);
  if (page === MIXTURES) return lines(s.mixtures, exe.spellNames);
  return null;
}

/** `text` at the screen's cell (x, y). */
function at(g: U4Game, x: number, y: number, text: string): void {
  g.text.moveTo(x, y);
  g.print(text);
}

/** `text` centred in the panel's fifteen cells on row `y`. */
const centred = (g: U4Game, y: number, text: string): void => at(g, LEFT + ((WIDTH - text.length) >> 1), y, text);

/** The page's title on the party box's top border: the member's name, or the list's. */
function title(g: U4Game, page: number): string {
  const z = g.data.exe.ztats;
  if (page < WEAPONS) return g.s.members[page].name;
  return [z.weapons, z.armour, z.equipment, z.items, z.reagents, z.mixtures][page - WEAPONS];
}

/** Ultima V's memberPage, in Ultima IV's terms: sex, level and class; the state; the numbers; magic; both arms. */
function member(g: U4Game, i: number): void {
  const t = g.text;
  const m = g.s.members[i];
  const z = g.data.exe.ztats;
  const names = g.data.exe.names;
  const head = ` ${z.lv}${Math.floor(m.maxHp / 100)} ${names[77 + m.cls] ?? ''}`;
  t.moveTo(LEFT + ((WIDTH - head.length - 1) >> 1), 1);
  g.printChar(m.sex.charCodeAt(0));
  g.print(head);
  const fg = t.win.fg;
  t.win.fg = STATE_COLOUR[m.status] ?? fg;
  centred(g, 2, STATES[m.status] ?? m.status);
  t.win.fg = fg;
  at(g, LEFT, 4, `${z.str}${putl(m.str, 2, '0')}  ${z.hp}${putl(m.hp, 4, ' ')}`);
  at(g, LEFT, 5, `${z.int}${putl(m.int, 2, '0')}  ${z.hm}${putl(m.maxHp, 4, ' ')}`);
  at(g, LEFT, 6, `${z.dex}${putl(m.dex, 2, '0')}  ${z.ex}${putl(m.xp, 4, ' ')}`);
  at(g, LEFT, 7, `    ${z.mp}${putl(m.mp, 2, ' ')}`);
  at(g, LEFT, 8, `${z.w}${names[37 + m.weapon] ?? ''}`);
  at(g, LEFT, 9, `${z.a}${names[53 + m.armour] ?? ''}`);
}

/** Ultima V's equipmentPage: food and gold, then the torches, gems, keys and any sextants, dotted to their counts. */
function equipment(g: U4Game): void {
  const s = g.s;
  const z = g.data.exe.ztats;
  at(g, LEFT, 2, ` Food: ${putl(Math.floor(s.food / 100), 4, ' ')}`);
  at(g, LEFT, 3, ` Gold: ${putl(s.gold, 4, ' ')}`);
  const rows: [string, number][] = [
    [z.torches, s.torches],
    [z.gems, s.gems],
    [z.keys, s.keys],
  ];
  if (s.sextants) rows.push([z.sextants, s.sextants]);
  // Two wide, three where any passes 99 (the owner's 999 after 12d), so the counts stay in line.
  const w = rows.some(([, n]) => n > 99) ? 3 : 2;
  rows.forEach(([label, n], r) => at(g, LEFT, 5 + r, `${label.padEnd(12, '.')}${putl(n, w, ' ')}`));
}

/** Nothing owned: Use's own "None owned!" (D_0100), centred where a list's lines would be. */
const noneOwned = (g: U4Game): void =>
  at(g, LEFT + 1 + ((INSIDE - g.data.exe.items.use.lines.noneOwned.length) >> 1), 5, g.data.exe.items.use.lines.noneOwned);

/** Ultima V's listBox and listPage's lines from `top`: the band's arrows where the list goes on. */
function list(g: U4Game, lines: string[], top: number): void {
  const t = g.text;
  t.moveTo(LEFT, 1);
  g.printChar(BOX.tl);
  for (let i = 0; i < INSIDE; i++) g.printChar(BOX.top);
  g.printChar(BOX.tr);
  for (let r = 2; r < 2 + LIST_ROWS; r++) {
    t.moveTo(LEFT, r);
    g.printChar(BOX.side);
    g.print((lines[top + r - 2] ?? '').padEnd(INSIDE));
    g.printChar(BOX.side);
  }
  t.moveTo(LEFT, 9);
  g.printChar(BOX.bl);
  for (let i = 0; i < INSIDE; i++) g.printChar(BOX.foot);
  g.printChar(BOX.br);
  if (!lines.length) noneOwned(g);
  const above = top > 0;
  const below = top + LIST_ROWS < lines.length;
  bandMark(g, ARROWS[(above ? 2 : 0) + (below ? 1 : 0)]);
}

/**
 * Page `page` (ztats.ts's numbers) in the Enhanced layout, a list from its line `top`: the panel's nine rows cleared,
 * the title on the box, the band emptied (or a list's arrows on it).
 */
export function drawEnhancedPage(g: U4Game, page: number, top: number): void {
  const t = g.text;
  const was = t.current;
  t.select(0);
  const fg = t.win.fg;
  t.win.fg = Colour.brightWhite;
  t.clearArea(LEFT, 1, LEFT + WIDTH - 1, 9);
  boxTitle(g, title(g, page));
  const lines = listLines(g, page);
  if (lines) list(g, lines, top);
  else {
    bandMark(g, 0);
    if (page < WEAPONS) member(g, page);
    else if (page === EQUIPMENT) equipment(g);
    else if (page === ITEMS) {
      const items = itemLines(g);
      items.forEach((l, i) => at(g, LEFT, 2 + i, l));
      if (!items.length) noneOwned(g);
    }
  }
  t.win.fg = fg;
  t.select(was);
}
