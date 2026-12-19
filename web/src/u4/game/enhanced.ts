/**
 * enhanced.ts
 *
 * Ultima IV's Enhanced screen (the port's, plan 8a; `docs/u4-remastered-audit.md` section 4): Ultima V's Enhanced
 * layout (game/playScreen.ts drawFrame, game/frame.ts drawColumn) in Ultima IV's own geometry - Ultima V's frame.ts is
 * its rules and its Game, so Ultima IV draws its own. The frame in lines, the EGA's blue and white, which the screen's
 * chrome draws as the look has it (PC EGA's flat blue, Remastered's copper); the party panel nine rows tall for eight
 * members; the band; the moons and the wind in the borders, or the dungeon's level and facing.
 *
 * The looks Ultima IV offers (settings.ts useLooks) are periodLooks.ts's (u4LooksOffered): Remastered (plan 8d: Ultima
 * V's art by the map of plan 8c) first, a fresh player's, and the machines' (plan 10).
 */

import type { GameCore } from '../../game/gameCore.ts';
import { Colour } from '../../ui/colours.ts';
import { Ctl } from '../../ui/text.ts';
import type { Member } from '../state/party.ts';
import { ANKH_SIGN, maskAnkh, type AuraKind } from './aura.ts';
import type { U4Game } from './game.ts';
import { HORSE_W } from './move.ts';
import type { Mark } from './shops.ts';
import { U4_OWN } from '../ui/fonts.ts';
import type { U4Remastered } from '../ui/remastered.ts';

/** Whether the Enhanced interface is chosen (Gameplay's Interface; settings.ts tileSet 'standard'). */
export const enhanced = (g: GameCore): boolean => g.options.tileSet === 'standard';

/**
 * The Remastered art, where the screen draws in it: Enhanced, the Look Remastered, and the art made (u4/ui/looks.ts).
 * Null otherwise - and every drawing point then gives Ultima IV's own tiles, whatever art the screen holds meanwhile.
 */
export function remastered(g: U4Game): U4Remastered | null {
  return enhanced(g) && g.options.tiles === 'modern-pc' ? g.remastered : null;
}

/**
 * Whether the mirror is offered (mirror.ts, plan 8g): where Remastered is drawn, the only look that draws the Avatar as
 * the player makes them - as Ultima V offers it only in its art (appearance.ts customisable), and only once made.
 */
export const mirrorOffered = (g: U4Game): boolean => remastered(g) !== null;

/**
 * Where the log's cursor stands on the screen: the same as right after the prompt was printed, the prompt stands still
 * (play.ts, dungeonPlay.ts: not printed again after a command that said nothing and spent no turn).
 */
export function logCursor(g: GameCore): string {
  const w = g.text.windows[2];
  // Its rows written so far too: a line printed and scrolled away leaves the cursor where it was on the screen.
  return `${w.left + w.x},${w.top + w.y},${w.started}`;
}

/** The rows the Standard look's small map lays over the log from its first (game/dungeonMap.ts SLOT_ROWS). */
const MAP_ROWS = 9;

/**
 * Below ground in Enhanced, the small map over the log's first rows (game/dungeonMap.ts): the log's cursor put under
 * it, at the start of its first row in sight, where it stands above - after a save restored below, or a log come down
 * short from Britannia - so the next line is read. The lines above stay under the map, as the map's design has them.
 */
export function logInSight(g: GameCore): void {
  if (!g.mapOverLog) return;
  const t = g.text;
  const w = t.windows[MESSAGES];
  if (w.y >= MAP_ROWS) return;
  const was = t.current;
  t.select(MESSAGES);
  t.moveTo(0, MAP_ROWS);
  t.select(was);
}

/** The text windows: the party panel's and the log's. */
const STATS = 1;
const MESSAGES = 2;
/** The log's first row in Enhanced: under the eight members, food and gold (row 9) and the band (row 10). */
export const ENHANCED_LOG_ROW = 11;
/**
 * The log's last column, in either interface: a column short of the screen's edge, where the frame's right border
 * stands beside the party panel (START.EGA's light blue, the Enhanced column's blue) - so the log's lines stay inside
 * it (the owner's ruling, 2026-11-22). 1985 wrapped at the edge (U4_UTIL.C u4_puts: column 40), past the border's
 * column, START drawing none beside the log. Fifteen columns, as Ultima V's panel's lines (WIDTH).
 */
export const LOG_RIGHT = 0x26;

/** The panel's first column, its line's width (Ultima V's: fifteen cells, the frame's edge the sixteenth). */
const LEFT = 0x18;
const WIDTH = 15;
/** The party's box's foot and the band's top, in pixels (Ultima V's 1988 panel's: the box nine rows tall). */
const BAND = 80;

/**
 * The Enhanced screen laid out (Ultima V's playScreen.ts drawFrame, frame.ts drawColumn): the border round the map and
 * the right-hand column in the EGA's blue, the boxes in white lines - the party's box nine rows tall (the eight members,
 * food and gold), the band under it, the log's left edge below - and the text windows.
 */
export function drawEnhancedFrame(g: U4Game): void {
  const d = g.draw;
  const t = g.text;
  d.chrome?.(true);
  g.p.fx.page(0);
  d.pen = Colour.black;
  d.fill(0, 0, 319, 199);
  // The text's record emptied with the screen: the title's lines would otherwise come back on a repaint.
  t.clearArea(0, 0, 0x27, 0x18);
  d.pen = Colour.blue;
  d.fill(0, 0, 319, 6);
  d.fill(0, 185, 191, 191);
  d.fill(0, 0, 6, 191);
  d.fill(185, 0, 191, 191);
  t.setWindow(0, 0, 0, 0x27, 0x18);
  t.select(0);
  t.win.fg = Colour.blue;
  for (const [c, x, y] of [
    [0x7b, 0, 0],
    [0x7c, 39, 0],
    [0x7d, 0, 23],
  ]) {
    t.moveTo(x, y);
    g.printChar(c);
  }
  d.pen = Colour.brightWhite;
  d.line(7, 7, 184, 7);
  d.line(184, 7, 184, 184);
  d.line(184, 184, 7, 184);
  d.line(7, 184, 7, 7);
  // The right-hand column (frame.ts drawColumn at the 1988 height): the box, the band, the log's edge.
  d.pen = Colour.black;
  d.fill(192, 8, 319, BAND + 7);
  d.pen = Colour.blue;
  d.fill(313, 0, 319, BAND + 7);
  d.fill(192, BAND, 312, BAND + 7);
  d.pen = Colour.brightWhite;
  d.line(191, 191, 191, BAND + 7);
  d.line(191, BAND + 7, 319, BAND + 7);
  d.line(191, 7, 312, 7);
  d.line(312, 7, 312, BAND);
  d.line(312, BAND, 191, BAND);
  d.line(191, BAND, 191, 7);
  t.win.fg = Colour.brightWhite;
  t.setWindow(STATS, LEFT, 1, 0x27, 9);
  t.setWindow(MESSAGES, LEFT, ENHANCED_LOG_ROW, LOG_RIGHT, 0x17);
  t.select(MESSAGES);
}

/** A border's cap in its blue (frame.ts capArrow): 2 the left, 1 the right, its white joins drawn with it. */
function cap(g: U4Game, side: number): void {
  const w = g.text.win;
  const [fg, bg] = [w.fg, w.bg];
  [w.fg, w.bg] = [Colour.blue, 0];
  g.text.printCap(side);
  [w.fg, w.bg] = [fg, bg];
}

/**
 * The command prompt where the log's cursor stands: in Enhanced Ultima V's (frame.ts commandPrompt, leftArrow) - the
 * border's cap in its blue, joined to the frame beside the log - and in Retro 1985's white arrow (Ultima IV's own 0x10).
 */
export function printPrompt(g: U4Game): void {
  if (enhanced(g)) return cap(g, 2);
  const t = g.text;
  t.font = U4_OWN;
  g.printChar(0x10);
  t.font = 0;
}

/** A state's colour (Ultima V's frame.ts stateColour, as the ultima3 port's): poisoned green, asleep lavender, dead grey. */
export const STATE_COLOUR: Record<string, number> = { P: Colour.brightGreen, S: Colour.lavender, D: Colour.lightGray };

/** Hit points' colour: bright red under a tenth, bright yellow under a quarter, else `plain`. */
const lowColour = (m: Member, plain: number): number =>
  m.hp * 10 < m.maxHp ? Colour.brightRed : m.hp * 4 < m.maxHp ? Colour.brightYellow : plain;

/** The colour of member `i`'s bar on the panel when it is their turn (memberLine): their state's, else their hit points'. */
export const turnColour = (g: U4Game, i: number): number => {
  const m = g.s.members[i];
  return STATE_COLOUR[m.status] ?? lowColour(m, Colour.brightWhite);
};

/**
 * What each of the panel's lines was last drawn as (enhancedPanel): rows 1-8 the members', 9 the food and the gold, 10
 * the band - so that the panel drawn again for a step (`again`) leaves alone the lines still as they were.
 */
const drawnLines = new WeakMap<U4Game, (string | undefined)[]>();

/**
 * Member `i`'s line (Ultima V's frame.ts standardLine): the name in its state's colour and the hit points now over the
 * most at the line's end - now yellow when low and red when nearly gone, the most grey; dead, all grey - or a weighed
 * ware's mark in their place (shops.ts, magic.ts); the member whose turn it is in a fight one bar in that colour. On
 * the frame (Draw.mark): the one fighting alone's arrow (Solo) to the left, and their state's letter to the right where
 * Status letters asks.
 */
function memberLine(g: U4Game, i: number, lines: (string | undefined)[], weigh?: (member: number) => Mark | null): void {
  const s = g.s;
  const t = g.text;
  const row = 1 + i;
  if (i >= s.size) {
    const drawn = `empty ${t.win.bg}`;
    if (lines[row] === drawn) return;
    lines[row] = drawn;
    t.moveTo(LEFT, row);
    g.print(' '.repeat(WIDTH));
    g.draw.mark?.(row, 'left', 0, 0, '');
    g.draw.mark?.(row, 'right', 0, 0, '');
    return;
  }
  const m = s.members[i];
  const fg = t.win.fg;
  const dead = m.status === 'D';
  const state = STATE_COLOUR[m.status];
  let name = m.name.slice(0, 8);
  const mark = weigh?.(i) ?? null;
  const [now, full, nowColour] = mark
    ? [mark.text, '', mark.colour]
    : [String(m.hp), `/${m.maxHp}`, dead ? Colour.lightGray : lowColour(m, fg)];
  // Never past the line's fifteen cells: a mark too long for the name and the space cuts the name.
  name = name.slice(0, Math.max(0, WIDTH - 1 - now.length));
  // A space at least between the name and the numbers: the most dropped where both would not fit ("Geoffrey 600").
  const most = name.length + 1 + now.length + full.length <= WIDTH ? full : '';
  const gap = Math.max(1, WIDTH - name.length - now.length - most.length);
  const b = g.battle;
  // The member a pick rests on (memberPick.ts), else the fight's turn's: one bar.
  const turn = g.picked >= 0 ? g.picked === i : b !== null && b.turn === i;
  const bar = turn ? (state ?? lowColour(m, fg)) : undefined;
  const solo = b?.solo === i;
  const letter = g.options.statusLetters && m.status !== 'G' ? m.status.charCodeAt(0) : 0;
  const drawn = JSON.stringify([name, gap, now, most, fg, t.win.bg, state, nowColour, mark?.colour, dead, bar, solo, letter]);
  if (lines[row] === drawn) return;
  lines[row] = drawn;
  t.moveTo(LEFT, row);
  if (turn) g.print(Ctl.inverse);
  t.win.fg = bar ?? state ?? fg;
  g.print(name + ' '.repeat(gap));
  t.win.fg = bar ?? nowColour;
  g.print(now);
  t.win.fg = bar ?? (dead ? Colour.lightGray : mark ? mark.colour : Colour.lightGray);
  g.print(most);
  t.win.fg = fg;
  if (turn) g.print(Ctl.inverse);
  const line = `${name}${' '.repeat(gap)}${now}${most}`.padEnd(WIDTH);
  g.draw.mark?.(row, 'left', solo ? 0x1a : 0, Colour.brightWhite, line);
  g.draw.mark?.(row, 'right', letter, Colour.brightWhite, line);
}

/** The spell at work as the band names it: the spell's own name (AVATAR.EXE's), the horn the port's word. */
function auraName(g: U4Game, kind: AuraKind): string {
  return kind === 'H' ? 'Horn' : g.data.exe.spellNames[kind.charCodeAt(0) - 0x41];
}

/** The band under the party painted empty (Ultima V's frame.ts clearSpellBar), the last label's letters forgotten. */
function paintBand(g: U4Game): void {
  const d = g.draw;
  g.text.clearArea(LEFT, 10, 0x27, 10);
  d.pen = Colour.blue;
  d.fill(192, BAND + 1, 319, BAND + 6);
  d.pen = Colour.brightWhite;
  d.line(191, BAND, 312, BAND);
  d.line(191, BAND + 7, 319, BAND + 7);
}

/**
 * The band with one mark on it between caps (Ultima V's frame.ts borderChar, at its column 0x1E): the arrows of a list
 * that goes on above or below - or, `code` 0, the band empty (clearBorderChar).
 */
export function bandMark(g: U4Game, code: number): void {
  const t = g.text;
  const was = t.current;
  t.select(0);
  paintBand(g);
  const lines = drawnLines.get(g);
  if (lines) lines[10] = undefined; // the band no longer the spell's (enhancedPanel draws it again)
  if (code) {
    const fg = t.win.fg;
    t.win.fg = Colour.brightWhite;
    t.moveTo(0x1e, 10);
    cap(g, 2);
    g.printChar(code);
    cap(g, 1);
    t.win.fg = fg;
  }
  t.select(was);
}

/** The band under the party (Ultima V's frame.ts drawBand): the spell at work (aura.ts) by name, and its turns. */
function drawBand(g: U4Game, lines: (string | undefined)[]): void {
  const t = g.text;
  const a = g.aura;
  const drawn = a.kind && a.turns > 0 ? `${a.kind} ${a.turns}` : 'none';
  if (lines[10] === drawn) return;
  lines[10] = drawn;
  paintBand(g);
  if (!a.kind || a.turns <= 0) return;
  const label = `${auraName(g, a.kind)} ${a.turns}`;
  t.win.fg = Colour.brightWhite;
  // Capped where it fits, as Ultima V's.
  if (label.length <= 14) {
    t.moveTo(LEFT + ((16 - label.length - 2) >> 1), 10);
    cap(g, 2);
    g.print(label);
    cap(g, 1);
  } else {
    t.moveTo(LEFT + ((16 - label.length) >> 1), 10);
    g.print(label);
  }
}

/**
 * The Enhanced party panel (dspl_Stats, as Ultima V's Enhanced draws its own): the eight members' lines (rows 1-8),
 * food and gold - or the hull aboard ship - straight under them (row 9), and the band (row 10). `weigh`, a ware's mark
 * for each member in place of their hit points. `again`, drawn again for a step (play.ts tick, the owner's, 2026-12-03):
 * only the lines changed since the panel was last drawn - each step drew all eight letter by letter, the empty rows of a
 * small party too, work enough on a slow machine to hold the step's glide still. Else whole, whatever lies on it.
 */
export function enhancedPanel(g: U4Game, weigh?: (member: number) => Mark | null, again = false): void {
  const t = g.text;
  const s = g.s;
  const was = t.current;
  t.select(0);
  let lines = drawnLines.get(g);
  if (!lines) drawnLines.set(g, (lines = []));
  if (!again) lines.length = 0;
  for (let i = 0; i < 8; i++) memberLine(g, i, lines, weigh);
  // Plain numbers, as Ultima V's panel (frame.ts drawVitals, drawGold): the food at the line's start, the gold - or
  // the hull aboard ship - at its end (1985's padded them to four digits: Retro's panel, play.ts).
  const right = s.transport < HORSE_W ? `SHP:${s.hull}` : `G:${s.gold}`;
  const vitals = `F:${Math.floor(s.food / 100)}`.padEnd(WIDTH - right.length) + right;
  // Between them 1985's ankh, a row for each virtue raised to partial Avatarhood (aura.ts maskAnkh; playtest F33), once
  // one is - the spell at work is the band's here.
  const drawn = `${vitals} ${t.win.fg} ${t.win.bg} ${s.karma.map((k) => (k === 0 ? 1 : 0)).join('')}`;
  if (lines[9] !== drawn) {
    lines[9] = drawn;
    t.moveTo(LEFT, 9);
    g.print(vitals);
    if (s.karma.includes(0)) {
      t.moveTo(LEFT + 7, 9);
      const font = t.font;
      t.font = U4_OWN;
      g.printChar(ANKH_SIGN);
      t.font = font;
      maskAnkh(g, (LEFT + 7) * 8, 9 * 8);
    }
  }
  drawBand(g, lines);
  t.select(was);
}

/** The wind's way as an arrow, by Ultima IV's wind (W, N, E, S): the way it blows toward (a north wind southward). */
const WIND_ARROWS = [0x1a, 0x19, 0x1b, 0x18];
/**
 * A moon's phase (0 new, 4 full) as its glyph in RUNES.CH (Ultima V's, frame.ts drawMoons): new 0x30, full 0x34, the
 * phase itself from 0x30. CHARSET's own run from 0x14 a phase behind - 0x1B new, 0x17 full: 1985's C_3A80 draws
 * ((phase - 1) & 7) + 0x14 - so the two sets are the same eight shapes, turned by one.
 */
export const PHASE_GLYPH = (phase: number): number => 0x30 + (phase & 7);

/**
 * The map's borders (Ultima V's frame.ts drawMoons, drawBottomLine; 1985's C_3A80 and C_353D): on the top, both moons'
 * phases spaced apart - no sky, Ultima IV has no hour - and on the bottom the wind's way, always (as 1985). Below
 * ground (`sky` null) the level on the top and the way faced on the bottom. While auto combat plays (`auto`:
 * autocombat.ts autoShown), "Auto" on the top in their place, as Ultima V's frame.ts autoTitle.
 */
export function enhancedBorders(g: U4Game, sky: { trammel: number; felucca: number; wind: number } | null, auto = false): void {
  const d = g.draw;
  const t = g.text;
  const was = t.current;
  t.select(0);
  const fg = t.win.fg;
  t.clearArea(5, 0, 18, 0);
  d.pen = Colour.blue;
  d.fill(40, 0, 151, 6);
  d.pen = Colour.brightWhite;
  d.line(40, 7, 151, 7);
  // The moons spaced as Ultima V's sun and moons are (frame.ts drawMoons): cap, space, Trammel, space, Felucca, space,
  // cap - cells 9-15, from the left cap of "Auto" (9-14).
  t.moveTo(auto || sky ? 9 : 10, 0);
  cap(g, 2);
  if (auto) {
    t.win.fg = Colour.brightWhite;
    g.print('Auto');
    t.win.fg = fg;
  } else if (sky) {
    t.font = 1;
    t.win.fg = Colour.lightGray;
    g.printChar(0x20);
    g.printChar(PHASE_GLYPH(sky.trammel));
    g.printChar(0x20);
    g.printChar(PHASE_GLYPH(sky.felucca));
    g.printChar(0x20);
    t.font = 0;
    t.win.fg = fg;
  } else g.print(`L${g.s.z + 1}`);
  cap(g, 1);
  t.clearArea(1, 0x17, 22, 0x17);
  d.pen = Colour.blue;
  d.fill(8, 185, 183, 191);
  d.pen = Colour.brightWhite;
  d.line(7, 184, 184, 184);
  const line = sky
    ? [...'Wind:'].map((c) => c.charCodeAt(0)).concat(WIND_ARROWS[sky.wind & 3])
    : [...g.data.exe.dungeon.dirNames[g.s.facing & 3].trim()].map((c) => c.charCodeAt(0));
  t.win.fg = Colour.brightWhite;
  t.moveTo(12 - Math.ceil((line.length + 2) / 2), 0x17);
  cap(g, 2);
  for (const c of line) g.printChar(c);
  cap(g, 1);
  t.win.fg = fg;
  t.select(was);
}

/** The party box's top border painted plain: the last title's letters forgotten (Ultima V's frame.ts clearBorderTitle). */
function paintBoxTop(g: U4Game): void {
  const d = g.draw;
  g.text.clearArea(LEFT, 0, LEFT + WIDTH - 1, 0);
  d.pen = Colour.blue;
  d.fill(192, 0, 311, 6);
  d.pen = Colour.brightWhite;
  d.line(191, 7, 312, 7);
}

/** The most a title on the party box's top border may be (frame.ts BORDER_TITLE): its fifteen cells, less the caps. */
const BOX_TITLE = 13;

/**
 * A title on the party box's top border, between caps (Ultima V's frame.ts borderTitle): a Ztats page's, or what the
 * panel's numbers are (XP). Centred as Ultima V's, its left cap at column 30 less half its length.
 */
export function boxTitle(g: U4Game, title: string): void {
  const t = g.text;
  const was = t.current;
  t.select(0);
  paintBoxTop(g);
  const text = title.slice(0, BOX_TITLE);
  const fg = t.win.fg;
  t.win.fg = Colour.brightWhite;
  t.moveTo(30 - (text.length >> 1), 0);
  cap(g, 2);
  g.print(text);
  cap(g, 1);
  t.win.fg = fg;
  t.select(was);
}

/** The party box's top border without a title (Ultima V's frame.ts clearBorderTitle: Ultima IV has no regalia to name). */
export function clearBoxTitle(g: U4Game): void {
  const t = g.text;
  const was = t.current;
  t.select(0);
  paintBoxTop(g);
  t.select(was);
}
