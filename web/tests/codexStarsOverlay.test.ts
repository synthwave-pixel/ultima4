import { describe, expect, it } from 'vitest';
import { nextState } from '../src/ui/codexStarsOverlay.ts';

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
    expect(s).toMatchObject({ stage: 12, flash: { colour: 0xffffff, at: 90 } });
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
