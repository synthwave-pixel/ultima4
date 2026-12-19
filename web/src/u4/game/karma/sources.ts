/**
 * karma/sources.ts
 *
 * Story's and Modern's karma (docs/superpowers/specs/2026-11-29-u4-modern-karma-design.md): every source of the word,
 * action and deed pools, each once-only and paying its virtues, with the repeatables of the action virtues and the
 * wrongs that go into the debt. What the game's data holds is read from it, not listed here: the beggars and the
 * prisoners (the towns' people), the places with a shop and the reagents' vendors (AVATAR.EXE's shop tables), the
 * creatures' tiles by their names. The records of the questions and the leads are the spec's, confirmed against the
 * TLK files by the tests (karmaSources.test.ts), as Ultima V's modernkarma.test.ts does its own.
 *
 * Ids: `w:<place>.<record>` a question; `w:rune:<v>`, `w:mantra:<v>`, `w:stone:<place>.<record>`,
 * `w:syllable:<principle>`, `w:thing:<thing>` the leads; `a:...` the once-only acts; `d:...` the deeds. A virtue is
 * 0-7 (virtue.ts), a place 1-16 and a record 1-16 (talk.ts), a creature its base tile in decimal.
 */

import { readTown } from '../../data/maps.ts';
import { readTalk, type TalkRecord, type Topic } from '../../data/talk.ts';
import type { U4Data } from '../data.ts';
import { walkable } from '../move.ts';
import { PLACE_FILES } from '../town.ts';
import { COMPASSION, HONESTY, HONOR, HUMILITY, JUSTICE, SACRIFICE, SPIRITUALITY, VALOR } from '../virtue.ts';

export type Pool = 'word' | 'action' | 'deed';
export type Pay = readonly [virtue: number, points: number];

/** Who gives a lead: record `who` of place `where`, asked of `topic` (the answer the lead is in). */
export interface Lead {
  where: number;
  who: number;
  topic: Topic;
}

export interface Source {
  id: string;
  pool: Pool;
  pays: readonly Pay[];
  /** Its share of what the pool offers and holds (1 when none: a spell first cast weighs a third). */
  weight?: number;
  /** Paid only after the virtue's elevation (the Abyss): it pays, but is in no offer. */
  late?: boolean;
  /** Paid, but in no offer (the skull cast): held as a once-only source's, uncapped. */
  bonus?: boolean;
  /**
   * Had along the way, in no offer (Honesty's trades, Honor's finds, Valor's depths): it fills at most half a part,
   * and never past full (karma/model.ts).
   */
  incidental?: boolean;
  /**
   * What it pays besides, as a bonus to virtues outside its offer (paid, in no offer): Humility's share of the bell, book
   * and candle, the virtue of no principle (the owner's, 2026-11-30).
   */
  bonusPays?: readonly Pay[];
  /**
   * What it pays besides toward its part's full, and never past it (karma/model.ts): a bump that leaves the bar where it
   * was and the cushion past full to the part's own points - Spirituality's shrine cycles and moongates (the owner's,
   * 2026-12-18), so that no part fills the meter in another's place.
   */
  boostPays?: readonly Pay[];
  /** The port's own words for it (the journal's hints, the report). */
  label: string;
  /** The place (1-16) it is had in. */
  where?: number;
  /** The TLK record (1-16) it is had of. */
  who?: number;
  /** A lead's askers (the candle's and the bell's two, either paying it once); `where` and `who` are the first's. */
  leads?: readonly Lead[];
}

export interface Sources {
  all: readonly Source[];
  byId: ReadonlyMap<string, Source>;
}

/** The quest virtues: their actions fill by share from their once-only acts (the rest are the action virtues). */
export const QUEST_VIRTUES: ReadonlySet<number> = new Set([HONESTY, SACRIFICE, SPIRITUALITY, HUMILITY]);

export type Repeatable = 'victory' | 'roomCleared' | 'thiefCaught' | 'outlawBeaten' | 'noneFled';

/** The action virtues' repeatables (the spec's "Action sources"; none timed). */
export const REPEATS: Record<Repeatable, readonly Pay[]> = {
  victory: [[VALOR, 1]],
  roomCleared: [[VALOR, 1]],
  thiefCaught: [[JUSTICE, 2]],
  /**
   * A fight won against outlaws - rogues, pirates, gremlins (OUTLAWS) - on top of each kind's first (the owner's,
   * 2026-12-04): Justice's own repeatable, outlaws brought to justice, in place of the harmless left in peace (now once,
   * by hand: `a:fledInnocent`) and a harmless creature fleeing (no longer paid: it paid for harming the harmless till
   * they ran).
   */
  outlawBeaten: [[JUSTICE, 1]],
  noneFled: [[HONOR, 1]],
};

export type Wrong =
  | 'boast'
  | 'lie'
  | 'vendor'
  | 'townChest'
  | 'attackInnocent'
  | 'judeBroken'
  | 'killCreature'
  | 'killTownsman'
  | 'cheat'
  | 'fleeUnhurt'
  | 'battleLost';

/**
 * The penalties (the spec's "Penalties"), all into the action debt: put right by the act they name (the same asker
 * answered truly, the vendor repaid), or atoned at the virtue's shrine.
 */
export const WRONGS: Record<Wrong, { pays: readonly Pay[]; mend: 'putRight' | 'atoned' }> = {
  boast: { pays: [[HUMILITY, -8]], mend: 'putRight' },
  lie: { pays: [[HONESTY, -6]], mend: 'putRight' },
  vendor: {
    pays: [
      [HONESTY, -8],
      [JUSTICE, -4],
      [HONOR, -4],
    ],
    mend: 'putRight',
  },
  townChest: {
    pays: [
      [HONESTY, -6],
      [JUSTICE, -6],
      [HONOR, -6],
    ],
    mend: 'atoned',
  },
  attackInnocent: {
    pays: [
      [COMPASSION, -16],
      [JUSTICE, -10],
      [HONOR, -10],
    ],
    mend: 'atoned',
  },
  judeBroken: { pays: [[HONOR, -20]], mend: 'atoned' },
  killCreature: { pays: [[COMPASSION, -4]], mend: 'atoned' },
  killTownsman: {
    pays: [
      [COMPASSION, -10],
      [JUSTICE, -10],
    ],
    mend: 'atoned',
  },
  cheat: { pays: [[HONESTY, -2]], mend: 'atoned' },
  fleeUnhurt: { pays: [[VALOR, -4]], mend: 'atoned' },
  battleLost: { pays: [[VALOR, -4]], mend: 'atoned' },
};

/**
 * The pledges ("dost thou seek / strive for ..."), by virtue, as "<place>.<record>": Yes pays the virtue 4. The
 * companions' own questions (7.1, 8.1, 9.1, 10.1, 11.1, and 12.1's boast) carry no karma (the owner's, 2026-12-18).
 */
const PLEDGES: readonly (readonly string[])[] = [
  ['2.2', '5.3', '5.8'],
  ['3.2', '6.2', '16.11'],
  ['1.12', '4.2', '4.6', '7.2', '7.5', '7.15', '7.16'],
  ['8.14'],
  ['9.9', '9.10'],
  ['10.3', '10.12', '10.14'],
  ['5.4', '11.2', '11.11'],
  ['12.13', '12.14'],
];

/**
 * The askers whose No is the true answer and whose Yes costs nothing but the word (the owner's, 2026-12-18): 5.9's and
 * 11.3's boasts the game never flagged, the "always/never" questions (2.8, 8.5, 8.6, 8.15, 11.12, 12.7) and Aristotle
 * (10.6). What each No pays.
 */
export const UNFLAGGED: Readonly<Record<string, Pay>> = {
  '5.9': [HONESTY, 2],
  '11.3': [SPIRITUALITY, 2],
  '2.8': [HUMILITY, 2],
  '8.5': [HUMILITY, 2],
  '8.6': [HUMILITY, 2],
  '8.15': [HUMILITY, 2],
  '11.12': [HUMILITY, 2],
  '12.7': [HUMILITY, 2],
  '10.6': [HUMILITY, 2],
};

export type AskerKind = 'pledge' | 'humble' | 'secret' | 'unflagged' | 'promise' | 'intent' | 'record';

/** The askers of the word pool's questions, by kind ("<place>.<record>"): what talk judges the answers by. */
export const ASKERS: Readonly<Record<AskerKind, readonly string[]>> = {
  /** Yes pays the asker's virtue 4; No is neither true nor false. */
  pledge: PLEDGES.flat(),
  /** The superlative boasts: No (humble) pays Humility 2; Yes is the boast. */
  humble: ['1.4', '1.11', '3.6', '3.9', '5.6', '6.14', '6.15', '7.6', '12.5', '12.6', '12.16'],
  /**
   * The avatar questions, a lying Yes paid with a secret: the true answer pays Honesty 3; a false Yes forfeits the word
   * and costs nothing more (the owner's, 2026-12-18). 2.7 is true with any Eighth held, the rest with all eight.
   */
  secret: ['2.7', '13.12', '13.13', '7.14'],
  /** No is true, Yes costs only the word: UNFLAGGED's. */
  unflagged: Object.keys(UNFLAGGED),
  /** Jude's and Sniflet's: Yes pays Honor 5. */
  promise: ['9.6', '14.16'],
  /** Intent to steal or make trouble: role play alone, no karma either way (the owner's, 2026-11-30); no source. */
  intent: ['1.14', '2.14', '4.8', '13.1', '13.2', '14.5', '15.10', '15.16'],
  /** True by the record's counters: 8.3 turn thyself in (Justice 5), 8.9 the felon's cell (Justice 2), 6.9 (Compassion 2). */
  record: ['8.3', '8.9', '6.9'],
};

/** Whether asker `id`'s question is a karma question (the picker's, game/menu.ts chooseAcross): any asker's but intent's. */
export const isKarmaAsker = (id: string): boolean =>
  (Object.keys(ASKERS) as AskerKind[]).some((kind) => kind !== 'intent' && ASKERS[kind].includes(id));

/**
 * Each virtue's rune's lead: the end of its chain (one source, paid once), as [place, record, topic]. Spirituality's
 * is the Ankh asked of its mantra; Humility's the Paws child Magincia's viper sends the party to.
 */
const RUNE_LEADS: readonly (readonly [number, number, Topic])[] = [
  [5, 15, 'keyword2'],
  [6, 5, 'keyword2'],
  [7, 11, 'keyword2'],
  [8, 5, 'keyword2'],
  [9, 13, 'keyword2'],
  [10, 7, 'keyword2'],
  [11, 13, 'keyword2'],
  [13, 10, 'keyword2'],
];

/**
 * Each virtue's mantra's lead, the end of its chain: Justice's the chanting druid; Sacrifice's the bard whose song the
 * shepherd points to; Spirituality's the child the beggar names; Humility's the ghost who gives pride's.
 */
const MANTRA_LEADS: readonly (readonly [number, number, Topic])[] = [
  [5, 3, 'keyword2'],
  [6, 8, 'keyword2'],
  [7, 8, 'keyword2'],
  [8, 7, 'keyword2'],
  [9, 11, 'keyword2'],
  [10, 11, 'keyword1'],
  [11, 15, 'keyword1'],
  [12, 5, 'keyword2'],
];

/**
 * The stones' leads, each to the virtue whose stone it tells of: seven for eight virtues (Justice's green stone is
 * named only in a question's reply, 8.16's, so it has none). Where two tell of one stone, the end of the chain
 * (Spirituality's: 16.3 sends the party to 11.16) or the one that tells where it lies (Humility's: 16.8, where 12.15
 * sends the party to a pub) is the lead.
 */
const STONE_LEADS: readonly (readonly [virtue: number, place: number, record: number, topic: Topic])[] = [
  [HONESTY, 5, 16, 'keyword1'],
  [COMPASSION, 6, 7, 'keyword1'],
  [VALOR, 7, 9, 'keyword2'],
  [SACRIFICE, 9, 7, 'keyword2'],
  [HONOR, 10, 4, 'keyword2'],
  [SPIRITUALITY, 11, 16, 'keyword2'],
  [HUMILITY, 16, 8, 'keyword1'],
];

type Principle = 'truth' | 'love' | 'courage';
/** The principles' virtues: what the Word's syllables and the principle's things pay. */
const PRINCIPLES: Record<Principle, readonly number[]> = {
  truth: [HONESTY, JUSTICE, HONOR, SPIRITUALITY],
  love: [COMPASSION, JUSTICE, SACRIFICE, SPIRITUALITY],
  courage: [VALOR, SACRIFICE, HONOR, SPIRITUALITY],
};
/** The Word's syllables, each asked of the province's ruler. */
const SYLLABLES: Record<Principle, readonly [number, number, Topic]> = {
  truth: [2, 1, 'keyword2'],
  love: [3, 1, 'keyword2'],
  courage: [4, 1, 'keyword2'],
};
type Thing = 'book' | 'candle' | 'bell';
/** The principles' things, each of its principle, and who tells of it (either, once). */
const THINGS: Record<Thing, { principle: Principle; leads: readonly (readonly [number, number, Topic])[] }> = {
  book: { principle: 'truth', leads: [[2, 5, 'keyword2']] },
  candle: {
    principle: 'love',
    leads: [
      [3, 7, 'keyword2'],
      [3, 16, 'keyword2'],
    ],
  },
  bell: {
    principle: 'courage',
    leads: [
      [4, 9, 'keyword2'],
      [4, 14, 'keyword2'],
    ],
  },
};

/** What Search finds (search.ts): each the first time pays Honor 1, a bonus. The stones by their bits, virtue order. */
const FINDS = [
  'mandrake',
  'nightshade',
  'bell',
  'horn',
  'wheel',
  'skull',
  'book',
  'candle',
  'mysticArmour',
  'mysticWeapons',
  ...Array.from({ length: 8 }, (_, v) => `rune${v}`),
  ...Array.from({ length: 8 }, (_, v) => `stone${v}`),
];

/** The creatures whose kind first beaten is a source, by AVATAR.EXE's names (monsterNames). */
const STRONGEST = ['Daemon', 'Dragon', 'Balron', 'Hydra', 'Liche', 'Reaper', 'Zorn', 'Gazer', 'Lava Lizard'];
/** The outlaws: the pirate by its ship (what came at the party; its crew are rogues), the rogue, the gremlin. */
const OUTLAWS = ['Rogue', 'Pirate', 'Gremlin'];
const UNDEAD = ['Ghost', 'Phantom', 'Skeleton', 'Liche', 'Wisp'];

/** The shop tables with a place each (shopText.ts byPlace): weapons to the guild. */
const SHOP_KINDS = ['weapons', 'armour', 'food', 'pub', 'reagents', 'healer', 'inn', 'guild'] as const;
const PLACES = 16;
const SPELLS = 26;
const REAGENTS = 8;
const GATES = 8;
/** Lord British's raisings: to levels 2-8. */
const LEVELS = [2, 3, 4, 5, 6, 7, 8];
/** A dungeon's levels first reached that pay Valor, each of the eight (Deceit 0 ... the Abyss 7). */
const DEPTHS = [2, 3, 4, 5, 6, 7, 8];
const DUNGEONS = 8;

/** A beggar's tile (talk.ts BEGGAR): Give's gold is his. */
const BEGGAR = 0x58;
/** The cells' walls (the pillar), their doors, a person's tiles (townsfolk.ts movesAside). */
const PILLAR = 0x30;
const DOORS = [0x3a, 0x3b];
const isPerson = (t: number): boolean => (t >= 0x20 && t < 0x30) || (t >= 0x50 && t < 0x5c);
/** A cell holds a dozen squares at most (Castle Britannia's are 12, Yew's 4). */
const CELL_MOST = 12;

/** A townsman with a conversation, where the place's map (a castle floor's, for Castle Britannia) puts him. */
interface Talker {
  where: number;
  who: number;
  tile: number;
  cell: boolean;
}

/**
 * Whether (x, y) is in a cell: the squares a townsman may walk to from it (move.ts walkable; doors shut) are a dozen
 * or fewer, off the map's edge, closed by a door and by pillars.
 */
function inCell(map: Uint8Array, x: number, y: number): boolean {
  const seen = new Set<number>();
  const todo = [y * 32 + x];
  let door = false;
  let pillar = false;
  while (todo.length) {
    const c = todo.pop()!;
    if (seen.has(c)) continue;
    seen.add(c);
    if (seen.size > CELL_MOST) return false;
    const [cx, cy] = [c % 32, c >> 5];
    if (cx === 0 || cy === 0 || cx === 31 || cy === 31) return false;
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const n = (cy + dy) * 32 + cx + dx;
      const t = map[n];
      if (DOORS.includes(t)) door = true;
      else if (t === PILLAR) pillar = true;
      else if (walkable(t)) todo.push(n);
    }
  }
  return door && pillar;
}

/** Every place's townsmen with a conversation, Castle Britannia's two floors both. */
function talkers(data: U4Data): Talker[] {
  const out: Talker[] = [];
  PLACE_FILES.forEach((file, i) => {
    for (const ult of i === 0 ? ['LCB_1', 'LCB_2'] : [file]) {
      const { map, npcs } = readTown(data.files.get(`${ult}.ULT`));
      for (let s = 0; s < 32; s++) {
        const who = npcs.talk[s];
        if (who < 1 || who > 16) continue;
        out.push({ where: i + 1, who, tile: npcs.baseTile[s], cell: isPerson(npcs.baseTile[s]) && inCell(map, npcs.x[s], npcs.y[s]) });
      }
    }
  });
  return out;
}

/** The "<place>.<record>" of the townsmen `pick` chooses, each once, in place and record order. */
function askerIds(all: readonly Talker[], pick: (t: Talker) => boolean): string[] {
  const seen = new Set<string>();
  return all
    .filter(pick)
    .sort((a, b) => a.where - b.where || a.who - b.who)
    .map((t) => `${t.where}.${t.who}`)
    .filter((id) => !seen.has(id) && !!seen.add(id));
}

/** A creature's base tile by its name (blows.ts creatureIndex, the other way: the sea's by two tiles, the rest by four). */
function tileOf(names: readonly string[], name: string): number {
  const i = names.indexOf(name);
  if (i < 0) throw new Error(`no creature named ${name}`);
  return i < 8 ? 0x80 + 2 * i : 0x80 + 4 * (i - 4);
}

const built = new WeakMap<U4Data, Sources>();

/** The source table for the game's data (read once per data). */
export function buildSources(data: U4Data): Sources {
  const had = built.get(data);
  if (had) return had;
  const all: Source[] = [];
  const add = (s: Source): void => void all.push(s);
  const talk = PLACE_FILES.map((f) => readTalk(data.files.get(`${f}.TLK`)));
  const rec = (where: number, who: number): TalkRecord => {
    const r = talk[where - 1][who - 1];
    if (!r) throw new Error(`TLK ${where}.${who}: no such record`);
    return r;
  };
  const placeName = (where: number): string => data.exe.placeNames[where - 1];
  const virtueName = (v: number): string => data.exe.names[151 + v];
  const person = (where: number, who: number): string => `${rec(where, who).name.replace(/\s*\n\s*/g, ' ')}, ${placeName(where)}`;
  const at = (id: string): [number, number] => id.split('.').map(Number) as [number, number];
  const leadsOf = (list: readonly (readonly [number, number, Topic])[]): Lead[] =>
    list.map(([where, who, topic]) => ({ where, who, topic }));

  // Words: the questions.
  const question = (id: string, pays: readonly Pay[], kind: string): void => {
    const [where, who] = at(id);
    add({ id: `w:${id}`, pool: 'word', pays, label: `${kind}: ${person(where, who)}`, where, who });
  };
  PLEDGES.forEach((ids, v) => ids.forEach((id) => question(id, [[v, 4]], `A pledge to ${virtueName(v)}`)));
  ASKERS.humble.forEach((id) => question(id, [[HUMILITY, 2]], 'A humble answer'));
  ASKERS.secret.forEach((id) => question(id, [[HONESTY, 3]], 'An honest answer'));
  for (const [id, pay] of Object.entries(UNFLAGGED)) question(id, [pay], pay[0] === HUMILITY ? 'A humble answer' : 'An honest answer');
  ASKERS.promise.forEach((id) => question(id, [[HONOR, 5]], 'A promise'));
  question('8.3', [[JUSTICE, 5]], 'An honest answer');
  question('8.9', [[JUSTICE, 2]], 'An honest answer');
  question('6.9', [[COMPASSION, 2]], 'An honest answer');

  // Words: the leads.
  const lead = (id: string, pays: readonly Pay[], what: string, list: readonly (readonly [number, number, Topic])[]): void => {
    const leads = leadsOf(list);
    const { where, who } = leads[0];
    add({ id, pool: 'word', pays, label: `${what}: ${leads.map((l) => person(l.where, l.who)).join(' or ')}`, where, who, leads });
  };
  RUNE_LEADS.forEach((l, v) => lead(`w:rune:${v}`, [[v, 4]], `The rune of ${virtueName(v)}`, [l]));
  MANTRA_LEADS.forEach((l, v) => lead(`w:mantra:${v}`, [[v, 4]], `The mantra of ${virtueName(v)}`, [l]));
  for (const [v, where, who, topic] of STONE_LEADS)
    lead(`w:stone:${where}.${who}`, [[v, 2]], `The stone of ${virtueName(v)}`, [[where, who, topic]]);
  for (const [p, l] of Object.entries(SYLLABLES) as [Principle, readonly [number, number, Topic]][])
    lead(
      `w:syllable:${p}`,
      PRINCIPLES[p].map((v) => [v, 3] as const),
      `A syllable of the Word (${p})`,
      [l],
    );
  for (const [t, { principle, leads }] of Object.entries(THINGS) as [Thing, (typeof THINGS)[Thing]][])
    lead(
      `w:thing:${t}`,
      PRINCIPLES[principle].map((v) => [v, 2] as const),
      `The ${t} of ${principle}`,
      leads,
    );

  // Actions, once-only.
  const act = (id: string, pays: readonly Pay[], label: string, more: Partial<Source> = {}): void =>
    add({ id: `a:${id}`, pool: 'action', pays, label, ...more });
  const everyone = talkers(data);
  const beggars = askerIds(everyone, (t) => t.tile === BEGGAR);
  for (const b of beggars) {
    const [where, who] = at(b);
    const asker = { where, who };
    act(
      `alms:${b}`,
      [
        [COMPASSION, 3],
        [SACRIFICE, 1],
      ],
      `Alms: ${person(where, who)}`,
      asker,
    );
    act(`almsPromised:${b}`, [[COMPASSION, 1]], `Alms as promised: ${person(where, who)}`, asker);
    act(`beggarHeard:${b}`, [[HUMILITY, 1]], `A beggar heard: ${person(where, who)}`, asker);
  }
  act('almsAll', [[JUSTICE, 3]], 'Alms to every beggar');
  for (const p of askerIds(everyone, (t) => t.cell)) {
    const [where, who] = at(p);
    act(`prisoner:${p}`, [[JUSTICE, 1]], `A prisoner heard: ${person(where, who)}`, { where, who });
  }
  const reagents = data.exe.shops.reagents.byPlace;
  for (let n = 0; n < 4; n++) {
    const where = reagents.indexOf(n + 1) + 1;
    act(`vendor:${n}`, [[HONESTY, 2]], `A reagent vendor paid in full: ${placeName(where)}`, { where });
  }
  // An honest trade a place is a bonus (the owner's, 2026-11-30): Honesty's offer is the four vendors, as 1985's
  // Honesty rose by reagents paid for in full; the trades fill it besides, and their surplus forgives.
  const shops = data.exe.shops;
  for (let where = 1; where <= PLACES; where++)
    if (SHOP_KINDS.some((k) => shops[k].byPlace[where - 1] > 0))
      act(`trade:${where}`, [[HONESTY, 1]], `An honest trade: ${placeName(where)}`, { where, incidental: true });
  // A shrine's cycle and a moongate travelled each pay 1 besides toward the part's full (boostPays; the owner's,
  // 2026-12-18): worth twice a mixed reagent on the way to full, the bar where it was - the sixteen fill Spirituality's
  // actions with no spell cast.
  const twice = { boostPays: [[SPIRITUALITY, 1]] as const };
  for (let v = 0; v < 8; v++) {
    act(`shrine:${v}`, [[SPIRITUALITY, 1]], `A cycle at the Shrine of ${virtueName(v)}`, twice);
  }
  act('hawkwind', [[SPIRITUALITY, 4]], "Hawkwind's counsel first heard");
  for (let r = 0; r < REAGENTS; r++) act(`mix:${r}`, [[SPIRITUALITY, 1]], `A reagent first mixed: ${data.exe.reagentNames[r]}`);
  for (let s = 0; s < SPELLS; s++)
    act(`spell:${s}`, [[SPIRITUALITY, 1]], `A spell first cast: ${data.exe.spellNames[s]}`, { weight: 1 / 3 });
  for (let n = 0; n < GATES; n++) act(`gate:${n}`, [[SPIRITUALITY, 1]], `A moongate first travelled (${n})`, twice);
  const names = data.exe.monsterNames;
  for (const c of UNDEAD) act(`undead:${tileOf(names, c)}`, [[SPIRITUALITY, 1]], `The undead first beaten: ${c}`);
  for (const c of STRONGEST) act(`strong:${tileOf(names, c)}`, [[VALOR, 1]], `The strongest first beaten: ${c}`);
  // Each dungeon taken to its deepest level, level 8 (the owner's, 2026-12-18): Valor's own act for the push to the
  // bottom, beside the levels' incidental deeds - the Abyss's end is its altars and the Codex, never this.
  for (let d = 0; d < DUNGEONS - 1; d++) act(`deepest:${d}`, [[VALOR, 1]], `${placeName(17 + d)}: its deepest level first reached`);
  for (const c of OUTLAWS) act(`outlaw:${tileOf(names, c)}`, [[JUSTICE, 1]], `An outlaw first beaten: ${c}`);
  for (let where = 1; where <= PLACES; where++)
    act(`patrol:${where}`, [[HONOR, 1]], `An evil foe beaten near ${placeName(where)}`, { where });
  act('raised', [[SPIRITUALITY, 2]], 'A companion first raised');
  act('peer', [[SPIRITUALITY, 1]], 'A gem first peered into');
  act('bloodFirst', [[SACRIFICE, 5]], 'Blood first given');
  act('lastGold', [[SACRIFICE, 3]], 'The last gold first given');
  act('poisoned', [[SACRIFICE, 1]], 'The first poisoning');
  act('diedFirst', [[SACRIFICE, 1]], "A member's first death");
  act('wonWithDead', [[SACRIFICE, 2]], 'The first victory with a companion dead');
  for (const h of ['cure', 'heal', 'raise']) act(`healer:${h}`, [[SACRIFICE, 1]], `A healer first paid for a companion: ${h}`);
  act('fled', [[HUMILITY, 2]], 'The first flight from an evil foe');
  act('slept', [[HUMILITY, 1]], 'The first sleep');
  act('fell', [[HUMILITY, 1]], "The party's first fall");
  act('robbed', [[HUMILITY, 1]], 'The first time robbed');
  act('refused', [[HUMILITY, 1]], "A companion's refusal first taken");
  act('lbHelp', [[HUMILITY, 1]], 'Lord British first asked for help');
  act('camp', [[HUMILITY, 1]], 'The first camp');
  act('curedOther', [[COMPASSION, 1]], "A companion's poison first cured");
  // The harmless first left in peace, none of them harmed, in a fight played by hand (the owner's, 2026-12-04: once,
  // where it was each such fight; auto combat and quick fights leave such a fight on their own, unpaid).
  act(
    'fledInnocent',
    [
      [COMPASSION, 2],
      [JUSTICE, 2],
    ],
    'The harmless first left in peace',
  );
  act('healedOther', [[COMPASSION, 1]], 'The first Heal cast on another');
  act('outnumbered', [[VALOR, 1]], 'The first fight won against more foes than the party');
  act('seaWin', [[VALOR, 1]], 'The first fight won at sea');
  act('pirateShip', [[VALOR, 1]], 'The first pirate ship taken');
  act('boarded', [[VALOR, 1]], 'The first ship boarded');
  act('torch', [[VALOR, 1]], 'The first torch lit in a dungeon');
  for (const n of LEVELS) act(`lbRaise:${n}`, [[HONOR, 1]], `Raised to level ${n} by Lord British`);
  act('judeKept', [[HONOR, 3]], "Jude's promise kept");

  // Deeds.
  const deed = (id: string, pays: readonly Pay[], label: string, more: Partial<Source> = {}): void =>
    add({ id: `d:${id}`, pool: 'deed', pays, label, ...more });
  for (let v = 0; v < 8; v++) {
    const of = virtueName(v);
    deed(`town:${v}`, [[v, 1]], `${placeName(v + 5)} first entered`, { where: v + 5 });
    deed(`mantra:${v}`, [[v, 2]], `The mantra of ${of} first heard`);
    deed(`rune:${v}`, [[v, 3]], `The rune of ${of}`);
    deed(`shrine:${v}`, [[v, 2]], `The Shrine of ${of} first entered`);
    deed(`vision1:${v}`, [[v, 1]], `The first vision of ${of}`);
    deed(`vision2:${v}`, [[v, 1]], `The second vision of ${of}`);
    deed(`companion:${v}`, [[v, 2]], `The companion of ${of} joins`);
    // Hythloth for Humility; the Abyss for Spirituality, after its elevation.
    deed(`dungeon:${v}`, [[v, 2]], `The dungeon of ${of} first entered`, v === SPIRITUALITY ? { late: true } : {});
    deed(`stone:${v}`, [[v, 3]], `The stone of ${of}`);
    deed(`altar:${v}`, [[v, 2]], `The Abyss's altar of ${of}`, { late: true });
  }
  for (const [t, { principle }] of Object.entries(THINGS) as [Thing, (typeof THINGS)[Thing]][])
    deed(
      `thing:${t}`,
      PRINCIPLES[principle].map((v) => [v, 2] as const),
      `The ${t} of ${principle}`,
      { bonusPays: [[HUMILITY, 2]] },
    );
  deed(
    'skull',
    Array.from({ length: 8 }, (_, v) => [v, 2] as const),
    'The skull cast into the Abyss',
    { bonus: true },
  );
  const found = (f: string): string => {
    const n = Number(f.slice(-1));
    if (f.startsWith('rune')) return `the rune of ${virtueName(n)}`;
    if (f.startsWith('stone')) return `the ${data.exe.items.stoneColours[n].toLowerCase()} stone`;
    return f;
  };
  for (const f of FINDS) deed(`find:${f}`, [[HONOR, 1]], `Found: ${found(f)}`, { incidental: true });
  for (let d = 0; d < DUNGEONS; d++)
    for (const z of DEPTHS) deed(`depth:${d}:${z}`, [[VALOR, 1]], `${placeName(17 + d)}, level ${z} first reached`, { incidental: true });

  const sources: Sources = { all, byId: new Map(all.map((s) => [s.id, s])) };
  built.set(data, sources);
  return sources;
}
