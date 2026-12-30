/**
 * saves.ts
 *
 * Ultima IV's saves as the engine's saves' machinery keeps them (game/saveCodec.ts, storage.ts: characters, the last
 * save and seven earlier ones, every write read back): JSON holding PARTY.SAV and the creatures' two tables
 * (MONSTERS.SAV, OUTMONST.SAV) base64 - below ground DNGMAP.SAV too - with the port's own notes, tips given and the Avatar's and the companions' looks. Ultima V's
 * saves are not Ultima IV's: either game's is refused by the other (the party's size, 502 bytes here).
 *
 * The first of these, enough for the title's Journey Onward (task 4). What the land map and the words learnt keep
 * comes with them.
 */

import { outsideWith } from './town.ts';
import { GAME_ID } from '../../brand.ts';
import type { GameCore, Note } from '../../game/gameCore.ts';
import { fromBase64, toBase64, type SaveCodec, type StoredSave } from '../../game/saveCodec.ts';
import { companionLookFromSave, companionLookToSave, validAppearance } from '../../game/appearance.ts';
import '../ui/figures.ts'; // the shared figures placed before a saved look is read
import { Fog, type FogData } from '../../game/fog.ts';
import { Vocabulary, type WordData } from '../../game/words.ts';
import { heardBy } from '../data/talk.ts';
import { CHESTS, readNpcs, writeNpcs, type Npcs } from '../data/maps.ts';
import { PARTY_SIZE, readParty, writeParty } from '../state/party.ts';
import { readDungeonState, writeDungeonState } from '../state/objects.ts';
import { ABYSS, FIRST_DUNGEON, loadDungeon } from './dungeon.ts';
import type { U4Game } from './game.ts';
import { validVirtueState, type VirtueState } from './virtue.ts';
import { chestSquares, layChest, partChests } from './slots.ts';
import { syncEighths } from './karma/engine.ts';
import { dropRetired, migrateKarma, upgradeKarma } from './karma/migrate.ts';
import { buildSources } from './karma/sources.ts';
import { newKarmaRecord, startsForClass, validKarmaRecord, type KarmaRecord } from './karma/record.ts';
import { validJournalState, type JournalState } from './journal.ts';
import type { Question } from './newGame.ts';
import { encodeMapped, validMapped } from './levelMap.ts';
import { setMouth } from './abyssMouth.ts';
import { seedFog } from './britFog.ts';
import { settingsToSave, takeSavedSettings, type SavedSettings } from './savedSettings.ts';

export const U4_SAVE_VERSION = 1;

export interface U4SaveData extends StoredSave {
  /** PARTY.SAV, base64 (`save`), and the creatures where the party is and Britannia's (MONSTERS.SAV, OUTMONST.SAV). */
  monsters: string;
  outmonst: string;
  /** Britannia's chests, each its square [x, y] (slots.ts chestSquares); none, and in older saves, no list. */
  chests?: [number, number][];
  notes?: Note[];
  /** The words learnt (game/words.ts); older saves have none. */
  words?: WordData;
  tipsShown?: string[];
  appearance?: unknown;
  /** The companions' looks made at the mirror, by name (dressing.ts companionKey; older saves have none: each as they begin). */
  companions?: Record<string, unknown>;
  /** The port's own state of the virtues' rules (virtue.ts VirtueState); older saves have none. */
  virtue?: VirtueState;
  /** Story's and Modern's karma (karma/record.ts); older saves have none, and an empty one. */
  karma?: KarmaRecord;
  /** What the journal remembers (journal.ts); older saves have none, and an empty journal. */
  journal?: JournalState;
  /** What the party has seen below (levelMap.ts): a level 64 digits by "<location>.<z>"; older saves have none. */
  mapped?: Record<string, string>;
  /** The game's own settings it was saved under (savedSettings.ts), taken up with it; older saves have none. */
  settings?: SavedSettings;
  /** The rooms left cleared this trip (dungeon.ts DungeonState.cleared); below ground only. */
  rooms?: number[];
  /** The other dungeons' rooms left cleared this trip, by location (dungeon.ts DungeonState.trip); older saves have none. */
  tripRooms?: Record<string, number[]>;
  /** DNGMAP.SAV, base64: the dungeon the party is in as it now stands; none outside one (and in older saves). */
  dngmap?: string;
  /** What the party has seen of Britannia (game/fog.ts), for the world map; older saves have none (britFog.ts seedFog). */
  fog?: FogData;
  /** The quest's milestones whose experience has been paid (questXp.ts); older saves have none. */
  quests?: string[];
  /** The Abyss's mouth opened by Dispel in Enhanced (abyssMouth.ts); older saves, and those before it opened, have none. */
  mouth?: boolean;
  /** The gypsy's seven questions, in the order asked (newGame.ts Question); saves from before they were kept have none. */
  gypsy?: { asked: Question[] };
}

/**
 * The seven questions as a reading leaves them, or null: each two virtues (0-7, PARTY.SAV's order) a < b, `won` one of
 * them. Anything else - an older save's absence included - is no list at all, none invented.
 */
function validGypsy(d: unknown): Question[] | null {
  const asked = (d as { asked?: unknown } | null)?.asked;
  if (typeof d !== 'object' || d === null || !Array.isArray(asked) || asked.length !== 7) return null;
  const virtue = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= 7;
  const out: Question[] = [];
  for (const q of asked as unknown[]) {
    const { a, b, won } = (q ?? {}) as Record<string, unknown>;
    if (!virtue(a) || !virtue(b) || a >= b || (won !== a && won !== b)) return null;
    out.push({ a, b, won });
  }
  return out;
}

/**
 * Britannia's table given its chests: the save's list (those that are squares; the first 24) - and any in the vehicles'
 * slots, where saves before 2026-12-29 kept them. `from`, the party's square there.
 */
function takeChests(n: Npcs, d: unknown, from: { x: number; y: number }): void {
  const byte = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) <= 255;
  const squares = (Array.isArray(d) ? (d as unknown[]) : []).filter(
    (c): c is [number, number] => Array.isArray(c) && c.length === 2 && c.every(byte),
  );
  for (const [x, y] of squares.slice(0, CHESTS)) layChest(n, x, y, from);
  partChests(n, from);
}

const NPCS_SIZE = 256;
const DNGMAP_SIZE = 512;

export function serializeU4(g: U4Game): U4SaveData {
  const chests = chestSquares(g.outdoors ? g.monsters : g.outMonsters);
  return {
    game: GAME_ID,
    version: U4_SAVE_VERSION,
    written: Date.now(),
    // PARTY.SAV whole, 0x1F6 bytes in the PC layout: what the Ultima V port's transfer reads the Avatar and the eight
    // karma from (the U4 -> U5 contract, docs/u4-to-u5-transfer.md; state/party.ts). Keep it so.
    save: toBase64(writeParty(g.s)),
    monsters: toBase64(writeNpcs(g.monsters)),
    // (With a craft the party left in the place it is in, waiting by the gate: a save in a town resumes outside it.)
    outmonst: toBase64(writeNpcs(outsideWith(g))),
    // Britannia's chests, in no file of 1985's.
    ...(chests.length ? { chests } : {}),
    notes: g.notes,
    words: g.words.encode(),
    tipsShown: [...g.tipsShown],
    // The looks, the words learnt (the mantras among them), karma's elevated and starts, the gypsy's questions, the notes
    // and the settings are offered to the Ultima V port's import too (docs/u4-to-u5-transfer.md, "Beyond 1985"): keep
    // their names and shapes.
    appearance: g.appearance,
    companions: Object.fromEntries([...g.companionLooks].map(([name, look]) => [name, companionLookToSave(look)])),
    virtue: g.virtue,
    karma: g.karma,
    journal: g.journal,
    mapped: encodeMapped(g.mapped),
    fog: g.fog.encode(),
    quests: [...g.questXp],
    ...(g.mouthOpen ? { mouth: true } : {}),
    // The U4 -> U5 contract: the gypsy's seven questions, { a, b, won } in the order asked, for Ultima V to ask again
    // with the old answers chosen. Left out for a game begun before they were kept: none invented.
    ...(g.gypsy ? { gypsy: { asked: g.gypsy.map(({ a, b, won }) => ({ a, b, won })) } } : {}),
    settings: settingsToSave(g.options),
    ...(g.dungeon
      ? {
          dngmap: toBase64(writeDungeonState(g.dungeon.levels)),
          rooms: [...g.dungeon.cleared],
          tripRooms: Object.fromEntries(
            [...g.dungeon.trip].filter(([loc, set]) => loc !== g.s.location && set.size).map(([loc, set]) => [loc, [...set]]),
          ),
        }
      : {}),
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
  if (d.dngmap !== undefined && (typeof d.dngmap !== 'string' || fromBase64(d.dngmap).length !== DNGMAP_SIZE))
    throw new Error('the save is damaged');
  return d as U4SaveData;
}

/** A save taken up: the party and the creatures as they were, the port's own notes and tips. */
export function restoreU4(g: U4Game, d: U4SaveData, fresh = false): void {
  takeSavedSettings(g, d.settings);
  g.s = readParty(fromBase64(d.save));
  g.monsters = readNpcs(fromBase64(d.monsters));
  g.outMonsters = readNpcs(fromBase64(d.outmonst));
  if (g.outdoors) takeChests(g.monsters, d.chests, g.s);
  takeChests(g.outMonsters, d.chests, g.outdoors ? g.s : { x: g.s.outX, y: g.s.outY });
  g.town = null;
  g.dungeon = null;
  g.battle = null;
  [g.shipX, g.shipY] = [0, 0]; // where a ship was left is not saved: none is the party's till it next leaves one
  g.prizes.clear(); // nor the pirates' ships left (combat.ts leftBehind): the restored world's are ships like any other
  // A save made below ground is taken up there, as the PC's main goes straight to DNG_main: its map as it was
  // (DNGMAP.SAV), or - a save with none - afresh from its file; the creatures (MONSTERS.SAV) the level's.
  if (g.s.location >= FIRST_DUNGEON && g.s.location <= ABYSS) {
    if (d.dngmap) {
      loadDungeon(g);
      g.dungeon!.levels = readDungeonState(fromBase64(d.dngmap));
      const roomsOf = (rooms: unknown): Set<number> =>
        new Set((Array.isArray(rooms) ? rooms : []).filter((n): n is number => Number.isInteger(n) && n >= 0 && n < 64));
      g.dungeon!.cleared = roomsOf(d.rooms);
      g.dungeon!.trip.set(g.s.location, g.dungeon!.cleared);
      for (const [loc, rooms] of Object.entries(d.tripRooms ?? {}))
        if (+loc >= FIRST_DUNGEON && +loc <= ABYSS && +loc !== g.s.location) g.dungeon!.trip.set(+loc, roomsOf(rooms));
      g.monsters = readNpcs(fromBase64(d.monsters));
    } else loadDungeon(g);
  }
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
  const made = typeof d.companions === 'object' && d.companions !== null ? Object.entries(d.companions) : [];
  g.companionLooks = new Map(made.map(([name, look]) => [name, companionLookFromSave(look)]));
  g.virtue = validVirtueState(d.virtue);
  g.journal = validJournalState(d.journal);
  g.questXp = new Set(Array.isArray(d.quests) ? d.quests.filter((q): q is string => typeof q === 'string') : []);
  setMouth(g, d.mouth === true);
  g.gypsy = validGypsy(d.gypsy);
  // A save from before the record (the spec's "Two systems"): begun empty, the Avatar's class's virtue starting at 35,
  // the rest at 20, its Eighths PARTY.SAV's 0s; then filled in from what the save's state proves was done (the runes and
  // stones found, the companions joined, the journal's places and visions: karma/migrate.ts), which no play can do
  // again. The journal and the words read first. A record from before the two tracks were parted is brought up first
  // (karma/migrate.ts upgradeKarma), Classic's numbers put back into PARTY.SAV's bytes where it kept them.
  const before = !d.karma || typeof d.karma !== 'object' || Array.isArray(d.karma);
  g.karma = validKarmaRecord(upgradeKarma(d.karma, g.s), () => newKarmaRecord(startsForClass(g.s.members[0].cls)));
  if (before) {
    g.karma.elevated = g.s.karma.slice(0, 8).map((k) => k === 0);
    migrateKarma(g);
  } else dropRetired(g.karma, buildSources(g.data));
  // Castle Britannia's topics marked by the slot, as saves before 2026-12-09 kept them: its two floors' people shared
  // the slots, so asking one greyed another's never asked (playtest F04). Gone, once the karma has read them; marked
  // by the record now (talk.ts topicSaid). Lord British's own (lb.) are his slot's still.
  g.words.forgetHeard((place, npc, n) => place === 1 && npc < heardBy(0) && !n.startsWith('lb.'));
  // The Eighths kept shared: under Classic, what its bytes say.
  syncEighths(g);
  // The maps as Ultima V's restore keeps them (ultima5Saves.ts): the save's added to what is known, never put in its
  // place - going back to a save does not unlearn the towns and levels walked since. A character taken up from the
  // title (`fresh`) begins anew first.
  if (fresh) {
    g.mapped = {};
    g.fog = new Fog();
  }
  for (const [key, cells] of Object.entries(validMapped(d.mapped))) {
    const mine = (g.mapped[key] ??= new Uint8Array(cells.length));
    cells.forEach((c, i) => (mine[i] |= c));
  }
  // The land seen as the save has it (a record of the wrong shape reads as none: game/fog.ts Fog.decode) - a save from
  // before the map kept it, as its journal says: the land about each place entered (britFog.ts seedFog).
  g.fog.merge(d.fog && typeof d.fog === 'object' ? Fog.decode(d.fog) : seedFog(g));
}

const party = (d: StoredSave) => readParty(fromBase64(d.save));

/**
 * The classes' names as Ztats names them (AVATAR.EXE's names from 77: the player's own file), for a character's card;
 * known once a game is made (U4Game). None known, a card names no class.
 */
let classWords: readonly string[] = [];
export function knowClasses(names: readonly string[]): void {
  classWords = names.slice(77, 85);
}

/**
 * The Avatar's class for a "Whose journey?" card's grey line ("Bard, Britannia": characterMenu.ts cardOf, which
 * leaves it off where class and place would not fit the list's box). None known, none.
 */
function cardDetail(d: StoredSave): string | undefined {
  return classWords[party(d).members[0].cls] || undefined;
}

/** Ultima IV's saves as the machinery reads them (saveCodec.ts), set by whatever starts Ultima IV. */
export const ultima4Saves: SaveCodec = {
  serialize: (g: GameCore) => serializeU4(g as U4Game),
  parse: (text) => parseU4(text),
  same: (a, b) => {
    const [x, y] = [a as U4SaveData, b as U4SaveData];
    return (
      x.save === y.save &&
      x.monsters === y.monsters &&
      x.outmonst === y.outmonst &&
      String(x.chests ?? '') === String(y.chests ?? '') &&
      x.dngmap === y.dngmap &&
      String(x.rooms) === String(y.rooms)
    );
  },
  avatarName: (d) => party(d).members[0].name.trim(),
  // Ultima IV's level is the Avatar's most hit points, by the hundred.
  level: (d) => Math.floor(party(d).members[0].maxHp / 100),
  cardDetail,
  where: (g, d) => {
    const at = party(d).location;
    return at === 0 ? 'Britannia' : ((g as U4Game).data.exe.placeNames[at - 1] ?? 'Britannia');
  },
  canAutosave: (g) => {
    const s = (g as U4Game).s;
    // Never in a fight: the 1985 game saves none, and a fight is not in its files (plan 4, Review Focus 4).
    if ((g as U4Game).battle) return false;
    // In Britannia, or below ground (the PC's Q saves there; a dungeon's map is the save's DNGMAP.SAV).
    return (s.location === 0 || (g as U4Game).inDungeon) && s.members.slice(0, s.size).some((m) => m.status !== 'D');
  },
  restore: (g, d, fresh) => restoreU4(g as U4Game, d as U4SaveData, fresh),
};
