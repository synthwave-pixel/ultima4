import { describe, expect, it } from 'vitest';
import { readAvatarExe } from '../../src/u4/data/avatarExe.ts';
import { readCodex, runeLetter, syllables } from '../../src/u4/data/codexText.ts';
import { unpackExe } from '../../src/u4/data/exepack.ts';
import { DS } from '../../src/u4/data/itemText.ts';
import { readTalk } from '../../src/u4/data/talk.ts';
import { steamFiles, u4Files } from './helpers.ts';

const image = unpackExe(u4Files().get('AVATAR.EXE'));
const c = readCodex(image);
const exe = readAvatarExe(u4Files().get('AVATAR.EXE'));
const word = (d: number): number => image[DS + d] | (image[DS + d + 1] << 8);

describe("the Codex's words (U4_END.C, AVATAR.EXE unpacked)", () => {
  it('reads the Word of Passage, the principles and INFINITY at their D_ addresses', () => {
    expect(readCodex(unpackExe(steamFiles().get('AVATAR.EXE')))).toEqual(c);
    expect(exe.codex).toEqual(c);
    // C_31F4's C_310F(D_123D "What is the Word of Passage?", D_1233): the word just before its question.
    expect(String.fromCharCode(...image.subarray(DS + 0x123d, DS + 0x125b))).toBe('"What is the Word of Passage?"');
    expect(c.passage).toMatch(/^[a-z]{9}$/);
    // D_161A: three pointers, to D_111A, D_1120, D_1125.
    expect([0, 1, 2].map((i) => word(0x161a + 2 * i))).toEqual([0x111a, 0x1120, 0x1125]);
    expect(c.principles.map((p) => p.length)).toEqual([5, 4, 7]);
    // Lord British answers to the same three (D_6FF0), the virtues after them.
    expect(c.principles).toEqual(exe.lbTopics.slice(6, 9));
    // D_147B: the last answer, its question just before it.
    expect(String.fromCharCode(...image.subarray(DS + 0x1470, DS + 0x147b))).toBe('Courage?\n\n\0');
    expect(c.infinity).toMatch(/^[a-z]{8}$/);
  });

  it('splits the Word into its thirds, each said by its keeper', () => {
    const parts = syllables(c.passage);
    expect(parts.join('')).toBe(c.passage);
    expect(parts.map((p) => p.length)).toEqual([3, 3, 3]);
    // The lords of the Lycaeum (Truth), Empath Abbey (Love) and Serpent's Hold (Courage), record 1 of each: each says
    // its syllable in quotes, in the principles' order.
    ['LYCAEUM', 'EMPATH', 'SERPENT'].forEach((file, i) => {
      const r = readTalk(u4Files().get(`${file}.TLK`))[0]!;
      const told = [r.answer2, r.yes].join(' ').replace(/\s+/g, ' ');
      expect(told).toMatch(new RegExp(`'${parts[i]}'`, 'i'));
    });
  });

  it('gives each virtue INFINITY’s letter, as the runes’ pictures do', () => {
    // C_E6DF's RUNE_n (D_8362): RUNE_0 F, RUNE_1 I, RUNE_2 N, RUNE_3 T, RUNE_4 Y (the audit's section 3).
    const pictures: Record<string, string> = { rune_0: 'F', rune_1: 'I', rune_2: 'N', rune_3: 'T', rune_4: 'Y' };
    expect(exe.shrine.runes.map((r) => pictures[r])).toEqual([0, 1, 2, 3, 4, 5, 6, 7].map((v) => runeLetter(c, v)));
  });
});
