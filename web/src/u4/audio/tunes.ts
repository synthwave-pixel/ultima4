/**
 * tunes.ts (Ultima IV)
 *
 * Ultima IV's music: the Upgrade's nine tunes (Aridindae Dragon's Ultima 4 Upgrade Patch, v1.3; music v3.15), all in
 * its one file, LARGE.XMI, a sequence each (docs/u4-sound-audit.md 2.2). Numbered as the Upgrade's VGA driver asks
 * for them (its tune less one is the sequence: ULTIMA.COM's INT 66h handler), so tune n is LARGE.XMI's sequence n-1.
 * The renders (tools/music, a game's own set: plan 11c) lie in web/public/u4music beside LARGE.XMI and its credits,
 * their manifest in u4MusicManifest.json; where each plays is the map's music section (soundMap.ts).
 */

import type { Picks } from '../../audio/soundtracks.ts';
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

/**
 * Electronic's and Classical's arrangements of each tune (audio/soundtracks.ts Choices): plan 11c's, first borrowed
 * from Ultima V's tune of the same role, then chosen by ear on the sound page (u4sounds.html). None yet: each plays
 * the Remastered's (arrangementsFor).
 */
export const U4_PICKS: Picks = {};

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
