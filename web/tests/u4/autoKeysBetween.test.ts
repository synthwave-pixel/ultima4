/**
 * Ultima V's fa6b085, the rest of it (ultima5 tests/autoKeysBetween.test.ts), in Ultima IV's fights: where auto combat
 * plays every turn on the party's side - All, or Allies with the Avatar fallen - the keys are heeded after every turn,
 * each foe's in the foes' half too, so a Pause, or B twice, acts as soon as the turn in progress ends, not at the
 * party's next turn, a field of foes later. With Allies and the Avatar standing, the keys wait for the Avatar's own
 * turn. Start pressed on the pad, through the page's hooks.
 */

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import { PACE_MS } from '../../src/u4/game/autocombat.ts';
import { fight } from '../../src/u4/game/combat.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { foesTurn } from '../../src/u4/game/foes.ts';
import type { U4Game } from '../../src/u4/game/game.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { field } from './fightHelpers.ts';
import { u4Files } from './helpers.ts';
import { PAD, pageHarness } from './pageHarness.ts';

const data = loadU4Data(u4Files());
beforeAll(() => useLexicon(u4Lexicon(data)));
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
});
afterEach(() => {
  useStore();
  vi.unstubAllGlobals();
});

/** `button` pressed on the pad through the page's own hooks: the key the game is given for it. */
async function pressed(g: U4Game, button: number, code: number): Promise<number> {
  const run = await pageHarness(g);
  const codes = run.press(button);
  expect(codes).toEqual([code]);
  return codes[0];
}

/**
 * A member's turn begun, or the Pause menu: a turn the player plays begins by naming them; one auto combat plays begins
 * with its pace (PACE_MS), a step or a Pass of its saying nothing in the log (Ultima V's #79/#81) - marked 'auto turn'.
 */
const turnOrPause = (t: string): boolean => / with /.test(t) || t === 'auto turn' || t === 'paused';
/** `events` given 'auto turn' as each auto turn begins (its pace slept). */
function markAutoTurns(p: { sleep: (ms: number) => Promise<void> }, events: string[]): void {
  const sleep = p.sleep.bind(p);
  p.sleep = (ms: number) => {
    if (ms === PACE_MS) events.push('auto turn');
    return sleep(ms);
  };
}

describe("auto combat's keys between turns", () => {
  it('All: Start pressed while a foe moves opens the Pause menu before the next foe moves', async () => {
    // Two foes far off: the second (slot 1) moves first, the foes' half going from the sixteenth down (C_9F7B).
    const { g, p, view, b } = field([
      [9, 1],
      [9, 9],
    ]);
    g.options.autoCombat = 'all';
    for (const f of b.foes) if (f) f.hp = 250; // none to flee, nor to fall, before they move
    const start = await pressed(g, PAD.Start, Pad.Start);
    const events: string[] = [];
    view.say = (t) => void events.push(t);
    markAutoTurns(p, events);
    let down = false;
    let otherAtPress: [number, number] | null = null;
    view.draw = () => {
      // Drawn after each foe's turn: as soon as slot 1 has stepped, Start is pressed - slot 0 still to move.
      if (!down && b.foes[1] && b.foes[1].y !== 9) {
        down = true;
        otherAtPress = [b.foes[0]!.x, b.foes[0]!.y];
        p.keys.push(start);
      }
    };
    let otherAtPause: [number, number] | null = null;
    view.pause = async () => {
      events.push('paused');
      otherAtPause = [b.foes[0]!.x, b.foes[0]!.y];
      g.options.autoCombat = 'off';
    };
    await expect(fight(g, view, foesTurn)).rejects.toThrow(/ran out of keys/);
    expect(down).toBe(true);
    expect(otherAtPause).toEqual(otherAtPress); // slot 0 yet to move
    // No member's turn begun between the press and the Pause menu (each begins by naming them): one after it.
    const turns = events.filter(turnOrPause);
    expect(turns.slice(turns.indexOf('paused'))).toEqual(['paused', expect.stringMatching(/ with /)]);
  });

  it("All: B twice pressed in the foes' half turns it off before the next member's turn", async () => {
    const { g, p, view } = field([[9, 9]]);
    g.options.autoCombat = 'all';
    const b = await pressed(g, PAD.B, Pad.B);
    const events: string[] = [];
    view.say = (t) => void events.push(t);
    markAutoTurns(p, events);
    let once = false;
    const theirs = async (): Promise<void> => {
      if (once) return;
      once = true;
      p.keys.push(b, b); // pressed together, read together
    };
    await expect(fight(g, view, theirs)).rejects.toThrow(/ran out of keys/);
    expect(g.options.autoCombat).toBe('off');
    // Off as the foes' half ended: one turn named after it, the player's, waited on.
    const off = events.indexOf('Auto combat off');
    expect(off).toBeGreaterThan(0);
    expect(events.slice(0, off).filter(turnOrPause)).toHaveLength(1);
    expect(events.slice(off + 1).filter(turnOrPause)).toHaveLength(1);
  });

  it('All: Start pressed as the last foe falls is no Pause on a field already won', async () => {
    const { g, p, view, b } = field([[3, 5]]); // beside the member: struck down at its first turn
    g.options.autoCombat = 'all';
    const start = await pressed(g, PAD.Start, Pad.Start);
    let down = false;
    view.draw = () => {
      if (!down && b.foes.every((f) => f === null)) {
        down = true;
        p.keys.push(start);
      }
    };
    let opened = 0;
    view.pause = async () => void opened++;
    expect(await fight(g, view, foesTurn)).toBe('won');
    expect(down).toBe(true);
    expect(opened).toBe(0);
  });

  it("Allies with the Avatar standing: the key waits for the Avatar's own turn", async () => {
    const { g, p, view } = field([[9, 9]], 2);
    g.options.autoCombat = 'allies';
    const start = await pressed(g, PAD.Start, Pad.Start);
    const events: string[] = [];
    view.say = (t) => void events.push(t);
    markAutoTurns(p, events);
    let round = 0;
    const theirs = async (): Promise<void> => {
      if (round++ === 0) p.keys.push(start);
    };
    view.pause = async () => void events.push('paused');
    // The Avatar's first turn passed (B); the ally's played; Start in the foes' half; the Avatar's turn, its Pause.
    p.keys.push(Pad.B);
    await expect(fight(g, view, theirs)).rejects.toThrow(/ran out of keys/);
    expect(events.filter(turnOrPause).slice(0, 4)).toEqual([
      expect.stringMatching(/ with /),
      'auto turn', // the ally's: a step, unsaid
      expect.stringMatching(/ with /),
      'paused',
    ]);
  });

  it('Allies with the Avatar fallen: heard between turns, as All', async () => {
    const { g, p, view, b: battle } = field([[9, 9]], 2);
    g.options.autoCombat = 'allies';
    g.s.members[0].status = 'D';
    battle.party[0] = null;
    const start = await pressed(g, PAD.Start, Pad.Start);
    const events: string[] = [];
    view.say = (t) => void events.push(t);
    markAutoTurns(p, events);
    let round = 0;
    const theirs = async (): Promise<void> => {
      if (round++ === 0) p.keys.push(start);
    };
    view.pause = async () => {
      events.push('paused');
      g.options.autoCombat = 'off';
    };
    await expect(fight(g, view, theirs)).rejects.toThrow(/ran out of keys/);
    // The ally's turn, the foes' half (Start), the Pause menu - then the ally's turn, the player's.
    expect(events.filter(turnOrPause).slice(0, 3)).toEqual(['auto turn', 'paused', expect.stringMatching(/ with /)]);
  });
});
