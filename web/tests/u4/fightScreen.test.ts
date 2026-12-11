import { beforeAll, describe, expect, it } from 'vitest';
import { useLexicon } from '../../src/game/lexicon.ts';
import { fight, type CombatView } from '../../src/u4/game/combat.ts';
import { K } from '../../src/game/io.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { drawEnhancedFrame, enhancedBorders } from '../../src/u4/game/enhanced.ts';
import { autoShown } from '../../src/u4/game/autocombat.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { fadeView, setCrosshair } from '../../src/u4/game/fightShow.ts';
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

  describe('a missile over who it crosses (the owner’s, 2026-12-10)', () => {
    /** The fight on the play screen, what draw.icon lays on it noted: "tile@px,py tint". */
    function icons(tileSet: 'standard' | 'original') {
      const f = field([[4, 5]]);
      const on = onScreen(f, tileSet);
      const laid: string[] = [];
      f.p.draw.icon = (tile, x, y, size, _trim, tint) => {
        laid.push(`${tile.toString(16)}@${x},${y}/${size}${tint === undefined ? '' : ` ${tint.toString(16)}`}`);
        return true;
      };
      refresh(on.play);
      return { ...on, f, laid };
    }

    it('in Enhanced keeps the member or foe under it, the missile laid over them', () => {
      const { squares, view, laid, f } = icons('standard');
      const [mx, my] = [f.b.party[0]!.x, f.b.party[0]!.y];
      const member = squares.get(`${mx},${my}`);
      view.show!.tile(mx, my, 0x4e); // a sphere
      expect(squares.get(`${mx},${my}`)).toBe(member);
      expect(laid).toEqual([`4e@${8 + mx * 16},${8 + my * 16}/16`]);
      view.show!.tile(4, 5, 0x44); // a poison field, over the orc
      expect(squares.get('4,5')).toBe(0xc0);
      expect(laid[1]).toMatch(/^4e@72,88\/16 [0-9a-f]+$/); // the sphere, in the field's colour
    });

    it('gives every foe’s missile a mark of its own, the fields each their colour', () => {
      const { view, laid } = icons('standard');
      for (const t of [0x44, 0x45, 0x46, 0x47, 0x4c, 0x4f, 0x37, 0x4d]) view.show!.tile(4, 5, t);
      expect(laid).toHaveLength(8);
      expect(new Set(laid.slice(0, 6)).size).toBe(6);
      expect(laid[6]).toBe('37@72,88/16'); // rocks as they are
    });

    it('in Retro lays it in their place, as 1985', () => {
      const { squares, view, laid } = icons('original');
      view.show!.tile(4, 5, 0x4e);
      expect(squares.get('4,5')).toBe(0x4e);
      expect(laid).toEqual([]);
    });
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

  it('takes the row back as the member’s turn ends, as 1985 (Gra_11 again after the command): none in the foes’ half', async () => {
    for (const fled of [false, true]) {
      const f = field([[8, 8]]);
      const { view } = onScreen(f, 'original');
      const bg = new Map<string, number>();
      const out = (f.p.text as unknown as { out: { glyph: (...a: number[]) => void } }).out;
      const glyph = out.glyph.bind(out);
      out.glyph = (font, code, c, r, fg, back, ...rest) => {
        bg.set(`${r},${c}`, back);
        glyph(font, code, c, r, fg, back, ...rest);
      };
      const barred = (): boolean => (bg.get('1,24') ?? 0) !== 0;
      const seen: boolean[] = [];
      if (fled) f.b.party[0] = { x: 0, y: 5, prevX: 0, prevY: 5 };
      f.p.keys.push(fled ? K.Left : K.Space);
      await fight(f.g, view, async () => {
        seen.push(barred());
        f.b.foes.fill(null);
      }).catch(() => undefined);
      if (!fled) expect(seen).toEqual([false]);
      expect(barred(), String(fled)).toBe(false);
    }
  });
});

describe('"Auto" on the frame while auto combat plays (Ultima V\'s autoTitle)', () => {
  it('says Auto on the map’s top border in place of the moons', () => {
    const f = field([[3, 5]]);
    f.g.options.tileSet = 'standard';
    drawEnhancedFrame(f.g);
    enhancedBorders(f.g, { trammel: 4, felucca: 4, wind: 1 }, true);
    expect(f.p.rows[0].slice(10, 14).join('')).toBe('Auto');
    enhancedBorders(f.g, { trammel: 4, felucca: 4, wind: 1 });
    expect(f.p.rows[0].slice(10, 14).join('')).not.toBe('Auto');
  });

  it('is shown while auto combat plays the turn in hand, or the foes’ half for the party', () => {
    const f = field([[8, 8]], 2);
    const at = (turn: number): boolean => ((f.b.turn = turn), autoShown(f.g));
    f.g.options.autoCombat = 'all';
    expect([at(0), at(1), at(-1)]).toEqual([true, true, true]);
    f.g.options.autoCombat = 'allies';
    expect([at(0), at(1), at(-1)]).toEqual([false, true, true]);
    f.g.options.autoCombat = 'off';
    expect([at(0), at(1), at(-1)]).toEqual([false, false, false]);
    f.g.options.autoCombat = 'all';
    f.g.battle = null;
    expect(autoShown(f.g)).toBe(false);
  });

  it('is drawn by the Enhanced panel in a fight played by auto combat, never in Retro', () => {
    for (const tileSet of ['standard', 'original'] as const) {
      const f = field([[8, 8]]);
      f.g.options.autoCombat = 'all';
      const { play } = onScreen(f, tileSet);
      if (tileSet === 'standard') drawEnhancedFrame(f.g);
      f.b.turn = 0;
      panel(play);
      expect(f.p.rows[0].slice(10, 14).join('') === 'Auto', tileSet).toBe(tileSet === 'standard');
    }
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

  it('leaves the snap target unmarked while the player aims by hand: the crosshair alone (the owner’s, 2026-12-10)', () => {
    const { f, play, marks } = marked('standard');
    f.b.turn = 0;
    setCrosshair(f.g, [4, 5]);
    refresh(play);
    expect(marks).toContain('marker 2,5 15');
    expect(marks.filter((m) => m.startsWith('aim'))).toEqual(['aim 4,5']);
    setCrosshair(f.g, null);
    marks.length = 0;
    refresh(play);
    expect(marks).toContain('aim 3,5 small'); // the aim done: the snap target again
  });

  it('fades the view alone to black, a dithered step at a time, the pen put back (the altar rooms’ crossing)', async () => {
    const { f } = marked('standard');
    const d = f.g.draw;
    d.pen = 7;
    const dots: string[] = [];
    let fills: number[][] = [];
    d.plot = (x, y) => void dots.push(`${x},${y},${d.pen}`);
    d.fill = (...r) => void (fills = [...fills, [...r, d.pen]]);
    let waits = 0;
    f.g.p.sleep = async () => void waits++;
    await fadeView(f.g);
    expect(fills).toEqual([[8, 8, 183, 183, 0]]); // the view's 11 squares of 16, from (8, 8): nothing beyond it
    expect(dots.every((p) => p.endsWith(',0'))).toBe(true);
    const at = dots.map((p) => p.split(',').map(Number));
    expect(at.every(([x, y]) => x >= 8 && x <= 183 && y >= 8 && y <= 183)).toBe(true);
    expect(new Set(dots).size).toBe(dots.length); // each dot once
    expect(dots.length).toBe((176 * 176 * 3) / 4); // three steps of a quarter each, the last the fill
    expect(waits).toBeGreaterThanOrEqual(4);
    expect(d.pen).toBe(7);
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
