import { describe, expect, it } from 'vitest';
import { readAvatarExe } from '../../src/u4/data/avatarExe.ts';
import { readShops } from '../../src/u4/data/shopText.ts';
import { steamFiles, u4Files } from './helpers.ts';

describe("the shops' text and tables (AVATAR.EXE)", () => {
  const t = readShops(u4Files().get('AVATAR.EXE'));

  it('reads every shop table at its place, the same in GOG’s and Steam’s', () => {
    expect(readShops(steamFiles().get('AVATAR.EXE'))).toEqual(t);
    // D_2CD4, as the file has it (Serpent's Hold's healer at 0x0C, the bug shops.ts mends).
    expect(t.rows).toEqual([
      [0, 0, 0, 0, 0, 0x1a, 0, 0],
      [0, 0, 0, 0, 0, 0x0c, 0, 0],
      [0, 0, 0, 0, 0, 0x0f, 0, 0],
      [0, 0, 0, 0, 0, 0x0c, 0, 0],
      [0, 0, 0x0e, 0, 0x1a, 0x1b, 0x02, 0],
      [0x03, 0x07, 0x06, 0x02, 0, 0x1d, 0x0c, 0],
      [0x09, 0x05, 0, 0x13, 0, 0x06, 0x1a, 0],
      [0, 0, 0x18, 0, 0, 0x19, 0, 0],
      [0x1c, 0, 0, 0, 0, 0, 0x03, 0],
      [0x14, 0x18, 0, 0x02, 0, 0, 0x03, 0],
      [0, 0, 0x11, 0, 0x04, 0x1b, 0x0d, 0],
      [0, 0, 0, 0, 0, 0, 0, 0],
      [0, 0x04, 0x1a, 0x05, 0x07, 0, 0, 0],
      [0x0b, 0x11, 0, 0x19, 0x08, 0, 0, 0x07],
      [0x14, 0, 0, 0x16, 0, 0, 0x15, 0x1a],
      [0, 0, 0, 0, 0, 0x1a, 0, 0],
    ]);
    expect(t.weapons.prices).toEqual([0, 20, 2, 25, 100, 225, 300, 250, 600, 5, 350, 1500, 2500, 2000, 5000, 7000]);
    expect(t.weapons.wares).toEqual([
      [1, 2, 3, 6],
      [5, 6, 8, 10],
      [4, 10, 11, 12],
      [4, 5, 6, 7],
      [8, 9, 13, 14],
      [2, 3, 7, 9],
    ]);
    expect(t.weapons.byPlace).toEqual([0, 0, 0, 0, 0, 1, 2, 0, 3, 4, 0, 0, 0, 5, 6, 0]);
    expect(t.armour.prices).toEqual([0, 50, 200, 600, 2000, 4000, 7000, 9000]);
    expect(t.armour.wares).toEqual([
      [1, 2, 3, 0],
      [3, 4, 5, 6],
      [1, 3, 5, 0],
      [1, 2, 0, 0],
      [1, 2, 3, 0],
      [0, 0, 0, 0],
    ]);
    expect(t.armour.byPlace).toEqual([0, 0, 0, 0, 0, 1, 2, 0, 0, 3, 0, 0, 4, 5, 0, 0]);
    expect(t.food.prices).toEqual([25, 40, 35, 20, 30]);
    expect(t.food.byPlace).toEqual([0, 0, 0, 0, 1, 2, 0, 3, 0, 0, 4, 0, 5, 0, 0, 0]);
    expect(t.pub.plates).toEqual([4, 2, 3, 2, 4, 2]);
    expect(t.pub.rumourPrices).toEqual([20, 30, 10, 40, 99, 25]);
    expect(t.pub.byPlace).toEqual([0, 0, 0, 0, 0, 1, 2, 0, 0, 3, 0, 0, 4, 5, 6, 0]);
    expect(t.reagents.prices).toEqual([
      [2, 5, 6, 3, 6, 9],
      [2, 4, 9, 6, 4, 8],
      [3, 4, 2, 9, 6, 7],
      [6, 7, 9, 9, 9, 1],
    ]);
    expect(t.reagents.byPlace).toEqual([0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 2, 0, 3, 4, 0, 0]);
    expect(t.healer.byPlace).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 0, 0, 9, 0, 0, 0, 0, 10]);
    expect(t.inn.byPlace).toEqual([0, 0, 0, 0, 1, 2, 3, 0, 4, 5, 6, 0, 0, 0, 7, 0]);
    expect([t.inn.roomX, t.inn.roomY, t.inn.prices]).toEqual([
      [0x1c, 0x1d, 0x0a, 0x02, 0x1d, 0x1c, 0x19],
      [0x06, 0x06, 0x1a, 0x06, 0x02, 0x0b, 0x17],
      [20, 15, 10, 30, 15, 5, 1],
    ]);
    expect([t.inn.threeX, t.inn.threeY, t.inn.threePrices]).toEqual([
      [2, 2, 8],
      [6, 2, 2],
      [30, 60, 90],
    ]);
    expect(t.guild.byPlace).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 2, 0]);
    expect([t.guild.prices, t.guild.amounts]).toEqual([
      [50, 60, 60, 900],
      [5, 5, 6, 1],
    ]);
  });

  it('reads the shopkeepers’ names and lines', () => {
    expect(t.weapons.names[0]).toBe('Windsor Weaponry');
    expect(t.weapons.keepers).toEqual(['Winston', 'Willard', 'Peter', 'Jumar', 'Hook', 'Wendy']);
    expect(t.weapons.lines.bye).toBe(' says: Fare thee well!\n');
    expect(t.weapons.describe[13]).toMatch(/^This magic wand casts mighty blue bolts/);
    // The Apple II's armourers, by shop (the owner's): the PC's names, its Winston left out and its Big John given the Den.
    expect(t.armour.keepers).toEqual(['Jean', 'Valiant', 'Pierre', 'Limpy', 'Big John']);
    expect(t.armour.lines.bye).toBe(' says: Good Bye.\n');
    expect(t.armour.lines.howMany).toBe('How many would you like?');
    expect(t.inn.rooms).toHaveLength(7);
    expect(t.inn.rooms[6]).toMatch(/^All we have is that cot over there/);
    expect(t.inn.names[3]).toBe("Wayfarer's Inn");
    expect(t.guild.lines.bye).toBe(' says:  See ya matie!\n'); // its NUL in the packed run
    expect(t.guild.goods).toEqual(['Torches', 'Magic Gems', 'Magic Keys']);
    expect(t.guild.keepers).toEqual(['One Eyed Willey', 'Long John Leary']);
    expect(t.healer.services).toEqual(['Curing', 'Healing', 'Resurrection']);
    expect(t.healer.keepers[9]).toBe('Quat');
    expect(t.pub.topics).toEqual(['black stone', 'sextant', 'white stone', 'mandrake', 'skull', 'nightshade', 'mandrake root']);
    expect(t.pub.rumours[0]).toMatch(/^Ah, the Black Stone\..*the wizard Merlin\.\n$/s);
    expect(t.pub.rumours[5]).toMatch(/Try in Trinsic!\n$/);
    expect(t.food.keepers).toEqual(['Shaman', 'Windrick', 'Donnar', 'Mintol', 'Max']);
    expect(t.food.lines.bye).toBe('\nGoodbye. Come again!\n');
    expect(t.reagents.names).toEqual(['Magical Herbs', 'Herbs and Spice', 'The Magics', 'Magic Mentar']);
    expect(t.horses.best).toBe('00g.p. Thou can have the best!  Wilt thou buy?');
    expect(t.hawkwind.counsel).toHaveLength(5);
    expect(t.hawkwind.counsel[0][0]).toMatch(/^Thou art a thief and a scoundrel/);
    expect(t.hawkwind.counsel[4][7]).toMatch(/^Thy Humility shines bright/);
    expect(t.hawkwind.lines.farewell).toMatch(/Quest of the Avatar!\n$/);
  });

  it('reads which classes may wear each armour', () => {
    const exe = readAvatarExe(u4Files().get('AVATAR.EXE'));
    // Skin and cloth anyone; magic plate the paladin alone (0x80 >> 5); the mystic robe anyone.
    expect(exe.armourClasses).toEqual([0xff, 0xff, 0x7f, 0x2c, 0x2c, 0x24, 0x04, 0xff]);
    expect(exe.shops).toEqual(t);
  });
});
