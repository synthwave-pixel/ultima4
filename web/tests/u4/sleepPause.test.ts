/**
 * The Modern full run's sleep lock (docs/fixing-1985.md, "The Modern full run"): a fight where every member left on
 * the field sleeps runs on with no command asked, as 1985's COM_main - but the Pause menu is had all the same, between
 * the foes' turns, in every auto combat setting, and such a round is waited through as a command is (Auto Pause).
 */
import { describe, expect, it } from 'vitest';
import { K, LOST_FOCUS, Pad } from '../../src/game/io.ts';
import { fight, noneCanAct } from '../../src/u4/game/combat.ts';
import { foesTurn } from '../../src/u4/game/foes.ts';
import { field, type Fight } from './fightHelpers.ts';

/** Three members asleep on open grass, two orcs far off; no one wakes (the rolls 100: 100 & 7 is not 0). */
function asleep(): Fight & { rounds: () => number; theirTurn: Parameters<typeof fight>[2] } {
  const f = field(
    [
      [9, 0],
      [9, 1],
    ],
    3,
  );
  for (let i = 0; i < 3; i++) f.g.s.members[i].status = 'S';
  let rounds = 0;
  // The foes' half, the fight ended (its foes gone) after the third.
  const theirTurn = async (): Promise<void> => {
    await foesTurn(f.g, f.view);
    if (++rounds === 3) f.b.foes.fill(null);
  };
  return { ...f, rounds: () => rounds, theirTurn };
}

describe('every member on the field asleep', () => {
  it('is a field no member can act on', () => {
    const { g, b } = asleep();
    expect(noneCanAct(g, b)).toBe(true);
    g.s.members[1].status = 'P';
    expect(noneCanAct(g, b)).toBe(false);
    b.party[1] = null; // the poisoned one walked out
    expect(noneCanAct(g, b)).toBe(true);
  });

  it('opens the Pause menu on Start, Select, Escape or a lost focus, auto combat off', async () => {
    for (const key of [Pad.Start, Pad.Select, K.Escape, LOST_FOCUS]) {
      const { g, p, view, theirTurn } = asleep();
      expect(g.options.autoCombat).toBe('off');
      let opened = 0;
      view.pause = async () => void opened++;
      p.keys.push(key);
      expect(await fight(g, view, theirTurn), String(key)).toBe('won');
      expect(opened, String(key)).toBe(1);
    }
  });

  it('opens it with Allies and the Avatar standing too', async () => {
    const { g, p, view, theirTurn } = asleep();
    g.options.autoCombat = 'allies';
    let opened = 0;
    view.pause = async () => void opened++;
    p.keys.push(Pad.Start);
    expect(await fight(g, view, theirTurn)).toBe('won');
    expect(opened).toBe(1);
  });

  it('opens it once for one press with Auto combat All', async () => {
    const { g, p, view, theirTurn } = asleep();
    g.options.autoCombat = 'all';
    let opened = 0;
    view.pause = async () => void opened++;
    p.keys.push(Pad.Start);
    expect(await fight(g, view, theirTurn)).toBe('won');
    expect(opened).toBe(1);
  });

  it('opens it at once, before the round is out', async () => {
    const { g, p, view, theirTurn, rounds } = asleep();
    let at = -1;
    view.pause = async () => void (at = rounds());
    p.keys.push(Pad.Start);
    await fight(g, view, theirTurn);
    expect(at).toBe(0);
  });

  it('takes Escape for 1985’s pass with letters: no Pause', async () => {
    const { g, p, view, theirTurn } = asleep();
    g.options.input = 'letters';
    let opened = 0;
    view.pause = async () => void opened++;
    p.keys.push(K.Escape);
    expect(await fight(g, view, theirTurn)).toBe('won');
    expect(opened).toBe(0);
  });

  it('waits through a round no one can act in as on a command (Auto Pause’s lost focus), and not after', async () => {
    const { g, p, view, theirTurn } = asleep();
    const waiting: boolean[] = [];
    p.sleep = async () => void waiting.push(g.awaitingCommand);
    expect(await fight(g, view, theirTurn)).toBe('won');
    expect(waiting.length).toBeGreaterThan(0);
    expect(waiting.every((w) => w)).toBe(true);
    expect(g.awaitingCommand).toBe(false);
  });

  it('waits as on a command again after the Pause menu closes mid-round', async () => {
    const { g, p, view, theirTurn } = asleep();
    // The menu's own prompt ends as any prompt does: no command waited for (game/input.ts).
    let opened = 0;
    view.pause = async () => void (opened++, (g.awaitingCommand = false));
    const waiting: boolean[] = [];
    p.sleep = async () => void waiting.push(g.awaitingCommand);
    // Start pressed as the foes' half begins: the menu opens between the foes' turns, the round's wait still to come.
    const pressing = async (...a: Parameters<NonNullable<typeof theirTurn>>): Promise<void> => {
      if (!opened) p.keys.push(Pad.Start);
      await theirTurn!(...a);
    };
    expect(await fight(g, view, pressing)).toBe('won');
    expect(opened).toBe(1);
    expect(waiting.every((w) => w)).toBe(true);
  });

  it('leaves the keys pressed while all slept unread as a woken member’s command', async () => {
    const { g, p, view, b } = asleep();
    let rounds = 0;
    // A key while all sleep; after the first round the Avatar wakes, and his turn passes on B.
    p.keys.push(Pad.A);
    const theirTurn = async (): Promise<void> => {
      await foesTurn(g, view);
      if (++rounds === 1) g.s.members[0].status = 'G';
      if (rounds === 2) b.foes.fill(null);
    };
    const read: number[] = [];
    p.next = () => (read.push(1), Pad.B);
    expect(await fight(g, view, theirTurn)).toBe('won');
    // The Avatar's one turn read its key from the script's end (B), the A pressed while he slept gone.
    expect(read).toHaveLength(1);
  });
});
