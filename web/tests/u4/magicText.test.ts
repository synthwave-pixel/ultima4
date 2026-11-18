import { describe, expect, it } from 'vitest';
import { readAvatarExe } from '../../src/u4/data/avatarExe.ts';
import { readMagic } from '../../src/u4/data/magicText.ts';
import { steamFiles, u4Files } from './helpers.ts';

describe("magic's text and recipes (AVATAR.EXE)", () => {
  const t = readMagic(u4Files().get('AVATAR.EXE'));

  it('reads the recipes, the same as the Apple II’s, in GOG’s and Steam’s', () => {
    expect(readMagic(steamFiles().get('AVATAR.EXE'))).toEqual(t);
    // D_277E as facts; byte for byte the Apple II's mixture_table (towne/MIX.s).
    expect(t.recipes).toEqual([
      0x60, 0x18, 0x60, 0xa4, 0x94, 0x84, 0x85, 0x50, 0x05, 0x07, 0x06, 0x80, 0x84, 0xa1, 0x88, 0xe0, 0xc8, 0xf9, 0x50, 0x89, 0xa0, 0x03,
      0x88, 0x98, 0x18, 0x18,
    ]);
    // Resurrect: ash, ginseng, garlic, silk, moss and mandrake - the most of any.
    expect(t.recipes[17]).toBe(0x80 | 0x40 | 0x20 | 0x10 | 0x08 | 0x01);
    expect(readAvatarExe(u4Files().get('AVATAR.EXE')).magic).toEqual(t);
  });

  it('reads what casting and mixing say', () => {
    expect(t.lines).toMatchObject({
      failed: 'Failed!',
      outdoorsOnly: 'Outdoors Only!',
      combatOnly: 'Combat Only!',
      dungeonOnly: 'Dungeon Only!',
      energyType: 'Energy type?',
      toPhase: 'To Phase:',
      fromDir: 'From Dir:',
      castSpell: 'Cast Spell!',
      player: 'Player:',
      spell: 'Spell:',
      mpTooLow: 'M.P. too low!',
      mixReagents: 'Mix Reagents',
      forSpell: 'For Spell:',
      reagent: 'Reagent:',
      nothingMixed: 'Nothing mixed!',
      youMix: 'You mix the Reagents, and...',
      success: 'Success!',
      fizzles: 'It Fizzles!',
      noneLeft: 'None left!',
      disabled: 'Disabled!',
      notHere: 'Not Here!',
      what: 'What?',
    });
    expect(t.ways).toEqual(['North', 'South', 'East', 'West']);
    expect(t.titles).toEqual({ reagents: 'Reagents', mixtures: 'Mixtures' });
  });
});
