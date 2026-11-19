import { describe, expect, it } from 'vitest';
import { readAvatarExe } from '../../src/u4/data/avatarExe.ts';
import { readDungeonText } from '../../src/u4/data/dungeonText.ts';
import { unpackExe } from '../../src/u4/data/exepack.ts';
import { DS } from '../../src/u4/data/itemText.ts';
import { u4Files } from './helpers.ts';
import { ALTAR_LINKS } from '../../src/u4/game/battle.ts';
import { DUNGEON_FILES, fieldOf } from '../../src/u4/game/dungeon.ts';

const image = unpackExe(u4Files().get('AVATAR.EXE'));
const t = readDungeonText(image);
/** `n` bytes at D_`d`; `words`, read as 16-bit words (the decompile's int tables). */
const bytesAt = (d: number, n: number, words = false): number[] =>
  words
    ? Array.from({ length: n }, (_, i) => image[DS + d + 2 * i] | (image[DS + d + 2 * i + 1] << 8))
    : [...image.subarray(DS + d, DS + d + n)];

describe("the dungeons' words (AVATAR.EXE, unpacked)", () => {
  it('reads U4_DNG.C’s, U4_SRCH2.C’s and U4_EVT.C’s lines at their D_ addresses', () => {
    const l = t.lines;
    expect([l.advance, l.retreat, l.turnLeft, l.turnRight]).toEqual(['Advance', 'Retreat', 'Turn Left', 'Turn Right']);
    expect([l.klimb, l.up, l.toLevel, l.descend, l.downToLevel]).toEqual(['Klimb', 'up!', 'To level', 'Descend', 'down to level']);
    expect([l.dark, l.starving, l.badCommand]).toEqual(["It's Dark!", 'Starving!!!', 'Bad command']);
    expect([l.blocked, l.pass, l.zzzzz]).toEqual(['Blocked!', 'Pass', 'Zzzzz']);
    expect(l.whoOpens).toBe('Who opens?'); // D_2298, U4_GET.C:111
    expect([l.winds, l.rocks, l.pit]).toEqual(['Winds!', 'Falling Rocks!', 'Pit!']);
    expect([l.search, l.nothing, l.orb, l.touches, l.disabled]).toEqual([
      'Search...',
      'You find Nothing!',
      'You find a Magical Ball...',
      'Who touches?',
      'Disabled!',
    ]);
    expect([l.strength, l.dexterity, l.intelligence]).toEqual(['Strength + 5', 'Dexterity + 5', 'Intelligence + 5']);
    expect([l.fountain, l.drinks, l.noEffect, l.refreshing, l.nasty, l.delicious, l.choke]).toEqual([
      'You find a Fountain.',
      'Who drinks?',
      'Hmmm--No Effect!',
      'Ahh-Refreshing!',
      'Bleck--Nasty!',
      'Hmm--Delicious!',
      'Argh-Choke-Gasp!',
    ]);
    expect([l.findThe, l.stone]).toEqual(['You find the', 'stone!']);
    expect([l.ignite, l.getChest, l.enterDungeon, l.intoDepths]).toEqual(['Ignite Torch!', 'Get Chest!', 'dungeon!', 'into the depths!']);
  });
  it('reads the rooms’ and the key’s lines', () => {
    const l = t.lines;
    expect([l.altarRoomOf, l.truth, l.love, l.courage]).toEqual(['The Altar Room of', 'Truth', 'Love', 'Courage']);
    expect([l.leaveRoom, l.intoDungeon, l.sameExit]).toEqual(['Leave Room!', 'into Dungeon', 'All must use same exit!']);
    expect([l.holes, l.alreadyUsed, l.keyThird]).toEqual([
      'There are holes for 4 stones. What colors:',
      'Already used!',
      'Thou doth find one third of the Three Part Key!',
    ]);
  });
  it('reads Peer’s glyphs, the direction names and DIR:', () => {
    expect(t.peerGlyphs).toEqual(bytesAt(0x2ff2, 16, true));
    // The audit's table (section 1): blank, the ladders 6 5 4, $, blank twice, the orb, T, F, ^, the altar, doors, walls.
    expect(t.peerGlyphs).toEqual([0x20, 6, 5, 4, 0x24, 0x20, 0x20, 0x0f, 0x54, 0x46, 0x5e, 0, 0x0e, 0x0e, 2, 3]);
    expect(t.dirNames).toEqual(['  West', ' North', '  East', ' South']);
    expect(t.dirLabel).toBe('DIR:');
  });
  it('is part of AVATAR.EXE’s tables', () => {
    expect(readAvatarExe(u4Files().get('AVATAR.EXE')).dungeon.lines.leaveRoom).toBe('Leave Room!');
  });
});

describe("the dungeons' tables the port writes, against AVATAR.EXE", () => {
  it('pins the altar rooms’ links (D_261A), the fields by cell (D_256E) and the dungeons’ files (D_0894)', () => {
    expect(ALTAR_LINKS.flat()).toEqual(bytesAt(0x261a, 12));
    const byKind = bytesAt(0x256e, 16, true);
    for (let k = 0; k < 16; k++) expect(fieldOf(k << 4)).toBe(`DNG${byKind[k]}.CON`);
    const names = bytesAt(0x0894, 8, true).map((p) => {
      let end = DS + p;
      while (image[end] !== 0) end++;
      return String.fromCharCode(...image.subarray(DS + p, end));
    });
    expect(names.map((n) => n.toUpperCase())).toEqual(DUNGEON_FILES.map((n) => `${n}.DNG`)); // "Deceit.Dng": DOS asks in any case
  });
});
