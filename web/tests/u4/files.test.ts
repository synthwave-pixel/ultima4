import { describe, expect, it } from 'vitest';
import { steamFiles, u4Files, upgradeFiles } from './helpers.ts';

describe('Ultima IV copies', () => {
  it('has GOG and Steam copies whose executables match', () => {
    expect(u4Files().get('AVATAR.EXE').length).toBe(98208);
    expect(steamFiles().get('AVATAR.EXE')).toEqual(u4Files().get('AVATAR.EXE'));
    expect(upgradeFiles().has('UPGRADE/LARGE.XMI')).toBe(true);
  });
});
