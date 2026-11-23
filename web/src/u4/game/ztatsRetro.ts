/**
 * ztatsRetro.ts
 *
 * 1985's Ztats pages (U4_Z.C), drawn as the PC drew them over the party's panel: columns 24-38 of rows 1-8 cleared
 * (Gra_13), the top border over them laid again (C_4649), and the page - its title on the border between CHARSET's
 * brackets (C_45D6), its lines at 1985's own cells. Every word is the player's AVATAR.EXE's (ztatsText.ts, D_1E98's
 * names).
 */

import { Colour } from '../../ui/colours.ts';
import { U4_OWN } from '../ui/fonts.ts';
import { recolouredIn } from '../ui/retroFrame.ts';
import type { U4Game } from './game.ts';
import { ITEM } from './search.ts';
import { ARMOUR, EQUIPMENT, ITEMS, MIXTURES, REAGENTS, WEAPONS } from './ztats.ts';

/** The panel's first column, and 1985's last (the frame's edge is column 39). */
const LEFT = 24;
const RIGHT = 38;
/** The title's brackets and the border's piece (CHARSET.EGA). */
const OPEN = 0x10;
const CLOSE = 0x11;
/** C_45D6's widest measure: a title no longer than this keeps its brackets within the panel. */
const TITLE_MOST = 12;

/**
 * A count and its separator in 1985's three cells: `-5-`, `12-` - and three figures (the owner's 999 after 12d) taking
 * the separator's cell, `150`, so a line is as wide as 1985's.
 */
const counted = (n: number): string => putl(n, 2, '-').padEnd(3, '-');

/** `text` at the screen's cell (x, y). */
function at(g: U4Game, x: number, y: number, text: string): void {
  g.text.moveTo(x, y);
  g.print(text);
}

/** u4_putl: `n` at least `width` wide, filled before with `pad`. */
export const putl = (n: number, width: number, pad: string): string => String(n).padStart(width, pad);

/** One of CHARSET's own signs (the font that is 1985's lettering untouched) at (x, y), in `colour`. */
function own(g: U4Game, x: number, y: number, code: number, colour?: number): void {
  const t = g.text;
  const fg = t.win.fg;
  if (colour !== undefined) t.win.fg = colour;
  t.font = U4_OWN;
  t.moveTo(x, y);
  g.printChar(code);
  t.font = 0;
  t.win.fg = fg;
}

/**
 * START's two colours as Retro draws the frame (retroFrame.ts): 1985's light blue and light grey, or - in a look with
 * frame colours of its own - the EGA's blue and white, which the screen's flat frame shows in the look's two. The
 * strip laid again over the panel is drawn in the same, or it stands on the frame as a band of another colour.
 */
function frameColours(g: U4Game): { blue: number; grey: number } {
  return recolouredIn(g.options.tiles, g.data.files)
    ? { blue: Colour.blue, grey: Colour.brightWhite }
    : { blue: Colour.brightBlue, grey: Colour.lightGray };
}

/**
 * C_45D6: `s` centred on row `y` by its length (at most twelve, made even), `shift` columns over - on the top border
 * between CHARSET's brackets (the frame's blue: the port draws CHARSET's signs in one colour, as it does the prompt).
 * 1985 printed a longer title whole, its closing bracket past the panel; it is cut to the twelve it was measured by.
 */
function centred(g: U4Game, y: number, s: string, shift = 0): void {
  const text = s.slice(0, TITLE_MOST);
  let di = text.length;
  di -= di & 1;
  let x = (di >= 8 ? 1 : 0) + ((TITLE_MOST - di) >> 1) + shift + 25;
  if (y === 0) {
    x--;
    own(g, x++, 0, OPEN, frameColours(g).blue);
  }
  at(g, x, y, text);
  if (y === 0) own(g, x + text.length, 0, CLOSE, frameColours(g).blue);
}

/**
 * C_4649: the top border over the panel laid again - CHARSET's 0x0D across columns 24-38, drawn as its two rows of
 * pixels, the frame's blue and a foot of its grey (the glyph's own colours, START's: frameColours).
 */
function border(g: U4Game): void {
  const d = g.draw;
  const { blue, grey } = frameColours(g);
  g.text.clearArea(LEFT, 0, RIGHT, 0);
  d.pen = blue;
  d.fill(LEFT * 8, 0, RIGHT * 8 + 7, 6);
  d.pen = grey;
  d.line(LEFT * 8, 7, RIGHT * 8 + 7, 7);
}

/** Gra_13: the panel's rows 1-8 cleared. */
const clear = (g: U4Game): void => g.text.clearArea(LEFT, 1, RIGHT, 8);

/** C_4689: member `i`'s page. */
function member(g: U4Game, i: number): void {
  const m = g.s.members[i];
  const z = g.data.exe.ztats;
  const names = g.data.exe.names;
  centred(g, 0, m.name);
  own(g, LEFT, 1, m.sex.charCodeAt(0));
  centred(g, 1, names[77 + m.cls] ?? '');
  at(g, RIGHT, 1, m.status);
  at(g, 25, 3, `${z.mp}${putl(m.mp, 2, '0')}`);
  at(g, 32, 3, `${z.lv}${String.fromCharCode(0x30 + Math.floor(m.maxHp / 100))}`);
  at(g, LEFT, 4, `${z.str}${putl(m.str, 2, '0')}`);
  at(g, 32, 4, `${z.hp}${putl(m.hp, 4, '0')}`);
  at(g, LEFT, 5, `${z.dex}${putl(m.dex, 2, '0')}`);
  at(g, 32, 5, `${z.hm}${putl(m.maxHp, 4, '0')}`);
  at(g, LEFT, 6, `${z.int}${putl(m.int, 2, '0')}`);
  at(g, 32, 6, `${z.ex}${putl(m.xp, 4, '0')}`);
  at(g, LEFT, 7, `${z.w}${names[37 + m.weapon] ?? ''}`);
  at(g, LEFT, 8, `${z.a}${names[53 + m.armour] ?? ''}`);
}

/** C_4832: the weapons, Hands first, each held by its letter, count and short name, down two columns of eight. */
function weapons(g: U4Game): void {
  const z = g.data.exe.ztats;
  centred(g, 0, z.weapons);
  at(g, LEFT, 1, z.hands);
  let [x, y] = [LEFT, 2];
  for (let i = 1; i < 0x10; i++) {
    const n = g.s.weapons[i];
    if (!n) continue;
    at(g, x, y, `${String.fromCharCode(0x41 + i)}${counted(n)}${g.data.exe.names[61 + i] ?? ''}`);
    if (++y === 9) [x, y] = [x + 8, 1];
  }
}

/** A list's line as C_48F8 and C_4BC7 print it: its letter, the count dash-filled, a dash, the name, to column 38. */
const line = (i: number, n: number, name: string): string =>
  `${String.fromCharCode(0x41 + i)}${counted(n)}${name}`.padEnd(RIGHT - LEFT + 1);

/** C_48F8: the armour, "No Armour" first, then each held. */
function armour(g: U4Game): void {
  const z = g.data.exe.ztats;
  centred(g, 0, z.armour);
  at(g, LEFT, 1, z.noArmour);
  let y = 2;
  for (let i = 1; i < 8; i++) if (g.s.armours[i]) at(g, LEFT, y++, line(i, g.s.armours[i], g.data.exe.names[53 + i] ?? ''));
}

/**
 * C_4987: the torches, gems and keys, and the sextants where there are any; its title one column left. The counts two
 * wide as 1985's, three where any passes 99 (the owner's 999 after 12d), so they stay in line.
 */
function equipment(g: U4Game): void {
  const s = g.s;
  const z = g.data.exe.ztats;
  centred(g, 0, z.equipment, -1);
  const w = Math.max(s.torches, s.gems, s.keys, s.sextants) > 99 ? 3 : 2;
  at(g, LEFT, 1, `${putl(s.torches, w, ' ')}${z.torches}`);
  at(g, LEFT, 2, `${putl(s.gems, w, ' ')}${z.gems}`);
  at(g, LEFT, 3, `${putl(s.keys, w, ' ')}${z.keys}`);
  if (s.sextants) at(g, LEFT, 4, `${putl(s.sextants, w, ' ')}${z.sextants}`);
}

/**
 * C_4A3D's lines: a line for each kind of item held - the stones' and runes' letters, the bell, book and candle (its
 * "e" left off where both others fill the line), the key's parts, the horn, wheel and skull.
 */
export function itemLines(g: U4Game): string[] {
  const s = g.s;
  const z = g.data.exe.ztats;
  const has = (bit: number): boolean => (s.items & (1 << bit)) !== 0;
  const letters = (mask: number, of: string): string => [...of].filter((_, i) => mask & (1 << i)).join('');
  const lines: string[] = [];
  if (s.stones) lines.push(`${z.stones}${letters(s.stones, z.stoneLetters)}`);
  if (s.runes) lines.push(`${z.runes}${letters(s.runes, z.runeLetters)}`);
  if (has(ITEM.bell) || has(ITEM.book) || has(ITEM.candle)) {
    let l = `${has(ITEM.bell) ? z.bell : ''}${has(ITEM.book) ? z.book : ''}`;
    if (has(ITEM.candle)) l += `${z.candl}${has(ITEM.book) && has(ITEM.bell) ? '' : 'e'}`;
    lines.push(l);
  }
  if (has(ITEM.keyC) || has(ITEM.keyL) || has(ITEM.keyT))
    lines.push(`${z.partKey}${has(ITEM.keyT) ? 'T' : ''}${has(ITEM.keyL) ? 'L' : ''}${has(ITEM.keyC) ? 'C' : ''}`);
  if (has(ITEM.horn)) lines.push(z.horn);
  if (has(ITEM.wheel)) lines.push(z.wheel);
  if (has(ITEM.skull)) lines.push(z.skull);
  return lines;
}

/** C_4A3D: the items held, line by line. */
function items(g: U4Game): void {
  centred(g, 0, g.data.exe.ztats.items);
  itemLines(g).forEach((l, i) => at(g, LEFT, 1 + i, l));
}

/** C_4BC7: the reagents held. */
function reagents(g: U4Game): void {
  centred(g, 0, g.data.exe.ztats.reagents);
  let y = 1;
  for (let i = 0; i < 8; i++) if (g.s.reagents[i]) at(g, LEFT, y++, line(i, g.s.reagents[i], g.data.exe.names[93 + i] ?? ''));
}

/**
 * C_4C42: the mixtures held, letter and count, in columns of eight five apart - three, the rest unshown (1985's); three
 * figures taking the dash's cell (`A150`), so the columns keep their gap.
 */
function mixtures(g: U4Game): void {
  centred(g, 0, g.data.exe.ztats.mixtures);
  let [x, y] = [LEFT, 1];
  for (let i = 0; i < 26; i++) {
    const n = g.s.mixtures[i];
    if (!n) continue;
    at(g, x, y, `${String.fromCharCode(0x41 + i)}${n > 99 ? n : `-${putl(n, 2, '0')}`}`);
    if (++y === 9) {
      [x, y] = [x + 5, 1];
      if (x >= 39) return;
    }
  }
}

/** C_4CC1's drawing of `page`: Gra_13, C_4649, then D_19C0's page. */
export function drawRetroPage(g: U4Game, page: number): void {
  const t = g.text;
  const was = t.current;
  t.select(0);
  clear(g);
  border(g);
  if (page < WEAPONS) member(g, page);
  else if (page === WEAPONS) weapons(g);
  else if (page === ARMOUR) armour(g);
  else if (page === EQUIPMENT) equipment(g);
  else if (page === ITEMS) items(g);
  else if (page === REAGENTS) reagents(g);
  else if (page === MIXTURES) mixtures(g);
  t.select(was);
}

/** After the last page (C_4CC1): the border laid again and the panel cleared, for dspl_Stats to draw. */
export function retroDone(g: U4Game): void {
  const t = g.text;
  const was = t.current;
  t.select(0);
  border(g);
  clear(g);
  t.select(was);
}
