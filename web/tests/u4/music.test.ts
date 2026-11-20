import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import { arrangementsFor, arrangementsOf, SOUNDTRACKS, type Occasion } from '../../src/audio/soundtracks.ts';
import { useTunes } from '../../src/audio/tuneSet.ts';
import { xmiSequenceCount } from '../../src/audio/xmi.ts';
import { MUSIC_MAP, type MusicEntry } from '../../src/u4/audio/soundMap.ts';
import { U4_PICKS, U4_TUNE_NAMES, U4_TUNES, U4Tune } from '../../src/u4/audio/tunes.ts';
import { beginBattle } from '../../src/u4/game/battle.ts';
import {
  FAIR_PAGE,
  musicAtPrompt,
  musicForPlace,
  musicForStoryPage,
  placeMusic,
  playedThrough,
  playSetPiece,
} from '../../src/u4/game/music.ts';
import { renderJobs } from '../../tools/music/render.ts';
import { party } from './magicHelpers.ts';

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

/** A party in Britannia whose sound keeps each tune asked for (and its occasion), and each sleep's length. */
function listening(): ReturnType<typeof party> & { asked: [number, Occasion | undefined][]; slept: number[] } {
  const it = party(1);
  const asked: [number, Occasion | undefined][] = [];
  const slept: number[] = [];
  it.p.sound.music = (tune, occasion) => void asked.push([tune, occasion]);
  it.p.sleep = async (ms?: number) => void slept.push(ms ?? 0);
  return { ...it, asked, slept };
}

const T = U4Tune;
const last = (asked: [number, Occasion | undefined][]) => asked.at(-1);

describe('Ultima IV’s music, by where the party is', () => {
  it('plays each place’s tune: Britannia, the castles, the towns and villages, the dungeons, a fight', () => {
    const { g, asked } = listening();
    const at = (location: number): number => {
      g.s.location = location;
      musicForPlace(g);
      return last(asked)![0];
    };
    expect(at(0)).toBe(T.Britannia);
    for (const transport of [0x10, 0x14, 0x18]) {
      g.s.transport = transport; // a ship, a horse, the balloon: Britannia's still
      expect(at(0)).toBe(T.Britannia);
    }
    for (let l = 1; l <= 4; l++) expect(at(l), `castle ${l}`).toBe(T.Castles);
    for (let l = 5; l <= 0x10; l++) expect(at(l), `town ${l}`).toBe(T.Towns);
    for (let l = 0x11; l <= 0x18; l++) expect(at(l), `dungeon ${l}`).toBe(T.Dungeons);
    g.s.location = 0;
    beginBattle(g, 0x80, null);
    expect(placeMusic(g)).toBe('combat');
    expect(at(0)).toBe(T.Combat);
    expect(asked.every(([, o]) => o === undefined)).toBe(true);
  });

  it('holds a set piece till the next prompt, then the place’s tune', () => {
    const pieces: [keyof typeof MUSIC_MAP, number, Occasion | undefined][] = [
      ['lordBritish', T.RuleBritannia, undefined],
      ['shop', T.Shops, undefined],
      ['shrine', T.Shrines, 'shrine'],
      ['peer', T.Shrines, undefined],
      ['camp', T.None, undefined],
      ['death', T.None, undefined],
      ['chamber', T.None, undefined],
      ['title', T.Towns, 'title'],
      ['story', T.None, undefined],
      ['fair', T.Towns, 'introduction'],
    ];
    for (const [name, tune, occasion] of pieces) {
      const { g, asked } = listening();
      g.s.location = 1;
      playSetPiece(g, name);
      expect(last(asked), name).toEqual([tune, occasion]);
      musicForPlace(g); // a fight's end, say: the set piece still
      expect(last(asked), name).toEqual([tune, occasion]);
      musicAtPrompt(g);
      expect(last(asked), name).toEqual([T.Castles, undefined]);
      musicAtPrompt(g);
      expect(last(asked), name).toEqual([T.Castles, undefined]);
    }
  });

  it('lets a fight sound over a set piece, and gives the set piece the music back after it', () => {
    const { g, asked } = listening();
    playSetPiece(g, 'camp');
    beginBattle(g, 0x80, null);
    musicForPlace(g);
    expect(last(asked)).toEqual([T.Combat, undefined]);
    g.battle = null;
    musicForPlace(g);
    expect(last(asked)).toEqual([T.None, undefined]); // the camp's silence again, as the Upgrade's
    musicAtPrompt(g);
    expect(last(asked)).toEqual([T.Britannia, undefined]);
  });

  it('plays the Fanfare through once as the infinity is shown, then Rule Britannia over the voice', async () => {
    const { g, asked, slept } = listening();
    playSetPiece(g, 'infinity');
    expect(asked[0]).toEqual([T.Fanfare, undefined]);
    musicAtPrompt(g); // the end holds through anything that might ask
    expect(last(asked)).toEqual([T.Fanfare, undefined]);
    await Promise.resolve();
    await Promise.resolve();
    expect(slept).toEqual([playedThrough(T.Fanfare)]);
    expect(last(asked)).toEqual([T.RuleBritannia, 'closing']);
    musicAtPrompt(g);
    expect(last(asked)).toEqual([T.RuleBritannia, 'closing']);
  });

  it('forgets the Fanfare’s follow-on when something else has taken the music first', async () => {
    const { g, p, asked } = listening();
    let wake = (): void => {};
    p.sleep = () => new Promise<void>((r) => (wake = r));
    playSetPiece(g, 'infinity');
    playSetPiece(g, 'title');
    wake();
    await Promise.resolve();
    await Promise.resolve();
    expect(asked).toEqual([
      [T.Fanfare, undefined],
      [T.Towns, 'title'],
    ]);
  });

  it('times the Fanfare by its render (less the five seconds’ rest, then a second into it), else by the Upgrade’s 43 s', () => {
    const file = (loopStart: number, loopEnd: number) => ({ file: 'x', loopStart, loopEnd });
    expect(playedThrough(T.Fanfare, { FANFARE: { original: file(4.5, 52.5), orchestra: file(4.5, 51) } })).toBe(44000);
    expect(playedThrough(T.Fanfare, {})).toBe(44000);
    const real = playedThrough(T.Fanfare);
    expect(real).toBeGreaterThan(40000);
    expect(real).toBeLessThan(48000);
  });

  it('keeps the story silent till the fair’s page, then Towns, kept as the pages are turned back', () => {
    const { g, asked } = listening();
    expect(FAIR_PAGE).toBe(0x2b);
    musicForStoryPage(g, 0x1d);
    expect(last(asked)).toEqual([T.None, undefined]);
    musicForStoryPage(g, FAIR_PAGE - 1);
    expect(last(asked)).toEqual([T.None, undefined]);
    musicForStoryPage(g, FAIR_PAGE);
    expect(last(asked)).toEqual([T.Towns, 'introduction']);
    musicForStoryPage(g, FAIR_PAGE - 1);
    expect(last(asked)).toEqual([T.Towns, 'introduction']);
    musicForStoryPage(g, 0x34);
    expect(last(asked)).toEqual([T.Towns, 'introduction']);
  });

  it('is the map’s: every place and set piece with its tune and how long it holds', () => {
    const map: Readonly<Record<string, MusicEntry>> = MUSIC_MAP;
    const table = Object.fromEntries(Object.entries(map).map(([n, e]) => [n, [e.tune, e.occasion, e.holds]]));
    expect(table).toEqual({
      britannia: [T.Britannia, undefined, 'place'],
      towns: [T.Towns, undefined, 'place'],
      castles: [T.Castles, undefined, 'place'],
      dungeons: [T.Dungeons, undefined, 'place'],
      combat: [T.Combat, undefined, 'place'],
      title: [T.Towns, 'title', 'prompt'],
      story: [T.None, undefined, 'prompt'],
      fair: [T.Towns, 'introduction', 'prompt'],
      lordBritish: [T.RuleBritannia, undefined, 'prompt'],
      shop: [T.Shops, undefined, 'prompt'],
      shrine: [T.Shrines, 'shrine', 'prompt'],
      peer: [T.Shrines, undefined, 'prompt'],
      camp: [T.None, undefined, 'prompt'],
      death: [T.None, undefined, 'prompt'],
      chamber: [T.None, undefined, 'prompt'],
      infinity: [T.Fanfare, undefined, 'end'],
      voice: [T.RuleBritannia, 'closing', 'end'],
    });
    // Every tune of the nine is placed somewhere.
    for (let t = 1; t <= 9; t++)
      expect(
        Object.values(map).some((e) => e.tune === t),
        `tune ${t}`,
      ).toBe(true);
  });
});
