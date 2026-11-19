/**
 * saves.ts
 *
 * Ultima IV's saves as the engine's saves' machinery keeps them (game/saveCodec.ts, storage.ts: characters, the last
 * save and seven earlier ones, every write read back): JSON holding PARTY.SAV and the creatures' two tables
 * (MONSTERS.SAV, OUTMONST.SAV) base64, with the port's own notes, tips given and the Avatar's appearance. Ultima V's
 * saves are not Ultima IV's: either game's is refused by the other (the party's size, 502 bytes here).
 *
 * The first of these, enough for the title's Journey Onward (task 4). What the land map and the words learnt keep
 * comes with them.
 */

import { GAME_ID } from '../../brand.ts';
import type { GameCore, Note } from '../../game/gameCore.ts';
import { fromBase64, toBase64, type SaveCodec, type StoredSave } from '../../game/saveCodec.ts';
import { validAppearance } from '../../game/appearance.ts';
import { Vocabulary, type WordData } from '../../game/words.ts';
import { readNpcs, writeNpcs } from '../data/maps.ts';
import { PARTY_SIZE, readParty, writeParty } from '../state/party.ts';
import type { U4Game } from './game.ts';
import { validVirtueState, type VirtueState } from './virtue.ts';
import { validJournalState, type JournalState } from './journal.ts';

export const U4_SAVE_VERSION = 1;

export interface U4SaveData extends StoredSave {
  /** PARTY.SAV, base64 (`save`), and the creatures where the party is and Britannia's (MONSTERS.SAV, OUTMONST.SAV). */
  monsters: string;
  outmonst: string;
  notes?: Note[];
  /** The words learnt (game/words.ts); older saves have none. */
  words?: WordData;
  tipsShown?: string[];
  appearance?: unknown;
  /** The throttles of Story's and Modern's deeds (virtue.ts); older saves have none. */
  virtue?: VirtueState;
  /** What the journal remembers (journal.ts); older saves have none, and an empty journal. */
  journal?: JournalState;
}

const NPCS_SIZE = 256;

export function serializeU4(g: U4Game): U4SaveData {
  return {
    game: GAME_ID,
    version: U4_SAVE_VERSION,
    written: Date.now(),
    save: toBase64(writeParty(g.s)),
    monsters: toBase64(writeNpcs(g.monsters)),
    outmonst: toBase64(writeNpcs(g.outMonsters)),
    notes: g.notes,
    words: g.words.encode(),
    tipsShown: [...g.tipsShown],
    appearance: g.appearance,
    virtue: g.virtue,
    journal: g.journal,
  };
}

/** Parse and check a save; throws with the reason when it will not do. */
export function parseU4(text: string): U4SaveData {
  const d = JSON.parse(text) as Partial<U4SaveData>;
  if (d.game !== GAME_ID) throw new Error('not a save of this game');
  if (typeof d.version !== 'number' || d.version > U4_SAVE_VERSION) throw new Error('a save from a newer version');
  if (typeof d.save !== 'string' || typeof d.monsters !== 'string' || typeof d.outmonst !== 'string')
    throw new Error('the save is incomplete');
  if (
    fromBase64(d.save).length !== PARTY_SIZE ||
    fromBase64(d.monsters).length !== NPCS_SIZE ||
    fromBase64(d.outmonst).length !== NPCS_SIZE
  )
    throw new Error('the save is damaged');
  return d as U4SaveData;
}

/** A save taken up: the party and the creatures as they were, the port's own notes and tips. */
export function restoreU4(g: U4Game, d: U4SaveData): void {
  g.s = readParty(fromBase64(d.save));
  g.monsters = readNpcs(fromBase64(d.monsters));
  g.outMonsters = readNpcs(fromBase64(d.outmonst));
  g.town = null;
  // A save made in a castle, town or village is taken up outside it, as the 1985 game's start puts a party (main:
  // _loc = 0 but in a dungeon): the place's map is not saved, only Britannia's creatures beside its people.
  const s = g.s;
  if (s.location >= 1 && s.location <= 0x10) {
    [s.x, s.y, s.location] = [s.outX, s.outY, 0];
    g.monsters = g.outMonsters;
  }
  g.notes = Array.isArray(d.notes) ? d.notes : [];
  g.words = Vocabulary.decode(d.words);
  g.tipsShown = new Set(Array.isArray(d.tipsShown) ? d.tipsShown.filter((t): t is string => typeof t === 'string') : []);
  g.appearance = validAppearance(d.appearance);
  g.virtue = validVirtueState(d.virtue);
  g.journal = validJournalState(d.journal);
}

const party = (d: StoredSave) => readParty(fromBase64(d.save));

/** Ultima IV's saves as the machinery reads them (saveCodec.ts), set by whatever starts Ultima IV. */
export const ultima4Saves: SaveCodec = {
  serialize: (g: GameCore) => serializeU4(g as U4Game),
  parse: (text) => parseU4(text),
  same: (a, b) => {
    const [x, y] = [a as U4SaveData, b as U4SaveData];
    return x.save === y.save && x.monsters === y.monsters && x.outmonst === y.outmonst;
  },
  avatarName: (d) => party(d).members[0].name.trim(),
  // Ultima IV's level is the Avatar's most hit points, by the hundred.
  level: (d) => Math.floor(party(d).members[0].maxHp / 100),
  where: (g, d) => {
    const at = party(d).location;
    return at === 0 ? 'Britannia' : ((g as U4Game).data.exe.placeNames[at - 1] ?? 'Britannia');
  },
  canAutosave: (g) => {
    const s = (g as U4Game).s;
    // Never in a fight: the 1985 game saves none, and a fight is not in its files (plan 4, Review Focus 4).
    if ((g as U4Game).battle) return false;
    return s.location === 0 && s.members.slice(0, s.size).some((m) => m.status !== 'D');
  },
  restore: (g, d) => restoreU4(g as U4Game, d as U4SaveData),
};
