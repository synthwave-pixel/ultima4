import { describe, expect, it } from 'vitest';
import { GameFiles } from '../../src/data/files.ts';
import type { Tiles } from '../../src/game/settings.ts';
import { Colour } from '../../src/ui/colours.ts';
import { colourRGBA, Framebuffer } from '../../src/ui/framebuffer.ts';
import { PERIOD_LOOKS } from '../../src/u4/ui/periodLooks.ts';
import { u4Files } from './helpers.ts';

/**
 * A fight's marks in a period look's colours (the owner's, 2026-12-15): the turn's outline, the arrows (attack, spell,
 * heal), Enhanced's burst over a hit and the warning badge were the EGA's - a white outline and red arrows on the //e's
 * green monitor. They are drawn through the look's lettering (Skin.text): the turn's outline in its state's colour as
 * the panel letters that member, the marks in the nearest the machine has, a pulse between two the same its half.
 */

const files = new GameFiles(
  u4Files()
    .names()
    .map((n) => [n, u4Files().get(n)]),
);
const fonts = [{ rows: new Uint8Array(128 * 8) }, { rows: new Uint8Array(128 * 8) }];

const textOf = (t: Tiles): Uint32Array => PERIOD_LOOKS[t]!.skin(files)!.text!;
/** RGBA in memory order at half its brightness, opaque. */
const half = (v: number): number => {
  const h = (sh: number): number => ((v >>> sh) & 0xff) >> 1;
  return (0xff000000 | (h(16) << 16) | (h(8) << 8) | h(0)) >>> 0;
};
const fb = (t: Tiles | null): Framebuffer => {
  const f = new Framebuffer(new Uint8Array(512 * 128), fonts);
  f.textInk = t ? textOf(t) : null;
  return f;
};
/** The colours a drawing left on the colour page, black apart. */
const drawn = (f: Framebuffer, draw: (f: Framebuffer) => void): Set<number> => {
  const before = f.hi[f.page].slice();
  draw(f);
  const out = new Set<number>();
  const page = f.hi[f.page];
  for (let i = 0; i < page.length; i++) if (page[i] !== before[i] && (page[i] & 0xffffff) !== 0) out.add(page[i]);
  return out;
};

describe("a fight's marks in a period look's colours", () => {
  it('outlines the turn in its state’s colour as the look letters it: the //e’s green, the C64’s own', () => {
    for (const c of [Colour.brightWhite, Colour.brightGreen, Colour.lavender, Colour.brightRed, Colour.brightYellow]) {
      expect(drawn(fb('apple2e'), (f) => f.marker(88, 88, f.inkRGBA(c)))).toEqual(new Set([textOf('apple2e')[c & 15]]));
      expect(drawn(fb('c64'), (f) => f.marker(88, 88, f.inkRGBA(c)))).toEqual(new Set([textOf('c64')[c & 15]]));
      expect(drawn(fb(null), (f) => f.marker(88, 88, f.inkRGBA(c)))).toEqual(new Set([colourRGBA(c)]));
    }
  });

  it('pulses the arrows between the nearest two of the machine’s colours, or one and its half where they are one', () => {
    const at = (t: Tiles | null, ms: number, mark: 'attack' | 'spell' | 'heal'): Set<number> =>
      drawn(fb(t), (f) => f.aim(88, 88, ms, mark));
    const green = textOf('apple2e')[15];
    expect(at('apple2e', 0, 'attack')).toEqual(new Set([green]));
    expect(at('apple2e', 500, 'attack')).toEqual(new Set([half(green)]));
    expect(at('apple2e', 0, 'spell')).toEqual(new Set([green]));
    const c64 = textOf('c64');
    expect(at('c64', 0, 'attack')).toEqual(new Set([c64[Colour.red]]));
    expect(at('c64', 500, 'attack')).toEqual(new Set([c64[6] /* brown */]));
    const cga = textOf('pc-cga');
    expect(at('pc-cga', 0, 'attack')).toEqual(new Set([cga[Colour.red]]));
    expect(at('pc-cga', 500, 'attack')).toEqual(new Set([half(cga[Colour.red])]));
    expect(at('pc-cga', 0, 'heal')).toEqual(new Set([cga[Colour.brightGreen]]));
    // The EGA's own (PC EGA, Remastered): as they were, a red.
    expect(at(null, 0, 'attack')).toEqual(new Set([(0xff000000 | (28 << 16) | (32 << 8) | 236) >>> 0]));
  });

  it('bursts and warns in the look’s colours: a monitor’s tint and its half, the C64’s red', () => {
    const green = textOf('apple2e')[15];
    const mono = new Set([green, half(green)]);
    for (const magic of [false, true]) for (const c of drawn(fb('apple2e'), (f) => f.burst(5, 5, 3, magic))) expect(mono).toContain(c);
    for (const c of drawn(fb('apple2e'), (f) => f.warn(88, 88))) expect(mono).toContain(c);
    expect(drawn(fb('c64'), (f) => f.burst(5, 5, 1, false))).toContain(textOf('c64')[Colour.red]);
    expect(drawn(fb('c64'), (f) => f.warn(88, 88))).toContain(textOf('c64')[Colour.red]);
  });
});
