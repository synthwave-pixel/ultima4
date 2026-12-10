/**
 * journalHints.ts
 *
 * The journal's hints (Y on a line, the port's; Ultima V's journalHints is Ultima V's): where to go and whom to ask,
 * never the thing itself - no mantra, syllable, square, the stones a key's part takes, the moons' rule or Hawkwind's
 * numbers (the virtue audit's section 6). Who tells of each thing is a fact of the player's files, written here as the
 * place and the conversation's record (U4_LOC.H's locations 1-16; a TLK's record 1-16, maps.ts Npcs.talk), and pinned
 * by a test that each record says it; their names and the places' are read from the files at run time. The hints'
 * words are the port's.
 */

import { KEPT_PLACE } from './keptDoors.ts';
import { creatureName } from '../data/avatarExe.ts';
import { readTalk } from '../data/talk.ts';
import { dungeonSpells, type CalledSpell } from './dungeonSpells.ts';
import { gremlinTakes } from './foes.ts';
import type { U4Game } from './game.ts';
import { flow, runeHeard } from './journal.ts';
import { poisonKills, starvation } from '../../game/settings.ts';
import { PLACE_FILES } from './town.ts';
import { questRules } from './questXp.ts';

/** Who tells of a thing: a place (1-16) and its conversation's record (1-16). */
export type Teller = readonly [place: number, record: number];

/** Who tells each virtue's mantra (Honesty's first): Moonglow's Cromwell ... Magincia's ghost, of pride's turned about. */
export const MANTRA_TELLERS: readonly Teller[] = [
  [5, 3],
  [6, 8],
  [7, 8],
  [8, 7],
  [9, 11],
  [10, 11],
  [11, 15],
  [12, 5],
];

/** Who tells where each virtue's rune lies (the town it lies in: itemText.ts's D_2904 rows). */
export const RUNE_TELLERS: readonly Teller[] = [
  [5, 15],
  [6, 5],
  [7, 11],
  [8, 5],
  [9, 13],
  [10, 7],
  [11, 13],
  [13, 10],
];

/** Who knows of the white and black stones (D_0884's 6 and 7), the two not on a dungeon's altar. */
export const STONE_TELLERS: Readonly<Record<number, Teller>> = { 6: [11, 16], 7: [16, 8] };

/** Who tells of the bell, the book and the candle. */
export const ITEM_TELLERS: Readonly<Record<'bell' | 'book' | 'candle', Teller>> = { bell: [4, 9], book: [2, 5], candle: [3, 7] };

/** Who tells of the other things the journal keeps (journal.ts THINGS). */
export const THING_TELLERS: Readonly<Record<string, Teller>> = {
  horn: [3, 15],
  wheel: [4, 15],
  skull: [15, 3],
  sextant: [10, 5],
  telescope: [2, 4],
  mysticArmour: [13, 12],
  mysticWeapons: [13, 13],
};

/** The keepers of the Word of Passage's syllables, by principle: the lords of the Lycaeum, Empath Abbey, Serpent's Hold. */
export const SYLLABLE_KEEPERS: readonly Teller[] = [
  [2, 1],
  [3, 1],
  [4, 1],
];

/**
 * How each virtue rises and falls under Classic's rules (the audit's section 1, its last table), in the port's words.
 * Story's and Modern's karma is another's (karma/sources.ts): their hint names what is still open instead (virtueHint).
 */
const RISES = [
  "It rises as reagents are paid for in full; a town's chest taken, a short payment and the skull lower it.",
  'It rises with gold given to beggars and the innocent spared; harm to the innocent lowers it.',
  'It rises with victories over evil; fleeing it unhurt lowers it.',
  "It rises as reagents are paid for in full and the innocent spared; a town's chest and harm to the innocent lower it.",
  "It rises with blood given at a healer's and the last gold given to a beggar; blood refused and fleeing unhurt lower it.",
  "It rises with each hidden thing found and reagents paid for; a town's chest and harm to the innocent lower it.",
  'It rises with meditation at the shrines and a visit to the Seer; a wrong mantra lowers it.',
  'It rises with a humble answer to one who asks of pride; a boast lowers it.',
];

/** A place's name for a sentence ("the Lycaeum", Lord British's castle by his name; the Abyss without its "!"). */
export function placeCalled(g: U4Game, place: number): string {
  const exe = g.data.exe;
  if (place === 1) return `${exe.names[92]}'s castle`;
  return exe.placeNames[place - 1].replace(/!+$/, '').replace(/^The /, 'the ');
}

const talks = new WeakMap<U4Game['data'], Map<number, ReturnType<typeof readTalk>>>();

/** Teller `t`'s name, as their record has it, and the place's. */
export function teller(g: U4Game, [place, record]: Teller): { name: string; place: string } {
  let byPlace = talks.get(g.data);
  if (!byPlace) talks.set(g.data, (byPlace = new Map<number, ReturnType<typeof readTalk>>()));
  let records = byPlace.get(place);
  if (!records) byPlace.set(place, (records = readTalk(g.data.files.get(`${PLACE_FILES[place - 1]}.TLK`))));
  return { name: flow(records[record - 1]?.name ?? ''), place: placeCalled(g, place) };
}

/** A townsman's name as a hint gives it: capitalised, without the full stop some records end it with ("a poor beggar."). */
export const named = (name: string): string => {
  const bare = name.replace(/\.+$/, '');
  return `${bare.charAt(0).toUpperCase()}${bare.slice(1)}`;
};

/** "<Name> of <place>": who to ask. */
const ask = (g: U4Game, t: Teller): string => {
  const { name, place } = teller(g, t);
  return `${named(name)} of ${place}`;
};

/** The places a hint says another lies by: the castles, townes and villages (1-16). */
const LANDMARKS = Array.from({ length: 16 }, (_, i) => i + 1);

/**
 * Where a square of Britannia lies, by the nearest place as the crow flies on the cloth map (the port's: "north-east of
 * Britain", "beside Yew"): not round the world's edge, which 1985's map wraps, as no traveller reckons it.
 */
export function whereIs(g: U4Game, x: number, y: number, self = 0): string {
  const places = g.data.exe.places;
  let best = 0;
  let far = Infinity;
  for (const l of LANDMARKS) {
    if (l === self) continue;
    const [lx, ly] = places[l - 1];
    const d = Math.hypot(x - lx, y - ly);
    if (d < far) [best, far] = [l, d];
  }
  const [bx, by] = places[best - 1];
  const [dx, dy] = [x - bx, y - by];
  const ns = dy < -Math.abs(dx) / 2 ? 'north' : dy > Math.abs(dx) / 2 ? 'south' : '';
  const ew = dx < -Math.abs(dy) / 2 ? 'west' : dx > Math.abs(dy) / 2 ? 'east' : '';
  return far < 4 ? `beside ${placeCalled(g, best)}` : `${[ns, ew].filter(Boolean).join('-')} of ${placeCalled(g, best)}`;
}

/**
 * How a dungeon no road leads to is reached (the owner's, after 12d): facts of WORLD.MAP, pinned by a test that walks it
 * from each mouth - cut off from every castle, towne, village and moongate. Deceit's mouth on a small isle of its own;
 * Covetous's a lone square of shore under the mountains; Shame's in a little land among the mountains the open sea
 * reaches by an inlet; Hythloth's in a valley no ship's water touches, entered from below Lord British's castle; the
 * Abyss's land, the sea at one square of it, with no grass, where alone a balloon lands. The Abyss's hint also tells of
 * its fleet (C_280A: eight pirate ships set about the inlet as a ship enters), best run past across the lagoon (the
 * owner's, after 12e); the spells below are every dungeon's, from its files (spellsHint).
 */
export const DUNGEON_WAYS: Readonly<Partial<Record<number, 'isle' | 'shore' | 'inlet' | 'valley' | 'abyss'>>> = {
  17: 'isle',
  21: 'shore',
  22: 'inlet',
  23: 'valley',
  24: 'abyss',
};

/** A dungeon's way in, in the port's words (DUNGEON_WAYS). */
function wayIn(g: U4Game, place: number): string {
  switch (DUNGEON_WAYS[place]) {
    case 'isle':
      return ' No road leads there: its mouth stands on a small isle of its own. Bring a ship.';
    case 'shore':
      return ' No road leads there: its mouth is a lone patch of shore walled in by mountains. Bring a ship.';
    case 'inlet':
      return ' No road leads there: its mouth lies in a hollow of the mountains that an inlet of the sea reaches. Bring a ship.';
    case 'valley':
      return ` No ship reaches it: its mouth lies in a valley ringed by mountains. The way in is from below ${placeCalled(g, 1)}.`;
    case 'abyss':
      return (
        ' Mountains wall its isle, but an inlet of the sea reaches in; no grass grows there, so a balloon cannot land.' +
        ' Bring a ship: pirate ships lie in wait in the inlet, so sail on across the lagoon to the landing rather than' +
        ' lingering in the channel.'
      );
    default:
      return '';
  }
}

/** Why a dungeon calls for each spell (dungeonSpells.ts), in the port's words, and its spell's place in the book. */
const CALLED: Record<CalledSpell, { spell: number; why: string }> = {
  dispel: { spell: 3, why: 'for the energy fields that bar the way' },
  negate: { spell: 13, why: 'for the foes there that cast sleep' },
  tremor: { spell: 19, why: 'for the foes that stand in its rock, where no blow reaches' },
  undead: { spell: 20, why: 'for the undead in its rooms' },
};
/** Heal, which the Abyss's long way down asks for many of (the owner's, after 12e). */
const HEAL = 7;
const ABYSS_PLACE = 24;

/**
 * The spells a dungeon calls for, read from its files (dungeonSpells.ts), by the files' names: a sentence for its
 * hint. The Abyss's asks for many, and Heal besides.
 */
export function spellsHint(g: U4Game, place: number): string {
  const names = g.data.exe.spellNames;
  const parts = dungeonSpells(g.data.files, place).map((s) => `${names[CALLED[s].spell]}, ${CALLED[s].why}`);
  if (place === ABYSS_PLACE) parts.push(`${names[HEAL]}, for the long way down`);
  if (!parts.length) return '';
  const list = parts.length > 1 ? `${parts.slice(0, -1).join('; ')}; and ${parts.at(-1)}` : parts[0];
  return place === ABYSS_PLACE ? ` Below, carry many spells: ${list}.` : ` Carry spells: ${list}.`;
}

/**
 * Cove (16): an isle of Lock Lake, a lake no sea reaches (WORLD.MAP's, pinned by journalPages.test). A whirlpool carries
 * a ship there (wanderers.ts hazards, C_7918), and there it stays; a balloon lands on the isle's grass. The owner's,
 * after 12d: 1985's whirlpool kept, the player told.
 */
const COVE = 16;
const COVE_WAY =
  ' No road leads there: it stands on an isle in a lake no sea reaches. A whirlpool at sea carries a ship to that lake, and the ship stays there; or come by balloon.';

/**
 * A place's (1-24) hint: where it lies; for a dungeon no road leads to, or Cove, how it is reached; for a dungeon, the
 * spells it calls for (spellsHint).
 */
export function placeHint(g: U4Game, place: number): string {
  const [x, y] = g.data.exe.places[place - 1];
  const w = whereIs(g, x, y, place);
  const spells = place >= 17 ? spellsHint(g, place) : '';
  return `It lies ${w}.${place === COVE ? COVE_WAY : wayIn(g, place)}${spells}`;
}

/** Spirituality's shrine has no square of its own (its place in AVATAR.EXE is Humility's: the full moons' gate leads there). */
const SPIRITUALITY = 6;
const shrinePlace = (v: number): number => 25 + v;

/**
 * A virtue's hint: how it rises and falls - Classic's (RISES), or, given `open` (Story's and Modern's karma/hints.ts
 * hintGroups), what is still open to it, a paragraph a heading (what to put right, each place, the rest), the heading on
 * a line of its own and a blank line between; where its shrine
 * lies (Spirituality's, on no square: not how it is reached); who knows its mantra; the town its rune lies in, and who
 * tells of it.
 */
export function virtueHint(g: U4Game, v: number, open?: readonly { title: string; lines: readonly string[] }[]): string {
  const exe = g.data.exe;
  const [x, y] = exe.places[shrinePlace(v) - 1];
  const shrine = v === SPIRITUALITY ? 'Its shrine stands on no square of the land.' : `Its shrine lies ${whereIs(g, x, y)}.`;
  const about = `${shrine} ${ask(g, MANTRA_TELLERS[v])} knows its mantra. ${runeHint(g, v)}`;
  if (!open) return `${RISES[v]} ${about}`;
  if (!open.length) return `Nothing more is open to it. ${about}`;
  return `Still open:\n\n${open.map((h) => `${h.title}:\n${h.lines.join('. ')}.`).join('\n\n')}\n\n${about}`;
}

/**
 * What stands between a place's way in and a rune or a companion: a locked door (a key wanted), or energy fields too (a
 * spell to clear them). Facts of the places' maps, pinned by a test that walks each from the way in.
 */
export type Barred = 'key' | 'keyAndFields';
/** The runes so barred, by virtue: Valor's, in Jhelom. */
export const RUNES_BARRED: Readonly<Partial<Record<number, Barred>>> = { 2: 'keyAndFields' };
/** The companions so barred, by calling: Jhelom's fighter. */
export const COMPANIONS_BARRED: Readonly<Partial<Record<number, Barred>>> = { 2: 'key' };
/** The things Search finds in a place so barred, by what Search's table calls them: the Lycaeum's book, Empath Abbey's mystic armour. */
export const THINGS_BARRED: Readonly<Partial<Record<string, Barred>>> = { book: 'key', mysticArmour: 'key' };

/**
 * What a hint adds for a thing or person behind a locked door, or fields too; `kept`, where the door is one Jhelom's
 * housekeeper leaves unbarred under Story and Modern (keptDoors.ts), his to ask rather than a key to bring.
 */
const barredHint = (b: Barred | undefined, kept = false): string => {
  const key = kept ? 'the housekeeper keeps its key' : 'bring a key';
  return b === 'key'
    ? ` A locked door stands in the way: ${key}.`
    : b === 'keyAndFields'
      ? ` A locked door and energy fields stand in the way: ${key}, and ${kept ? 'a spell clears' : 'a spell to clear'} the fields.`
      : '';
};
/** Whether place `place`'s locked door is one its housekeeper keeps, under the rules in play (keptDoors.ts: Jhelom's). */
const keptAt = (g: U4Game, place: number): boolean => g.options.rules !== 'classic' && place === KEPT_PLACE;

/**
 * Where a virtue's rune lies: who knows, till their words are heard (journal.ts runeHeard; the owner's, 2026-12-10: the
 * quest followed, Spirituality's castle and Humility's Paws not given away); then the town to search in (D_2904's),
 * never the square.
 */
export function runeHint(g: U4Game, v: number): string {
  const row = g.data.exe.items.search.runes.find((r) => r.bit === 1 << v);
  const barred = barredHint(RUNES_BARRED[v], !!row && keptAt(g, row.place));
  if (!runeHeard(g, v)) return `${ask(g, RUNE_TELLERS[v])} knows where its rune lies.${barred}`;
  return `Its rune lies hidden in ${row ? placeCalled(g, row.place) : ''}.${barred}`;
}

/** A stone's hint: a dungeon's, its dungeon (D_0884's order); the white and black, who knows - once `known`. */
export function stoneHint(g: U4Game, i: number, known: boolean): string {
  if (i < 6) return `It lies on an altar in the dungeon ${placeCalled(g, 17 + i)}.`;
  return known ? `${ask(g, STONE_TELLERS[i])} knows of it.` : 'Nothing is known of it yet.';
}

/** Who tells of a thing (ITEM_TELLERS, THING_TELLERS), and what bars it where it lies (THINGS_BARRED). */
export const thingHint = (g: U4Game, t: Teller, barred?: Barred): string => `${ask(g, t)} tells of it.${barredHint(barred)}`;

/** A syllable's keeper. */
export const syllableHint = (g: U4Game, i: number): string => `${ask(g, SYLLABLE_KEEPERS[i])} knows it.`;

/** A part of the key: where it is had - never the stones it takes. */
export const keyHint = (principle: string): string => `Had at a dungeon's altar room of ${principle}, with the stones it asks for.`;

/** The principles, as names (D_161A's, "truth" as "Truth"). */
export const principles = (g: U4Game): string[] => g.data.exe.codex.principles.map((p) => `${p.charAt(0).toUpperCase()}${p.slice(1)}`);

/** The top lines' hints. */
export function hints(
  g: U4Game,
): Record<'virtues' | 'runes' | 'stones' | 'items' | 'key' | 'word' | 'things' | 'places' | 'dungeons' | 'companions', string> {
  const [truth, love, courage] = principles(g);
  return {
    virtues:
      'Each virtue rises by its own deeds, and the Seer tells how far. At its height, meditate at its shrine: thou art an Avatar in it.',
    runes: "A rune lets its bearer into its virtue's shrine. Each lies hidden in a town: search there.",
    stones: 'Six lie on the altars of the dungeons; two are hidden in the land.',
    items: `Three things to be found, which the mouth of ${placeCalled(g, 24)} asks for.`,
    key: `Its three parts are had at the dungeons' altar rooms of ${truth}, ${love} and ${courage}.`,
    word: "Three syllables, each kept by the lord of one of the three principles' castles.",
    things: 'Things to be found or bought that help on the way.',
    places: 'Every castle, towne and village, entered and all its clues heard. Talk to everyone: some wait behind locked doors.',
    dungeons: `The eight dungeons, and ${placeCalled(g, 24)}.`,
    companions: 'Each waits in their own town, and joins one of enough virtue and experience.',
  };
}

/** A tip of the journal's Tips: its title (the line), a short note (the list's foot) and its page. */
export interface Tip {
  title: string;
  note: string;
  detail: string;
}

/** The towns a shop stands in (its byPlace row: a place's shop numbered, 0 for none), as a list said: "a, b and c". */
function shopTowns(g: U4Game, byPlace: readonly number[]): string {
  const towns = byPlace.flatMap((n, i) => (n ? [placeCalled(g, i + 1)] : []));
  return towns.length < 2 ? (towns[0] ?? '') : `${towns.slice(0, -1).join(', ')} and ${towns[towns.length - 1]}`;
}

/**
 * The Tips' basics, before the advice for the way (the owner's, 2026-11-30: Ultima V's Tips the starting point, made
 * Ultima IV's): each true of the code - camp.ts, move.ts endTurn and manaCap, lordBritish.ts levelFor, shops.ts,
 * saves.ts canAutosave, moons.ts, talk.ts's menu (2026-12-07), questXp.ts - the shops' towns, the spells', classes'
 * and Lord British's names from the files, hunger, poison and experience by the rules in play. No clue given away.
 */
function basics(g: U4Game): Tip[] {
  const exe = g.data.exe;
  const shops = exe.shops;
  const lord = exe.names[92];
  const [cure, gate, heal, light, resurrect] = [2, 6, 7, 11, 17].map((i) => exe.spellNames[i]);
  const cls = exe.classNames;
  const rules = g.options.rules;
  const hunger = starvation({ rules });
  return [
    {
      title: 'First steps',
      note: "Set out from thy virtue's town; talk to everyone.",
      detail:
        'The party sets out beside the town of the virtue chosen at the start. Enter it and talk to everyone: what ' +
        `they say is the way forward, and the journal keeps the clues heard. ${lord}'s castle, beside Britain, is ` +
        'worth the journey early: he heals the party and raises the levels it has earned. Be sure to explore the ' +
        'moongates nearby: one stepped into takes the party far across the land.',
    },
    {
      title: 'Talking',
      note: 'Walk into someone; ask Name and Job, then their words.',
      detail:
        'Walk into someone in a town, or choose Talk, to speak with them. Ask their Name and Job, then about the ' +
        'words they use: each word heard is offered to say, greyed once asked. Health is offered only where it leads ' +
        "somewhere. Some ask a question back, to be answered Yes or No. Give is for beggars; Join, for a town's " +
        'companion, once spoken to. Look, among the commands, tells what someone is without a word.',
    },
    {
      title: 'Food',
      note: 'Each member eats a ration every hundred moves.',
      detail:
        `Each member eats a ration every hundred moves. Grocers sell rations, in ${shopTowns(g, shops.food.byPlace)}. ` +
        (hunger === 'deadly'
          ? 'Out of food, every member loses hit points each move, and can starve to death (the Classic rules).'
          : hunger === 'damage'
            ? 'Out of food, every member loses hit points each move, down to half their hit points (the Modern rules).'
            : 'Out of food, hunger never hurts with the Story rules (Rules, in Gameplay).'),
    },
    {
      title: 'Healing',
      note: `Healers, ${lord}, camping and spells.`,
      detail:
        `Healers cure poison, heal, and raise the dead, for gold: in ${shopTowns(g, shops.healer.byPlace)}. ` +
        `${lord} heals the whole party for nothing, when told that not all are well. ${heal}, ${cure} and ${resurrect} do the ` +
        'same by magic, and a rest in camp heals too.',
    },
    {
      title: 'Camping',
      note: 'Hole up on foot: a rest heals, once in a hundred moves.',
      detail:
        'Hole up and camp on foot, in Britannia or below ground. A rest heals every member alive and fills their mana, ' +
        'once in each hundred moves: camping again sooner does nothing. One camp in eight is ambushed, so camp ' +
        'with hit points to spare.',
    },
    {
      title: 'Poison',
      note: `Each move costs hit points till cured: ${cure}, or a healer.`,
      detail:
        'Some foes poison with their blows, as do traps on chests, and poisonous ground underfoot in a fight. A poisoned ' +
        `member loses hit points each move until cured by ${cure} or a healer. ` +
        (poisonKills({ rules })
          ? 'With the Classic rules poison can kill.'
          : 'With the Story and Modern rules it stops at one hit point (Rules, in Gameplay).'),
    },
    {
      title: 'Magic',
      note: 'Mix a spell from reagents first; casting spends mana.',
      detail:
        "A spell is mixed before it is cast: Mix makes it from reagents, and the spell's card shows its recipe and " +
        `what is in the pack. Apothecaries sell reagents, in ${shopTowns(g, shops.reagents.byPlace)}; not every ` +
        `reagent is sold. Casting spends mana, which returns a point each move. ${cls[0]}s have the most, then ` +
        `${cls[3].toLowerCase()}s; ${cls[1].toLowerCase()}s, ${cls[5].toLowerCase()}s and ${cls[6].toLowerCase()}s ` +
        `some, ${cls[4].toLowerCase()}s a little, ${cls[2].toLowerCase()}s and ${cls[7].toLowerCase()}s none.`,
    },
    {
      title: 'Levels',
      note: `Experience from fights; ${lord} raises the levels.`,
      detail:
        (questRules(g)
          ? "Experience comes from fights and from the quest itself: a place's clues all heard, a dungeon's depths " +
            'reached, a virtue raised and more, each paying every member alive once. '
          : 'Experience comes from fights. ') +
        'A level is earned at 100, 200, 400 and so on, doubling up to 6400 for the ' +
        `eighth and last. ${lord} raises each member who has earned one when the party sees him: a hundred hit ` +
        'points a level, and a little more strength, dexterity and intelligence.',
    },
    {
      title: 'Virtue',
      note: 'Eight virtues, each raised by its own deeds.',
      detail:
        'The Avatar is measured by eight virtues, each raised by its own deeds and lowered by its misdeeds. The Seer in ' +
        `${lord}'s castle tells how far each has come, and the journal's Virtues page follows them. At a virtue's ` +
        'height, meditate at its shrine.',
    },
    {
      title: 'Doors and chests',
      note: 'Jimmy a locked door with a key; Get a chest.',
      detail:
        'Walk east or west into a door to open it. A locked one is opened with Jimmy, which spends a key: the guilds ' +
        'sell them. ' +
        "Get opens a chest underfoot; some are trapped, and a chest in a town is someone else's, and taking it is " +
        'no virtue.',
    },
    {
      title: 'Dungeons',
      note: `Dark below: light a torch, or cast ${light}.`,
      detail:
        `Dungeons are dark: Ignite a torch, or cast ${light}. The guilds sell torches, keys and gems, in ` +
        `${shopTowns(g, shops.guild.byPlace)}; Peer at a gem to see a level's map. Ladders go up and down. Rooms ` +
        "hold foes and treasure, and the journal's Dungeons page tells what each calls for.",
    },
    {
      title: 'Travel',
      note: 'Horses, ships and moongates.',
      detail:
        `A horse is bought at the stables in ${placeCalled(g, 13)}: Yell, and it gallops two squares a move. A ship is had by ` +
        'beating a pirate ship: board the ship it leaves. Sailing into the wind is slow. Moongates open with the ' +
        `moons: where the first moon's phase says, to where the second's does. ${gate} takes the party to one. Swamp, ` +
        'scrub, forest and hills slow a step.',
    },
    {
      title: 'Saving',
      note: 'In Britannia or below ground, never in a town.',
      detail:
        'The game is saved in Britannia or below ground, never in a town or a fight, as in 1985. It saves itself each ' +
        'time the party comes out of a place.',
    },
    {
      title: 'The Quest',
      note: 'Become the Avatar, and reach the Codex.',
      detail:
        'Become an Avatar in all eight virtues, gather what the journal shows still to be found, and go down into ' +
        `${placeCalled(g, 24)} for the Codex. The journal's top lines track each part of it.`,
    },
  ];
}

/**
 * The journal's Tips (the owner's, after 12e), in the port's words, the spells' and creatures' names from the files;
 * each true of the code (pinned: fightMagic.test, foes.test, rooms.test, dungeonSpells.test). The gremlin's by the
 * rules now in play.
 */
export function tips(g: U4Game): Tip[] {
  const exe = g.data.exe;
  const spell = (i: number): string => exe.spellNames[i];
  const foe = (tile: number): string => creatureName(exe, tile);
  const [tremor, undead, dispel, negate, protection] = [19, 20, 3, 13, 15].map(spell);
  const rules = g.options.rules;
  const rations = gremlinTakes(rules) / 100;
  return [
    ...basics(g),
    {
      title: tremor,
      note: 'Reaches every foe on the field, even one in rock.',
      detail:
        `${tremor} shakes every foe on the field wherever it stands - even a ${foe(0x9c)} or a ${foe(0xec)} that has ` +
        'walked into rock, where no blow or missile can reach it. About half of those it shakes fall, and ' +
        'some of the rest turn to flee; the mightiest foes are not shaken at all.',
    },
    {
      title: undead,
      note: 'Frightens the undead into flight.',
      detail:
        `${undead} frightens the undead - the ${foe(0xc4)}, ${foe(0x9c)}, ${foe(0xbc)} and ${foe(0xe4)} - about half of ` +
        'them each time it is cast, and a frightened foe turns to flee. It reaches them in the walls as well.',
    },
    {
      title: dispel,
      note: 'Opens a field that bars the way.',
      detail:
        `${dispel} opens a field that bars the way, in a dungeon's passage or in one of its rooms. Some dungeons cannot be ` +
        "crossed without it: each dungeon's hint on the Dungeons page says which spells it calls for.",
    },
    {
      title: negate,
      note: `Stops the ${foe(0xb0)} and the ${foe(0xfc)} putting the party to sleep.`,
      detail:
        `While ${negate} lasts, a ${foe(0xb0)} or a ${foe(0xfc)} cannot cast sleep over the party, and no foe's magic ` +
        "sphere flies; their other missiles still do. The party's own spells fail while it lasts, too.",
    },
    {
      title: 'Poison and sleep',
      note: 'A poisoned member is not put to sleep by a foe.',
      detail:
        "A poisoned member cannot be put to sleep by a foe's spell or missile. A field of sleep underfoot still takes " +
        'them, poisoned or not.',
    },
    {
      title: 'Leaving a room',
      note: 'Costs no virtue.',
      detail:
        'Leaving a dungeon room before its foes are beaten costs no virtue: a room too hard for now can be left, and fought again later.',
    },
    {
      title: 'Gremlins',
      note: `They steal food: ${rations} rations at a time.`,
      detail:
        rules === 'classic'
          ? `A ${foe(0xa8)} beside a member takes ${rations} rations each turn, whether its blow lands or not: strike it first.`
          : `A ${foe(0xa8)} takes ${rations} rations each time its blow lands; a blow turned by armour or ${protection} ` +
            'takes nothing.',
    },
    {
      title: 'The Abyss',
      note: 'Pirate ships wait in its inlet.',
      detail: `Pirate ships lie in wait in the inlet to ${placeCalled(g, 24)}: its hint on the Dungeons page tells how to pass them.`,
    },
  ];
}

/** A companion's hint: their calling, town and virtue. */
export function companionHint(g: U4Game, cls: number): string {
  const exe = g.data.exe;
  return `A ${exe.classNames[cls].toLowerCase()} of ${placeCalled(g, 5 + cls)}, who joins one of enough ${exe.names[151 + cls]}.${barredHint(COMPANIONS_BARRED[cls], keptAt(g, 5 + cls))}`;
}
