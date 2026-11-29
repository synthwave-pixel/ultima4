import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { K, Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { useSaves } from '../../src/game/saveCodec.ts';
import type { U4Game } from '../../src/u4/game/game.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { ultima4Saves } from '../../src/u4/game/saves.ts';
import { enter } from '../../src/u4/game/town.ts';
import { inDungeon } from './dungeonHelpers.ts';
import { party } from './magicHelpers.ts';
import { PAD, pageHarness, type Pushed } from './pageHarness.ts';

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

const SHIP_N = 0x11;
const codes = (pushed: Pushed[]): number[] => pushed.map((p) => p.code);
/** A fight going on (its keys the members' own: combat.ts). */
const aFight = (): NonNullable<U4Game['battle']> => ({}) as NonNullable<U4Game['battle']>;

/** Where the party is: Britannia, a town (Britain), below ground (Deceit). */
function placed(where: 'britannia' | 'town' | 'dungeon'): U4Game {
  if (where === 'dungeon') return inDungeon().g;
  const { g } = party();
  if (where === 'town') {
    const britain = g.data.exe.placeNames.indexOf('Britain') + 1;
    [g.s.x, g.s.y] = g.data.exe.places[britain - 1];
    expect(enter(g, () => {})).toBe(true);
  }
  return g;
}

/** `g` at its prompt, in play, under the page's hooks alone (u4/main.ts sets nothing of the pad's after them). */
async function atPrompt(g: U4Game, waiting = true): Promise<Awaited<ReturnType<typeof pageHarness>>> {
  g.inPlay = true;
  g.awaitingCommand = waiting;
  return pageHarness(g);
}

/**
 * Ultima V's #40 in Ultima IV: the shared page asks the game (ui/pageHooks.ts, ultima5#47), and U4Game answers by its
 * own rules (pairsWays, passRepeats, sailsInTwos) - Ultima IV's play names no Ultima V prompt.
 */
describe("Ultima IV's answers to the page", () => {
  it('pairs in Britannia out of a fight; passes again at a prompt out of a fight; sails in twos on a ship there', () => {
    const g = placed('britannia');
    g.inPlay = g.awaitingCommand = true;
    expect([g.pairsWays, g.passRepeats, g.sailsInTwos]).toEqual([true, true, false]);
    g.awaitingCommand = false; // a command carried out, a menu up: the pair goes on, B is B
    expect([g.pairsWays, g.passRepeats]).toEqual([true, false]);
    g.awaitingCommand = true;
    g.s.transport = SHIP_N;
    expect(g.sailsInTwos).toBe(true);
    g.battle = aFight();
    expect([g.pairsWays, g.passRepeats, g.sailsInTwos]).toEqual([false, false, false]);
    g.battle = null;
    g.inPlay = false; // the title
    expect([g.pairsWays, g.passRepeats, g.sailsInTwos]).toEqual([false, false, false]);
    // On foot in a town too (Ultima V's b6ccf3e, #40), out of a fight; never below ground, where left and right turn.
    const town = placed('town');
    town.inPlay = town.awaitingCommand = true;
    expect([town.pairsWays, town.passRepeats], 'town').toEqual([true, true]);
    town.battle = aFight();
    expect(town.pairsWays, 'town, a fight').toBe(false);
    const below = placed('dungeon');
    below.inPlay = below.awaitingCommand = true;
    expect([below.pairsWays, below.passRepeats], 'dungeon').toEqual([false, true]);
  });
});

/**
 * One B passes at each prompt where B held would pass again - Britannia's, a town's, below ground - as 1985's Space
 * (KBD_SPACE w_Pass: U4_MAIN.C, U4_DNG.C), the turn spent.
 */
describe('a single B at the prompt', () => {
  for (const where of ['britannia', 'town', 'dungeon'] as const)
    it(`passes: ${where}`, async () => {
      const g = placed(where);
      const p = g.p as unknown as { keys: number[]; log: string };
      const pass = where === 'dungeon' ? g.data.exe.dungeon.lines.pass.trim() : 'Pass';
      const moves = g.s.moves;
      p.keys.push(Pad.B, Pad.B);
      // Each B read where B held passes again: the prompt itself waiting (play.ts, dungeonPlay.ts awaitingCommand).
      const asked: boolean[] = [];
      const wait = g.p.waitKey.bind(g.p);
      g.p.waitKey = (idle) => (asked.push(g.passRepeats), wait(idle));
      await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
      expect(asked.slice(0, 2)).toEqual([true, true]);
      expect(p.log.split(pass).length - 1).toBe(2);
      expect(g.s.moves).toBeGreaterThan(moves);
    });
});

/** The d-pad's two neighbouring ways held go in turn on Britannia's map alone (Ultima V's: its world map). */
describe("the d-pad's two ways held", () => {
  it('go in turn in Britannia', async () => {
    const run = await atPrompt(placed('britannia'));
    expect(codes(run.hold([PAD.Up, PAD.Right], 0, 1000)).slice(0, 4)).toEqual([K.Up, K.Right, K.Up, K.Right]);
  });

  it('go in turn on foot in a town too (Ultima V’s b6ccf3e)', async () => {
    const run = await atPrompt(placed('town'));
    expect(codes(run.hold([PAD.Up, PAD.Right], 0, 1000)).slice(0, 4)).toEqual([K.Up, K.Right, K.Up, K.Right]);
  });

  it('go one way below ground (where left and right turn) and in a fight', async () => {
    const run0 = await atPrompt(placed('dungeon'));
    expect(new Set(codes(run0.hold([PAD.Up, PAD.Right], 0, 1000)))).toEqual(new Set([K.Right]));
    const g = placed('britannia');
    g.battle = aFight();
    const run = await atPrompt(g);
    expect(new Set(codes(run.hold([PAD.Up, PAD.Right], 0, 1000)))).toEqual(new Set([K.Right]));
  });
});

/** B held passes again at the prompt, out of a fight, as Space held did in 1985 (Ultima V's #40). */
describe('B held', () => {
  it('passes again and again at the prompt in Britannia, a town and below ground', async () => {
    for (const where of ['britannia', 'town', 'dungeon'] as const) {
      const run = await atPrompt(placed(where));
      const sent = run.hold([PAD.B], 0, 1000);
      expect(sent.length, where).toBeGreaterThan(2);
      expect(new Set(codes(sent)), where).toEqual(new Set([Pad.B]));
    }
  });

  it('is one B in a fight, and with a menu or a question up', async () => {
    const g = placed('britannia');
    g.battle = aFight();
    expect(codes((await atPrompt(g)).hold([PAD.B], 0, 1000))).toEqual([Pad.B]);
    expect(codes((await atPrompt(placed('town'), false)).hold([PAD.B], 0, 1000))).toEqual([Pad.B]);
  });
});

/** Aboard ship two ways held go two at a time (the page's InTwos, by U4Game.sailsInTwos), the d-pad's pair too. */
describe("a ship's two ways held, as the page sets it", () => {
  it('turns, then sails: the d-pad', async () => {
    const g = placed('britannia');
    g.s.transport = SHIP_N;
    const run = await atPrompt(g);
    expect(codes(run.hold([PAD.Up, PAD.Right], 0, 1000)).slice(0, 6)).toEqual([K.Up, K.Up, K.Right, K.Right, K.Up, K.Up]);
  });

  it('reads W and D as the ways they are in Controller input; letters in Classic input', async () => {
    const [W, D] = [0x77, 0x64];
    const g = placed('britannia');
    g.s.transport = SHIP_N;
    const { screen } = await atPrompt(g);
    const take = (): number[] => [W, D, W, D, W, D].map((k, i) => screen.inTwos!.take(k, i > 0, i * 150));
    expect(take()).toEqual([W, K.Up, K.Right, D, W, K.Up]);
    g.options.input = 'letters';
    expect(take()).toEqual([W, D, W, D, W, D]);
  });
});
