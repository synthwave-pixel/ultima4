import { describe, expect, it } from 'vitest';
import { useLexicon } from '../../src/game/lexicon.ts';
import { readAvatarExe } from '../../src/u4/data/avatarExe.ts';
import { unpackExe } from '../../src/u4/data/exepack.ts';
import { DS } from '../../src/u4/data/itemText.ts';
import { readShrine } from '../../src/u4/data/shrineText.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { FakePlatform } from '../helpers.ts';
import { steamFiles, u4Files } from './helpers.ts';

const image = unpackExe(u4Files().get('AVATAR.EXE'));
const t = readShrine(image);
const word = (d: number): number => image[DS + d] | (image[DS + d + 1] << 8);

describe("the shrines' text (U4_SHRIN.C, AVATAR.EXE unpacked)", () => {
  it('reads U4_SHRIN.C’s lines at their D_ addresses', () => {
    expect(readShrine(unpackExe(steamFiles().get('AVATAR.EXE')))).toEqual(t);
    expect(readAvatarExe(u4Files().get('AVATAR.EXE')).shrine).toEqual(t);
    const l = t.lines;
    expect(l.noRune).toMatch(/^Thou dost not bear the rune of entry! {2}A strange force keeps you out!$/);
    expect(l.enter).toMatch(/^You enter the ancient shrine and sit before the altar\.\.\.\nUpon what virtue dost thou meditate\?$/);
    expect([l.howMany, l.cycles, l.begin, l.mantra]).toEqual(['For how many', 'Cycles (0-3)?', 'Begin Meditation', 'Mantra:']);
    expect(l.unable).toMatch(/^Thou art unable to focus thy thoughts on this subject!$/);
    expect(l.weary).toMatch(/^Thy mind is still weary from thy last Meditation!$/);
    expect(l.wrongMantra).toMatch(/^Thou art not able to focus thy thoughts with that Mantra!$/);
    expect(l.pure).toMatch(/^Thy thoughts are pure\. Thou art granted a vision!$/);
    expect(l.partial).toMatch(/^Thou hast achieved partial Avatarhood in the Virtue of$/);
    expect(l.vision).toBe('Thou art granted a vision!');
    expect(l.shrineOf).toBe('the Shrine of');
    // karma_dec's line (U4_UTIL.C:77, no D_ name in the decompile): its string begins at D_04D0 ("\n Thou...", the
    // audit's D_04D2 its "Thou"), a NUL before it; its breaks for the status area one space each.
    expect(image[DS + 0x4cf]).toBe(0);
    expect(String.fromCharCode(...image.subarray(DS + 0x4d0, DS + 0x4ee))).toBe('\n Thou hast lost\n  an Eighth!\n');
    expect(image[DS + 0x4ee]).toBe(0);
    expect(l.lostEighth).toBe('Thou hast lost an Eighth!');
  });

  it('reads the mantras, the Apple II’s table the same', () => {
    // The pointers as the decompile names them (D_7B62 ... D_7B7C).
    expect([...Array(8).keys()].map((v) => word(0x8322 + 2 * v))).toEqual([0x7b62, 0x7b66, 0x7b69, 0x7b6c, 0x7b70, 0x7b74, 0x7b79, 0x7b7c]);
    // SHRN.s's virtues_and_mantras, four letters each (a fact of the Apple II's program, cross-checked).
    const apple = ['AHM ', 'MU  ', 'RA  ', 'BEH ', 'CAH ', 'SUMM', 'OM  ', 'LUM '];
    expect(t.mantras.map((m) => m.toUpperCase().padEnd(4).slice(0, 4))).toEqual(apple);
  });

  it('reads three visions a virtue and the rune pictures’ names', () => {
    expect(t.visions.map((v) => v.length)).toEqual(Array<number>(8).fill(3));
    expect(word(0x8332)).toBe(0x7b80);
    expect(word(0x8332 + 2 * 23)).toBe(0x8271);
    // The third of each a quest's clue: Valor's the bell, Honesty's the book, Compassion's the candle.
    expect(t.visions[2][2]).toMatch(/^First, ring the Bell of Courage/);
    expect(t.visions[0][2]).toMatch(/^Second, read the Book of Truth/);
    expect(t.visions[1][2]).toMatch(/^Third, light the Candle of Love/);
    // I N F I N I T Y, in the virtues' order.
    expect(t.runes).toEqual(['rune_1', 'rune_2', 'rune_0', 'rune_1', 'rune_2', 'rune_1', 'rune_3', 'rune_4']);
    // Each picture in the player's files.
    for (const r of t.runes) expect(u4Files().get(`${r.toUpperCase()}.EGA`).length).toBeGreaterThan(0);
  });

  it('learns a mantra heard, and no word that only begins as one', () => {
    const data = loadU4Data(u4Files());
    useLexicon(u4Lexicon(data));
    const g = new U4Game(data, new FakePlatform());
    g.words.learn(g, 'Much summoning, and mud.');
    // A mantra is a whole word: nothing that only begins as one is offered as it.
    expect(['summ', 'mu'].map((m) => g.words.forStub(m, true))).toEqual([null, null]);
    g.words.learn(g, 'The mantra of Honesty is AHM, of Sacrifice summ; om is said too.');
    expect(['ahm', 'summ', 'om', 'mu'].map((m) => g.words.forStub(m, true))).toEqual(['AHM', 'summ', 'om', null]);
  });
});
