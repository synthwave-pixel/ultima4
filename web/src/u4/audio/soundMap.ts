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
import { U4Tune } from './tunes.ts';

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

/**
 * Every place and set piece with music, by name (§2.3-2.4, §6; the owner's answers 1(a) and 2(b), "My calls"): the
 * Apple II's placement where it had music, the Upgrade's where it had none, chosen by where the party is (never by
 * the text on the screen, as the Upgrade's driver did). What sounds is a fight's tune while one lasts, else the set
 * piece's, else the place's (u4/game/music.ts). A 'prompt' set piece holds the music until the next command prompt -
 * in Britannia, a place or a dungeon - and a fight's end gives it back; an 'end' one until it has played through,
 * or for good.
 */
export const MUSIC_MAP = {
  // The places.
  britannia: { what: 'Britannia: afoot, ahorse, aboard ship, aloft, at a moongate', tune: U4Tune.Britannia, holds: 'place' },
  towns: { what: 'The eight towns and the four villages, Magincia too', tune: U4Tune.Towns, holds: 'place' },
  castles: {
    what: "The castles: Lord British's, the Lycaeum, Empath Abbey, Serpent's Hold (raised there after death too)",
    tune: U4Tune.Castles,
    holds: 'place',
  },
  dungeons: { what: 'The eight dungeons, the Abyss among them', tune: U4Tune.Dungeons, holds: 'place' },
  combat: { what: "A fight, a dungeon's room (over any set piece, and back to it after)", tune: U4Tune.Combat, holds: 'place' },
  // The title and the story (the Apple II's: the towne tune from the fair's page, STR(0x2B)).
  title: {
    what: "The title, from the opening, and the new Avatar's name: until the game's first prompt",
    tune: U4Tune.Towns,
    occasion: 'title',
    holds: 'prompt',
  },
  story: { what: "The story's pages before the fair: silent (the Apple II's)", tune: U4Tune.None, holds: 'prompt' },
  fair: {
    what: "The story from the fair's page on, the gypsy's reading and her farewell",
    tune: U4Tune.Towns,
    occasion: 'introduction',
    holds: 'prompt',
  },
  // Set pieces in play.
  lordBritish: { what: "Lord British's audience", tune: U4Tune.RuleBritannia, holds: 'prompt' },
  shop: { what: 'A shop, the inn, the healer, the pub, the guild, the stables, Hawkwind', tune: U4Tune.Shops, holds: 'prompt' },
  shrine: { what: 'A shrine, once its rune seats the party', tune: U4Tune.Shrines, occasion: 'shrine', holds: 'prompt' },
  peer: { what: "A gem's map, by Peer or the View spell (the Apple II's do_view: the shrine tune)", tune: U4Tune.Shrines, holds: 'prompt' },
  camp: { what: 'Hole up and camp: silent (an ambush has the fight’s tune, then silence again)', tune: U4Tune.None, holds: 'prompt' },
  death: { what: 'The party dead: silent, till raised in Lord British’s castle', tune: U4Tune.None, holds: 'prompt' },
  chamber: { what: "The Codex's chamber, from its sudden darkness: silent (the Upgrade's)", tune: U4Tune.None, holds: 'prompt' },
  // The end.
  infinity: { what: 'The end: the Fanfare, played through once as the infinity is shown', tune: U4Tune.Fanfare, holds: 'end' },
  voice: {
    what: "The end: Rule Britannia after the Fanfare, over the voice's pages, the stones and the congratulations",
    tune: U4Tune.RuleBritannia,
    occasion: 'closing',
    holds: 'end',
  },
} as const satisfies Record<string, MusicEntry>;
export type MusicName = keyof typeof MUSIC_MAP;
