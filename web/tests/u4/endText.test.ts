import { describe, expect, it } from 'vitest';
import { readAvatarExe } from '../../src/u4/data/avatarExe.ts';
import { readEndText } from '../../src/u4/data/endText.ts';
import { unpackExe } from '../../src/u4/data/exepack.ts';
import { DS } from '../../src/u4/data/itemText.ts';
import { readTitleExe } from '../../src/u4/data/titleExe.ts';
import { ABYSS_MOUTH } from '../../src/u4/game/use.ts';
import { steamFiles, u4Files } from './helpers.ts';

const image = unpackExe(u4Files().get('AVATAR.EXE'));
const end = readEndText(image);
const exe = readAvatarExe(u4Files().get('AVATAR.EXE'));
const word = (d: number): number => image[DS + d] | (image[DS + d + 1] << 8);
const cap = (w: string): string => w.charAt(0).toUpperCase() + w.slice(1);

describe("the endgame's words (U4_USE.C's altars, U4_END.C; AVATAR.EXE unpacked)", () => {
  it('reads the same from Steam’s copy, and is the tables’ own', () => {
    expect(readEndText(unpackExe(steamFiles().get('AVATAR.EXE')))).toEqual(end);
    expect(exe.end).toEqual(end);
  });

  it('reads the altars’ question, its principles and its answers (D_01D6, D_0284, D_0221, D_024A, D_025C)', () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7].map((i) => word(0x284 + 2 * i))).toEqual([0x111, 0x117, 0x11c, 0x124, 0x133, 0x144, 0x156, 0x16e]);
    const a = end.altar;
    expect(a.approach).toMatch(/ $/); // the principle follows on the line
    expect(a.of).toHaveLength(8);
    expect(a.of.slice(0, 3)).toEqual(exe.codex.principles.map(cap));
    expect(a.of[3]).toBe(`${a.of[0]} and ${a.of[1]}`);
    expect(a.of[7]).toMatch(/Truth, Love and Courage$/);
    expect(a.of[7]).not.toMatch(/^\n/);
    expect(a.colour).toBe('Color:');
    expect(a.useStone).toMatch(/Stone\.$/);
    expect(a.none).toMatch(/^You have none!$/);
    expect(a.changes).toMatch(/altar/);
  });

  it('reads the Codex’s questions, lines and pictures (D_0BDA, D_1620, D_161A)', () => {
    expect(word(0xbda)).toBe(0x9be);
    expect(word(0xbda + 20)).toBe(0xbb6);
    expect(word(0x1620)).toBe(0x112d);
    expect(end.questions).toHaveLength(11);
    for (const q of end.questions) expect(q).toMatch(/(\?|\.\.\.)$/);
    expect(end.pictures).toHaveLength(13);
    for (const p of end.pictures) expect(u4Files().has(`${p.toUpperCase()}.EGA`), p).toBe(true);
    expect(end.pictures.slice(8, 11)).toEqual(exe.codex.principles);
    expect(end.pictures.slice(11)).toEqual(['key7', 'stoncrcl']);
    // Gra_17's picture, the infinity symbol (D_08C3: the EGA's name).
    expect(end.symbol).toBe('rune_5');
    expect(u4Files().has('RUNE_5.EGA')).toBe(true);
    expect(end.codex.word).toBe('"What is the Word of Passage?"');
    expect(end.codex.notPure).toBe('Thy thoughts are not pure.\nI ask again.');
    for (const line of Object.values(end.codex)) expect(line).not.toMatch(/^\n|\n$/);
    expect(end.ending).toHaveLength(10);
    expect(end.congratulations[0]).toMatch(/^CONGRATULATIONS!\n/);
  });

  it('reads where a failure sends the party (D_0BF0, D_0BFE), Humility’s on land (B2)', () => {
    expect(end.returns).toHaveLength(13);
    expect(end.returns[12]).toEqual(ABYSS_MOUTH);
    const title = readTitleExe(u4Files().get('TITLE.EXE'));
    expect(image[DS + 0xbfe + 7]).toBe(0xac); // 1985's: the sea off Magincia
    expect(end.returns[7]).toEqual([title.startX[7], title.startY[7]]);
    expect(end.returns[7]).toEqual([0xba, 0xab]);
    // The rest as the file has them: the virtues' towns beside the new game's start.
    for (let v = 0; v < 7; v++) expect(end.returns[v]).toEqual([title.startX[v], title.startY[v]]);
  });

  it('reads w_Cant_t’s line beside What? (D_05FE)', () => {
    expect(exe.items.common.cant).toBe("Can't!");
  });
});
