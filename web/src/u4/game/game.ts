/**
 * game.ts
 *
 * Ultima IV's running game, on the engine's GameCore (printing, settings, hooks, the menus' memory): the party as
 * PARTY.SAV holds it (state/party.ts), the creatures and things about (MONSTERS.SAV, and Britannia's own while the
 * party is in a town or dungeon, OUTMONST.SAV), and where the party is, by the save's location (U4_LOC.H: 0
 * Britannia, 0x01-0x04 the castles, 0x05-0x10 the towns, 0x11-0x18 the dungeons).
 */

import { GameCore } from '../../game/gameCore.ts';
import type { Platform } from '../../game/io.ts';
import { readNpcs, type Npcs } from '../data/maps.ts';
import { readParty, type Party } from '../state/party.ts';
import type { U4Data } from './data.ts';
import type { Battle } from './battle.ts';
import { noAura, type Aura } from './aura.ts';
import type { TownState } from './town.ts';
import { Vocabulary } from '../../game/words.ts';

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
  /** The words the party has learnt (game/words.ts), from Ultima IV's lexicon (u4Lexicon.ts, set before the game is made). */
  words = new Vocabulary();
  /** The townsman talked to now (the people's table's slot, talk.ts), or -1. */
  talkingTo = -1;
  /** The spell at work (aura.ts: spell_sta, spell_cnt), not saved. */
  aura: Aura = noAura();
  /** The spell last mixed (mix.ts), and each member's last cast (magic.ts): where the spell list's bar starts. */
  lastMix = -1;
  lastSpell = new Map<number, number>();

  constructor(
    readonly data: U4Data,
    p: Platform,
    party?: Party,
  ) {
    super(p);
    this.s = party ?? readParty(data.files.get('PARTY.NEW'));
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

  /** Where the party is, by the game's own names (AVATAR.EXE's). */
  placeName(): string {
    return this.s.location === 0 ? 'Britannia' : (this.data.exe.placeNames[this.s.location - 1] ?? 'Britannia');
  }
}
