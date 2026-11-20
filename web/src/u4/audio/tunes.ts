/**
 * tunes.ts (Ultima IV)
 *
 * Ultima IV's music: the Upgrade's nine tunes (Aridindae Dragon's Ultima 4 Upgrade Patch, v1.3; music v3.15), all in
 * its one file, LARGE.XMI, a sequence each (docs/u4-sound-audit.md 2.2). Numbered as the Upgrade's VGA driver asks
 * for them (its tune less one is the sequence: ULTIMA.COM's INT 66h handler), so tune n is LARGE.XMI's sequence n-1.
 * The renders (tools/music, a game's own set: plan 11c) lie in web/public/u4music beside LARGE.XMI and its credits,
 * their manifest in u4MusicManifest.json; where each plays is the map's music section (soundMap.ts).
 */

import type { Arrangement, Picks } from '../../audio/soundtracks.ts';
import type { TuneSet } from '../../audio/tuneSet.ts';
import manifest from './u4MusicManifest.json';

/** The nine, from 1 in the driver's order; 0 is silence. */
export const U4Tune = {
  None: 0,
  /** Towns, villages and Magincia; the title (sequence 0). */
  Towns: 1,
  /** Britannia: the world, a ship, the balloon. */
  Britannia: 2,
  /** The dungeons and the Abyss. */
  Dungeons: 3,
  /** The four castles. */
  Castles: 4,
  /** Rule Britannia: with Lord British; the Codex's voice. */
  RuleBritannia: 5,
  /** The shops, the inns, the healers, Hawkwind. */
  Shops: 6,
  /** The shrines; Peer at a gem (the Apple II's). */
  Shrines: 7,
  /** Every fight. */
  Combat: 8,
  /** The end, once, as the infinity is shown. */
  Fanfare: 9,
} as const;

/** Each tune's name, U4Tune.Towns first: its key in the picks and the manifest, and its renders' file stem. */
export const U4_TUNE_NAMES = [
  'TOWNS',
  'BRITANNIA',
  'DUNGEONS',
  'CASTLES',
  'RULEBRITANNIA',
  'SHOPS',
  'SHRINES',
  'COMBAT',
  'FANFARE',
] as const;

/** The tunes heard once (rendered with a rest before they come round): the Fanfare, played through as the end begins. */
export const U4_HEARD_ONCE: readonly string[] = ['FANFARE'];

const ALL_CLASSICAL: Arrangement[] = ['celtic', 'consort', 'orchestra', 'piano', 'strings'];
const BUT_PIANO: Arrangement[] = ['celtic', 'consort', 'orchestra', 'strings'];
const ALL_ELECTRONIC: Arrangement[] = ['grid', 'newwave', 'upsidedown'];

/**
 * Electronic's and Classical's arrangements of each tune (audio/soundtracks.ts Choices), on the occasions that have
 * their own (title, shrine, introduction, closing; Ultima IV has no night): first borrowed from Ultima V's tune of the
 * same role (soundtracks.ts PICKS: the audit's §7 item 3), to be chosen by ear on the sound page (u4sounds.html).
 * Change a list here, then render what it names (`npm run u4music`, tools/music/README.md).
 */
export const U4_PICKS: Picks = {
  // Towns, villages and Magincia, as Ultima V's towns (TRNTLLA); the title as its title theme's, the story from the
  // fair as its introduction's last pages (GREYSON).
  TOWNS: {
    classical: { usual: ALL_CLASSICAL, title: ['consort'], introduction: ['consort'] },
    electronic: { usual: ['remastered', ...ALL_ELECTRONIC], title: ['upsidedown'], introduction: ['remastered'] },
  },
  // Britannia, as Ultima V's (BRITLAND) by day.
  BRITANNIA: { classical: { usual: ['original', 'celtic', 'consort'] }, electronic: { usual: ['remastered', 'newwave'] } },
  // The dungeons and the Abyss, as Ultima V's (HALLS).
  DUNGEONS: { classical: { usual: ['original', ...BUT_PIANO] }, electronic: { usual: ['remastered', ...ALL_ELECTRONIC] } },
  // The four castles, as Lord British's in Ultima V (MONARCH).
  CASTLES: {
    classical: { usual: ['orchestra', 'piano', 'strings'] },
    electronic: { usual: ['remastered', 'newwave', 'upsidedown'] },
  },
  // With Lord British, and the end's voice (closing: as Ultima V's closing pages, STONES).
  RULEBRITANNIA: {
    classical: { usual: ['piano'], closing: ['piano'] },
    electronic: { usual: ['upsidedown'], closing: ['remastered'] },
  },
  // The shops (no Ultima V match): its pan flute and harpsichord a consort's.
  SHOPS: { classical: { usual: ['consort', 'celtic'] }, electronic: { usual: ['remastered', 'newwave'] } },
  // The shrines and Peer, as Ultima V's (STONES).
  SHRINES: {
    classical: { usual: ['celtic', 'orchestra', 'strings'], shrine: ['piano'] },
    electronic: { usual: ['original', 'remastered', 'newwave'], shrine: ['upsidedown'] },
  },
  // Every fight, as Ultima V's (ENGGMNT).
  COMBAT: { classical: { usual: BUT_PIANO }, electronic: { usual: ['original', 'remastered', ...ALL_ELECTRONIC] } },
  // The end (no Ultima V match; heard once): brass, an orchestra's.
  FANFARE: { classical: { usual: ['orchestra'] }, electronic: { usual: ['remastered'] } },
};

/** Ultima IV's music, as its entry sets it (u4/audio/effects.ts useU4Sound). */
export const U4_TUNES: TuneSet = {
  names: U4_TUNE_NAMES,
  sources: Object.fromEntries(U4_TUNE_NAMES.map((name, i) => [name, { file: 'LARGE.XMI', sequence: i }])),
  heardOnce: U4_HEARD_ONCE,
  picks: U4_PICKS,
  manifest,
  folder: 'u4music',
  manifestFile: 'src/u4/audio/u4MusicManifest.json',
};
