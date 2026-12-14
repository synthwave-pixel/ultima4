import { describe, expect, it } from 'vitest';
import { edgeCopy, flashAt, keyFlashAt, nextState, shownWords } from '../src/ui/codexStarsOverlay.ts';
import { KEY_FLASH_MS, WHITE_PEAK_MS } from '../src/u4/game/codexStars.ts';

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
    expect(flashAt(0x4070ff, 165)).toMatchObject({ area: 'view', colour: 0x4070ff, blend: 'lighter' });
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

describe('the Codex vision’s principles, shake and log (the owner’s, 2026-12-13)', () => {
  const on = nextState(undefined, { kind: 'start' }, 0);
  const m = new Uint8Array(1);

  it('flashes Truth, Love and Courage over the whole screen, the virtues in the view', () => {
    const virtue = nextState(on, { kind: 'answer', q: 0, strokes: m }, 0).flash!;
    expect(flashAt(virtue.colour, 165, virtue.whole)).toMatchObject({ area: 'view' });
    for (const q of [8, 9, 10]) {
      const f = nextState(on, { kind: 'answer', q, strokes: m }, 0).flash!;
      expect(f.whole).toBe(true);
      expect(flashAt(f.colour, 165, f.whole)).toMatchObject({ area: 'screen', blend: 'lighter' });
      expect(flashAt(f.colour, 165, f.whole)!.alpha).toBeCloseTo(0.5, 2);
    }
  });

  it('fills the edge a shake opens with the sky again, from its other end', () => {
    expect(edgeCopy(6, 1000)).toBe(-1000); // moved down: the top opened
    expect(edgeCopy(-6, 1000)).toBe(1000); // moved up: the foot
    expect(edgeCopy(0, 1000)).toBeNull();
  });

  it('leaves the log’s words out while the infinity shows, where the voice speaks in its box', () => {
    const log = { x: 0, y: 0, w: 10, h: 10 };
    const boxes = [{ x: 20, y: 0, w: 5, h: 5 }];
    const outline = new Uint8Array(176 * 176);
    const interior = new Uint8Array(176 * 176);
    expect(shownWords(on, { log, boxes })).toEqual([log, ...boxes]);
    const quiet = nextState(on, { kind: 'infinity', outline, interior, quietLog: true }, 1);
    expect(shownWords(quiet, { log, boxes })).toEqual(boxes);
    // In the log, the voice's pages are the log's: kept.
    const told = nextState(on, { kind: 'infinity', outline, interior, quietLog: false }, 1);
    expect(shownWords(told, { log, boxes })).toEqual([log, ...boxes]);
  });

  it('leaves them out from the din’s question, told, till told again (the owner’s, 2026-12-13)', () => {
    const log = { x: 0, y: 0, w: 10, h: 10 };
    const boxes = [{ x: 20, y: 0, w: 5, h: 5 }];
    const quiet = nextState(on, { kind: 'quietLog', on: true }, 1);
    expect(shownWords(quiet, { log, boxes })).toEqual(boxes);
    expect(shownWords(nextState(quiet, { kind: 'quietLog', on: false }, 2), { log, boxes })).toEqual([log, ...boxes]);
  });
});

describe('the return home’s story page (the owner’s, 2026-12-13)', () => {
  it('is kept from the event: the vision’s symbol and black gone, the log left out where told', () => {
    const on = nextState(undefined, { kind: 'start' }, 0);
    const outline = new Uint8Array(176 * 176);
    const faded = nextState(nextState(on, { kind: 'infinity', outline, interior: outline, quietLog: true }, 1), { kind: 'fade' }, 2);
    const story = nextState(faded, { kind: 'story', quietLog: true }, 5);
    expect(story).toMatchObject({ story: 5, infinity: null, fade: null, strokes: null, quietLog: true });
    const log = { x: 0, y: 0, w: 10, h: 10 };
    const boxes = [{ x: 20, y: 0, w: 5, h: 5 }];
    expect(shownWords(story, { log, boxes })).toEqual(boxes);
    expect(shownWords(nextState(faded, { kind: 'story', quietLog: false }, 5), { log, boxes })).toEqual([log, ...boxes]);
  });
});

describe('the key’s flash as passage is granted (the owner’s, 2026-12-13)', () => {
  it('is kept from the event, and strobes the glow brighter for a second, then is over', () => {
    const on = nextState(undefined, { kind: 'start' }, 0);
    expect(nextState(on, { kind: 'keyFlash' }, 40)).toMatchObject({ keyFlash: 40 });
    const strobe = Array.from({ length: 20 }, (_, i) => keyFlashAt((i * KEY_FLASH_MS) / 20)!);
    expect(Math.max(...strobe)).toBeGreaterThan(0.9);
    expect(Math.min(...strobe)).toBeLessThan(0.2);
    expect(keyFlashAt(KEY_FLASH_MS)).toBeNull();
    expect(keyFlashAt(-1)).toBeNull();
  });
});
