import { describe, expect, it } from 'vitest';
import { SPEED_INFO, speakerEdges, speakerLength, speakerSound, type SpeakerSound } from '../../src/u4/audio/speaker.ts';

/**
 * 1985's PC speaker sounds as DOSBox runs them at its default speed (docs/u4-sound-audit.md 2.1): each routine's
 * length and pitch from its loop counts, within a few per cent of the audit's table. No game files.
 */

/**
 * The half-waves (s): the time between each switch of the speaker and the next - but the last, where the routine left
 * the speaker on and put it back at rest at once (a few instructions on, no wave).
 */
function halves(sound: SpeakerSound, arg?: number): number[] {
  const e = speakerEdges(sound, arg);
  const h = e.slice(1).map((x, i) => x.at - e[i].at);
  return h.length && h[h.length - 1] < 5e-6 ? h.slice(0, -1) : h;
}
/** The pitch of a half-wave of `s` seconds. */
const hz = (s: number): number => 1 / (2 * s);
const mean = (a: number[]): number => a.reduce((x, y) => x + y, 0) / a.length;
/** Within `pct` per cent of `want`. */
function near(got: number, want: number, pct = 5): void {
  expect(Math.abs(got - want) / want, `${got} against ${want}`).toBeLessThanOrEqual(pct / 100);
}

describe('1985’s speaker at DOSBox’s speed', () => {
  it('takes speed_info as the calibration loop counts it there', () => {
    expect(SPEED_INFO).toBe(16);
  });

  it('clicks once for a step, a pulse of 50 loops; twice 3 ms apart when asked twice', () => {
    const one = speakerEdges({ routine: 0 });
    expect(one.map((e) => e.level)).toEqual([1, 0]);
    near(one[1].at - one[0].at, 34e-6, 5);
    const two = speakerEdges({ routine: 0 }, 2);
    expect(two.map((e) => e.level)).toEqual([1, 0, 1, 0]);
    near(two[2].at - two[0].at, 3e-3, 5);
  });

  it('buzzes Blocked! at 77 Hz for 0.1 s, and What? at 209 Hz before it', () => {
    const b = halves({ routine: 1 });
    expect(b.length).toBeGreaterThanOrEqual(14);
    near(hz(mean(b)), 77.3);
    near(speakerLength({ routine: 1 }), 0.103);
    const w = halves({ routine: 2 });
    near(hz(w[0]), 209);
    near(speakerLength({ routine: 2 }), 0.218);
  });

  it('sweeps the cannon down from 9 kHz to 184 Hz in 0.35 s', () => {
    const h = halves({ routine: 3 });
    // BL 5's half-wave (8.8 kHz) leaves the speaker at rest, as it was: the first heard is BL 6's.
    near(hz(h[0]), 7390, 3);
    near(hz(h[h.length - 1]), 184);
    near(speakerLength({ routine: 3 }), 0.349);
  });

  it('holds the party’s attack 87 ms, then sweeps it up 184 to 366 Hz, 0.35 s in all', () => {
    const e = speakerEdges({ routine: 4 });
    near(e[0].at, 0.087);
    const h = halves({ routine: 4 });
    near(hz(h[0]), 184);
    near(hz(h[h.length - 1]), 366);
    near(speakerLength({ routine: 4 }), 0.349);
  });

  it('sweeps a foe’s attack down 244 to 122 Hz in 0.39 s, and the alert up from 366 Hz in 0.09 s', () => {
    const f = halves({ routine: 5 });
    near(hz(f[0]), 244);
    near(hz(f[f.length - 1]), 122);
    near(speakerLength({ routine: 5 }), 0.393);
    const a = halves({ routine: 8 });
    near(hz(a[0]), 366);
    expect(hz(a[a.length - 1])).toBeGreaterThan(20000);
    near(speakerLength({ routine: 8 }), 0.0886);
  });

  it('hisses damage about 2 kHz for 0.07 s, and a member’s hurt about 360-730 Hz for 0.26 s', () => {
    const d = halves({ routine: 6 });
    expect(d.length).toBeGreaterThan(200);
    expect(hz(mean(d))).toBeGreaterThan(1500);
    expect(hz(mean(d))).toBeLessThan(2500);
    const dl = speakerLength({ routine: 6 });
    expect(dl).toBeGreaterThan(0.06);
    expect(dl).toBeLessThan(0.08);
    const f = halves({ routine: 7 });
    for (const x of f) {
      expect(hz(x)).toBeGreaterThan(355);
      expect(hz(x)).toBeLessThan(740);
    }
    const fl = speakerLength({ routine: 7 });
    expect(fl).toBeGreaterThan(0.24);
    expect(fl).toBeLessThan(0.29);
  });

  it('warbles a spell’s effect, 2544 waves at 3000/(16x+24) kHz', () => {
    for (const [x, seconds] of [
      [0x60, 1.33],
      [0x79, 1.67],
      [0x80, 1.77],
      [0xa0, 2.2],
      [0xc0, 2.63],
      [0xff, 3.5],
    ]) {
      const e = speakerEdges({ routine: 9 }, x);
      expect(Math.abs(e.length - 2 * 2544), `x=${x}`).toBeLessThanOrEqual(2);
      const period = (e[e.length - 1].at - e[0].at) / ((e.length - 1) / 2);
      near(1 / period, 3e6 / (16 * x + 24), 2);
      near(speakerLength({ routine: 9 }, x), seconds);
    }
    // The entry's own argument stands over the call's.
    expect(speakerLength({ routine: 9, arg: 0xc0 }, 0x60)).toBe(speakerLength({ routine: 9 }, 0xc0));
  });

  it('casts x notes of forty half-waves each, 184-366 Hz, some 80 ms a note', () => {
    for (const [x, seconds] of [
      [5, 0.41],
      [45, 3.7],
    ]) {
      const h = halves({ routine: 10 }, x);
      for (const s of h) {
        expect(hz(s)).toBeGreaterThan(180);
        expect(hz(s)).toBeLessThan(370);
      }
      near(speakerLength({ routine: 10 }, x), seconds, 12);
    }
  });

  it('drowns down 487 to 163 Hz, and the twister up again, 5.2 s each', () => {
    const d = halves({ routine: 11 });
    near(hz(d[0]), 487);
    near(hz(d[d.length - 1]), 163);
    near(speakerLength({ routine: 11 }), 5.23);
    const t = halves({ routine: 12 });
    near(hz(t[0]), 163);
    near(hz(t[t.length - 1]), 480);
    near(speakerLength({ routine: 12 }), 5.2);
  });

  it('clicks the shake as its lines scroll, eight scrolls', () => {
    const len = speakerLength('shake');
    expect(len).toBeGreaterThan(0.015);
    expect(len).toBeLessThan(0.04);
    expect(speakerEdges('shake').length).toBeGreaterThan(300);
  });

  it('crackles the dissolve thicker as the logo comes, about 1.7 s', () => {
    const len = speakerLength('dissolve');
    expect(len).toBeGreaterThan(1.4);
    expect(len).toBeLessThan(2.2);
    const at = speakerEdges('dissolve').map((e) => e.at);
    const first = at.filter((t) => t < len / 4).length;
    const last = at.filter((t) => t >= (3 * len) / 4).length;
    expect(last).toBeGreaterThan(first * 2);
  });
});

describe('speakerSound', () => {
  it('renders 44.1 kHz samples of the routine and the cone settling 10 ms after', () => {
    for (const s of [{ routine: 0 }, { routine: 1 }, { routine: 6 }, { routine: 9, arg: 0x60 }, 'shake'] as SpeakerSound[]) {
      const pcm = speakerSound(s);
      expect(pcm).not.toBeNull();
      const want = Math.ceil((speakerLength(s) + 0.01) * 44100);
      // A noise is drawn afresh each time: its length too, within a few per cent.
      if (s === 'shake' || (typeof s === 'object' && s.routine === 6)) near(pcm!.length, want, 12);
      else expect(Math.abs(pcm!.length - want)).toBeLessThanOrEqual(1);
      expect(pcm!.every((x) => Number.isFinite(x) && Math.abs(x) <= 1)).toBe(true);
      expect(pcm!.some((x) => Math.abs(x) > 0.05)).toBe(true);
    }
  });

  it('keeps a routine with no chance in it, and draws a noise afresh', () => {
    expect(speakerSound({ routine: 1 })).toBe(speakerSound({ routine: 1 }));
    expect(speakerSound({ routine: 6 })).not.toBe(speakerSound({ routine: 6 }));
  });

  it('is none for a routine past the table', () => {
    expect(speakerSound({ routine: 13 })).toBeNull();
    expect(speakerSound({ routine: -1 })).toBeNull();
  });
});
