import { describe, expect, it } from 'vitest';
import { readTitleExe, str } from '../../src/u4/data/titleExe.ts';
import { splitQuestion } from '../../src/game/intro.ts';
import { readAvatarExe } from '../../src/u4/data/avatarExe.ts';
import { steamFiles, u4Files } from './helpers.ts';

/** TITLE.EXE's tables, checked against the decompiled source's (SRC-TITLE/DATA.C, TITLE_1.C). */
describe('TITLE.EXE', () => {
  const t = readTitleExe(u4Files().get('TITLE.EXE'));

  it('reads the gypsy’s gifts and the starts as TITLE_1.C has them', () => {
    expect(t.strGift).toEqual([0, 0, 3, 0, 1, 1, 1, 0]);
    expect(t.dexGift).toEqual([0, 3, 0, 1, 1, 0, 1, 0]);
    expect(t.intGift).toEqual([3, 0, 0, 1, 0, 1, 1, 0]);
    expect(t.startX).toEqual([0xe7, 0x53, 0x23, 0x3b, 0x9e, 0x69, 0x17, 0xba]);
    expect(t.startY).toEqual([0x88, 0x69, 0xdd, 0x2c, 0x15, 0xb7, 0x81, 0xab]);
  });

  it('starts each virtue beside its town (AVATAR.EXE’s places): Moonglow, Britain, Jhelom, Yew, Minoc, Trinsic, Skara Brae, Magincia', () => {
    const { places, placeNames } = readAvatarExe(u4Files().get('AVATAR.EXE'));
    const towns = ['Moonglow', 'Britain', 'Jhelom', 'Yew', 'Minoc', 'Trinsic', 'Skara Brae', 'Magincia'];
    towns.forEach((town, v) => {
      const [x, y] = places[placeNames.indexOf(town)];
      // Within a few squares: the Avatar begins outside the town, not in its gate.
      expect(Math.abs(t.startX[v] - x) + Math.abs(t.startY[v] - y)).toBeLessThan(8);
    });
  });

  it('reads the creatures’ frames: the daemon’s 128 and the dragon’s 64, each in ANIMATE.EGA’s three columns of six', () => {
    expect(t.daemonFrames.slice(0, 12)).toEqual([1, 1, 1, 0, 0, 1, 1, 1, 0, 0, 1, 1]);
    expect(t.dragonFrames.slice(-4)).toEqual([7, 4, 3, 2]);
    expect(t.daemonFrames.every((f) => f < 18) && t.dragonFrames.every((f) => f < 18)).toBe(true);
    expect(t.frameY).toEqual([0, 32, 64, 96, 128, 160, 0, 32, 64, 96, 128, 160, 0, 32, 64, 96, 128, 160]);
    expect(t.daemonX.slice(5, 8)).toEqual([0, 7, 7]);
    expect(t.dragonX.slice(5, 8)).toEqual([0x22, 0x1c, 0x1c]);
  });

  it('reads the signature: its first dot, and all of it across the top of the screen', () => {
    expect(t.signature[0]).toEqual([0x54 + 20, 191 - 0xbd]);
    expect(t.signature.length).toBeGreaterThan(200);
    for (const [x, y] of t.signature) {
      expect(x).toBeGreaterThanOrEqual(20);
      expect(x).toBeLessThan(320);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThan(32);
    }
  });

  it('reads the title’s view of Britannia (D_3683): 19 by 5, Lord British’s castle in its top row, grass below it', () => {
    expect(t.view).toHaveLength(19 * 5);
    expect(t.view.slice(15, 18)).toEqual([0x0d, 0x0e, 0x0f]);
    expect(t.view[19 + 16]).toBe(0x04);
    expect(t.view[2 * 19 + 14]).toBe(0x0a); // a towne
  });

  it('reads the view’s script and its actors (D_36E2, D_00C8)', () => {
    expect(t.viewScript).toHaveLength(548);
    expect(t.viewScript[0]).toBe(0x88);
    expect(t.viewScript.at(-1)).toBeGreaterThanOrEqual(0x90);
    expect(t.viewBase).toEqual([0x40, 0x80, 0x10, 0x38, 0x38, 0xc8, 0xc8, 0x24, 0x20, 0x88, 0xf0, 0xf8, 0x4d, 0x4f, 0x4e]);
  });

  it('reads Gra_B’s masks and seed (D_32D0, D_03CC)', () => {
    expect(t.dissolve).toHaveLength(64);
    expect(t.dissolve.slice(0, 8)).toEqual(Array(8).fill(0));
    expect(t.dissolve.slice(56)).toEqual(Array(8).fill(0xff));
    expect(t.dissolve[9]).toBe(0x01);
    expect(t.dissolveSeed).toEqual([0x35, 0x9b]);
  });

  it('reads the 67 strings: the dilemmas, the story’s 24 pages, the cards’ words, the names and the farewell', () => {
    expect(t.strings).toHaveLength(67);
    expect(str(t, 0x1d).startsWith('  The day is warm')).toBe(true);
    expect(str(t, 0x34).endsWith('casting."')).toBe(true);
    expect(str(t, 0x35)).toBe('The gypsy places the first two cards\n');
    expect(str(t, 0x39)).toBe('Honesty');
    expect(str(t, 0x40)).toBe('Humility');
    expect(str(t, 0x41)).toBe('');
    expect(str(t, 0x43).endsWith('open your eyes to...')).toBe(true);
  });

  it('splits every dilemma into its question and two answers', () => {
    for (let a = 0; a < 8; a++)
      for (let b = a + 1; b < 8; b++) {
        const text = str(t, t.dilemmaAt[a] + b);
        expect(splitQuestion(text.replace(/\n/g, ' ')), text).not.toBeNull();
      }
  });

  it('reads the cards’ tables (D_30CA, D_3012, D_307E) and their words', () => {
    expect(t.dilemmaAt).toEqual([0, 6, 0x0b, 0x0f, 0x12, 0x14, 0x15]);
    expect(t.beadRows).toEqual([0x18, 0x28, 0x36, 0x44, 0x52, 0x62, 0x70]);
    expect(t.cardFiles).toEqual(['HONCOM.EGA', 'VALJUS.EGA', 'SACHONOR.EGA', 'SPIRHUM.EGA']);
    expect(t.cardsAnd).toBe(' and ');
    expect(t.sheSays).toBe('.  She says\n"Consider this:"');
    expect(str(t, t.dilemmaAt[0] + 1).startsWith('Entrusted to deliver')).toBe(true); // Honesty and Compassion
    expect(str(t, t.dilemmaAt[6] + 7).startsWith('Thy parents wish')).toBe(true); // Spirituality and Humility
  });

  it('says Honestly in the second dilemma (B3, a text fix)', () => {
    const line = str(t, 0x02).split('\n')[3];
    expect(line).toBe('thou may Honestly claim obedience, or');
    expect(line.length).toBe(37);
  });

  it('reads Steam’s copy the same', () => {
    expect(readTitleExe(steamFiles().get('TITLE.EXE'))).toEqual(t);
  });

  it('refuses a file of another size', () => {
    expect(() => readTitleExe(new Uint8Array(100))).toThrow(/TITLE.EXE: 100 bytes/);
  });
});
