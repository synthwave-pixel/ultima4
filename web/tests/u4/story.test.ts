import { describe, expect, it } from 'vitest';
import { picture } from '../../src/data/images.ts';
import { K, Pad } from '../../src/game/io.ts';
import { readTitleExe, str } from '../../src/u4/data/titleExe.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { tellStory } from '../../src/u4/game/storyPages.ts';
import { flowText, printRows, StoryScreen } from '../../src/u4/game/storyScreen.ts';
import { pagePicture, storyArt } from '../../src/u4/ui/storyPicture.ts';
import { FakePlatform } from '../helpers.ts';
import { u4Files } from './helpers.ts';

const files = u4Files();
const t = readTitleExe(files.get('TITLE.EXE'));
const art = storyArt(files);

/** A pixel picture's 320 by 152 as drawn: its pixels, or null for any other picture. */
function shownPicture(res: Uint8Array, i: number): Uint8Array | null {
  const v = picture(res, i);
  if (!v || v.width !== 320 || v.height !== 152) return null;
  const out = new Uint8Array(320 * 152);
  for (let y = 0; y < 152; y++)
    for (let x = 0; x < 320; x++) out[y * 320 + x] = (v.pixels[y * v.stride + (x >> 1)] >> (x & 1 ? 0 : 4)) & 15;
  return out;
}

/**
 * The story told by `keys` (a key each wait): what each wait found - row 19's words, and how many 320 by 152 pictures
 * were drawn since the wait before, the last of them.
 */
function tell(keys: number[], enhanced = false) {
  const p = new FakePlatform();
  const g = new U4Game(loadU4Data(files), p);
  g.options.input = 'controller';
  g.options.tileSet = enhanced ? 'standard' : 'original';
  const waits: { row: string; pictures: number; last: Uint8Array | null }[] = [];
  let pictures = 0;
  let last: Uint8Array | null = null;
  p.fx.image = (res, i) => {
    const shown = shownPicture(res, i);
    if (shown) {
      pictures++;
      last = shown;
    }
  };
  let n = 0;
  p.next = () => {
    waits.push({ row: p.rows[19].join('').trimEnd(), pictures, last });
    pictures = 0;
    if (n >= keys.length) throw new Error('spent');
    return keys[n++];
  };
  return { g, p, waits, run: () => tellStory(g, t, new StoryScreen(g)), shown: () => last };
}

const firstLine = (page: number): string =>
  str(t, 0x1d + page)
    .split('\n')[0]
    .trimEnd();
const same = (a: Uint8Array | null, page: number): boolean => !!a && a.every((v, i) => v === pagePicture(art, page).pixels[i]);

describe('the story’s pages (C_2883), by controller alone', () => {
  it('tells the 24 pages, a key a page, each under its picture', async () => {
    const s = tell(Array<number>(24).fill(Pad.A));
    await s.run();
    expect(s.waits.map((w) => w.row)).toEqual(Array.from({ length: 24 }, (_, i) => firstLine(i)));
    for (const page of [0, 6, 11, 15, 17, 20, 21, 23]) expect(same(s.waits[page].last, page), `page ${page}`).toBe(true);
  });

  it('goes on with Right, back with Left; the first page stays', async () => {
    const s = tell([K.Left, K.Right, K.Right, K.Left, Pad.B]);
    await s.run();
    expect(s.waits.map((w) => w.row)).toEqual([firstLine(0), firstLine(0), firstLine(1), firstLine(2), firstLine(1)]);
    expect(s.waits[1].pictures).toBe(0); // Left at the first: nothing drawn again
  });

  it('raises the gate on page 4 and sinks it on page 6; gone back to, a page’s picture at once', async () => {
    const s = tell([Pad.A, Pad.A, Pad.A, Pad.A, Pad.A, Pad.A, K.Left, K.Left, Pad.B]);
    await s.run();
    expect(s.waits[3].pictures).toBeGreaterThanOrEqual(24); // the gate rising, step by step
    expect(same(s.waits[3].last, 3)).toBe(true);
    expect(s.waits[5].pictures).toBeGreaterThanOrEqual(24); // and sinking
    expect(same(s.waits[5].last, 5)).toBe(true);
    expect(s.waits[7].pictures).toBe(1); // back to page 6: its picture, no steps
    expect(same(s.waits[7].last, 5)).toBe(true);
    expect(same(s.waits[8].last, 4)).toBe(true);
  });

  it('leaves for the gypsy’s table with B', async () => {
    const s = tell([Pad.A, Pad.A, Pad.B]);
    await s.run();
    expect(s.waits).toHaveLength(3);
    expect(same(s.shown(), 23)).toBe(true);
    expect(s.p.rows[19].join('').trim()).toBe('');
  });

  it('leaves for the gypsy’s table with Escape too', async () => {
    const s = tell([Pad.A, K.Escape]);
    await s.run();
    expect(s.waits).toHaveLength(2);
    expect(same(s.shown(), 23)).toBe(true);
  });

  it('in Enhanced reads a page a step at a time; Left onto the page before lands on its last step', async () => {
    const s = tell([Pad.A, Pad.A, K.Left, K.Left, Pad.A, Pad.A, Pad.B], true);
    // Each page two steps (paragraphs), 0 and 1.
    let at = 0;
    const steps: string[] = [];
    s.p.fx.prose = () => {
      at = 0;
      return true;
    };
    s.p.fx.proseMore = () => at < 1;
    s.p.fx.proseNext = () => `step ${++at}`;
    s.p.fx.proseBack = () => (at > 0 ? `step ${--at}` : null);
    const next = s.p.next!;
    s.p.next = () => {
      steps.push(`${s.waits.length}:${at}`);
      return next();
    };
    await s.run();
    // Page 0 step 0, step 1; page 1 step 0; Left: page 0 at its last step, 1; Left: its step 0; on: 1; on: page 1, 0.
    expect(steps).toEqual(['0:0', '1:1', '2:0', '3:1', '4:0', '5:1', '6:0']);
  });

  it('in Enhanced sets each page by fx.prose in the band: the picture’s rows lit first, nothing printed', async () => {
    const s = tell([Pad.A, Pad.A, Pad.B], true);
    const events: string[] = [];
    s.p.draw.fill = (x1, y1, x2, y2) => void events.push(`fill ${x1},${y1},${x2},${y2} ${s.p.draw.pen}`);
    s.p.fx.prose = (texts) => {
      events.push(`prose ${texts[0]}`);
      return true;
    };
    s.p.fx.proseMore = () => false;
    await s.run();
    const proses = events.filter((e) => e.startsWith('prose'));
    expect(proses.slice(0, 3)).toEqual([0, 1, 2].map((i) => `prose ${flowText(str(t, 0x1d + i))}`));
    const first = events.indexOf(proses[0]);
    expect(events.slice(0, first)).toContain('fill 0,0,319,151 1');
    expect(s.waits.every((w) => w.row === '')).toBe(true);
  });
});

describe('a page printed as C_271D printed it (printRows)', () => {
  it('prints a line to a row from row 19, a 40-letter last line without scrolling the screen', () => {
    const p = new FakePlatform();
    const g = new U4Game(loadU4Data(files), p);
    g.text.select(0);
    g.text.setWindow(0, 0, 0, 0x27, 0x18);
    g.text.moveTo(0, 18);
    g.print('above');
    const line = (c: string): string => c.repeat(40);
    printRows(g, ['a', 'b', 'c', 'd', 'e', 'f'].map(line).join('\n'));
    expect(p.rows[18].join('').trimEnd()).toBe('above');
    expect(p.rows.slice(19).map((r) => r.join(''))).toEqual(['a', 'b', 'c', 'd', 'e', 'f'].map(line));
  });
});

describe('1985’s words as prose (flowText)', () => {
  it('runs the lines together, joins a word broken at a line’s end, keeps lines set apart as paragraphs', () => {
    expect(flowText(str(t, 0x1e))).toContain('country_side');
    expect(flowText(str(t, 0x1e))).not.toContain('\n');
    expect(flowText(str(t, 0x26)).split('\n')).toEqual([
      'The script on the cover of the first book is arcane but readable.  The title is:',
      'The History of Britannia',
      'as told by',
      'Kyle the Younger',
    ]);
    expect(flowText(str(t, 0x29))).toBe('(You read the Book of History)');
    expect(flowText(str(t, 0x1d)).startsWith('The day is warm')).toBe(true);
  });
});
