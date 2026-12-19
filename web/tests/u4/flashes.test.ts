import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { K, Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import type { U4Game } from '../../src/u4/game/game.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { shrine, type ShrineView } from '../../src/u4/game/shrine.ts';
import { GATE_TICKS, gateFrame, moveSounds, warble } from '../../src/u4/game/sounding.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { FakePlatform } from '../helpers.ts';
import { steps } from './helpers.ts';
import { data, memoryStore, party } from './magicHelpers.ts';
import { fillVirtue } from './karmaHelpers.ts';

beforeAll(() => useLexicon(u4Lexicon(data)));
beforeEach(memoryStore);
afterEach(() => useStore());

/**
 * Batch 3's flashes (plan 2026-11-23-u4-flashes-panel, item 1): in Enhanced, Ultima V's short pulse about a warble in
 * place of 1985's view inverted for the whole sound; Retro keeps 1985's inversion.
 */

/** Everything drawn about a sound, in order: the sound, the inversions, the pulses and the sleeps. */
export function recorded(g: U4Game, p: FakePlatform, pulse = true): string[] {
  const drawn: string[] = [];
  p.sound.named = (name) => (drawn.push(`sound ${name}`), Promise.resolve());
  p.draw.invert = () => void drawn.push('invert');
  if (pulse) {
    p.draw.pulse = (square) => void drawn.push(`pulse ${JSON.stringify(square)}`);
    p.draw.unpulse = () => void drawn.push('unpulse');
  }
  p.sleep = async (ms?: number) => void drawn.push(`sleep ${ms}`);
  void g;
  return drawn;
}

describe('a warble (sounding.ts)', () => {
  it('in Enhanced: the sound, the view pulsed half white for 100 ms, never inverted', async () => {
    const { g, p } = party();
    const drawn = recorded(g, p);
    await warble(g, 'warble', 0x60);
    expect(drawn).toEqual(['sound warble', 'pulse null', 'sleep 100', 'unpulse']);
  });

  it('in Enhanced, a look with no pulse: the view inverted for 100 ms only', async () => {
    const { g, p } = party();
    const drawn = recorded(g, p, false);
    await warble(g, 'healed');
    expect(drawn).toEqual(['sound healed', 'invert', 'sleep 100', 'invert']);
  });

  it('in Retro: inverted for the whole sound, as 1985', async () => {
    const { g, p } = party();
    g.options.tileSet = 'original';
    const drawn = recorded(g, p);
    await warble(g, 'blessing');
    expect(drawn).toEqual(['invert', 'sound blessing', 'invert']);
  });

  it('in Enhanced, waits the sound out after the pulse: what follows starts when it ends', async () => {
    const { g, p } = party();
    const drawn = recorded(g, p);
    let end!: () => void;
    p.sound.named = (name) => (drawn.push(`sound ${name}`), new Promise<void>((r) => (end = () => (drawn.push('ended'), r()))));
    const done = warble(g, 'levelUp').then(() => drawn.push('after'));
    await new Promise((r) => setTimeout(r, 0));
    expect(drawn).toEqual(['sound levelUp', 'pulse null', 'sleep 100', 'unpulse']);
    end();
    await done;
    expect(drawn.slice(-2)).toEqual(['ended', 'after']);
  });
});

describe('a moongate in Enhanced (sounding.ts moveSounds, as Ultima V’s moongate.ts)', () => {
  /** What the gate drew, by kind: the reveal's steps counted, the sinking's frames and tiles in order. */
  function gateDrawn(g: U4Game, p: FakePlatform): string[] {
    const drawn = recorded(g, p);
    let reveals = 0;
    p.draw.revealStep = (tile, x, y, step) => {
      if (step === 0) drawn.push(`reveal ${tile.toString(16)} at ${x},${y}`);
      reveals++;
      if (step === 255) drawn.push(`revealed ${reveals}`);
    };
    p.draw.moongate = (rows, floor, x, y) => void drawn.push(`gate ${rows} ${floor} ${x},${y}`);
    p.draw.tile = (tile, x, y) => void drawn.push(`tile ${tile.toString(16)} ${x},${y}`);
    return drawn;
  }

  it('Enhanced: the gate drawn by the play at once, its two warbles one after the other, neither waited for (the owner’s, 2026-12-08)', async () => {
    const { g, p } = party();
    const heard: string[] = [];
    let end!: () => void;
    p.sound.named = (name) => (
      heard.push(name),
      name === 'footstep' ? Promise.resolve() : heard.length === 2 ? new Promise<void>((r) => (end = r)) : new Promise<void>(() => {})
    );
    let [gates, redraws] = [0, 0];
    await moveSounds(
      g,
      ['footstep', 'moongate'],
      () => void redraws++,
      () => void gates++,
    );
    expect([gates, redraws]).toEqual([1, 0]);
    expect(heard).toEqual(['footstep', 'moongate']);
    end(); // the first warble ends: the second follows it
    for (let i = 0; i < 10; i++) await Promise.resolve();
    expect(heard).toEqual(['footstep', 'moongate', 'moongate']);
  });

  it('the far gate’s frames by the clock: over the party dissolving a pixel at a time, then sinking, then gone', () => {
    expect(gateFrame(0)).toEqual({ over: 0, tile: 0x43 });
    expect(gateFrame(10.5)).toEqual({ over: 80, tile: 0x43 });
    expect(gateFrame(31.9)).toEqual({ over: 248, tile: 0x43 });
    expect([32, 40, 48, 56, 63].map((t) => gateFrame(t))).toEqual([0x43, 0x42, 0x41, 0x40, 0x40].map((tile) => ({ over: null, tile })));
    expect(gateFrame(GATE_TICKS)).toBeNull();
  });

  it('Retro, or no gate view: 1985’s two inversions, unchanged', async () => {
    const { g, p } = party();
    g.options.tileSet = 'original';
    const drawn = gateDrawn(g, p);
    await moveSounds(
      g,
      ['moongate'],
      () => void drawn.push('redraw'),
      () => void drawn.push('on the gate'),
    );
    expect(drawn).toEqual(['invert', 'sound moongate', 'invert', 'redraw', 'invert', 'sound moongate', 'invert']);
  });

  it('a gate stepped into: the same far gate, the same rolls in Enhanced as in Retro, the party seen on the gate', async () => {
    const trip = async (look: 'standard' | 'original'): Promise<{ at: number[]; rolls: number; drawn: string[] }> => {
      const { g, p } = atShrine();
      g.options.tileSet = look;
      const s = g.s;
      [s.trammel, s.felucca] = [0, 1];
      const [gx, gy] = data.exe.moongates[0];
      [s.x, s.y] = [gx - 1, gy];
      g.inPlay = true;
      let rolls = 0;
      g.random = (_lo, hi) => (rolls++, hi === 255 ? 0x11 : 1); // no creature, the wind still
      const drawn = gateDrawn(g, p);
      steps(g, p, [K.Space, K.Space, K.Right]);
      await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
      return { at: [s.x, s.y], rolls, drawn };
    };
    const enhanced = await trip('standard');
    const retro = await trip('original');
    expect(enhanced.at).toEqual([...data.exe.moongates[1]]);
    expect(retro.at).toEqual(enhanced.at);
    expect(enhanced.rolls).toBe(retro.rolls);
    expect(retro.drawn.filter((d) => d === 'sound moongate')).toHaveLength(2);
  });

  it('plays the far gate on its own clock while the player goes on: over the party, then sinking, then gone (the owner’s, 2026-12-08)', async () => {
    const { g, p } = atShrine();
    const s = g.s;
    [s.trammel, s.felucca] = [0, 1];
    const [gx, gy] = data.exe.moongates[0];
    [s.x, s.y] = [gx - 1, gy];
    g.inPlay = true;
    g.random = (_lo, hi) => (hi === 255 ? 0x11 : 1);
    let now = 1000;
    Object.assign(p, { now: () => now, breakHolds: () => void breaks++ }); // (the tests' platform has neither)
    let breaks = 0;
    let sleeps = 0;
    p.sleep = async () => void sleeps++;
    const over: number[][] = [];
    p.draw.revealStep = (_t, x, y, step) => void over.at(-1)?.push(y * 11 + x === 60 ? step : -1);
    const tick = 1000 / 18.2;
    // Into the gate; then, the party at the far gate, three passes at 0, 20 and 70 ticks after it.
    steps(g, p, [K.Space, K.Space, K.Right]);
    const at = [0, 20, 70];
    let k = 0;
    const script = p.next!;
    p.next = () => {
      const key = script();
      if (key !== undefined) return key;
      if (k >= at.length) return undefined;
      now = 1000 + at[k++] * tick + 1;
      over.push([]);
      return K.Space;
    };
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect([s.x, s.y]).toEqual([...data.exe.moongates[1]]);
    expect(sleeps).toBe(0); // nothing waited for
    expect(breaks).toBe(1); // the keys held let go once, at the gate
    // Each pass's view: the gate over the party, whole at first, its first 160 pixels gone at 20 ticks; none at 70.
    const [first, twenty, seventy] = over.slice(-3);
    expect(Math.min(...first)).toBe(0);
    expect(first).toHaveLength(256);
    expect(Math.min(...twenty)).toBe(160);
    expect(twenty).toHaveLength(96);
    expect(seventy).toHaveLength(0);
  });
});

/** A party of one on the Shrine of Honesty's square, every rune held and mantra heard, the virtues at 50. */
function atShrine(): { g: U4Game; p: FakePlatform; view: ShrineView } {
  const { g, p } = party(1);
  const s = g.s;
  [s.x, s.y] = data.exe.places[0x19 - 1];
  s.runes = 0xff;
  s.karma.fill(50);
  s.moves = 2000;
  s.lastMeditation = 0;
  for (const m of ['ahm', 'mu', 'summ']) g.words.add(m);
  const view: ShrineView = { say: (text) => void g.print(`${text}\n`), panel: () => {}, show: () => {}, draw: () => {} };
  return { g, p, view };
}

/** The inversions and pulses drawn, with the sounds named, and nothing else. */
const flashes = (drawn: string[]): string[] => drawn.filter((d) => /^(invert|pulse|unpulse|sound (avatarhood|moongate))/.test(d));

describe('the other flashes of the view (shrine.ts, play.ts)', () => {
  for (const [look, want] of [
    ['standard', ['sound avatarhood', 'pulse null', 'unpulse']],
    ['original', ['invert', 'sound avatarhood', 'invert']],
  ] as const)
    it(`partial Avatarhood in ${look}`, async () => {
      const { g, p, view } = atShrine();
      g.options.tileSet = look;
      fillVirtue(g, 0); // Modern's meter at 99
      const drawn = recorded(g, p);
      steps(g, p, ['Honesty', '3', 'Ahm', 'Ahm', 'Ahm', Pad.A, Pad.A]);
      await shrine(g, view, 0x19);
      expect(g.s.karma[0]).toBe(0);
      expect(flashes(drawn)).toEqual(want);
    });

  for (const [look, want] of [
    ['standard', ['sound moongate', 'pulse null', 'unpulse']],
    ['original', ['invert', 'sound moongate', 'invert']],
  ] as const)
    it(`the full moons' gate to Spirituality in ${look}`, async () => {
      const { g, p } = atShrine();
      g.options.tileSet = look;
      const s = g.s;
      [s.trammel, s.felucca] = [4, 4];
      const [gx, gy] = data.exe.moongates[4];
      [s.x, s.y] = [gx - 1, gy];
      g.inPlay = true;
      g.random = (_lo, hi) => (hi === 255 ? 0x11 : 1); // no creature, the wind still
      const drawn = recorded(g, p);
      steps(g, p, [K.Space, K.Space, K.Right, 'Spirituality', '1', K.Escape]);
      await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
      expect([s.x, s.y]).toEqual([gx, gy]);
      expect(flashes(drawn).slice(0, 3)).toEqual(want);
    });
});
