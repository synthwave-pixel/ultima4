import { describe, expect, it } from 'vitest';
import { readAvatarExe } from '../../src/u4/data/avatarExe.ts';
import { readWorld, worldTile } from '../../src/u4/data/maps.ts';
import { u4Files } from './helpers.ts';

describe("AVATAR.EXE's tables", () => {
  const t = readAvatarExe(u4Files().get('AVATAR.EXE'));
  it('reads the names', () => {
    expect([t.placeNames[0], t.placeNames[5], t.placeNames[23], t.placeNames[31]]).toEqual([
      'Britannia',
      'Britain',
      'The Great Stygian Abyss!',
      'Humility',
    ]);
    expect(t.spellNames.slice(0, 3)).toEqual(['Awaken', 'Blink', 'Cure']);
    expect(t.spellNames[3]).toBe('Dispel'); // the files' "Dispell" shown as "Dispel" (the owner's)
    expect(t.reagentNames[0]).toBe('Sulfur Ash');
    expect(t.classNames).toEqual(['Mage', 'Bard', 'Fighter', 'Druid', 'Tinker', 'Paladin', 'Ranger', 'Shepherd']);
    expect(t.weaponNames[0]).toBe('Hands');
    expect(t.armourNames[1]).toBe('Cloth');
    expect([t.spellNames.length, t.monsterNames.length, t.weaponNames.length, t.armourNames.length]).toEqual([26, 36, 16, 8]);
  });
  it('reads the numbers', () => {
    expect(t.places[0]).toEqual([86, 107]);
    expect(t.spellMp).toEqual([5, 15, 5, 20, 10, 15, 40, 10, 20, 30, 25, 5, 5, 20, 5, 15, 20, 45, 15, 30, 15, 15, 10, 15, 10, 5]);
    expect(t.weaponValues).toEqual([8, 16, 24, 32, 40, 48, 64, 40, 56, 64, 96, 96, 128, 80, 160, 255]);
    expect(t.armourValues).toEqual([96, 128, 144, 160, 176, 192, 208, 248]);
    expect(t.monsterHp.length).toBe(52);
  });
  it('places every town, dungeon, shrine and moongate on the right ground of WORLD.MAP', () => {
    const world = readWorld(u4Files().get('WORLD.MAP'));
    const at = ([x, y]: [number, number]): number => worldTile(world, x, y);
    for (let i = 1; i <= 15; i++) expect([0x0a, 0x0b, 0x0c, 0x0d, 0x0e, 0x1d], t.placeNames[i]).toContain(at(t.places[i]));
    for (let i = 16; i <= 22; i++) expect(at(t.places[i]), t.placeNames[i]).toBe(0x09);
    for (let i = 24; i <= 30; i++) expect(at(t.places[i]), t.placeNames[i]).toBe(0x1e);
    for (const gate of t.moongates) expect(at(gate)).toBe(0x04);
  });
  it('refuses an AVATAR.EXE it does not know', () => {
    const changed = u4Files().get('AVATAR.EXE').slice();
    changed[0x1101e] ^= 1;
    expect(() => readAvatarExe(changed)).toThrow(/not a known copy/);
  });
});
