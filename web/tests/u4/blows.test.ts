import { describe, expect, it } from 'vitest';
import { readAvatarExe } from '../../src/u4/data/avatarExe.ts';
import {
  armourTurns,
  burn,
  creatureIndex,
  foeBlow,
  foeHp,
  foeKilled,
  giveXp,
  killXp,
  memberDamage,
  memberHits,
  notEvil,
  partyBlow,
  woundWord,
} from '../../src/u4/game/blows.ts';
import { readParty } from '../../src/u4/state/party.ts';
import { steamFiles, u4Files } from './helpers.ts';

/** Each of 0-255 in turn, round and round: every roll a function can take. */
const rolls = (): (() => number) => {
  let n = 0;
  return () => n++ & 0xff;
};

describe('the creature tables (AVATAR.EXE)', () => {
  it('reads the partners, groups and ranged weapons at their place in both copies', () => {
    for (const files of [u4Files(), steamFiles()]) {
      const t = readAvatarExe(files.get('AVATAR.EXE'));
      expect(t.monsterPartners.length).toBe(36);
      expect(t.monsterGroups.length).toBe(36);
      expect(t.monsterHp.length).toBe(52);
      expect(t.weaponRanged).toEqual([0, 0, 0, 255, 0, 0, 0, 255, 255, 255, 0, 255, 0, 255, 255, 0]);
      expect(t.armourValues).toEqual([0x60, 0x80, 0x90, 0xa0, 0xb0, 0xc0, 0xd0, 0xf8]);
      // Every partner a creature's tile, and every group at most the 16 a field holds.
      for (const p of t.monsterPartners) expect(p === 0 || p >= 0x80).toBe(true);
      for (const n of t.monsterGroups) expect(n).toBeLessThanOrEqual(16);
    }
  });

  it('maps every tile to its creature, a townsman halved as meant', () => {
    expect([0x80, 0x82, 0x8e, 0x90, 0x94, 0xfc].map(creatureIndex)).toEqual([0, 1, 7, 8, 9, 35]);
    // The townsfolk after the 36 creatures: their tile's pair (0x20-0x5f, two frames each) halved (C_7C25 as meant).
    expect([0x20, 0x21, 0x22, 0x50, 0x5e].map(creatureIndex)).toEqual([36, 36, 37, 44, 51]);
    for (let t = 0x20; t < 0x60; t++) expect(creatureIndex(t)).toBeLessThan(52);
  });

  it('knows the creatures that are not evil (C_0AFE)', () => {
    expect([0x50, 0x8a, 0x90, 0x94, 0x98, 0xb4, 0xcc].every(notEvil)).toBe(true);
    expect([0x80, 0x84, 0xc0, 0xfc].some(notEvil)).toBe(false);
  });
});

describe('the blows (TryDamage, COM_DoDamage, C_9BE5, C_96B9)', () => {
  it('hits by the Apple II’s chance: 128 + 2 dex in 256', () => {
    expect(memberHits(15, 157)).toBe(true);
    expect(memberHits(15, 158)).toBe(false);
    expect(memberHits(50, 227)).toBe(true);
    expect(memberHits(50, 228)).toBe(false);
    // No cliff at 40 (the PC's: never a miss from 40 on).
    expect(memberHits(40, 255)).toBe(false);
  });

  it('strikes for 0 to strength and weapon less one, 254 at most', () => {
    const seen = new Set<number>();
    const r = rolls();
    for (let i = 0; i < 256; i++) seen.add(memberDamage(20, 8, r)); // bare hands: D_2450's 8
    expect(Math.max(...seen)).toBe(27);
    expect(Math.min(...seen)).toBe(0);
    const big = rolls();
    let most = 0;
    for (let i = 0; i < 256; i++) most = Math.max(most, memberDamage(50, 255, big)); // the mystic sword, 255
    expect(most).toBe(254);
  });

  it('kills a foe whose hit points the blow passes, however far', () => {
    expect(foeKilled(10, 200)).toBe(true);
    expect(foeKilled(200, 70)).toBe(false); // the PC's signed byte: 130 left read as -126, killed
    expect(foeKilled(10, 10)).toBe(false); // to 0 and standing, as both versions
    expect(foeKilled(10, 11)).toBe(true);
  });

  it('gives each foe its hit points from its power', () => {
    const r = rolls();
    for (let i = 0; i < 256; i++) {
      const hp = foeHp(96, r);
      expect(hp).toBeGreaterThanOrEqual(48);
      expect(hp).toBeLessThan(128);
    }
    expect(foeHp(0, r)).toBe(0);
  });

  it('takes the creature’s blow as rolled, up to a quarter of its power', () => {
    const seen = new Set<number>();
    const r = rolls();
    for (let i = 0; i < 256; i++) seen.add(foeBlow(255, r));
    expect([...seen].sort((a, b) => a - b)).toEqual([...Array(63).keys()]); // 0-62: rand % 63, every value
    expect(foeBlow(3, r)).toBe(0);
  });

  it('turns a blow by armour as the PC reads it', () => {
    expect(armourTurns(0x60, 0x60)).toBe(true);
    expect(armourTurns(0x60, 0x61)).toBe(false);
    expect(armourTurns(0xf8, 0xf8)).toBe(true);
    expect(armourTurns(0xf8, 0xff)).toBe(false);
  });

  it('burns for 0-29, and hurts the party 0-24 each (the Apple II)', () => {
    const [r, q] = [rolls(), rolls()];
    const burns = new Set<number>();
    const blows = new Set<number>();
    for (let i = 0; i < 256; i++) {
      burns.add(burn(r));
      blows.add(partyBlow(q));
    }
    expect([Math.min(...burns), Math.max(...burns)]).toEqual([0, 29]);
    expect([Math.min(...blows), Math.max(...blows)]).toEqual([0, 24]);
  });

  // The split rounded up (the owner's, 2026-12-04: docs/superpowers/specs/2026-12-04-u4-quest-xp-design.md): each living
  // member the kill divided among the living, rounded up, no remainder to the killer. Story shares it as Modern does, a
  // member at the cap leaves their share to the others, and the cap is 6400 in every rule set (the owner's, 2026-12-19:
  // docs/superpowers/specs/2026-12-19-u4-quest-xp-levels-design.md).
  it('gives the killer the experience in Classic, and shares it rounded up among the uncapped living in Story and Modern', () => {
    expect(killXp(96)).toBe(7);
    const party = () => {
      const p = readParty(u4Files().get('PARTY.NEW'));
      p.size = 3;
      p.members.forEach((m) => {
        m.xp = 0;
        m.status = 'G';
      });
      p.members[2].status = 'D';
      return p;
    };
    const xp = (p: ReturnType<typeof party>, n = 3) => p.members.slice(0, n).map((m) => m.xp);
    const classic = party();
    giveXp(classic, 1, 7, 'classic');
    expect(xp(classic)).toEqual([0, 7, 0]);
    const modern = party();
    giveXp(modern, 1, 7, 'modern');
    expect(xp(modern)).toEqual([4, 4, 0]); // 7 / 2, rounded up, each
    // A kill of 5 with eight alive: 1 each (rounded down it was 0 each, all 5 to the killer).
    const eight = party();
    eight.size = 8;
    eight.members.forEach((m) => (m.status = 'G'));
    giveXp(eight, 3, 5, 'modern');
    expect(eight.members.map((m) => m.xp)).toEqual([1, 1, 1, 1, 1, 1, 1, 1]);
    // Story: as Modern now.
    const story = party();
    giveXp(story, 1, 7, 'story');
    expect(xp(story)).toEqual([4, 4, 0]);
    const four = party();
    four.size = 4;
    four.members[3].status = 'G';
    four.members[3].xp = 0;
    giveXp(four, 3, 7, 'story');
    expect(xp(four, 4)).toEqual([3, 3, 0, 3]);
    // The Avatar dead: the one living takes it whole.
    const avatarDead = party();
    avatarDead.members[0].status = 'D';
    giveXp(avatarDead, 1, 7, 'story');
    expect(xp(avatarDead)).toEqual([0, 7, 0]);
    // One at the cap: the other living takes the whole kill.
    const oneCapped = party();
    oneCapped.members[0].xp = 6400;
    giveXp(oneCapped, 1, 7, 'story');
    expect(xp(oneCapped)).toEqual([6400, 7, 0]);
    // An old save's 9999: kept, and the share goes to the other.
    const oldSave = party();
    oldSave.members[0].xp = 9999;
    giveXp(oldSave, 1, 7, 'modern');
    expect(xp(oldSave)).toEqual([9999, 7, 0]);
    // Every living member at the cap: nothing paid - the dead beside them nothing either.
    const allCapped = party();
    allCapped.members[0].xp = allCapped.members[1].xp = 6400;
    giveXp(allCapped, 1, 7, 'modern');
    expect(xp(allCapped)).toEqual([6400, 6400, 0]);
    // Classic at the cap: the striker's kill stops at 6400, and is lost once there.
    const cl = party();
    cl.members[1].xp = 6398;
    giveXp(cl, 1, 7, 'classic');
    expect(xp(cl)).toEqual([0, 6400, 0]);
    const cl9 = party();
    cl9.members[1].xp = 9999;
    giveXp(cl9, 1, 7, 'classic');
    expect(xp(cl9)).toEqual([0, 9999, 0]);
  });

  it('names the wounds as COM_DoDamage does', () => {
    // Power 96: half 48, a quarter 24, three quarters 72.
    expect(woundWord(23, 96)).toBe('Fleeing!');
    expect(woundWord(30, 255)).toBe('Critical!'); // under a quarter (63)
    expect(woundWord(40, 96)).toBe('Heavily Wounded!');
    expect(woundWord(60, 96)).toBe('Lightly Wounded!');
    expect(woundWord(80, 96)).toBe('Barely Wounded!');
  });
});
