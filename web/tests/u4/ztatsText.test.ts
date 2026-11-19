import { describe, expect, it } from 'vitest';
import { readAvatarExe } from '../../src/u4/data/avatarExe.ts';
import { steamFiles, u4Files } from './helpers.ts';

/** Ztats' words (U4_Z.C, D_18D6 ... D_19E3), read from the player's own AVATAR.EXE. */
describe("Ztats' words (ztatsText.ts)", () => {
  it('reads every label, title and letter of the pages as they lie, the control bytes left out', () => {
    const z = readAvatarExe(u4Files().get('AVATAR.EXE')).ztats;
    expect(z).toEqual({
      mp: 'MP:',
      lv: 'LV:',
      str: 'STR:',
      hp: 'HP:',
      dex: 'DEX:',
      hm: 'HM:',
      int: 'INT:',
      ex: 'EX:',
      w: 'W:',
      a: 'A:',
      weapons: 'Weapons',
      hands: 'A-Hands',
      armour: 'Armour',
      noArmour: 'A  -No Armour',
      equipment: 'Equipment',
      torches: ' Torches',
      gems: ' Gems',
      keys: ' Keys',
      sextants: ' Sextants',
      items: 'Items',
      stones: 'Stones:',
      runes: 'Runes:',
      bell: 'Bell ',
      book: 'Book ',
      candl: 'Candl',
      partKey: '3 Part Key:',
      horn: 'Horn',
      wheel: 'Wheel',
      skull: 'Skull',
      stoneLetters: 'BYRGOPWB',
      runeLetters: 'HCVJSHSH',
      reagents: 'Reagents',
      mixtures: 'Mixtures',
      ztats: 'Ztats',
      ztatsFor: 'Ztats for:',
    });
  });

  it('reads the same from Steam’s copy', () => {
    expect(readAvatarExe(steamFiles().get('AVATAR.EXE')).ztats).toEqual(readAvatarExe(u4Files().get('AVATAR.EXE')).ztats);
  });
});
