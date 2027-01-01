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

/*
 * The 1985 column is AVATAR.EXE's `sound(n, x)` at the event (U4_SOUND.ASM's routines: 0 footstep, 1 blocked, 2 what,
 * 3 cannon, 4 player attack, 5 foe attack, 6 damage, 7 firewalk, 8 alert, 9 spell effect (x: its pitch), 10 cast (x:
 * its notes), 11 drown, 12 twister). On a routine that takes no argument, the port's argument is how many times it
 * sounds in a row (a step's two clicks). Where 1985 made one moment of two sounds (the cast's notes, then the warble;
 * C_1584's hiss, then the shake's clicks) each is an entry, the suites voicing the moment on the first.
 */

/** Ultima V's spells by circle (spell1-8), Ultima IV's by cost: 5, 10, 15, 20, 25, 30, 40, 45 (AVATAR.EXE's D_208C). */
const COSTS = [5, 10, 15, 20, 25, 30, 40, 45];
const spellByCost = (mp: number): string => `spell${Math.min(8, COSTS.findIndex((c) => c >= mp) + 1 || 8)}`;
/** The sexes as PARTY.SAV keeps them (0x0B a man, 0x0C a woman): a member's death in their own voice (game/cues.ts deathCue). */
const deathBySex = (sex: number): string => (sex === 0x0c ? 'cue:DeathFemale' : 'cue:DeathMale');

/**
 * The Codex's eleven right answers, each a sound heard on the adventure, at least vaguely its own (the owner's,
 * 2026-12-13: one sound for all grew tiresome): Honesty a spell's notes (Moonglow's mages); Compassion the healer's
 * cure; Valor a fight won (Jhelom); Justice the guards' alarm (the owner's pick); Sacrifice a field dispelled (the owner's pick);
 * Honor a new level from Lord British (the owner's pick); Spirituality a climb, rising (not
 * the moongate: heard soon after); Humility the shrine's chime (kneeling); Truth the dearest spell's notes (the owner's
 * pick); Love the whirlpool (the owner's); Courage a fight begun.
 */
const CODEX_ANSWERS = [
  'spell5',
  'raise',
  'victory1',
  'cue:Alarm',
  'cue:Dissolve',
  'revive',
  'cue:Upwards',
  'shrine1',
  'spell8',
  'whirl',
  'cue:CombatStart',
] as const;
const codexAnswer = (q: number): string => CODEX_ANSWERS[Math.max(0, Math.min(CODEX_ANSWERS.length - 1, q))];

/** Every event Ultima IV sounds, by name (§5's table): plan 11b's. */
export const EFFECT_MAP = {
  // Steps and bumps (U4_MAP.C, U4_COMBB.C, U4_DNG.C).
  footstep: {
    what: "A step on foot (the command's click and the step's: 2; a gallop 4)",
    speaker: { routine: 0 },
    suite: 'step0',
    unducked: true,
    args: [1, 2],
  },
  hoofstep: { what: 'A step on a horse', speaker: { routine: 0 }, suite: 'cue:HorseWalk', unducked: true, args: [2, 4] },
  fightStep: { what: 'A step in a fight (tried, then made)', speaker: { routine: 0, arg: 2 }, suite: 'step0', unducked: true },
  dungeonStep: { what: 'A step below ground (1985: none)', speaker: null, suite: 'dunstep0', unducked: true },
  blocked: { what: 'Blocked!, or All must use same exit!', speaker: { routine: 1 }, suite: 'blocked', unducked: true },
  refused: { what: 'A typed key refused (a talk word too long)', speaker: { routine: 1 }, suite: 'denyhi', unducked: true },
  droppedSome: { what: 'Reagents over 99: Dropped some!', speaker: { routine: 1 }, suite: 'denyhi' },
  badCommand: { what: 'Bad command!, Not Here! below ground', speaker: { routine: 2 }, suite: 'denylo', unducked: true },
  landHere: { what: 'The balloon cannot land here', speaker: { routine: 1 }, suite: 'blocked' },

  // The ship and the pirates (U4_GET.C cmd_fire, U4_NPC.C C_5569, U4_AI.C).
  cannon: { what: "The ship's cannon fired", speaker: { routine: 3 }, suite: 'cannon', unducked: true },
  broadsidesOnly: { what: 'Broadsides Only!', speaker: { routine: 2 }, suite: 'denylo' },
  shotHit: { what: 'A shot strikes a ship or creature', speaker: { routine: 6 }, suite: 'shiphit', unducked: true },
  foeFire: { what: "A pirate's broadside, a foe's missile", speaker: { routine: 3 }, suite: 'foefire', unducked: true },

  // Fights (U4_COMBA.C, U4_AI.C).
  partyAttack: { what: "The party's blow or shot", speaker: { routine: 4 }, suite: 'attack', unducked: true },
  foeHit: { what: 'A foe hit (a blow, a missile, a field, Jinx)', speaker: { routine: 6 }, suite: 'damage', unducked: true },
  foeBlow: { what: "A foe's blow", speaker: { routine: 5 }, suite: 'cue:Attack', unducked: true },
  memberHurt: { what: 'A member hurt by a foe', speaker: { routine: 7 }, suite: 'cue:Ouch', unducked: true },
  memberStruck: { what: 'A member poisoned or slept by a missile', speaker: { routine: 7 }, suite: 'status' },
  flees: { what: 'A foe flees, a member leaves the field', speaker: { routine: 8 }, suite: 'cue:Withdraw' },
  stolen: { what: 'Food or gold stolen', speaker: { routine: 8 }, suite: 'vanish' },
  foeSleep: { what: "A Balron's or Reaper's sleep", speaker: { routine: 9, arg: 0x80 }, suite: 'cue:MonsterSpell', timed: true },

  // Magic (U4_SPELL.C).
  castNotes: {
    what: 'A spell cast: its notes, one for each point of its cost',
    speaker: { routine: 10 },
    suite: spellByCost,
    timed: true,
    args: COSTS,
  },
  warble: {
    what: "A spell's warble (0x60 + the spell), the view flashed",
    speaker: { routine: 9 },
    suite: 'silent',
    timed: true,
    args: [0x60, 0x79],
  },
  failed: { what: 'Failed! (or Negate)', speaker: { routine: 8 }, suite: 'failure' },
  tremor: { what: 'The Earth trembling: the candle lit, the Skull raised or cast in', speaker: { routine: 6 }, suite: 'shake' },
  energyField: { what: 'An energy field cast (1985: none)', speaker: null, suite: 'cue:ForceField' },
  dispel: { what: 'A field dispelled (1985: none)', speaker: null, suite: 'cue:Dissolve' },

  // Hurt (U4_MAIN.C, U4_DNG.C, U4_EVT.C, U4_UTIL.C C_1584).
  poisoned: { what: "Poison's hurt each turn", speaker: { routine: 6 }, suite: 'status' },
  starving: { what: 'Starving!', speaker: { routine: 6 }, suite: 'damage' },
  poisonField: { what: 'A poison or sleep field, a swamp: a member on it', speaker: { routine: 7 }, suite: 'status' },
  // Lava and fire heard as fire, after the step onto them (the owner's, 2026-12-14): a member's in a fight, the party's above.
  burning: { what: 'A member on fire or lava in a fight', speaker: { routine: 7 }, suite: 'cue:Immolate', unducked: true },
  groundBurn: {
    what: "Lava or a fire field underfoot in Britannia or a town (1985: C_1584's alone)",
    speaker: null,
    suite: 'cue:Immolate',
    unducked: true,
  },
  partyHit: { what: 'Everyone struck (C_1584): its hiss', speaker: { routine: 6 }, suite: 'silent' },
  shakeClicks: { what: 'The screen shaken (C_1584, the candle, the Skull): its clicks', speaker: 'shake', suite: 'silent', timed: true },
  quake: { what: "The Codex's chamber shaken", speaker: 'shake', suite: 'shake', timed: true },
  fireTrap: { what: "A fire field below ground (1985: C_1584's)", speaker: null, suite: 'cue:Immolate' },
  rockTrap: { what: "Falling rocks or a pit (1985: C_1584's)", speaker: null, suite: 'trapfall' },
  chestTrap: { what: "A chest's trap sprung on a member", speaker: { routine: 7 }, suite: 'status' },
  evaded: { what: "A chest's trap evaded", speaker: { routine: 8 }, suite: 'failure' },

  // The gates and the hurricanes (U4_MAP.C C_2A91, U4_COMBB.C).
  moongate: { what: "A moongate (leaving, arriving; the shrine's)", speaker: { routine: 9, arg: 0xa0 }, suite: 'moongate', timed: true },
  whirlpool: { what: 'A whirlpool takes the ship', speaker: { routine: 11 }, suite: 'whirl', timed: true },
  twister: { what: 'A twister strikes the party', speaker: { routine: 12 }, suite: 'air', timed: true },
  swallowedWhirl: { what: 'A whirlpool swallows a creature', speaker: { routine: 11 }, suite: 'whirl' },
  swallowedTwister: { what: 'A twister swallows a creature', speaker: { routine: 12 }, suite: 'air' },

  // Blessings (U4_LB.C, U4_SHOPS.C, U4_SHRIN.C).
  lbHeal: { what: 'Lord British heals: his notes', speaker: { routine: 10, arg: 10 }, suite: 'raise', timed: true },
  lbRaise: { what: 'Lord British raises the dead: his notes', speaker: { routine: 10, arg: 20 }, suite: 'revive', timed: true },
  blessing: { what: "Lord British's blessing, after his notes", speaker: { routine: 9, arg: 0xc0 }, suite: 'silent', timed: true },
  levelUp: { what: 'A new level from Lord British', speaker: { routine: 9, arg: 0xc0 }, suite: 'revive', timed: true },
  healed: { what: "A healer's cure, heal or raising", speaker: { routine: 9, arg: 0xc0 }, suite: 'raise', timed: true },
  avatarhood: { what: 'Partial Avatarhood', speaker: { routine: 9, arg: 0xff }, suite: 'shrine1', timed: true },

  // Below ground and the Codex (U4_SRCH2.C, U4_USE.C, U4_END.C).
  orb: { what: 'An orb touched', speaker: { routine: 7, arg: 3 }, suite: 'shock' },
  foulWater: { what: "A fountain's foul water", speaker: { routine: 7, arg: 3 }, suite: 'status' },
  altarRight: {
    what: "A stone used right on an altar of the Abyss, or the key's stones in an altar room: an orb's (the owner's, 2026-12-13; 1985: none)",
    speaker: null,
    suite: 'shock',
  },
  altarWrong: {
    what: "A wrong virtue or stone on an altar of the Abyss, or wrong stones in an altar room (the owner's, 2026-12-13; 1985: none)",
    speaker: null,
    suite: 'blocked',
  },
  questFind: {
    what: "A piece of the quest found: a rune, a stone, the Bell, Book, Candle, Skull, Horn or Wheel, the mystic arms (Ultima V's Sceptre reclaimed; the owner's, 2026-12-14; 1985: none)",
    speaker: null,
    suite: 'sceptre',
  },
  hornBlown: {
    what: "The Horn blown: a horn's call, Lord British's and the healers' (the owner's, 2026-12-14; 1985: none)",
    speaker: null,
    suite: 'raise',
  },
  wheelMounted: {
    what: "The Wheel mounted aboard ship: Ultima V's magic thing used (the owner's, 2026-12-14; 1985: none)",
    speaker: null,
    suite: 'artifact',
  },
  bellRung: {
    what: "The Bell rung at the Abyss's mouth: bells struck (the owner's, 2026-12-14; 1985: none)",
    speaker: null,
    suite: 'chime',
  },
  bookRead: { what: "The Book read at the Abyss's mouth (the owner's, 2026-12-14; 1985: none)", speaker: null, suite: 'gatein' },
  candleLit: {
    what: "The Candle lit at the Abyss's mouth, before the tremor (the owner's, 2026-12-14; 1985: none)",
    speaker: null,
    suite: 'cue:TorchIgnite',
  },
  skullCast: {
    what: "The Skull cast into the Abyss, before its shakes (the owner's, 2026-12-14; 1985: none)",
    speaker: null,
    suite: 'possess',
  },
  codexVoice: { what: "The Codex's voice (1985: none)", speaker: null, suite: 'cue:Invocation' },
  codexFlash: {
    what: 'A Codex answer right, with its flash: a sound of the adventure for each (by the answer; Remastered; 1985: none)',
    speaker: null,
    suite: codexAnswer,
    args: CODEX_ANSWERS.map((_, q) => q),
  },
  codexKey: {
    what: "The Key of Three Parts flashing as passage is granted: a twister's rush (Remastered; 1985: none)",
    speaker: null,
    suite: 'air',
  },
  codexWrong: { what: 'A Codex answer wrong, the Word too (1985: none)', speaker: null, suite: 'failure' },

  // The title (TITLE.EXE).
  dissolve: { what: 'Ultima IV dissolving in', speaker: 'dissolve', suite: null },

  // Ultima V's cues where 1985 was silent (game/cues.ts): Upgrade (2001) keeps the silence.
  ladderUp: { what: 'Climb (1985: none)', speaker: null, suite: 'cue:Upwards', unducked: true },
  ladderDown: { what: 'Descend (1985: none)', speaker: null, suite: 'cue:Downwards', unducked: true },
  torch: { what: 'A torch lit (1985: none)', speaker: null, suite: 'cue:TorchIgnite', unducked: true },
  mountHorse: { what: 'A horse boarded (1985: none)', speaker: null, suite: 'cue:MountHorse', unducked: true },
  doorOpen: { what: 'A door opened (1985: none)', speaker: null, suite: 'cue:DoorOpen' },
  doorClose: { what: 'A door swinging shut (1985: none)', speaker: null, suite: 'cue:DoorClose' },
  roomClick: {
    what: "A dungeon room changed by a step (1985: none; the speaker's click)",
    speaker: { routine: 0 },
    suite: 'cue:DoorClose',
  },
  alarm: { what: 'The guards turned on the party (1985: none)', speaker: null, suite: 'cue:Alarm' },
  combatStart: { what: 'A fight begun (1985: none)', speaker: null, suite: 'cue:CombatStart' },
  victory: { what: "A fight won, in Enhanced (1985: none; Ultima V's victory tune)", speaker: null, suite: 'victory1' },
  death: { what: 'A member killed (1985: none)', speaker: null, suite: deathBySex, args: [0x0b, 0x0c] },
  partyDeath: { what: 'The party dead (1985: none)', speaker: null, suite: 'cue:BigDeath' },
} as const satisfies Record<string, EffectEntry>;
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
  camp: { what: "Hole up and camp: silent (an ambush has the fight's tune, then silence again)", tune: U4Tune.None, holds: 'prompt' },
  death: { what: "The party dead: silent, till raised in Lord British's castle", tune: U4Tune.None, holds: 'prompt' },
  emptyChamber: {
    what: "The Codex's chamber, empty, from its sudden darkness till passage is granted: silent (the owner's, 2026-12-13)",
    tune: U4Tune.None,
    holds: 'prompt',
  },
  chamber: {
    what: "The Codex's chamber, from passage granted: the shrine tune, looped (the owner's, 2026-12-13); the Upgrade (2001) silent, as it was",
    tune: U4Tune.Shrines,
    occasion: 'shrine',
    holds: 'prompt',
  },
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
