/**
 * soundMap.ts (Ultima IV)
 *
 * Ultima IV's sound in one place: the only file to change to change what plays where (docs/u4-sound-audit.md §5 and
 * §2.3-2.4, the owner's answers and "My calls").
 *
 * - **Effects**: each event the game sounds, by name - 1985's PC speaker sound for it (the routine and argument
 *   AVATAR.EXE passes, `speaker.ts`), what the three suites play (a sound of Ultima V's suites by its name,
 *   `audio/sfxKeys.ts` and `dev/sfxCatalogue.ts`; a cue as `cue:<Name>`, `game/cues.ts`; null for the speaker's sound
 *   softened; 'silent'), whether the game waits it out (the picture follows it) and whether it never lowers the music
 *   (heard too often). Upgrade (2001) plays the speaker column; where 1985 was silent, it is (speaker null). The game
 *   plays one with `playEffect(g, name, arg)` (effects.ts).
 * - **Music**: each place and set piece, by name, to its tune (`tunes.ts U4Tune`), the occasion it is asked on (its
 *   arrangements of its own, `audio/soundtracks.ts`) and how long it holds the music.
 *
 * Hear any entry on the sound page (`u4sounds.html`, the dev server): it lists both sections as they stand. To change a
 * sound: change its entry; to change a tune's arrangements, `tunes.ts U4_PICKS`; to re-render the tunes, the music
 * README (`tools/music/README.md`).
 */

import type { Occasion } from '../../audio/soundtracks.ts';
import type { SpeakerSound } from './speaker.ts';

/** What the suites play for an effect: a suite sound's key, null for the speaker's softened, or 'silent'. */
export type SuiteSound = string | null;

/** An effect: an event the game sounds. */
export interface EffectEntry {
  /** What happens, as the reader and the sound page say it. */
  what: string;
  /** 1985's PC speaker sound for it; null where 1985 was silent (then nothing in Upgrade (2001), and no wait). */
  speaker: SpeakerSound | null;
  /** What the Classical, Electronic and Ambient suites play: a key, null (the speaker's, softened), or 'silent'; or by the call's argument. */
  suite: SuiteSound | ((arg: number) => SuiteSound);
  /** The picture follows the sound: the game waits the speaker's sound out (else a moment at most). */
  timed?: boolean;
  /** Heard too often to lower the music for (steps, blows, hits). */
  unducked?: boolean;
  /** The arguments the sound page plays it with, a button each (else one, with none). */
  args?: readonly number[];
}

/** A place's or a set piece's music. */
export interface MusicEntry {
  /** Where, or what happens, as the reader and the sound page say it. */
  what: string;
  /** Its tune (tunes.ts U4Tune; U4Tune.None for silence). */
  tune: number;
  /** The occasion it is asked on, where its tune has arrangements of its own there. */
  occasion?: Occasion;
  /** A place's tune, while the party is there; a set piece's, until the next prompt, or until it ends. */
  holds: 'place' | 'prompt' | 'end';
}

// --- Effects (plan 11b) -------------------------------------------------------------------------------------------

/** Every event Ultima IV sounds, by name (§5's table): plan 11b's. */
export const EFFECT_MAP = {} as const satisfies Record<string, EffectEntry>;
export type EffectName = keyof typeof EFFECT_MAP;

// --- Music (plan 11c) ---------------------------------------------------------------------------------------------

/** Every place and set piece with music, by name (§2.3-2.4, the owner's answer 2(b)): plan 11c's. */
export const MUSIC_MAP = {} as const satisfies Record<string, MusicEntry>;
export type MusicName = keyof typeof MUSIC_MAP;
