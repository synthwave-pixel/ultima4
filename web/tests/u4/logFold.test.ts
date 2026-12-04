import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { K, Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { useSaves } from '../../src/game/saveCodec.ts';
import type { TextTarget } from '../../src/ui/text.ts';
import { fight, type CombatView } from '../../src/u4/game/combat.ts';
import type { U4Game } from '../../src/u4/game/game.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { ultima4Saves } from '../../src/u4/game/saves.ts';
import { U4_OWN } from '../../src/u4/ui/fonts.ts';
import type { FakePlatform } from '../helpers.ts';
import { inDungeon } from './dungeonHelpers.ts';
import { field } from './fightHelpers.ts';
import { party } from './magicHelpers.ts';
import { PAD, pageHarness } from './pageHarness.ts';

/**
 * Ultima IV's log folds a walk as Ultima V's does (ui/text.ts, ultima5#50): its play says where a turn begins (the
 * prompt: Text.endTurn) and that it is a move (Text.moving) - a step, a Pass, a ship's turn - so a move made again is
 * counted on the line already there, a diagonal walk a line for each way; a fold taken back draws its prompt again in
 * Ultima IV's own lettering (u4/ui/fonts.ts U4_OWN). Driven by the pad's buttons held, through the page's hooks.
 */

beforeEach(() => {
  const m = new Map<string, string>();
  useStore({
    get length() {
      return m.size;
    },
    key: (i) => [...m.keys()][i] ?? null,
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => void m.set(k, String(v)),
    removeItem: (k) => void m.delete(k),
    clear: () => m.clear(),
  });
  useSaves(ultima4Saves);
});
afterEach(() => {
  useStore();
  vi.unstubAllGlobals();
});

/** The prompt as Enhanced draws it: the border's cap (enhanced.ts printPrompt), 1985's arrow (0x10) in Retro. */
const PROMPT = '\x02';
const GRASS = 0x04;
const MOUNTAINS = 0x08;
/**
 * The message window's rows (0x0c-0x17, columns 0x18-0x27) as the screen shows them, those with anything on - but the
 * save's note as play begins, which the log, growing up from its foot (play.ts run), keeps in sight above the walk.
 */
const log = (p: FakePlatform): string[] =>
  p.rows
    .slice(0x0c, 0x18)
    .map((r) => r.slice(0x18, 0x28).join('').trimEnd())
    .filter((r) => r !== '' && r !== '(saved)');
/** The screen row (0x0c-0x17) of the log showing `text`, the last such. */
const rowOf = (p: FakePlatform, text: string): number => {
  for (let r = 0x17; r >= 0x0c; r--) if (p.rows[r].slice(0x18, 0x28).join('').trimEnd() === text) return r;
  return -1;
};

/** The font each screen cell was last drawn in, kept by the text's target as it draws. */
function fonts(g: U4Game): number[][] {
  const drawn = Array.from({ length: 25 }, () => Array<number>(40).fill(-1));
  const out = (g.text as unknown as { out: TextTarget }).out;
  const glyph = out.glyph.bind(out);
  out.glyph = (font, code, c, r, ...rest) => {
    drawn[r][c] = font;
    glyph(font, code, c, r, ...rest);
  };
  // A scroll carries the cells' fonts up with them (the log grows up from its foot: play.ts run).
  const scroll = out.scrollCells.bind(out);
  out.scrollCells = (c1, r1, c2, r2, ...rest) => {
    for (let r = r1; r < r2; r++) for (let c = c1; c <= c2; c++) drawn[r][c] = drawn[r + 1][c];
    for (let c = c1; c <= c2; c++) drawn[r2][c] = -1;
    scroll(c1, r1, c2, r2, ...rest);
  };
  return drawn;
}

/** A party on Britannia's grass, at the first square where `fits` (the world's tiles about it) holds. */
function onGrass(fits: (at: (dx: number, dy: number) => number) => boolean): ReturnType<typeof party> {
  const it = party();
  const w = it.g.data.world;
  for (let y = 8; y < 248; y++)
    for (let x = 8; x < 248; x++)
      if (fits((dx, dy) => w[(y + dy) * 256 + x + dx])) {
        [it.g.s.x, it.g.s.y] = [x, y];
        return it;
      }
  throw new Error('no such square');
}

/** The keys the page sends for the pad's `buttons` held, the first `n`, given to the game's prompt to play. */
async function held(g: U4Game, p: FakePlatform, buttons: number[], n: number): Promise<void> {
  g.inPlay = g.awaitingCommand = true;
  const run = await pageHarness(g);
  p.keys.push(
    ...run
      .hold(buttons, 0, 2000)
      .map((k) => k.code)
      .slice(0, n),
  );
  g.awaitingCommand = false;
}

const play = async (g: U4Game): Promise<void> => expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);

describe("Ultima IV's log folds a walk", () => {
  it('folds a straight walk: the way with its count, on one line', async () => {
    const { g, p } = onGrass((at) => [0, -1, -2, -3, -4].every((dy) => at(0, dy) === GRASS));
    await held(g, p, [PAD.Up], 3);
    await play(g);
    expect(log(p)).toEqual([`${PROMPT}North (x3)`, PROMPT]);
  });

  it('folds a diagonal walk - the d-pad pair held, two ways in turn - into a line for each way', async () => {
    const { g, p } = onGrass((at) => [0, 1, 2, 3].every((dx) => [0, -1, -2, -3].every((dy) => at(dx, dy) === GRASS)));
    await held(g, p, [PAD.Up, PAD.Right], 6);
    await play(g);
    expect(log(p)).toEqual([`${PROMPT}North (x3)`, `${PROMPT}East (x3)`, PROMPT]);
  });

  it("takes a fold back for a step found blocked, the prompt drawn again in Ultima IV's own lettering (Retro)", async () => {
    const { g, p } = onGrass((at) => at(0, 0) === GRASS && at(0, -1) === GRASS && at(0, -2) === GRASS && at(0, -3) === MOUNTAINS);
    g.options.tileSet = 'original';
    const drawn = fonts(g);
    await held(g, p, [PAD.Up], 3);
    await play(g);
    // North, North; then North begins as the last did and finds the way blocked: shown whole, its North printed again.
    const arrow = '\x10';
    expect(log(p)).toEqual([`${arrow}North (x2)`, `${arrow}North`, 'Blocked!', arrow]);
    const again = rowOf(p, `${arrow}North`);
    expect(drawn[again][0x18]).toBe(U4_OWN);
    expect(drawn[rowOf(p, `${arrow}North (x2)`)][0x18]).toBe(U4_OWN);
  });

  it('takes a fold back for a step found blocked, the prompt drawn again as the border’s cap (Enhanced)', async () => {
    const { g, p } = onGrass((at) => at(0, 0) === GRASS && at(0, -1) === GRASS && at(0, -2) === GRASS && at(0, -3) === MOUNTAINS);
    await held(g, p, [PAD.Up], 3);
    await play(g);
    // What is in the way said under it (move.ts blockedWords, the owner's, 2026-12-01).
    expect(log(p)).toEqual([`${PROMPT}North (x2)`, `${PROMPT}North`, 'Blocked!', 'Mountains.', PROMPT]);
    const cells = (g.text as unknown as { cells: { cap: number }[][] }).cells;
    expect(cells[rowOf(p, `${PROMPT}North`)][0x18].cap).toBe(2);
    expect(cells[rowOf(p, `${PROMPT}North (x2)`)][0x18].cap).toBe(2);
  });

  it('folds bumps into the same mountains, Blocked! and what is in the way each with the count (Enhanced)', async () => {
    const { g, p } = onGrass((at) => at(0, 0) === GRASS && at(0, -1) === MOUNTAINS);
    p.keys.push(K.Up, K.Up, K.Up);
    await play(g);
    const rows = log(p);
    expect(rows).toEqual([`${PROMPT}North (x3)`, 'Blocked! (x3)', 'Mountains. (x3)', PROMPT]);
  });

  it('folds a pass made again, B held', async () => {
    const { g, p } = onGrass((at) => at(0, 0) === GRASS);
    await held(g, p, [PAD.B], 3);
    await play(g);
    expect(log(p)).toEqual([`${PROMPT}Pass (x3)`, PROMPT]);
  });
});

describe("Ultima IV's log folds below ground", () => {
  it('folds a turn made again: its words with their count', async () => {
    const { g, p } = inDungeon();
    const left = g.data.exe.dungeon.lines.turnLeft;
    await held(g, p, [PAD.Left], 3);
    await play(g);
    expect(log(p).filter((r) => r.includes(left))).toEqual([`${PROMPT}${left} (x3)`]);
  });

  it("folds B's passes, A's menu having no Pass of its own (the owner's, 2026-12-01): one run of passes", async () => {
    const { g, p } = inDungeon();
    const pass = g.data.exe.dungeon.lines.pass.trim();
    g.s.flying = 200; // a torch's light left: no dark said between the passes
    p.keys.push(Pad.B, Pad.B, Pad.B);
    await play(g);
    expect(log(p).filter((r) => r.includes(pass))).toEqual([`${PROMPT}${pass} (x3)`]);
  });
});

/** Ultima V's fight folds too (its combat.ts: a member's move and Pass are moves, each member's turn a turn). */
describe("Ultima IV's fight log folds, as Ultima V's", () => {
  it("folds a member's Pass made again, the member's line with it", async () => {
    const f = field([[9, 9]]);
    const g = f.g;
    const view: CombatView = {
      ...f.view,
      say: (t) => {
        g.text.select(2);
        g.print(`${t}\n`);
      },
    };
    g.text.setWindow(2, 0x18, 0xc, 0x26, 0x17); // the log as play.ts lays it (LOG_RIGHT)
    g.text.select(2);
    f.p.keys.push(Pad.B, Pad.B, Pad.B);
    await expect(fight(g, view)).rejects.toThrow(/ran out of keys/);
    const rows = log(f.p);
    expect(rows.filter((r) => r.startsWith('Pass'))).toEqual(['Pass (x3)']);
    expect(rows.filter((r) => r.endsWith('(x3)'))).toHaveLength(2); // the member's line counted with it
  });
});

/**
 * Batch 3, item 6: a ship's lines fold with their meaning. The log is fifteen columns: "Sail South!" and "Slow
 * progress!" cut to their first word before a count ("Sail (x3)", "Slow (x3)"). Enhanced says a sail's way alone, as a
 * step does and as Ultima V's ship does, and "Slowed!" for the wind's hold - both whole with a count of ten; Retro
 * keeps 1985's words.
 */
describe("a ship's lines fold whole (Enhanced)", () => {
  /** A ship on the sea facing south, open sea for five squares south, the wind from the south (its 1985 number 3). */
  function atSea(tileSet: 'standard' | 'original'): ReturnType<typeof party> & { play: U4Play } {
    const it = onGrass((at) => [0, 1, 2, 3, 4, 5].every((dy) => at(0, dy) === 0x00));
    it.g.options.tileSet = tileSet;
    it.g.s.transport = 0x13; // SHIP_S
    it.g.s.moves = 1; // three moves of four held by the wind (move.ts windLets), from the next
    it.g.random = (_lo, hi) => (hi === 255 ? 0x11 : 1); // no creature, the wind still
    const play = new U4Play(it.g);
    play.wind = 3;
    return { ...it, play };
  }

  it('Enhanced: one press sails on through the wind, "Slowed!" counted whole on a line of its own', async () => {
    const { g, p, play } = atSea('standard');
    const y = g.s.y;
    p.keys.push(K.Down);
    await expect(play.run()).rejects.toThrow(/ran out of keys/);
    expect(log(p).slice(-3)).toEqual([`${PROMPT}South`, 'Slowed! (x3)', PROMPT]);
    expect(g.s.y).toBe(y + 1);
  });

  it('a press made again while the wind holds the ship is the one the sail goes on for, not a second sail', async () => {
    const { g, p, play } = atSea('standard');
    const y = g.s.y;
    p.keys.push(K.Down, K.Down, K.Down);
    await expect(play.run()).rejects.toThrow(/ran out of keys/);
    expect(log(p).slice(-3)).toEqual([`${PROMPT}South`, 'Slowed! (x3)', PROMPT]);
    expect(g.s.y).toBe(y + 1);
  });

  it('Retro: 1985’s words', async () => {
    const { p, play } = atSea('original');
    p.keys.push(K.Down);
    await expect(play.run()).rejects.toThrow(/ran out of keys/);
    expect(log(p).slice(-3)).toEqual(['\x10Sail South!', 'Slow (x3)', '\x10']);
  });
});

/**
 * A step slowed (move.ts C_29EF) is made again by itself once its turn has passed, its chance taken afresh, till the
 * party is through: one press for the square aimed at, every lost turn still a turn. Its "Slowed!" lines fold as a
 * move's do: "Slowed! (x2)". Anything that happens in the lost turn - a word said, a hurt, something on the square -
 * leaves the party where it stands, the prompt back.
 */
describe('a slowed step goes on by itself', () => {
  const HILLS = 0x07;
  /** On grass, hills north; slowed while `slowed` says so (the turn's own random draws all 0x11, else 0x10). */
  function belowHills(slowed: (g: U4Game) => boolean): ReturnType<typeof party> {
    const it = onGrass((at) => at(0, 0) === GRASS && at(0, -1) === HILLS);
    it.g.options.tileSet = 'standard';
    it.g.random = (_lo, hi) => (hi === 255 ? (slowed(it.g) ? 0x11 : 0x10) : 1);
    return it;
  }

  it('one press: the way, "Slowed! (x2)", and the party on the hills', async () => {
    let moves = -1;
    const { g, p } = belowHills((g) => g.s.moves < moves + 2);
    moves = g.s.moves;
    const y = g.s.y;
    p.keys.push(K.Up);
    await play(g);
    expect(log(p).slice(-3)).toEqual([`${PROMPT}North`, 'Slowed! (x2)', PROMPT]);
    expect(g.s.y).toBe(y - 1);
    expect(g.s.moves - moves).toBe(3);
  });

  it("keeps a held key's pace: the step made again at once, and no rest after it before the next key is read", async () => {
    let moves = -1;
    const { g, p } = belowHills((g) => g.s.moves < moves + 2);
    moves = g.s.moves;
    g.options.maxInput = 'slow';
    const slept: number[] = [];
    g.p.sleep = async (ms: number) => void slept.push(ms);
    p.keys.push(K.Up);
    await play(g);
    // (the owner's, 2026-12-03) A beat's wait before the step made again stood the party still for a quarter second
    // on every slow - a stutter across rough ground. Made at once, the step lands on the held key's own beat: the key
    // repeats a pace after the press that was slowed (ui/holds.ts), so no rest is owed after it either.
    expect(slept.filter((ms) => ms === 200)).toEqual([]);
  });

  it('a word said in the lost turn leaves the party where it stands', async () => {
    const { g, p } = belowHills(() => true);
    g.options.rules = 'classic';
    g.s.food = 0; // "Starving!!!" at the turn's end (Classic's hunger)
    const y = g.s.y;
    p.keys.push(K.Up);
    await play(g);
    expect(log(p).slice(-3)).toEqual(['Slowed!', 'Starving!!!', PROMPT]);
    expect(g.s.y).toBe(y);
  });

  it('another command pressed in the lost turn is the one made', async () => {
    const { g, p } = belowHills(() => true);
    const y = g.s.y;
    p.keys.push(K.Up, K.Space);
    await play(g);
    expect(log(p).slice(-2)).toEqual([`${PROMPT}Pass`, PROMPT]);
    expect(g.s.y).toBe(y);
  });
});
