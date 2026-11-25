import { describe, expect, it } from 'vitest';
import { readPicture } from '../../src/u4/data/pictures.ts';
import { readShapes, type Indexed } from '../../src/u4/data/shapes.ts';
import { readTitleExe } from '../../src/u4/data/titleExe.ts';
import { TitleView } from '../../src/u4/game/titleView.ts';
import { openingSteps, type Piece } from '../../src/u4/ui/opening.ts';
import { composeTitle, creatureFrame, viewPicture } from '../../src/u4/ui/titlePicture.ts';
import { u4Files } from './helpers.ts';

const files = u4Files();
const t = readTitleExe(files.get('TITLE.EXE'));
const art = { title: readPicture(files, 'TITLE', 'ega'), animate: readPicture(files, 'ANIMATE', 'ega'), tiles: readShapes(files, 'ega') };
const at = (p: Indexed, x: number, y: number): number => p.pixels[y * p.width + x];

/** A seeded byte. */
function bytes(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return (s >>> 16) & 0xff;
  };
}

interface Run {
  /** Each step: its piece and wait, and the screen as it then stood. */
  steps: { piece: Piece; ms: number; screen: Uint8Array }[];
  screen: Indexed;
  frames: number;
}

/** The opening run through; a key given back at step `cutAt`, if given. */
function run(cutAt = -1): Run {
  const screen: Indexed = { width: 320, height: 200, pixels: new Uint8Array(320 * 200), palette: art.title.palette };
  const gen = openingSteps(screen, art, t, new TitleView(t), bytes(7));
  const steps: Run['steps'] = [];
  let r = gen.next(false);
  while (!r.done) {
    steps.push({ ...r.value, screen: screen.pixels.slice() });
    r = gen.next(steps.length - 1 === cutAt);
  }
  return { steps, screen, frames: r.value };
}

const whole = run();

/** A screen black but for the view's D_3683 squares in the box, their water flowed `flow` rows. */
function viewInBox(flow: number): Uint8Array {
  const v = viewPicture(t.view, art.tiles, flow);
  const out = new Uint8Array(320 * 200);
  for (let y = 0; y < v.height; y++) out.set(v.pixels.subarray(y * v.width, (y + 1) * v.width), (104 + y) * 320 + 8);
  return out;
}
const pieces = (r: Run): Piece[] => r.steps.map((s) => s.piece).filter((p, i, all) => i === 0 || all[i - 1] !== p);
const of = (piece: Piece): Run['steps'] => whole.steps.filter((s) => s.piece === piece);
const shot = (pixels: Uint8Array): Indexed => ({ ...art.title, pixels });

describe("Ultima IV's opening (C_068C)", () => {
  it('draws 1985’s pieces in order', () => {
    expect(pieces(whole)).toEqual([
      'wait',
      'signature',
      'wait',
      'and',
      'wait',
      'line',
      'origin',
      'wait',
      'present',
      'wait',
      'ultima',
      'wait',
      'quest',
      'box',
      'creatures',
    ]);
    expect(of('signature')).toHaveLength(t.signature.length);
    expect([of('line').length, of('origin').length, of('present').length, of('ultima').length]).toEqual([152, 9, 5, 57]);
    expect([of('quest').length, of('box').length, of('creatures').length]).toEqual([6, 20, 32]);
  });

  it('raises Origin from the line: its first row first, just above it', () => {
    const first = whole.steps.indexOf(of('origin')[0]);
    const before = shot(whole.steps[first - 1].screen);
    const now = shot(whole.steps[first].screen);
    let drawn = 0;
    for (let x = 72; x < 240; x++) {
      expect(at(now, x, 29)).toBe(at(art.title, x, 21));
      if (at(art.title, x, 21)) drawn++;
      for (let y = 21; y < 29; y++) expect(at(now, x, y)).toBe(at(before, x, y));
    }
    expect(drawn).toBeGreaterThan(0);
  });

  it('brings "present" down from row 33: its last row first', () => {
    const first = shot(of('present')[0].screen);
    for (let x = 112; x < 232; x++) {
      expect(at(first, x, 33)).toBe(at(art.title, x, 4));
      for (let y = 34; y < 38; y++) expect(at(first, x, y)).toBe(0);
    }
    const third = shot(of('present')[2].screen);
    for (let x = 112; x < 232; x++) for (let k = 0; k < 3; k++) expect(at(third, x, 33 + k)).toBe(at(art.title, x, 2 + k));
  });

  it('opens "Quest of the Avatar" from its middle, row 86, up and down', () => {
    const first = shot(of('quest')[0].screen);
    const second = shot(of('quest')[1].screen);
    for (let x = 24; x < 288; x++) {
      expect(at(first, x, 85)).toBe(at(art.title, x, 81)); // the upper half's first row, just above the middle
      expect(at(first, x, 86)).toBe(at(art.title, x, 92)); // the lower half's last row, at the middle
      expect([at(second, x, 84), at(second, x, 85)]).toEqual([at(art.title, x, 81), at(art.title, x, 82)]);
      expect([at(second, x, 86), at(second, x, 87)]).toEqual([at(art.title, x, 91), at(art.title, x, 92)]);
    }
  });

  it('flows the water in the box as it unrolls', () => {
    const box = of('box');
    const water = t.view.findIndex((sq) => sq <= 2); // the first square of water
    const [sx, sy] = [8 + (water % 19) * 16, 104 + Math.floor(water / 19) * 16];
    const square = (p: Indexed): number[] => {
      const out: number[] = [];
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) out.push(at(p, sx + x, sy + y));
      return out;
    };
    const flowed = (n: number): number[] => square(shot(viewInBox(n)));
    // Twenty steps, a flow each (C_034D): the water's rows run down twenty, and differ from where they began.
    expect(square(shot(box.at(-1)!.screen))).toEqual(flowed(20));
    expect(flowed(20)).not.toEqual(flowed(0));
  });

  it('is cut short in the creatures’ coming: one more frame, then the title (1985: loc_A = 32)', () => {
    const at0 = whole.steps.indexOf(of('creatures')[0]);
    const cut = run(at0);
    expect(cut.frames).toBe(2);
    expect(cut.steps).toHaveLength(at0 + 1);
  });

  it('is cut short in the box: its last step at once, then the creatures whole', () => {
    const at0 = whole.steps.indexOf(of('box')[0]);
    const cut = run(at0);
    expect(cut.steps).toHaveLength(at0 + 1);
    expect(cut.frames).toBe(1);
  });

  it('dissolves Ultima IV in: little of it at the first pass, all of it at the last, nothing but its own pixels', () => {
    const lit = (p: Indexed): number => {
      let n = 0;
      for (let y = 38; y < 79; y++) for (let x = 40; x < 280; x++) if (at(art.title, x, y) && at(p, x, y) === at(art.title, x, y)) n++;
      return n;
    };
    const all = lit(art.title);
    const passes = of('ultima');
    expect(lit(shot(passes[0].screen))).toBeLessThan(all / 10);
    const last = shot(passes.at(-1)!.screen);
    expect(lit(last)).toBe(all);
    // Every pass's pixels gathered and asked of once (an expect per pixel was some 400,000 of them).
    const foreign: string[] = [];
    passes.forEach((p, i) => {
      const s = shot(p.screen);
      for (let y = 38; y < 79; y++)
        for (let x = 40; x < 280; x++) {
          const v = at(s, x, y);
          if (v !== 0 && v !== at(art.title, x, y)) foreign.push(`pass ${i} (${x}, ${y}): ${v}`);
        }
    });
    expect(foreign).toEqual([]);
  });

  it('unrolls the box from its middle, the view in it', () => {
    const box = of('box');
    const first = shot(box[0].screen);
    for (let y = 96; y < 192; y++) for (let x = 0; x < 320; x++) if (x < 152 || x > 167) expect(at(first, x, y)).toBe(0);
    const last = shot(box.at(-1)!.screen);
    const square = art.tiles[t.view[0]];
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) expect(at(last, 8 + x, 104 + y)).toBe(at(square, x, y));
    for (let x = 0; x < 320; x++) expect(at(last, x, 96)).toBe(at(art.title, x, 96)); // the box's border
  });

  it('ends as the title whole, the creatures in their 32nd frames', () => {
    const title = composeTitle(art.title, t);
    for (let y = 32; y < 104; y++) for (let x = 0; x < 320; x++) expect(at(whole.screen, x, y)).toBe(at(title, x, y));
    for (let y = 184; y < 200; y++) for (let x = 0; x < 320; x++) expect(at(whole.screen, x, y)).toBe(at(title, x, y));
    const daemon = creatureFrame(art.animate, t, false, t.daemonFrames[31]);
    const dragon = creatureFrame(art.animate, t, true, t.dragonFrames[31]);
    for (let y = 0; y < 32; y++)
      for (let x = 0; x < 48; x++) {
        expect(at(whole.screen, x, y)).toBe(at(daemon, x, y));
        expect(at(whole.screen, 272 + x, y)).toBe(at(dragon, x, y));
      }
    expect(whole.frames).toBe(32);
  });

  it('is cut short by a key: nothing more waited, the same title at the end', () => {
    const cut = run(0);
    expect(cut.steps).toHaveLength(1);
    const title = composeTitle(art.title, t);
    for (let y = 32; y < 104; y++) for (let x = 0; x < 320; x++) expect(at(cut.screen, x, y)).toBe(at(title, x, y));
    expect(cut.frames).toBe(1);
  });
});
