import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { readCombatMap } from '../../src/u4/data/combatMaps.ts';
import { enter } from '../../src/u4/game/town.ts';
import { ASLEEP_ART, CORPSE_ART, drawSquares } from '../../src/u4/game/viewArt.ts';
import { field } from './fightHelpers.ts';
import { steps } from './helpers.ts';
import { memoryStore } from './magicHelpers.ts';
import { testArt } from './remasteredHelpers.ts';
import { drawOnce, seen, type Seen } from './viewHelpers.ts';

/**
 * Ultima IV's one sleeper (TIL_38) in Remastered, by where it lies (the owner, 2026-11-28: the figure in a bed only
 * in a bed): in a town's or inn's bed Ultima V's sleeper in its bed (0x11A); a member asleep off a bed - in a fight,
 * at camp - Ultima V's body asleep (0x11E, its combat's putToSleep); on a dungeon room's floor, where no bed stands,
 * Ultima V's corpse (0x11F).
 */

beforeEach(memoryStore);
afterEach(() => useStore());

const r = testArt();
const art = (t: number): number => r.tileOf[t];
const SLEEPER = 0x38;
const IN_BED = 0x11a;

/** A fight of two members in Remastered, `asleep` the members asleep; the view drawn once. */
async function fightWith(asleep: number[], location = 0): Promise<Seen> {
  const f = field([[8, 2]], 2);
  asleep.forEach((i) => (f.g.s.members[i].status = 'S'));
  f.g.s.location = location;
  const s = seen();
  s.g.s = f.g.s;
  s.g.battle = f.b;
  await drawOnce(s);
  return s;
}

describe('the sleeper, by where it lies (Remastered)', () => {
  it('knows Ultima V’s tiles: the sleeper in its bed, the body asleep, the corpse', () => {
    expect(art(SLEEPER)).toBe(IN_BED);
    expect([ASLEEP_ART, CORPSE_ART]).toEqual([0x11e, 0x11f]);
  });

  it('a companion asleep in a fight: the body asleep over the field, undressed; the one awake not', async () => {
    const s = await fightWith([1]);
    const sleeper = s.at(2, 6);
    expect(sleeper.tile).toBe(ASLEEP_ART);
    expect(sleeper.ground).toBe(art(0x04));
    expect(sleeper.dress).toBeNull();
    expect(s.at(2, 5).tile).not.toBe(ASLEEP_ART);
  });

  it('the Avatar asleep in a fight: the body asleep, not the Avatar’s figure nor the bed', async () => {
    const s = await fightWith([0]);
    expect(s.at(2, 5).tile).toBe(ASLEEP_ART);
  });

  it('a body on a dungeon room’s floor (Covetous’s, Shame’s): the corpse, not the bed; above ground the bed', () => {
    for (const [location, want] of [
      [0x11, CORPSE_ART],
      [0x00, IN_BED],
    ] as const) {
      const s = seen();
      s.g.s.location = location;
      const ground = new Uint8Array(121).fill(0x16);
      ground[3 * 11 + 7] = SLEEPER;
      drawSquares(s.g, {
        shown: ground,
        ground,
        terrain: null,
        map: 0,
        origin: null,
        wrap: 0,
        scene: 'room',
        movers: new Map(),
        party: null,
      });
      expect(s.at(7, 3).tile, `location ${location}`).toBe(want);
    }
  });

  it('the camp (Hole up): each member alive the body asleep over the camp’s ground, never the bed', async () => {
    const s = seen();
    const camp = readCombatMap(s.g.data.files.get('CAMP.CON'));
    s.g.s.size = 2;
    s.g.s.members.slice(0, 2).forEach((m, i) => Object.assign(m, { status: 'G', hp: 10, maxHp: 200, cls: i }));
    Object.assign(s.g.s, { location: 0, transport: 0x1f, moves: 1234, lastCamp: 0, gems: 1 });
    s.g.inPlay = true;
    s.g.random = (_lo, hi) => (hi === 255 ? 0x11 : 1); // no ambush, no creature, the wind still
    const drawn: { tile: number; x: number; y: number; ground: number | undefined }[] = [];
    const tile = s.p.draw.tile.bind(s.p.draw);
    s.p.draw.tile = (t, x, y, ground, ...rest) => {
      drawn.push({ tile: t, x, y, ground });
      tile(t, x, y, ground, ...rest);
    };
    steps(s.g, s.p, [Pad.A, 'Camp', Pad.A]); // (Until Rested: the rest had at once)
    await drawOnce(s);
    expect(s.p.log.replace(/\s+/g, ' ')).toMatch(/Resting\.\.\./);
    for (let i = 0; i < 2; i++) {
      const [x, y] = [camp.partyX[i], camp.partyY[i]];
      const at = drawn.filter((d) => d.x === x && d.y === y && d.tile === ASLEEP_ART);
      expect(at.length, `member ${i}`).toBeGreaterThan(0);
      expect(at[0].ground).toBe(art(camp.map[y * 11 + x]));
    }
    expect(drawn.some((d) => d.tile === IN_BED)).toBe(false);
  });

  it('a bed in a town (Jhelom’s inn): the sleeper in its bed, as before', async () => {
    const s = seen();
    const jhelom = s.g.data.exe.placeNames.indexOf('Jhelom') + 1;
    expect(jhelom).toBeGreaterThan(0);
    Object.assign(s.g.s, { location: 0, transport: 0x1f });
    [s.g.s.x, s.g.s.y] = s.g.data.exe.places[jhelom - 1];
    expect(enter(s.g, () => {})).toBe(true);
    s.g.monsters.tile.fill(0);
    [s.g.s.x, s.g.s.y] = [7, 9];
    expect([5, 7, 9].map((x) => s.g.town!.map[8 * 32 + x])).toEqual([SLEEPER, SLEEPER, SLEEPER]);
    await drawOnce(s);
    for (const vx of [3, 5, 7]) expect(s.at(vx, 4).tile, `bed at ${vx}`).toBe(IN_BED);
  });
});
