import { beforeAll, describe, expect, it } from 'vitest';
import { useLexicon } from '../../src/game/lexicon.ts';
import type { CombatView } from '../../src/u4/game/combat.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { field, type Fight } from './fightHelpers.ts';
import { u4Files } from './helpers.ts';

/**
 * The play screen in a fight (play.ts): its show (fightShow.ts) - the view as last drawn with a tile laid on, the view
 * afresh, a member's row inverted - and Retro's row for the member whose turn it is (COM_main's Gra_11).
 */

const data = loadU4Data(u4Files());
beforeAll(() => useLexicon(u4Lexicon(data)));

/** A fight on the play screen: what each square of the view was last drawn as, by "x,y". */
function onScreen(f: Fight, tileSet: 'standard' | 'original'): { play: U4Play; squares: Map<string, number>; view: CombatView } {
  f.g.options.tileSet = tileSet;
  f.g.options.tiles = 'pc-ega';
  const squares = new Map<string, number>();
  f.p.draw.tile = (tile, x, y) => void squares.set(`${x},${y}`, tile);
  const play = new U4Play(f.g);
  const view = (play as unknown as { combatView: CombatView }).combatView;
  return { play, squares, view };
}
const refresh = (play: U4Play): void => (play as unknown as { refresh(): void }).refresh();
const panel = (play: U4Play): void => (play as unknown as { panel(): void }).panel();

describe("the play screen's show in a fight", () => {
  for (const tileSet of ['original', 'standard'] as const)
    it(`lays a tile on the view as it was last drawn, and draws the fight afresh after (${tileSet})`, () => {
      const f = field([[4, 5]]);
      const { play, squares, view } = onScreen(f, tileSet);
      refresh(play);
      const orc = squares.get('4,5');
      expect(orc).toBe(0xc0);
      f.b.foes[0] = null; // killed since the view was drawn
      view.show!.tile(3, 5, 0x4f);
      expect(squares.get('3,5')).toBe(0x4f);
      expect(squares.get('4,5')).toBe(orc); // as last drawn: still in sight
      view.show!.view();
      expect(squares.get('3,5')).toBe(0x04);
      view.show!.clear();
      expect(squares.get('4,5')).toBe(0x04); // gone
    });

  it('inverts a member’s row on the panel: its fifteen columns inside the frame, in either interface', () => {
    for (const [tileSet, right] of [
      ['original', 311],
      ['standard', 311],
    ] as const) {
      const f = field([[4, 5]], 2);
      const { view } = onScreen(f, tileSet);
      const inverted: number[][] = [];
      f.p.draw.invert = (...at) => void inverted.push(at);
      view.show!.row(1);
      expect(inverted, tileSet).toEqual([[192, 16, right, 23]]);
    }
  });
});

describe("Retro's panel in a fight", () => {
  it('shows the row of the member whose turn it is inverted, as 1985 (Gra_11), and no other', () => {
    const f = field([[4, 5]], 3);
    const { play } = onScreen(f, 'original');
    const bg = new Map<string, number>();
    const out = (f.p.text as unknown as { out: { glyph: (...a: number[]) => void } }).out;
    const glyph = out.glyph.bind(out);
    out.glyph = (font, code, c, r, fg, back, ...rest) => {
      bg.set(`${r},${c}`, back);
      glyph(font, code, c, r, fg, back, ...rest);
    };
    f.b.turn = 1;
    panel(play);
    const barred = (r: number): boolean => [24, 30, 36, 38].every((c) => (bg.get(`${r},${c}`) ?? 0) !== 0);
    expect([1, 2, 3].map(barred)).toEqual([false, true, false]);
    f.b.turn = -1;
    panel(play);
    expect([1, 2, 3].map(barred)).toEqual([false, false, false]);
  });
});

describe("the fight's marks, drawn at the end of every view (Ultima V's drawCombatMarks)", () => {
  /** A fight on the screen, its marks written down as each refresh draws them. */
  function marked(tileSet: 'standard' | 'original'): { f: Fight; play: U4Play; marks: string[] } {
    const f = field([[3, 5]], 2);
    f.g.options.snapTargets = true;
    f.g.options.autoAim = true;
    const { play } = onScreen(f, tileSet);
    const marks: string[] = [];
    f.p.draw.marker = (x, y, colour) => void marks.push(`marker ${x},${y} ${colour}`);
    f.p.draw.aim = (x, y, _mark, small) => void marks.push(`aim ${x},${y}${small ? ' small' : ''}`);
    f.p.draw.mask = (boxes) => void marks.push(`mask ${boxes ? boxes.length : 'none'}`);
    return { f, play, marks };
  }

  it('marks the member whose turn it is in their panel colour, and the snap target, on every refresh', () => {
    const { f, play, marks } = marked('standard');
    f.b.turn = 0;
    refresh(play);
    refresh(play); // the idle's: drawn again, not wiped
    const once = ['mask none', 'marker 2,5 15', 'aim 3,5 small', 'mask none'];
    expect(marks).toEqual([...once, ...once]);
    marks.length = 0;
    f.b.turn = 1;
    f.g.s.members[1].hp = 5; // under a tenth: red, as their line
    refresh(play);
    expect(marks).toContain('marker 2,6 12');
    marks.length = 0;
    f.g.s.members[1].status = 'S';
    refresh(play);
    expect(marks).toContain('marker 2,6 29'); // lavender, asleep
  });

  it('marks nothing in the foes’ half', () => {
    const { f, play, marks } = marked('standard');
    f.b.turn = -1;
    refresh(play);
    expect(marks.filter((m) => !m.startsWith('mask'))).toEqual([]);
  });

  it('keeps the marks out of a menu over the view', () => {
    const { f, play, marks } = marked('standard');
    f.b.turn = 0;
    f.g.covers.set('menu', [40, 40, 120, 120]);
    refresh(play);
    expect(marks.at(0)).toBe('mask 1');
    expect(marks.at(-1)).toBe('mask none');
  });

  it('draws no turn marker in Retro, whose panel shows the turn; the snap target as ever', () => {
    const { f, play, marks } = marked('original');
    f.b.turn = 0;
    refresh(play);
    expect(marks.filter((m) => !m.startsWith('mask'))).toEqual(['aim 3,5 small']);
  });

  it('marks nothing out of a fight', () => {
    const { f, play, marks } = marked('standard');
    f.g.battle = null;
    refresh(play);
    expect(marks).toEqual([]);
  });
});
