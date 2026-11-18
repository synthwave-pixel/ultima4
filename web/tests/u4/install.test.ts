import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { complete, identify, type Candidate } from '../../src/install/gameFiles.ts';
import { readZip } from '../../src/install/zip.ts';
import { ULTIMA4 } from '../../src/u4/install/spec.ts';
import { steamFiles, u4Files } from './helpers.ts';

const ZIP = fileURLToPath(new URL('../../../gamedata/Ultima_IV_-_Quest_of_the_Avatar_1985.zip', import.meta.url));

/** A copy's files as loose candidates under `folder`; `edit` may change one. */
function loose(folder: string, files = u4Files(), edit?: (name: string, data: Uint8Array) => Uint8Array): Candidate[] {
  return files.names().map((name) => {
    const data = files.get(name);
    return { path: `${folder}/${name}`, data: edit ? edit(name, data) : data };
  });
}

describe('installing Ultima IV', () => {
  it("takes GOG's zip whole, keeping the Upgrade's files apart from the game's", async () => {
    const id = identify(await readZip(new Uint8Array(readFileSync(ZIP))), ULTIMA4);
    expect([id.missing, id.wrong, id.changed, id.damaged]).toEqual([[], [], [], []]);
    expect(complete(id)).toBe(true);
    for (const n of ['UPGRADE/SHAPES.VGA', 'UPGRADE/U4VGA.PAL', 'UPGRADE/LARGE.XMI', 'UPGRADE/START.EGA'])
      expect(id.files.has(n), n).toBe(true);
    expect(id.files.get('START.EGA')).toEqual(u4Files().get('START.EGA'));
  });
  it("takes Steam's v1.00 copy as a known one", () => {
    const id = identify(loose('steam-ultima4', steamFiles()), ULTIMA4);
    expect(complete(id)).toBe(true);
    expect(id.changed).toEqual([]);
  });
  it('names a changed file', () => {
    const id = identify(
      loose('ultima4', u4Files(), (n, d) => {
        if (n !== 'WORLD.MAP') return d;
        const c = d.slice();
        c[100] ^= 1;
        return c;
      }),
      ULTIMA4,
    );
    expect(id.changed).toEqual(['WORLD.MAP']);
  });
  it('calls an AVATAR.EXE of the wrong size the wrong version', () => {
    const id = identify(
      loose('ultima4', u4Files(), (n, d) => (n === 'AVATAR.EXE' ? d.subarray(0, 98207) : d)),
      ULTIMA4,
    );
    expect(id.wrong).toEqual(['AVATAR.EXE']);
  });
  it('calls an AVATAR.EXE of the right size but unknown the wrong version, as its tables would be read wrong', () => {
    const id = identify(
      loose('ultima4', u4Files(), (n, d) => {
        if (n !== 'AVATAR.EXE') return d;
        const c = d.slice();
        c[0x1101e] ^= 1;
        return c;
      }),
      ULTIMA4,
    );
    expect(id.wrong).toEqual(['AVATAR.EXE']);
    expect(id.changed).toEqual([]);
    expect(complete(id)).toBe(false);
  });
  it("needs the 140 data files GOG's and Steam's copies share", () => {
    expect(ULTIMA4.required.length).toBe(140);
    expect(ULTIMA4.required).toContain('AVATAR.EXE');
    expect(ULTIMA4.required).not.toContain('PARTY.SAV');
  });
});
