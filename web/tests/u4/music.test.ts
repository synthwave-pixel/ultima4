import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import { arrangementsFor, arrangementsOf, SOUNDTRACKS, type Occasion } from '../../src/audio/soundtracks.ts';
import { useTunes } from '../../src/audio/tuneSet.ts';
import { xmiSequenceCount } from '../../src/audio/xmi.ts';
import { U4_PICKS, U4_TUNE_NAMES, U4_TUNES } from '../../src/u4/audio/tunes.ts';
import { renderJobs } from '../../tools/music/render.ts';

/**
 * Ultima IV's music (plan 11c): the Upgrade's nine rendered in every arrangement the Sound choices play, and played
 * where the owner placed them (docs/u4-sound-audit.md §2.3-2.4, §8: the owner's answers 1(a) and 2(b)).
 */

afterEach(() => useTunes(null));

const PUBLIC = fileURLToPath(new URL('../../public/u4music', import.meta.url));
const OCCASIONS: (Occasion | undefined)[] = [undefined, 'title', 'shrine', 'introduction', 'closing'];

describe('Ultima IV’s tunes, as rendered', () => {
  it('pick each tune’s arrangements, borrowed from Ultima V’s tune of the same role', () => {
    const borrowed: [string, string][] = [
      ['TOWNS', 'TRNTLLA.XMI'],
      ['BRITANNIA', 'BRITLAND.XMI'],
      ['DUNGEONS', 'HALLS.XMI'],
      ['CASTLES', 'MONARCH.XMI'],
      ['COMBAT', 'ENGGMNT.XMI'],
      ['SHRINES', 'STONES.XMI'],
      ['RULEBRITANNIA', 'RULEBRIT.XMI'],
    ];
    for (const [u4, u5] of borrowed)
      for (const s of ['classical', 'electronic'] as const)
        expect(arrangementsFor(s, u4, undefined, U4_PICKS), `${s} ${u4}`).toEqual(arrangementsFor(s, u5));
    // The title's and the story's own (Ultima V's title theme's and introduction's choices).
    expect(arrangementsFor('classical', 'TOWNS', 'title', U4_PICKS)).toEqual(['consort']);
    expect(arrangementsFor('electronic', 'TOWNS', 'title', U4_PICKS)).toEqual(['upsidedown']);
    expect(arrangementsFor('classical', 'TOWNS', 'introduction', U4_PICKS)).toEqual(['consort']);
    expect(arrangementsFor('classical', 'SHRINES', 'shrine', U4_PICKS)).toEqual(['piano']);
    expect(arrangementsFor('classical', 'RULEBRITANNIA', 'closing', U4_PICKS)).toEqual(['piano']);
    // No night in Ultima IV; the two with no Ultima V match have picks of their own.
    expect(arrangementsFor('classical', 'BRITANNIA', 'night', U4_PICKS)).toEqual(
      arrangementsFor('classical', 'BRITANNIA', undefined, U4_PICKS),
    );
    expect(arrangementsFor('classical', 'SHOPS', undefined, U4_PICKS)).toEqual(['consort', 'celtic']);
    expect(arrangementsFor('classical', 'FANFARE', undefined, U4_PICKS)).toEqual(['orchestra']);
    for (const name of Object.keys(U4_PICKS)) expect(U4_TUNE_NAMES).toContain(name);
  });

  it('has every tune in every arrangement a Sound choice plays, each file shipped', () => {
    for (const name of U4_TUNE_NAMES)
      for (const soundtrack of SOUNDTRACKS)
        for (const occasion of OCCASIONS)
          for (const a of arrangementsFor(soundtrack, name, occasion, U4_PICKS)) {
            const entry = U4_TUNES.manifest[name]?.[a];
            expect(entry, `${name} ${a}`).toBeDefined();
            expect(existsSync(join(PUBLIC, entry!.file)), entry!.file).toBe(true);
            expect(entry!.loopStart).toBeGreaterThan(0);
            expect(entry!.loopEnd).toBeGreaterThan(entry!.loopStart);
          }
  });

  it('ships its source and its credits', () => {
    expect(xmiSequenceCount(new Uint8Array(readFileSync(join(PUBLIC, 'LARGE.XMI'))))).toBe(9);
    const readme = readFileSync(join(PUBLIC, 'README.txt'), 'utf8');
    for (const credit of ['Aridindae Dragon', 'SpiritWind', 'Minstrel', 'MuseScore General', 'Origin Systems'])
      expect(readme).toContain(credit);
    for (const name of U4_TUNE_NAMES) expect(readme).toContain(name);
    expect(existsSync(join(PUBLIC, 'MuseScore_General_License.md'))).toBe(true);
  });

  it('is rendered whole: the nine in every arrangement, each from its sequence of LARGE.XMI', () => {
    const jobs = renderJobs(U4_TUNES, []);
    const want = U4_TUNE_NAMES.flatMap((tune, i) =>
      arrangementsOf(tune, U4_PICKS).map((arrangement) => ({
        tune,
        arrangement,
        source: { file: 'LARGE.XMI', sequence: i },
        rest: tune === 'FANFARE' ? 5 : 0,
      })),
    );
    expect(jobs).toEqual(want);
    expect(jobs.length).toBeGreaterThan(9 * 2);
  });
});
