import { describe, expect, it } from 'vitest';
import { readAvatarExe } from '../../src/u4/data/avatarExe.ts';
import { unpackExe } from '../../src/u4/data/exepack.ts';
import { DS, readItems } from '../../src/u4/data/itemText.ts';
import { steamFiles, u4Files } from './helpers.ts';

const image = unpackExe(u4Files().get('AVATAR.EXE'));
const t = readItems(image);
const at = (d: number): string => {
  let end = DS + d;
  while (image[end] !== 0) end++;
  return String.fromCharCode(...image.subarray(DS + d, end));
};

describe("the items' text and tables (AVATAR.EXE, unpacked)", () => {
  it('unpacks AVATAR.EXE: its data segment holds the decompile’s text at D + 0xF0D0', () => {
    expect(DS).toBe(0xf0d0);
    // The whole image, as DOS loads it (EXEPACK's 0x1821 paragraphs), the same from Steam's copy.
    expect(image.length).toBe(0x1821 * 16);
    expect(unpackExe(steamFiles().get('AVATAR.EXE'))).toEqual(image);
    // Each module's lines at their decompile addresses: plan 5c's, and those the earlier plans read packed.
    expect(at(0x3012)).toBe('Peer at '); // U4_PEER.C
    expect(at(0x27a6)).toBe('Nothing Here!\n'); // U4_SRCH.C
    expect(at(0x00ee)).toBe('Hmm...No effect!\n'); // U4_USE.C
    expect(at(0x26ac)).toBe('Ambushed!\n'); // U4_HOLE.C
    expect(at(0x20a6)).toBe('Failed!\n'); // U4_SPELL.C (magicText.ts reads it packed, at D + 0xF2B3)
    expect(at(0x7058)).toBe('He says: '); // U4_LB.C (avatarExe.ts: D + 0xF272)
    // A packed run: D_2F72's third row is sixteen 6s, a single fill in the file.
    expect([...image.subarray(DS + 0x2f72 + 32, DS + 0x2f72 + 48)]).toEqual(Array<number>(16).fill(6));
  });

  it('reads what lies where, the same as the Apple II’s', () => {
    expect(readItems(unpackExe(steamFiles().get('AVATAR.EXE')))).toEqual(t);
    expect(readAvatarExe(u4Files().get('AVATAR.EXE')).items).toEqual(t);
    // D_2920 as facts: Britannia's ten as britannia/SEAR.s's item_xpos/item_ypos, the towns' thirteen as towne/SEAR.s's.
    expect(t.search.finds).toEqual([
      { place: 0, x: 0xb6, y: 0x36, what: 'mandrake' },
      { place: 0, x: 0x64, y: 0xa5, what: 'mandrake' },
      { place: 0, x: 0x2e, y: 0x95, what: 'nightshade' },
      { place: 0, x: 0xcd, y: 0x2c, what: 'nightshade' },
      { place: 0, x: 0xb0, y: 0xd0, what: 'bell' },
      { place: 0, x: 0x2d, y: 0xad, what: 'horn' },
      { place: 0, x: 0x60, y: 0xd7, what: 'wheel' },
      { place: 0, x: 0xc5, y: 0xf5, what: 'skull' },
      { place: 0, x: 0xe0, y: 0x85, what: 'blackStone' },
      { place: 0, x: 0x40, y: 0x50, what: 'whiteStone' },
      { place: 0x02, x: 0x06, y: 0x06, what: 'book' },
      { place: 0x10, x: 0x16, y: 0x01, what: 'candle' },
      { place: 0x02, x: 0x16, y: 0x03, what: 'telescope' },
      { place: 0x03, x: 0x16, y: 0x04, what: 'mysticArmour' },
      { place: 0x04, x: 0x08, y: 0x0f, what: 'mysticWeapons' },
      { place: 0x05, x: 0x08, y: 0x06, what: 'rune' },
      { place: 0x06, x: 0x19, y: 0x01, what: 'rune' },
      { place: 0x07, x: 0x1e, y: 0x1e, what: 'rune' },
      { place: 0x08, x: 0x0d, y: 0x06, what: 'rune' },
      { place: 0x09, x: 0x1c, y: 0x1e, what: 'rune' },
      { place: 0x0a, x: 0x02, y: 0x1d, what: 'rune' },
      { place: 0x01, x: 0x11, y: 0x08, what: 'rune' },
      { place: 0x0d, x: 0x1d, y: 0x1d, what: 'rune' },
    ]);
    // D_2904: each rune's place and bit, Honesty (Moonglow) to Humility (Paws).
    expect(t.search.runes).toEqual([
      { place: 0x05, bit: 0x01 },
      { place: 0x06, bit: 0x02 },
      { place: 0x07, bit: 0x04 },
      { place: 0x08, bit: 0x08 },
      { place: 0x09, bit: 0x10 },
      { place: 0x0a, bit: 0x20 },
      { place: 0x01, bit: 0x40 },
      { place: 0x0d, bit: 0x80 },
    ]);
  });

  it('reads the use words, Peer’s classes, the camp’s ambushers and every line', () => {
    expect(t.use.words).toEqual([
      { word: 'stone', what: 'stones' },
      { word: 'stones', what: 'stones' },
      { word: 'bell', what: 'bell' },
      { word: 'book', what: 'book' },
      { word: 'candle', what: 'candle' },
      { word: 'key', what: 'key' },
      { word: 'keys', what: 'key' },
      { word: 'horn', what: 'horn' },
      { word: 'wheel', what: 'wheel' },
      { word: 'skull', what: 'skull' },
    ]);
    expect(t.search.lines).toEqual({
      youFind: 'You find...',
      nothingHere: 'Nothing Here!',
      droppedSome: 'Dropped some!',
      mandrake: 'Mandrake Root!',
      nightshade: 'Nightshade!',
      bell: 'The Bell of Courage!',
      horn: 'A Silver Horn!',
      wheel: 'The Wheel from the H.M.S. Cape!',
      skull: 'The Skull of Mondain the Wizard!',
      blackStone: 'The Black Stone!',
      whiteStone: 'The White Stone!',
      book: 'The Book of Truth!',
      candle: 'The Candle of Love!',
      knob: 'You see a knob on the Telescope marked A-P',
      select: 'You Select:',
      mysticArmour: 'Mystic Armour!',
      mysticWeapons: 'Mystic Weapons!',
      runeOf: 'The rune of',
      search: 'Search...',
    });
    expect(t.use.lines).toEqual({
      noEffect: 'Hmm...No effect!',
      noneOwned: 'None owned!',
      noPlace: 'No place to Use them!',
      bell: 'The Bell rings on and on!',
      book: 'The words resonate with the ringing!',
      candle: 'As you light the Candle the Earth Trembles!',
      horn: 'The Horn sounds an eerie tone!',
      wheel: 'Once mounted, the Wheel glows with a blue light!',
      skullAloft: 'You hold the evil Skull of Mondain the Wizard aloft....',
      skullCast: 'You cast the Skull of Mondain into the Abyss!',
      which: 'Use which item:',
    });
    expect(t.peer.lines).toEqual({ peerAt: 'Peer at', aGem: 'a Gem!' });
    // D_2F72 as facts (U4_PEER.C): the tiles below 0x80, each a class of C_B9EF's dots (0 none).
    expect(t.peer.classes).toEqual([
      12, 11, 10, 1, 1, 9, 2, 8, 7, 5, 5, 5, 5, 4, 4, 4, 5, 5, 5, 5, 5, 5, 5, 4, 5, 4, 4, 5, 5, 6, 6, 5, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6,
      6, 6, 6, 6, 7, 7, 7, 7, 7, 7, 7, 5, 5, 7, 6, 6, 5, 0, 3, 4, 3, 3, 3, 3, 3, 3, 3, 3, 3, 7, 3, 3, 3, 3, 3, 3, 5, 5, 5, 5, 5, 5, 5, 5, 5,
      5, 5, 5, 5, 5, 5, 5, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 6, 0, 7,
    ]);
    expect(t.camp.lines).toEqual({
      ambushed: 'Ambushed!',
      holeUp: 'Hole up & Camp',
      resting: 'Resting...',
      noEffect: 'No effect.',
      healed: 'Players Healed!',
    });
    expect(t.camp.fields).toEqual({ dungeon: 'CAMP.DNG', outdoors: 'CAMP.CON' });
    // D_26B8, as the Apple's ambush_monsters (HOLE.s): orcs, skeletons, rogues, pythons, insects, slimes, trolls, wisps.
    expect(t.camp.ambushers).toEqual([0xc0, 0xc4, 0xc8, 0xcc, 0xb4, 0xa0, 0xa4, 0xdc]);
    expect(t.common).toEqual({
      notHere: 'Not Here!',
      onlyOnFoot: 'Only on foot!',
      driftOnly: 'Drift Only!',
      what: 'What?',
      cant: "Can't!",
    });
    expect(t.stoneColours).toEqual(['Blue', 'Yellow', 'Red', 'Green', 'Orange', 'Purple', 'White', 'Black']);
  });
});
