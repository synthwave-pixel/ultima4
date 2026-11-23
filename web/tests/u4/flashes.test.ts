import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { K, Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import type { U4Game } from '../../src/u4/game/game.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { shrine, type ShrineView } from '../../src/u4/game/shrine.ts';
import { moveSounds, warble } from '../../src/u4/game/sounding.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { FakePlatform } from '../helpers.ts';
import { steps } from './helpers.ts';
import { data, memoryStore, party } from './magicHelpers.ts';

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
  const noSleeps = (drawn: string[]): string[] => drawn.filter((d) => !d.startsWith('sleep'));

  it('PC EGA: the party drawn on the gate, the gate revealed over it, sinking through its own frames, then the far gate', async () => {
    const { g, p } = party();
    const drawn = gateDrawn(g, p);
    await moveSounds(
      g,
      ['footstep', 'moongate'],
      () => void drawn.push('redraw'),
      () => void drawn.push('on the gate'),
    );
    expect(noSleeps(drawn)).toEqual([
      'sound footstep',
      'sound moongate',
      'on the gate',
      'reveal 43 at 5,5',
      'revealed 256',
      'tile 42 5,5',
      'tile 41 5,5',
      'tile 40 5,5',
      'tile 4 5,5',
      'redraw',
      'sound moongate',
      'pulse null',
      'unpulse',
    ]);
    expect(drawn).not.toContain('invert');
  });

  it('Remastered: the art’s gate revealed, then sinking a row at a time (draw.moongate 15 to 1), then grass', async () => {
    const { g, p } = party();
    g.options.tiles = 'modern-pc';
    const tileOf = new Uint16Array(256).map((_, i) => i + 0x100);
    [tileOf[0x43], tileOf[0x04]] = [0xdc, 0x05];
    g.remastered = { tileOf } as unknown as U4Game['remastered'];
    const drawn = gateDrawn(g, p);
    await moveSounds(
      g,
      ['moongate'],
      () => void drawn.push('redraw'),
      () => void drawn.push('on the gate'),
    );
    const gates = Array.from({ length: 15 }, (_, i) => `gate ${15 - i} grass 5,5`);
    expect(noSleeps(drawn)).toEqual([
      'sound moongate',
      'on the gate',
      'reveal dc at 5,5',
      'revealed 256',
      ...gates,
      'tile 5 5,5',
      'redraw',
      'sound moongate',
      'pulse null',
      'unpulse',
    ]);
  });

  it('waits the first sound out before the far gate, whichever is longer', async () => {
    const { g, p } = party();
    const drawn = gateDrawn(g, p);
    let end!: () => void;
    let first = true;
    p.sound.named = (name) => {
      drawn.push(`sound ${name}`);
      if (!first) return Promise.resolve();
      first = false;
      return new Promise<void>((r) => (end = r));
    };
    const done = moveSounds(
      g,
      ['moongate'],
      () => void drawn.push('redraw'),
      () => {},
    );
    for (let i = 0; i < 50; i++) await new Promise((r) => setTimeout(r, 0));
    expect(drawn).not.toContain('redraw');
    end();
    await done;
    expect(drawn).toContain('redraw');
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
    expect(enhanced.drawn.filter((d) => d === 'revealed 256')).toHaveLength(1);
    expect(retro.drawn.filter((d) => d === 'revealed 256')).toHaveLength(0);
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
      g.s.karma[0] = 99;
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
