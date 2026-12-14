import { describe, expect, it } from 'vitest';
import { flashAt, nextState } from '../src/ui/codexStarsOverlay.ts';
import { WHITE_PEAK_MS } from '../src/u4/game/codexStars.ts';

/** The Codex vision's overlay (ui/codexStarsOverlay.ts): what it shows after each thing the ending tells it. */

describe('the Codex vision’s state', () => {
  const off = nextState(undefined, { kind: 'end' }, 0);

  it('is off before the start', () => {
    expect(off).toMatchObject({ on: false, stage: 0, strokes: null, flash: null, infinity: null, hidden: false, fade: null, keyLit: 0 });
  });

  it('turns on at the start, steps a stage and flashes at each answer, and is gone at the end', () => {
    let s = nextState(off, { kind: 'start' }, 0);
    expect(s).toMatchObject({ on: true, stage: 0, flash: null });
    const m = new Uint8Array(176 * 176);
    s = nextState(s, { kind: 'answer', q: 0, strokes: m }, 10);
    expect(s).toMatchObject({ stage: 1, strokes: m, flash: { colour: 0x4070ff, at: 10 } });
    s = nextState(s, { kind: 'answer', q: 7, strokes: m }, 50);
    expect(s).toMatchObject({ stage: 8, strokes: m, flash: { colour: 'dark', at: 50 } });
    s = nextState(s, { kind: 'whole' }, 90);
    // Infinity's white its own, not Spirituality's stone (white too): the whole screen's (flashAt).
    expect(s).toMatchObject({ stage: 12, flash: { colour: 'white', at: 90 } });
    s = nextState(s, { kind: 'hidden', on: true }, 95);
    expect(s.hidden).toBe(true);
    s = nextState(s, { kind: 'hidden', on: false }, 96);
    expect(s.hidden).toBe(false);
    expect(nextState(s, { kind: 'end' }, 99)).toEqual(off);
  });

  it('shows the infinity in place of the strokes, the stars kept', () => {
    const m = new Uint8Array(176 * 176);
    const outline = new Uint8Array(176 * 176);
    const interior = new Uint8Array(176 * 176);
    let s = nextState(nextState(off, { kind: 'start' }, 0), { kind: 'answer', q: 10, strokes: m }, 1);
    s = nextState(nextState(s, { kind: 'whole' }, 2), { kind: 'infinity', outline, interior }, 3);
    expect(s).toMatchObject({ on: true, stage: 12, strokes: null, infinity: { outline, interior } });
  });

  it('glows the key’s lit arms, more for each, and drops them when the questions begin', () => {
    const arms = new Uint8Array(176 * 176);
    let s = nextState(nextState(off, { kind: 'start' }, 0), { kind: 'key', lit: arms, n: 2 }, 1);
    expect(s).toMatchObject({ on: true, stage: 0, strokes: arms, keyLit: 2, flash: null });
    s = nextState(s, { kind: 'key', lit: new Uint8Array(1), n: 0 }, 2);
    expect(s).toMatchObject({ strokes: null, keyLit: 0 });
    s = nextState(nextState(s, { kind: 'key', lit: arms, n: 3 }, 3), { kind: 'answer', q: 0, strokes: arms }, 4);
    expect(s).toMatchObject({ stage: 1, keyLit: 0 });
  });

  it('fades to black at the voice’s end, the stars kept under it till the end', () => {
    let s = nextState(nextState(off, { kind: 'start' }, 0), { kind: 'whole' }, 1);
    s = nextState(s, { kind: 'fade' }, 40);
    expect(s).toMatchObject({ on: true, stage: 12, fade: 40 });
    expect(nextState(s, { kind: 'end' }, 99)).toEqual(off);
  });

  it('ignores what comes when it is off but the start', () => {
    expect(nextState(off, { kind: 'whole' }, 5)).toEqual(off);
    expect(nextState(off, { kind: 'answer', q: 2, strokes: new Uint8Array(1) }, 5)).toEqual(off);
  });
});

/** Where each flash is laid, and how strongly (the owner's, 2026-12-13). */
describe('the Codex vision’s flashes', () => {
  it('washes the view in a virtue’s colour, over the Codex, and is gone', () => {
    expect(flashAt(0x4070ff, 0)?.alpha).toBe(0);
    expect(flashAt(0x4070ff, 165)).toMatchObject({ area: 'view', colour: 0x4070ff });
    expect(flashAt(0x4070ff, 165)!.alpha).toBeCloseTo(0.5, 2);
    expect(flashAt(0x4070ff, 400)).toBeNull();
  });

  it('puts Humility’s black under the Codex and the stars: all the rest of the screen dark at its depth', () => {
    expect(flashAt('dark', 300)).toMatchObject({ area: 'under', colour: 0, alpha: 1 });
    expect(flashAt('dark', 700)).toBeNull();
  });

  it('flashes Infinity’s white over the whole screen, all white at its peak, held a moment, then away', () => {
    expect(flashAt('white', WHITE_PEAK_MS)).toMatchObject({ area: 'screen', colour: 0xffffff, alpha: 1 });
    expect(flashAt('white', WHITE_PEAK_MS + 150)!.alpha).toBe(1);
    expect(flashAt('white', WHITE_PEAK_MS / 2)!.alpha).toBeGreaterThan(0);
    expect(flashAt('white', WHITE_PEAK_MS / 2)!.alpha).toBeLessThan(1);
    expect(flashAt('white', 5000)).toBeNull();
  });
});
