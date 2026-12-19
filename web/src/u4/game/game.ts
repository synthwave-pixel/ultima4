/**
 * game.ts
 *
 * Ultima IV's running game, on the engine's GameCore (printing, settings, hooks, the menus' memory): the party as
 * PARTY.SAV holds it (state/party.ts), the creatures and things about (MONSTERS.SAV, and Britannia's own while the
 * party is in a town or dungeon, OUTMONST.SAV), and where the party is, by the save's location (U4_LOC.H: 0
 * Britannia, 0x01-0x04 the castles, 0x05-0x10 the towns, 0x11-0x18 the dungeons).
 */

import { LADY } from '../../game/appearance.ts';
import { Fog } from '../../game/fog.ts';
import { GameCore } from '../../game/gameCore.ts';
import type { Platform } from '../../game/io.ts';
import { readNpcs, type Npcs } from '../data/maps.ts';
import { readParty, type Party } from '../state/party.ts';
import type { U4Data } from './data.ts';
import type { Battle } from './battle.ts';
import { noAura, type Aura } from './aura.ts';
import type { TownState } from './town.ts';
import type { DungeonState } from './dungeon.ts';
import type { Shot, Whirled } from './wanderers.ts';
import { Vocabulary } from '../../game/words.ts';
import { newVirtueState, type VirtueState } from './virtue.ts';
import { newKarmaRecord, startsForClass, type KarmaRecord } from './karma/record.ts';
import { newJournalState, type JournalState } from './journal.ts';
import type { MappedState } from './levelMap.ts';
import type { Question } from './newGame.ts';
import type { U4Remastered } from '../ui/remastered.ts';
import { isShip } from './move.ts';
import { knowClasses } from './saves.ts';

/** An empty table of 32 creatures or things. */
const noOne = (): Npcs => readNpcs(new Uint8Array(256));

export class U4Game extends GameCore {
  /** The party, as PARTY.SAV holds it. */
  s: Party;
  /** The creatures and things where the party is (MONSTERS.SAV). */
  monsters: Npcs = noOne();
  /** Britannia's, kept while the party is in a town or a dungeon (OUTMONST.SAV). */
  outMonsters: Npcs = noOne();
  /** The fight going on (battle.ts), or null. */
  battle: Battle | null = null;
  /** The castle, town or village the party is in (town.ts), or null in Britannia. */
  town: TownState | null = null;
  /** The dungeon the party is in, its levels as they now stand (dungeon.ts; DNGMAP.SAV), or null. */
  dungeon: DungeonState | null = null;
  /** The words the party has learnt (game/words.ts), from Ultima IV's lexicon (u4Lexicon.ts, set before the game is made). */
  words = new Vocabulary();
  /** The townsman talked to now (the people's table's slot, talk.ts), or -1. */
  talkingTo = -1;
  /** The spell at work (aura.ts: spell_sta, spell_cnt), not saved. */
  aura: Aura = noAura();
  /** The spell last mixed (mix.ts), and each member's last cast (magic.ts): where the spell list's bar starts. */
  lastMix = -1;
  lastSpell = new Map<number, number>();
  /** The port's own state of the virtues' rules (virtue.ts VirtueState), saved beside PARTY.SAV. */
  virtue: VirtueState = newVirtueState();
  /**
   * How often the live new model's meters have risen and fallen (karma/engine.ts movesMark, movedSince: the tint's
   * direction), as Ultima V's Game.karmaMoves; never saved.
   */
  karmaMoves = { up: 0, down: 0 };
  /**
   * Story's and Modern's karma (karma/record.ts), saved beside PARTY.SAV: a new character's from the gypsy's reading
   * (newGame.ts), a save's as it was.
   */
  karma: KarmaRecord;
  /** What the journal remembers (journal.ts), saved beside PARTY.SAV. */
  journal: JournalState = newJournalState();
  /** What the party has seen below, by dungeon and level (levelMap.ts), saved beside PARTY.SAV. */
  mapped: MappedState = {};
  /**
   * What the party has seen of Britannia (game/fog.ts, Ultima V's): every square the view has shown, marked as the view
   * is drawn (play.ts refresh), for the world map (u4/ui/worldMap.ts), saved beside PARTY.SAV.
   */
  fog = new Fog();
  /** The squares of Britannia a spell changed (Dispel's), by their index in `world`, till the window is read again. */
  readonly worldEdits = new Set<number>();
  /** The Abyss's mouth opened by Dispel in Enhanced (abyssMouth.ts), saved beside PARTY.SAV. */
  mouthOpen = false;
  /** The open mouth's whirlpool frame (0 or 1), turned as the creatures' are (play.ts idle). */
  mouthFrame = 0;
  private ownWorld: Uint8Array | null = null;
  /** Remastered's art, once made (u4/ui/looks.ts): what the drawing points map Ultima IV's tiles by (enhanced.ts remastered). */
  remastered: U4Remastered | null = null;
  /**
   * A horse at a gallop (D_95C6): kept here, not on the play screen, so what sets the party on foot without X-it -
   * Lord British's raising (C_0EB1), the Codex sending the party out (U4_END.C), a cheat that moves it - ends it too.
   */
  gallop = false;
  /**
   * Where the party last left a ship (ship_x, ship_y; move.ts MoveWorld): boarding another, its hull is new. Kept here,
   * not on the play screen, so a creature's missile meeting that ship knows it for the party's (wanderers.ts shootAt).
   */
  shipX = 0;
  shipY = 0;
  /** Turns till ship help may send another pirate (shipHelp.ts); not saved, a reload starts it afresh. */
  pirateWait = 0;
  /**
   * The ships beaten pirates left in Britannia (combat.ts leftBehind), by slot, each with its square ((y << 8) | x):
   * the first boarded is the first pirate ship taken (combat.ts shipBoarded). Not saved: a ship left before a restore
   * is a ship like any other.
   */
  prizes = new Map<number, number>();
  /** The quest's milestones whose experience has been paid (questXp.ts), saved beside the party. */
  questXp = new Set<string>();
  /**
   * The gypsy's seven questions as the new game's reading asked them (newGame.ts Reading.asked), saved beside the party
   * for Ultima V's import (docs/u4-to-u5-transfer.md, "Beyond 1985"); null for a game begun before they were kept.
   */
  gypsy: Question[] | null = null;
  /**
   * The party has fallen and been raised (death.ts raised), the choice of a save or Lord British's aid still to come
   * (death.ts allIsLost): the view dark till it is made.
   */
  fallen = false;
  /** The development cheat Auto kill (cheats.ts): every foe falls at each member's turn while it is on (combat.ts). */
  autoKill = false;
  /** Where a whirlpool took the party from this turn, and the ship's facing there (wanderers.ts hazards, whirlSpin). */
  whirled: Whirled | null = null;
  /** The shots fired this turn on Britannia's map, the party's and the creatures', for the view to show (wanderers.ts). */
  shots: Shot[] = [];
  /** The effects a rule that cannot wait has started, each after the last (sounding.ts soundAfter): done when all are. */
  sounding: Promise<void> = Promise.resolve();
  /**
   * Where the log's cursor stood right after the command prompt (enhanced.ts logCursor) while its command is under way,
   * else null: the screen laid out again in the other interface (play.ts relayout) draws the prompt again in its style.
   */
  promptAt: string | null = null;

  constructor(
    readonly data: U4Data,
    p: Platform,
    party?: Party,
  ) {
    super(p);
    this.s = party ?? readParty(data.files.get('PARTY.NEW'));
    this.karma = newKarmaRecord(startsForClass(this.s.members[0].cls));
    knowClasses(data.exe.names); // the classes' names for the saves' cards (saves.ts cardDetail)
    // How the Avatar is addressed, for the page's settings (pageHooks.ts draws the Avatar in its look by it).
    this.play = { ...this.play, avatarLady: () => avatarLady(this) };
  }

  /**
   * WORLD.MAP as this game holds it: the player's, but for the squares a spell changed (worldEdits) - 1985 changed
   * only the window of it held about the party (D_8742), read afresh from the file as the party went on.
   */
  get world(): Uint8Array {
    return (this.ownWorld ??= this.data.world.slice());
  }

  /** The window read again (C_26B6, C_2B19...): the squares changed put back, but those `kept` (still in it). */
  restoreWorld(kept: (x: number, y: number) => boolean = () => false): void {
    for (const i of this.worldEdits)
      if (!kept(i & 0xff, i >> 8)) {
        this.world[i] = this.data.world[i];
        this.worldEdits.delete(i);
      }
  }

  get outdoors(): boolean {
    return this.s.location === 0;
  }
  /** In a castle or a town. */
  get inTown(): boolean {
    return this.s.location >= 0x01 && this.s.location <= 0x10;
  }
  get inDungeon(): boolean {
    return this.s.location >= 0x11 && this.s.location <= 0x18;
  }
  get inCombat(): boolean {
    return this.battle !== null;
  }
  /** A ship in Britannia, any facing, out of a fight: its turn spends the move (move.ts, "Turn East!"). */
  override get aboardShip(): boolean {
    return this.s.location === 0 && this.battle === null && isShip(this.s.transport);
  }
  /**
   * Whether two ways held go two at a time now - turn, then sail (ui/inTwos.ts, Ultima V's issue #40): a ship at
   * Britannia's prompt. Held in turn, two arrow keys (each repeating at Max input's pace, holds.ts) only turned it, and
   * it never sailed; 1985's keyboard repeated the last key held alone.
   */
  override get sailsInTwos(): boolean {
    return this.inPlay && this.awaitingCommand && this.aboardShip;
  }
  /**
   * Whether two neighbouring ways held on the d-pad go in turn now, as two arrow keys held do (ui/gamepad.ts, Ultima
   * V's #40): on Britannia's map and on foot in a town, out of a fight, as Ultima V's (b6ccf3e) - asked as a pair
   * begins, so a pair under way goes on through the step it took. Never below ground, where left and right turn the
   * party.
   */
  override get pairsWays(): boolean {
    return this.inPlay && (this.outdoors || this.inTown) && this.battle === null;
  }
  /**
   * Whether B held passes again now, as Space held did in 1985 (ui/gamepad.ts, Ultima V's #40): a prompt waiting for
   * its command out of a fight - Britannia's, a place's, below ground - each of which passes on one B (KBD_SPACE w_Pass:
   * U4_MAIN.C, U4_DNG.C). Not in a fight (Ultima V's neither: B twice turns auto combat off), nor at a menu or a
   * question, where B backs out.
   */
  override get passRepeats(): boolean {
    return this.inPlay && this.awaitingCommand && this.battle === null;
  }

  /** Where the party is, by the game's own names (AVATAR.EXE's). */
  placeName(): string {
    return this.s.location === 0 ? 'Britannia' : (this.data.exe.placeNames[this.s.location - 1] ?? 'Britannia');
  }
}

/** Whether the Avatar is addressed as Lady (PARTY.SAV's sex, 0x0C): drawn as she is in the player's look. */
export function avatarLady(g: U4Game): boolean {
  return g.s.members[0].sex.charCodeAt(0) === LADY;
}
