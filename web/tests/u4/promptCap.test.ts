import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { Colour } from '../../src/ui/colours.ts';
import { drawEnhancedFrame, printPrompt } from '../../src/u4/game/enhanced.ts';
import type { U4Game } from '../../src/u4/game/game.ts';
import { promptKey } from '../../src/u4/game/keyboardPad.ts';
import { U4_OWN } from '../../src/u4/ui/fonts.ts';
import { FakePlatform } from '../helpers.ts';
import { memoryStore, party } from './magicHelpers.ts';

/**
 * Batch 3, item 2 (plan 2026-11-23-u4-flashes-panel): the command prompt in Enhanced is Ultima V's - the border's cap in
 * its blue, joined to the frame (frame.ts commandPrompt) - and a cursor turns after it while a key is waited for
 * (input.ts rawKey). Retro keeps 1985's white arrow and no cursor.
 */

beforeEach(memoryStore);
afterEach(() => useStore());

interface Cell {
  ch: string;
  font: number;
  fg: number;
  cap: number;
}
const cell = (g: U4Game, column: number, row: number): Cell => (g.text as unknown as { cells: Cell[][] }).cells[row][column];

/** The log selected at its first row, in either interface. */
function atLog(tileSet: 'standard' | 'original'): { g: U4Game; p: FakePlatform; row: number } {
  const { g, p } = party();
  g.options.tileSet = tileSet;
  drawEnhancedFrame(g); // the windows laid out (the frame's drawing alone is Enhanced's; the log's place serves)
  const t = g.text;
  t.select(2);
  t.moveTo(0, 0);
  return { g, p, row: t.win.top };
}

describe('the prompt (enhanced.ts printPrompt)', () => {
  it('in Enhanced: the border’s cap in its blue at the log’s first column, the cursor after it', () => {
    const { g, row } = atLog('standard');
    printPrompt(g);
    const c = cell(g, 24, row);
    expect([c.ch.charCodeAt(0), c.cap, c.fg]).toEqual([2, 2, Colour.blue]);
    expect(g.text.win.x).toBe(1);
    expect(g.text.win.fg).toBe(Colour.brightWhite); // the window's own colour back
  });

  it('in Retro: 1985’s arrow in Ultima IV’s own lettering, no cap', () => {
    const { g, row } = atLog('original');
    printPrompt(g);
    const c = cell(g, 24, row);
    expect([c.ch.charCodeAt(0), c.cap, c.font]).toEqual([0x10, 0, U4_OWN]);
    expect(g.text.font).toBe(0);
  });
});

describe('the cursor at a prompt (keyboardPad.ts promptKey)', () => {
  /** A key waited for over `idles` idles: the glyphs drawn at the cursor's cell each time, and the key read. */
  async function waited(
    tileSet: 'standard' | 'original',
    idles: number,
    cursor = true,
  ): Promise<{ drawn: number[]; key: number; x: number; log: string }> {
    const { g, p, row } = atLog(tileSet);
    printPrompt(g);
    const before = p.log.length;
    const drawn: number[] = [];
    let n = 0;
    const wait = async (idle: () => void | Promise<void>): Promise<number> => {
      for (let i = 0; i < idles; i++) {
        await idle();
        drawn.push(cell(g, 25, row).ch.charCodeAt(0));
      }
      return n++ === 0 ? Pad.A : 0;
    };
    p.waitKey = wait as unknown as FakePlatform['waitKey'];
    const key = await promptKey(g, () => {}, cursor);
    drawn.push(cell(g, 25, row).ch.charCodeAt(0));
    return { drawn, key, x: g.text.win.x, log: p.log.slice(before) };
  }

  it('in Enhanced turns through Ultima V’s four frames, the cursor standing, and is rubbed out by the key', async () => {
    const { drawn, key, x } = await waited('standard', 5);
    expect(drawn).toEqual([5, 6, 7, 8, 5, 0x20]);
    expect(key).toBe(Pad.A);
    expect(x).toBe(1);
  });

  it('prints nothing where no idle came (a key at once): no space in the log', async () => {
    const { drawn, log } = await waited('standard', 0);
    expect(drawn).toEqual([0x20]); // the cell as it was: empty
    expect(log).toBe('');
  });

  it('turns one space after the last word where the wait begins a line, and puts the text’s cursor back (the shrine’s)', async () => {
    // A play-test of 2026-12-09: the cursor at the start of the empty line below looked like nothing, half under the frame.
    const { g, p, row } = atLog('standard');
    g.print('vision!\n');
    const seen: number[] = [];
    let n = 0;
    p.waitKey = (async (idle: () => void) => {
      idle();
      seen.push(cell(g, 24 + 8, row).ch.charCodeAt(0), cell(g, 24, row + 1).ch.charCodeAt(0));
      return n++ === 0 ? Pad.A : 0;
    }) as unknown as FakePlatform['waitKey'];
    await promptKey(g, () => {});
    expect(seen).toEqual([5, 0x20]);
    expect(cell(g, 24 + 8, row).ch).toBe(' ');
    expect([g.text.win.x, g.text.win.y]).toEqual([0, row + 1 - g.text.win.top]);
  });

  it('turns at the start of the line where the line above leaves no room', async () => {
    const { g, p, row } = atLog('standard');
    const width = g.text.win.right - g.text.win.left + 1;
    g.print(`${'x'.repeat(width - 1)}\n`);
    const seen: number[] = [];
    let n = 0;
    p.waitKey = (async (idle: () => void) => {
      idle();
      seen.push(cell(g, 24, row + 1).ch.charCodeAt(0));
      return n++ === 0 ? Pad.A : 0;
    }) as unknown as FakePlatform['waitKey'];
    await promptKey(g, () => {});
    expect(seen).toEqual([5]);
  });

  it('in Retro draws no cursor, as 1985', async () => {
    const { drawn } = await waited('original', 3);
    expect(drawn).toEqual([0x20, 0x20, 0x20, 0x20]);
  });

  it('draws none where its caller asks none (Ztats’ pages)', async () => {
    const { drawn } = await waited('standard', 2, false);
    expect(drawn).toEqual([0x20, 0x20, 0x20]);
  });
});
