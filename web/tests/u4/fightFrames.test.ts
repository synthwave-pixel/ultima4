import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useStore } from '../../src/game/keyStore.ts';
import { useSaves } from '../../src/game/saveCodec.ts';
import { ultima4Saves } from '../../src/u4/game/saves.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { AVATAR_FRAMES } from '../../src/u4/game/viewArt.ts';
import { animateFoes } from '../../src/u4/game/view.ts';
import { readShrineMap } from '../../src/u4/data/combatMaps.ts';
import type { ShrineView } from '../../src/u4/game/shrine.ts';
import { field, ORC } from './fightHelpers.ts';
import { memoryStore } from './magicHelpers.ts';
import { data, seen } from './viewHelpers.ts';

beforeEach(() => {
  memoryStore();
  useSaves(ultima4Saves);
});
afterEach(() => useStore());

// A play-test of 2026-12-09: "I'm in combat right now and it appears that the figures aren't animating." The foes' frames
// and the party's walk go on in a fight as they do out of one (view.ts animateCreatures, viewArt.ts PartyWalk).

const MIMIC = 0xac;
const CHEST = 0x3c;

describe('a fight’s figures animate', () => {
  it('turns each foe through its frames, its own kind always, and leaves a mimic hidden as a chest', () => {
    const foes = [
      { tile: ORC, base: ORC, x: 5, y: 2, prevX: 5, prevY: 2, hp: 10, asleep: false },
      { tile: CHEST, base: MIMIC, x: 6, y: 2, prevX: 6, prevY: 2, hp: 10, asleep: false },
    ];
    const shown = new Set<number>();
    let r = 7;
    for (let i = 0; i < 40; i++) {
      animateFoes(foes, (m) => (r = (r * 37 + 11) & 0xff) & m);
      shown.add(foes[0].tile);
      expect(foes[0].tile & ~3).toBe(ORC);
      expect(foes[1].tile).toBe(CHEST);
    }
    expect(shown.size).toBeGreaterThan(1);
  });

  it('draws the foes and the party in more than one frame while a key is waited for, the game’s dice untouched', async () => {
    const f = field([[5, 2]], 2);
    const s = seen();
    s.g.s = f.g.s;
    s.g.battle = f.b;
    let dice = 0;
    s.g.random = () => (dice++, 100);
    const play = new U4Play(s.g);
    await play.run().catch((e: unknown) => {
      if (!(e instanceof Error) || !/ran out of keys/.test(e.message)) throw e;
    });
    const idle = (play as unknown as { idle(): void }).idle.bind(play);
    const foe = new Set<number>();
    const avatar = new Set<number>();
    const companion = new Set<number>();
    const before = dice;
    for (let i = 0; i < 60; i++) {
      idle();
      foe.add(s.at(5, 2).tile);
      avatar.add(s.at(2, 5).tile);
      companion.add(s.at(2, 6).tile);
    }
    expect(dice).toBe(before);
    expect(foe.size).toBeGreaterThan(1);
    expect([...avatar].sort()).toEqual([...AVATAR_FRAMES].sort());
    expect(companion.size).toBe(2);
  });
});

// A play-test of 2026-12-09: "when my character goes into the shrine, it's not animating."
describe('a shrine’s Avatar', () => {
  it('walks in place in Remastered, as out in Britannia, while a key is waited for', async () => {
    const s = seen();
    Object.assign(s.g.s, { x: 0x40, y: 0x40, location: 0, transport: 0x1f });
    const play = new U4Play(s.g);
    await play.run().catch((e: unknown) => {
      if (!(e instanceof Error) || !/ran out of keys/.test(e.message)) throw e;
    });
    const inside = play as unknown as { shrineView: ShrineView; idle(): void };
    inside.shrineView.show(readShrineMap(data.files.get('SHRINE.CON')));
    const avatar = new Set<number>();
    for (let i = 0; i < 40; i++) {
      inside.idle();
      avatar.add(s.at(5, 6).tile);
    }
    expect([...avatar].sort()).toEqual([...AVATAR_FRAMES].sort());
  });
});
