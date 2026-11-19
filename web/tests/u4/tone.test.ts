import { describe, expect, it } from 'vitest';
import { dungeonTone, OVERWORLD, SHRINE } from '../../src/game/chromeTone.ts';
import { u4ChromeTone } from '../../src/u4/game/tone.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import type { ShrineView } from '../../src/u4/game/shrine.ts';
import { field } from './fightHelpers.ts';
import { seen } from './viewHelpers.ts';

/** The frame's tone by Ultima IV's places (tone.ts), in Ultima V's tones (game/chromeTone.ts). */
describe("the frame's tone where the party is", () => {
  const at = (location: number, z = 0) => {
    const { g } = seen();
    Object.assign(g.s, { location, z });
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
});
