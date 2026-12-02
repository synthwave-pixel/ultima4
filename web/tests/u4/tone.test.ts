import { describe, expect, it } from 'vitest';
import { dungeonTone, OVERWORLD, SHRINE } from '../../src/game/chromeTone.ts';
import { COPPER, inTone, TITLE_BASE, u4ChromeTone } from '../../src/u4/game/tone.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import type { ShrineView } from '../../src/u4/game/shrine.ts';
import { field } from './fightHelpers.ts';
import { seen } from './viewHelpers.ts';

/** The frame's tone by Ultima IV's places (tone.ts), in Ultima V's tones (game/chromeTone.ts). */
describe("the frame's tone where the party is", () => {
  const at = (location: number, z = 0) => {
    const { g } = seen();
    Object.assign(g.s, { location, z });
    g.inPlay = true;
    return g;
  };

  it('is the overworld’s blue in Britannia, at every hour (1985 has none)', () => {
    expect(u4ChromeTone(at(0))).toEqual(OVERWORLD);
  });

  it('is copper in a castle, a town or a village (no Shadowlords)', () => {
    expect(u4ChromeTone(at(1))).toBeNull(); // Lord British's castle
    expect(u4ChromeTone(at(5))).toBeNull(); // a town
    expect(u4ChromeTone(at(0x10))).toBeNull(); // a village
  });

  it('is a dungeon’s grey by its level, the Abyss’s too', () => {
    expect(u4ChromeTone(at(0x11, 0))).toEqual(dungeonTone(0));
    expect(u4ChromeTone(at(0x11, 3))).toEqual(dungeonTone(3));
    expect(u4ChromeTone(at(0x18, 7))).toEqual(dungeonTone(7));
  });

  it('is where a fight is fought: Britannia’s blue on its grass, a dungeon’s grey in its rooms', () => {
    const f = field([[5, 2]]);
    f.g.inPlay = true;
    f.g.s.location = 0;
    expect(u4ChromeTone(f.g)).toEqual(OVERWORLD);
    Object.assign(f.g.s, { location: 0x12, z: 2 });
    expect(u4ChromeTone(f.g)).toEqual(dungeonTone(2));
  });

  it('is gold while a shrine is shown, and Britannia’s again after', () => {
    const g = at(0);
    g.chromePlace = 'shrine';
    expect(u4ChromeTone(g)).toEqual(SHRINE);
    g.chromePlace = null;
    expect(u4ChromeTone(g)).toEqual(OVERWORLD);
    // The play screen's shrine view says so as it shows SHRINE.CON and gives the view back.
    const view = (new U4Play(g) as unknown as { shrineView: ShrineView }).shrineView;
    view.show(new Uint8Array(121).fill(0x16));
    expect(u4ChromeTone(g)).toEqual(SHRINE);
    expect(g.chromePlace).toBe('shrine');
    view.show(null);
    expect(g.chromePlace).toBeNull();
    expect(u4ChromeTone(g)).toEqual(OVERWORLD);
  });

  it('is grey before play, at the title and a new character’s questions, whose own boxes are blue over it (the owner’s, 2026-12-01)', () => {
    const { g } = seen();
    g.inPlay = false;
    expect(u4ChromeTone(g)).toEqual(TITLE_BASE);
    expect(TITLE_BASE.sat).toBe(0);
    g.inPlay = true;
    expect(u4ChromeTone(g)).toEqual(OVERWORLD);
  });
});

describe('a dialog in a tone of its own (tone.ts inTone)', () => {
  it('frames each box asked within it in its tone, and leaves the screen’s own frame and what follows as they were', async () => {
    const { g } = seen();
    const calls: unknown[][] = [];
    const chrome = (...a: unknown[]): void => void calls.push(a);
    g.draw.chrome = chrome;
    const box: [number, number, number, number] = [1, 2, 3, 4];
    const said = await inTone(g, COPPER, async () => {
      g.draw.chrome?.(true, 0, box, OVERWORLD);
      g.draw.chrome?.(true, 3);
      return 'chosen';
    });
    expect(said).toBe('chosen');
    expect(calls).toEqual([
      [true, 0, box, COPPER],
      [true, 3, undefined, undefined],
    ]);
    g.draw.chrome?.(true, 0, box, OVERWORLD);
    expect(calls[2]).toEqual([true, 0, box, OVERWORLD]);
  });
});
