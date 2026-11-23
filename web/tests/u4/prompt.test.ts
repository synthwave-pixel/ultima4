import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { useSaves } from '../../src/game/saveCodec.ts';
import { JOURNAL_KEY } from '../../src/u4/game/journalScreen.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { ultima4Saves } from '../../src/u4/game/saves.ts';
import { enter } from '../../src/u4/game/town.ts';
import { steps } from './helpers.ts';
import { seen, type Seen } from './viewHelpers.ts';

/**
 * The prompt (play.ts run): a look that spends no turn says its name in the log, as Ztats, Search and Peer do, so the
 * next prompt is on a line of its own; and it turns no clock (the wind, the dice, the creatures' frames), as Ztats.
 * Plan 8g's review.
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
afterEach(() => useStore());

/** A game in Britain in Remastered (the Mirror's look), a gem held (no grey line on A's menu), every printed character kept. */
function inBritain(): Seen & { printed: () => string; play: U4Play; states: string[] } {
  const s = seen();
  const g = s.g;
  Object.assign(g.s, { location: 0, transport: 0x1f, moves: 100, gems: 1 });
  const britain = g.data.exe.placeNames.indexOf('Britain') + 1;
  [g.s.x, g.s.y] = g.data.exe.places[britain - 1];
  expect(enter(g, () => {})).toBe(true);
  let raw = '';
  const play = new U4Play(g);
  const states: string[] = [];
  let draws = 0;
  const random = g.random.bind(g);
  g.random = (lo: number, hi: number) => (draws++, random(lo, hi));
  const print = s.p.text.printChar.bind(s.p.text);
  s.p.text.printChar = (ch: number) => {
    // The borders' caps (the panel's, the moons') are no prompt: the prompt is the log's.
    const capElsewhere = ch === 0x02 && s.p.text.current !== 2;
    if (!capElsewhere) raw += String.fromCharCode(ch);
    // At each prompt: the wind, the dice drawn, the creatures' frames.
    if (ch === 0x02 && !capElsewhere)
      states.push(JSON.stringify([(play as unknown as { wind: number }).wind, draws, [...g.monsters.tile]]));
    print(ch);
  };
  return { ...s, printed: () => raw, play, states };
}
const run = async (s: { play: U4Play }) => expect(s.play.run()).rejects.toThrow(/ran out of keys/);
/** Two prompts with no line between them. */
/** The prompt as Enhanced draws it: the border's cap (enhanced.ts printPrompt). */
const PROMPT = String.fromCharCode(0x02);
const doubled = (raw: string): boolean => raw.split('\n').some((line) => line.split(PROMPT).length > 2);

describe('the prompt after a look that spends no turn', () => {
  for (const [name, script] of [
    ['Virtues', [Pad.A, 'Virtues', Pad.B]],
    ['Journal', [Pad.A, 'Journal', Pad.B]],
    ['Mirror', [Pad.A, 'Mirror', Pad.B]],
    ['Ztats', [Pad.A, 'Stats', Pad.B]],
  ] as const)
    it(`${name}: says its name, the next prompt on a line of its own, no clock turned`, async () => {
      const s = inBritain();
      steps(s.g, s.p, [...script]);
      await run(s);
      expect(s.states).toHaveLength(2);
      expect(doubled(s.printed()), JSON.stringify(s.printed())).toBe(false);
      expect(s.states[1]).toBe(s.states[0]);
    });

  it('the journal’s own key: says its name, no clock turned', async () => {
    const s = inBritain();
    s.p.keys.push(JOURNAL_KEY, Pad.B);
    await run(s);
    expect(doubled(s.printed())).toBe(false);
    expect(s.states[1]).toBe(s.states[0]);
  });

  it('B out of X’s Attack: asks no more, nothing done, no clock turned (the owner’s, 2026-11-20)', async () => {
    const s = inBritain();
    s.p.keys.push(Pad.X, Pad.B);
    await run(s);
    expect(s.p.log).toContain('Attack: ');
    expect(s.p.log).not.toContain('Bad command!');
    expect(s.states).toHaveLength(2);
    expect(s.states[1]).toBe(s.states[0]);
    expect(s.g.s.moves).toBe(100);
  });

  it('B out of A’s menu is no command, as Ultima V’s: nothing said, the prompt waiting still, no clock turned', async () => {
    const s = inBritain();
    s.p.keys.push(Pad.A, Pad.B, Pad.A, Pad.B);
    await run(s);
    expect(s.p.log).not.toContain('Bad command!');
    expect(doubled(s.printed())).toBe(false);
    expect(s.states).toHaveLength(1); // the same prompt, waiting
    expect(s.g.s.moves).toBe(100);
  });
});

describe('Story’s No to a deed that would lose an Eighth', () => {
  const story = (): ReturnType<typeof inBritain> => {
    const s = inBritain();
    s.g.options.rules = 'story';
    s.g.s.karma = Array<number>(8).fill(0);
    return s;
  };

  it('Steal chest: the command named, the next prompt on a line of its own', async () => {
    const s = story();
    const town = s.g.town!;
    town.map[s.g.s.y * 32 + s.g.s.x] = 0x3c; // a town's own chest underfoot
    steps(s.g, s.p, [Pad.A, 'Steal chest', 'No']);
    await run(s);
    expect(doubled(s.printed()), JSON.stringify(s.printed())).toBe(false);
    expect(s.p.log).toContain('Get Chest!');
  });

  it('Attack!: the command named, the next prompt on a line of its own', async () => {
    const s = story();
    const n = s.g.monsters;
    // A townsman beside the party, east.
    const i = n.baseTile.findIndex((t) => t === 0);
    n.baseTile[i] = n.tile[i] = 0x52;
    n.x[i] = n.prevX[i] = s.g.s.x + 1;
    n.y[i] = n.prevY[i] = s.g.s.y;
    n.movement[i] = 0;
    steps(s.g, s.p, [Pad.A, 'Attack! (east)', 'No']);
    await run(s);
    expect(doubled(s.printed()), JSON.stringify(s.printed())).toBe(false);
  });
});
