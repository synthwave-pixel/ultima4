/**
 * journal.ts
 *
 * What Ultima IV's journal remembers (the port's, the virtue audit's section 6: 1985 left it to the player's own
 * notebook, as Ultima V's 1988 did): the places entered, the shrines come to, the visions seen, the syllables of the
 * Word of Passage heard, the townsfolk's clues heard and the things heard of, the companions who would not join - and
 * the notes, each clue as it was said, with who said it, where and the move. PARTY.SAV holds none of it: it is kept in
 * the save beside it (JournalState), as plan 6a keeps its VirtueState, so a save carried to DOS still plays; an older
 * save has an empty journal.
 *
 * What is said is taken down as it is said (`heard`, from talk.ts's `says`: the townsfolk, the merchants, Hawkwind and
 * Lord British), the visions as they are granted (`visionSeen`). A clue is what Ultima V's journal calls one: an answer
 * that names one of the clue words (CLUES, the audit's), a mantra or a syllable, or answers a keyword that is one - and
 * the reply to the question asked after such a keyword, taken down with its question. Nothing here is shown: the
 * journal's pages (journalPages.ts) read it.
 */

import { syllables } from '../data/codexText.ts';
import { readTalk, type TalkRecord } from '../data/talk.ts';
import type { U4Game } from './game.ts';
import { pay } from './karma/engine.ts';
import { placeXp, QUEST_WEIGHT, questXp } from './questXp.ts';
import { log } from './talk.ts';
import { PLACE_FILES } from './town.ts';
import { TURNED_MANTRA, turnedMantra } from './u4Lexicon.ts';

/** A note: who said it, where (a place 1-16, a shrine 0x19-0x20, 0 Britannia), the move, and the clue words in it. */
export interface JournalNote {
  who: string;
  place: number;
  text: string;
  move: number;
  /** The clue words it was taken down for (CLUES' words, "mantra" or "syllable"): its topics (journalPages.ts). */
  words: string[];
}

/** The journal's own state, saved beside PARTY.SAV. */
export interface JournalState {
  /** The places entered (CMD_Enter's locations: 1-16, the dungeons 0x11-0x18 with plan 7). */
  entered: number[];
  /** The virtues whose shrine the party has come to (C_E72C), let in or kept out. */
  shrines: number[];
  /** The visions seen (D_8332): virtue * 3 + cycles - 1. */
  visions: number[];
  /** The moongates' sites seen open, or come out of, by their place in AVATAR.EXE's list (0-7): camp.ts Gate Opens. */
  gates: number[];
  /** The syllables of the Word of Passage heard, by principle (0-2). */
  syllables: number[];
  /** What of the townsfolk's has been heard: "<place>.<record>.<clue>" (clueFields' ids), and "....name". */
  heard: string[];
  /** What has been heard of: a thing ("bell", "mysticArmour"...), "stone:<n>", "companion:<class>". */
  named: string[];
  /** The companions who would not join for their virtue (TLK_join), by class. */
  refused: number[];
  notes: JournalNote[];
}

export const newJournalState = (): JournalState => ({
  entered: [],
  shrines: [],
  visions: [],
  gates: [],
  syllables: [],
  heard: [],
  named: [],
  refused: [],
  notes: [],
});

/**
 * The most notes kept, the oldest going past it: more than a thorough game takes - every place's clues, the visions,
 * Hawkwind's counsel, Lord British's answers and the pubs' rumours together (journal.test) - so none is lost to it.
 */
export const MAX_NOTES = 500;

/** A save's journal as far as it is sound; an empty one for what is not (older saves have none). */
export function validJournalState(d: unknown): JournalState {
  const j = newJournalState();
  if (!d || typeof d !== 'object') return j;
  const o = d as Partial<Record<keyof JournalState, unknown>>;
  const ints = (x: unknown): number[] => (Array.isArray(x) ? x.filter((n): n is number => Number.isInteger(n)) : []);
  const strs = (x: unknown): string[] => (Array.isArray(x) ? x.filter((s): s is string => typeof s === 'string') : []);
  j.entered = ints(o.entered);
  j.shrines = ints(o.shrines);
  j.visions = ints(o.visions);
  j.gates = ints(o.gates);
  j.syllables = ints(o.syllables);
  j.heard = strs(o.heard);
  j.named = strs(o.named);
  j.refused = ints(o.refused);
  if (Array.isArray(o.notes))
    for (const n of o.notes as Partial<JournalNote>[])
      if (n && typeof n.who === 'string' && typeof n.text === 'string' && Number.isInteger(n.place) && Number.isInteger(n.move))
        j.notes.push({ who: n.who, place: n.place!, text: n.text, move: n.move!, words: strs(n.words) });
  return j;
}

/** A record's text as one paragraph: the 1985 breaks (the PC's sixteen columns) spaces (talk.ts's reflow). */
export const flow = (text: string): string => text.replace(/\s*\n\s*/g, ' ').trim();

/**
 * The words that make what is said a clue (the virtue audit's CLUES, the port's, as Ultima V's placeClues keeps its),
 * matched whole, a plural too; and a townsman's keyword is a clue's where it begins as one of them does (C_A4B4 matches
 * on four letters: MANT, RUNE, STON...). "Word of passage" stands for PASSAGE (the guards' passages are none); the
 * sextant, telescope, mystic arms and the gate (Merlin's black stone) are the journal's things.
 */
export const CLUES = [
  'mantra',
  'rune',
  'stone',
  'shrine',
  'abyss',
  'codex',
  'bell',
  'book',
  'candle',
  'skull',
  'horn',
  'wheel',
  'key',
  'syllable',
  'word of passage',
  'avatar',
  'moongate',
  'moon gate',
  'mandrake',
  'nightshade',
  'sextant',
  'telescope',
  'mystic',
];
/** A keyword's four letters that make its answer a clue, by the clue word it stands for. */
export const CLUE_STEMS: Record<string, string> = {
  ...Object.fromEntries(CLUES.filter((w) => !w.includes(' ')).map((w) => [w.slice(0, 4).toUpperCase(), w])),
  WORD: 'word of passage',
  GATE: 'moongate',
};
const CLUE_RE = new RegExp(`\\b(${CLUES.join('|')})(s|es)?\\b`, 'gi');

/** The NPC's tile: Lord British on his throne (talk.ts), a merchant across a counter (shops.ts). */
const LORD_BRITISH = 0x5e;
/** D_1E98: Lord British's name. */
const LB_NAME = 92;

/** A word whole, its case aside. */
export const whole = (w: string): RegExp => new RegExp(`(^|[^a-z])${w.replace(/[^a-z]/gi, '')}([^a-z]|$)`, 'i');

/** The words the journal listens for, as the player's files have them, each made a pattern once. */
interface Heard {
  mantras: RegExp[];
  syllables: RegExp[];
  stones: RegExp[];
  dungeons: RegExp[];
}
const patterns = new WeakMap<U4Game['data'], Heard>();
function listens(g: U4Game): Heard {
  let p = patterns.get(g.data);
  if (!p) {
    const exe = g.data.exe;
    p = {
      mantras: exe.shrine.mantras.map(whole),
      syllables: syllables(exe.codex.passage).map(whole),
      // By its colour, or by its virtue ("the stone of sacrifice is orange", Minoc's Alkerion): the stones are the
      // virtues', in their order (D_0884's).
      stones: exe.items.stoneColours.map((c, i) => new RegExp(`\\b${c} stone|\\bstone of ${exe.names[151 + i]}\\b`, 'i')),
      dungeons: exe.placeNames.slice(16, 24).map(dungeonPattern),
    };
    patterns.set(g.data, p);
  }
  return p;
}

/**
 * A dungeon named (places 17-24, by its name's last word: Deceit... Hythloth, the Abyss): the Abyss by "abyss" anywhere;
 * the others, which are words too (a shame, the wrong cell), as a name - after "dungeon", in quotes ('Wrong'), or
 * capitalised mid-sentence ("Covetous, Shame and Hythloth"), never a sentence's first word ("Shame!").
 */
function dungeonPattern(full: string): RegExp {
  const name = full
    .replace(/[^a-z ]/gi, '')
    .trim()
    .split(' ')
    .at(-1)!;
  if (/^abyss$/i.test(name)) return /\babyss\b/i;
  const n = `${name.charAt(0).toUpperCase()}${name.slice(1).toLowerCase()}`;
  return new RegExp(`[Dd]ungeon '?${n}\\b|'${n}'|[a-z,] ${n}\\b`);
}

/** The clue words in what was said: CLUES', and "mantra" for a mantra, "syllable" for a syllable of the Word, "dungeon" for a dungeon named. */
export function cluesIn(g: U4Game, said: string): string[] {
  const out = new Set<string>();
  const p = listens(g);
  for (const m of said.matchAll(CLUE_RE)) out.add(m[1].toLowerCase().replace('moon gate', 'moongate'));
  if (p.mantras.some((m) => m.test(said))) out.add('mantra');
  if (p.syllables.some((s) => s.test(said))) out.add('syllable');
  if (p.dungeons.some((d) => d.test(said))) out.add('dungeon');
  return [...out];
}

/** The fields of a record, as C_A4B4 answers them. */
export type Field = 'job' | 'health' | 'answer1' | 'answer2' | 'question' | 'yes' | 'no';
const FIELDS: Field[] = ['job', 'health', 'answer1', 'answer2', 'question', 'yes', 'no'];

/** A clue of a record: the fields that tell it (a reply's, the answers that tell it), and the clue words it is kept under. */
export interface Clue {
  fields: Field[];
  words: string[];
}

/** The clue word a keyword stands for, if it is one's (its four letters, CLUE_STEMS). */
const stemOf = (keyword: string): string | undefined => CLUE_STEMS[keyword.trim().toUpperCase().slice(0, 4)];

/**
 * A record's clues, by id: an answer to a keyword that is a clue word's, or whose words name one; the reply to the
 * question asked after such a keyword ('reply', yes or no, either telling it); any other field whose words name one -
 * the question and its answers only where C_A4B4 asks it (a record with no topic to ask it after never does). Worked
 * out once a record.
 */
export function clueFields(g: U4Game, r: TalkRecord): Map<string, Clue> {
  const had = clueCache.get(r);
  if (had) return had;
  const out = new Map<string, Clue>();
  clueCache.set(r, out);
  const words = (f: Field): string[] => cluesIn(g, flow(r[f]));
  const keyed: Partial<Record<Field, string | undefined>> = { answer1: stemOf(r.keyword1), answer2: stemOf(r.keyword2) };
  const after = r.questionAfter === 'keyword1' ? keyed.answer1 : r.questionAfter === 'keyword2' ? keyed.answer2 : undefined;
  for (const f of FIELDS) {
    if (f === 'yes' || f === 'no' || (f === 'question' && !r.questionAfter)) continue;
    const w = new Set([...words(f), ...(keyed[f] ? [keyed[f]] : [])]);
    if (w.size) out.set(f, { fields: [f], words: [...w] });
  }
  // A question that is a clue's (its keyword's, or its own words': Skara Brae's Ankh's) has its reply one too, taken
  // down with it - heard by the answer that tells it alone (the owner's, 2026-12-18: playtest F05, a No that told
  // nothing counted the clue heard): the one that names a clue's word where one alone does, else the one TELLS names,
  // else either.
  const asks = after ?? (r.questionAfter ? words('question')[0] : undefined);
  if (asks) {
    const [yes, no] = [words('yes'), words('no')];
    const tells: Field[] = TELLS[placeOf(g, r)] ?? (yes.length && !no.length ? ['yes'] : no.length && !yes.length ? ['no'] : ['yes', 'no']);
    out.set('reply', { fields: tells, words: [...new Set([asks, ...tells.flatMap(words)])] });
  } else if (r.questionAfter) for (const f of ['yes', 'no'] as const) if (words(f).length) out.set(f, { fields: [f], words: words(f) });
  return out;
}
const clueCache = new WeakMap<TalkRecord, Map<string, Clue>>();

/**
 * The replies whose answer that tells names no clue's word (journal.ts clueFields), by place and record (the TLK's,
 * 1-16): which answer it is - the port's reading, the owner's to check (2026-12-18). Every other reply of a clue's
 * question is told by the answer naming a clue's word, or by either.
 */
const TELLS: Readonly<Record<string, Field[]>> = {
  '4.1': ['no'], // Serpent's Hold's Sentri: the cities of courage
  '4.14': ['no'], // Serpent's Hold's Sister Antos: who knows where the bell lies
  '8.5': ['no'], // Yew's Talfourd: where the rune is (the humble answer; the boast tells nothing)
  '9.6': ['yes'], // Minoc's Jude: where the skull is
  '11.13': ['no'], // Skara Brae's Ankh: the way to the shrine
  '12.8': ['yes'], // Magincia's Banter: who to ask of the horn
  '16.3': ['no'], // Cove's Sloven: where to wait for him
};

/** Record `r`'s place and number (`place.record`, TELLS's key): the record of the same words in a place's talk. */
function placeOf(g: U4Game, r: TalkRecord): string {
  for (let place = 1; place <= PLACE_FILES.length; place++) {
    const i = placeTalk(g, place).findIndex((t) => t === r || (t && FIELDS.every((f) => t[f] === r[f]) && t.name === r.name));
    if (i >= 0) return `${place}.${i + 1}`;
  }
  return '';
}

/**
 * Whether the answer given (`yes`) to record `r`'s question tells what it has to tell: one of the answers its clues are
 * told by - a humility question's boast never (journalPages.ts placeCount) - or any, where neither tells a clue.
 * The topic that asked it is heard on that answer alone (talk.ts), so a topic whose question was answered the other
 * way stays to ask again (the owner's, 2026-12-18).
 */
export function answerTells(g: U4Game, r: TalkRecord, yes: boolean): boolean {
  const tells = new Set<Field>();
  for (const [id, clue] of clueFields(g, r)) if (id === 'reply' || id === 'yes' || id === 'no') for (const f of clue.fields) tells.add(f);
  if (r.humility) tells.delete('yes');
  return tells.size === 0 || tells.has(yes ? 'yes' : 'no');
}

/** Where a note was taken, as the journal says it: the place's name, a shrine's, or Britannia. */
export function placeName(g: U4Game, place: number): string {
  const exe = g.data.exe;
  if (place >= 0x19 && place <= 0x20) {
    const of = exe.shrine.lines.shrineOf;
    return `${of.charAt(0).toUpperCase()}${of.slice(1)} ${exe.names[151 + place - 0x19]}`;
  }
  return place >= 1 && place <= 32 ? exe.placeNames[place - 1] : exe.placeNames[0];
}

const add = <T>(list: T[], x: T): void => {
  if (!list.includes(x)) list.push(x);
};

/** A note taken: once for the same words, the oldest going past MAX_NOTES. */
function note(g: U4Game, who: string, place: number, text: string, words: string[]): void {
  const j = g.journal;
  if (!text || j.notes.some((n) => n.text === text)) return;
  j.notes.push({ who, place, text, move: g.s.moves, words });
  if (j.notes.length > MAX_NOTES) j.notes.splice(0, j.notes.length - MAX_NOTES);
  noted.add(g);
}

/**
 * The newest note that tells where virtue `v`'s shrine is: a clue about a shrine (CLUES) that names the virtue ("the
 * shrine of compassion east across 2 bridges") - the owner's, 2026-12-01: heard, the virtue's journal page says so and
 * the world map names it (journalPages.ts virtueLine, worldMap.ts knowsU4).
 */
export function shrineHeard(g: U4Game, v: number): JournalNote | null {
  const name = virtueName(g, v);
  const notes = g.journal.notes;
  for (let i = notes.length - 1; i >= 0; i--) {
    const n = notes[i];
    if (n.words.includes('shrine') && (name.test(n.text) || tellersVirtue(g, n) === v)) return n;
  }
  return null;
}

/**
 * The notes that name dungeon `d` (0-7: places 17-24, the Abyss the last), newest first - the owner's, 2026-12-10: heard
 * of, the dungeon's journal line says so and reads them, and the world map names it (journalPages.ts dungeonLine,
 * worldMap.ts knowsU4). Read from the notes as kept, so a note taken before this counts too.
 */
export function dungeonNotes(g: U4Game, d: number): JournalNote[] {
  const re = listens(g).dungeons[d];
  return g.journal.notes.filter((n) => re.test(n.text)).reverse();
}

/** The dungeons (0-7) `text` names. */
export function dungeonsNamed(g: U4Game, text: string): number[] {
  return listens(g).dungeons.flatMap((re, d) => (re.test(text) ? [d] : []));
}

/** The newest note that names dungeon `d` (dungeonNotes), or null. */
export const dungeonHeard = (g: U4Game, d: number): JournalNote | null => dungeonNotes(g, d)[0] ?? null;

/**
 * The lines that tell where each virtue's rune lies (Honesty's first): their teller (a place 1-16, a record 1-16) and
 * the field - Yew's Talfourd's penance in a cell, not his "hidden well"; Humility's from either of Paws's two.
 */
export const RUNE_WHERE: readonly (readonly [place: number, record: number, field: Field][])[] = [
  [[5, 15, 'answer2']],
  [[6, 5, 'answer2']],
  [[7, 11, 'answer2']],
  [[8, 5, 'no']],
  [[9, 13, 'answer2']],
  [[10, 7, 'answer2']],
  [[11, 13, 'answer2']],
  [
    [13, 10, 'answer2'],
    [13, 9, 'answer1'],
  ],
];

/**
 * The newest note that tells where virtue `v`'s rune lies (RUNE_WHERE's lines; the owner's, 2026-12-10): heard, the
 * rune's journal line says so and its hint names the town it lies in (journalHints.ts runeHint), till then only who
 * knows. Read from the notes as kept, so a note taken before this counts too.
 */
export function runeHeard(g: U4Game, v: number): JournalNote | null {
  const notes = g.journal.notes;
  for (let i = notes.length - 1; i >= 0; i--) {
    const n = notes[i];
    if (
      RUNE_WHERE[v].some(([place, record, f]) => n.place === place && n.text.endsWith(flow(placeTalk(g, place)[record - 1]?.[f] ?? '\0')))
    )
      return n;
  }
  return null;
}

/** Virtue `v`'s name, a whole word. */
const virtueName = (g: U4Game, v: number): RegExp => new RegExp(`\\b${g.data.exe.names[151 + v]}\\b`, 'i');

/**
 * Where a shrine lies, said: a way to go, the isle (Vesper's Joseph's "dark island"), lake or bank it is on, or the gate
 * that goes there (Skara Brae's Ankh's "gate of full moons", Spirituality's).
 */
const WHERE = /\b(north|south|east|west|isle|island|lake|bank|gate)\b/i;

/**
 * The virtue whose shrine a note's directions are to, where the note names none (the owner's, 2026-12-09): the one
 * virtue its teller's whole conversation names - Yew's Druid's "to the east then north" is Justice's, as her job
 * says; Minoc's Merida's, Trinsic's Dergin's and Vesper's Simple's theirs. The note one of a townsman's own lines (a
 * reply after its question), saying where; null where the teller names no virtue or more than one. Read from the
 * note as kept, so a note taken before this counts too.
 */
function tellersVirtue(g: U4Game, n: JournalNote): number | null {
  if (n.place < 1 || n.place > 16 || !WHERE.test(n.text)) return null;
  for (const r of placeTalk(g, n.place)) {
    if (!r || !FIELDS.some((f) => flow(r[f]) && n.text.endsWith(flow(r[f])))) continue;
    const all = flow([r.name, r.look, ...FIELDS.map((f) => r[f])].join(' '));
    const named = [0, 1, 2, 3, 4, 5, 6, 7].filter((v) => virtueName(g, v).test(all));
    // Naming none, in a towne of a virtue (5-12, Honesty's Moonglow first): its virtue's - Moonglow's Calabrini's "isle
    // to the north", Magincia's Wierdrum's "north bank" (the journal audit, 2026-12-10).
    if (!named.length && n.place >= 5 && n.place <= 12) return n.place - 5;
    return named.length === 1 ? named[0] : null;
  }
  return null;
}

const talks = new WeakMap<U4Game['data'], (TalkRecord | null)[][]>();
/** A place's conversations (its TLK), read once. */
export function placeTalk(g: U4Game, place: number): (TalkRecord | null)[] {
  let all = talks.get(g.data);
  if (!all) talks.set(g.data, (all = PLACE_FILES.map((f) => readTalk(g.data.files.get(`${f}.TLK`)))));
  return all[place - 1];
}

/** The games a note was taken in since it was last told (journalNotice), and the move it was last told in. */
const noted = new WeakSet<U4Game>();
const told = new WeakMap<U4Game, number>();

/**
 * Whether to say "Journal updated" now (Ultima V's modernKarma.ts journalUpdated; the owner's, 2026-11-27): a note
 * taken since last asked, and nothing said of one yet this move - however many are taken in it.
 */
export function journalNotice(g: U4Game): boolean {
  if (!noted.delete(g)) return false;
  if (told.get(g) === g.s.moves) return false;
  told.set(g, g.s.moves);
  return true;
}

/** What the journal hears of things by their names (the port's words), each kept in `named` once heard. */
export const THINGS: Record<string, RegExp> = {
  bell: /\bbell\b/i,
  book: /\bbook\b/i,
  candle: /\bcandle\b/i,
  horn: /\bhorn\b/i,
  wheel: /\bwheel\b/i,
  skull: /\bskull\b/i,
  sextant: /\bsextants?\b/i,
  telescope: /\btelescope\b/i,
  mysticArmour: /\bmystics\b|\bmystic (arms|armou?r|robes?)\b/i,
  mysticWeapons: /\bmystics\b|\bmystic (arms|weapons?|swords?)\b/i,
};

/**
 * Hearing of things by name: the quest's things, the stones by their colour (D_0884's), the syllables of the Word (whole:
 * "ver", not "very"), the companions by their names (the party's roster).
 */
function hearsOf(g: U4Game, said: string): void {
  const j = g.journal;
  const p = listens(g);
  for (const [thing, re] of Object.entries(THINGS)) if (re.test(said)) add(j.named, thing);
  p.stones.forEach((re, i) => {
    if (re.test(said)) add(j.named, `stone:${i}`);
  });
  p.syllables.forEach((re, i) => {
    if (re.test(said)) add(j.syllables, i);
  });
  // The Word whole: experience for the quest (questXp.ts, Story and Modern).
  if (new Set(j.syllables).size >= 3) questXp(g, 'word', QUEST_WEIGHT.word, (t) => log(g, t));
  const s = g.s;
  for (const m of s.members) if (m.name && m.cls !== s.members[0].cls && whole(m.name).test(said)) add(j.named, `companion:${m.cls}`);
}

/** `said` with the party's names (as the player named them, and the companions') taken out, each a whole word. */
function withoutNames(g: U4Game, said: string): string {
  const s = g.s;
  let out = said;
  for (let i = 0; i < s.size; i++) {
    const name = s.members[i].name.replace(/[^a-z ]/gi, '').trim();
    if (name) out = out.replace(new RegExp(`(^|[^a-z])${name}(?=[^a-z]|$)`, 'gi'), '$1');
  }
  return out;
}

/** Who a townsman is to the journal: their name, once the party has heard it said (C_A4B4's "I am"), else their look. */
export function whoIs(g: U4Game, place: number, record: number, r: TalkRecord): string {
  return g.journal.heard.includes(`${place}.${record}.name`) ? flow(r.name) : flow(r.look).replace(/[.!]$/, '');
}

/**
 * Each mantra heard by now, whole (journalPages.ts's own test: Mu is not "much") - Humility's heard turned about, as
 * pride's (u4Lexicon.ts learnTurned), as the shrine and the journal take it - its deed paid in the new model
 * (`d:mantra:<v>`, karma/engine.ts, every mode; once).
 */
export function mantrasHeard(g: U4Game): void {
  g.data.exe.shrine.mantras.forEach((_, v) => {
    if (mantraHeard(g, v)) pay(g, `d:mantra:${v}`, () => {});
  });
}

/** Whether virtue v's mantra has been heard, whole (Humility's turned about too): what its deed is paid for. */
export function mantraHeard(g: U4Game, v: number): boolean {
  const turned = v === TURNED_MANTRA && g.words.forStub(turnedMantra(g.data), true) !== null;
  return turned || g.words.forStub(g.data.exe.shrine.mantras[v], true) !== null;
}

/**
 * What was said to the party (talk.ts's `says`): the things, stones, syllables and companions named heard of; and, said
 * by someone talked to, a clue of theirs taken down - a townsman's by their record (clueFields: every clue of theirs
 * that says the same words heard at once, as Yew's Silent's "Beh..." to each topic), Lord British's where its words name
 * one, a pub's rumour by its keeper (SHP_pub's C_DE35). A merchant's own words are no clue ("The Mystic Heal"), nor
 * Hawkwind's but his counsel (noteSaid).
 */
export function heard(g: U4Game, text: string): void {
  heardHere(g, text);
  // A place's last clue heard: experience for the quest (questXp.ts, Story and Modern).
  if (g.town) placeXp(g, g.s.location, (t) => log(g, t));
}

/** heard's own: what was said, taken down. */
function heardHere(g: U4Game, text: string): void {
  mantrasHeard(g);
  const said = flow(text);
  // (What the party sees of someone, C_A4B4's look, is no word of theirs: "a mystic wizard" is no mystic arms.)
  if (!said || said.startsWith('You see ')) return;
  const slot = g.talkingTo;
  const town = g.town;
  const n = g.monsters;
  const record = slot >= 0 ? n.talk[slot] : 0;
  const r = town && record && n.baseTile[slot] !== LORD_BRITISH ? town.talk[record - 1] : null;
  // The party's own names are no word of anyone's (Lord British's welcome and each level, by name): an Avatar named
  // Bell is no bell heard of (Ultima V's #67, the party's words). A townsman's own lines are the files', kept whole.
  const plain = r && FIELDS.some((f) => flow(r[f]) === said) ? said : withoutNames(g, said);
  hearsOf(g, plain);
  if (slot < 0 || !town) return;
  const place = g.s.location;
  const j = g.journal;
  if (r) {
    // TLK_join's companion is a town's record 1 (talk.ts join): met.
    if (place >= 5 && place <= 12 && record === 1) add(j.named, `companion:${place - 5}`);
    if (said.endsWith(`I am ${flow(r.name)}`)) return add(j.heard, `${place}.${record}.name`);
    let first: { text: string; words: string[] } | null = null;
    for (const [id, clue] of clueFields(g, r)) {
      const f = clue.fields.find((k) => flow(r[k]) === said);
      if (!f) continue;
      add(j.heard, `${place}.${record}.${id}`);
      const asked = f === 'yes' || f === 'no' ? `${flow(r.question)} ` : '';
      first ??= { text: `${asked}${said}`, words: [] };
      first.words = [...new Set([...first.words, ...clue.words])];
    }
    if (first) return note(g, whoIs(g, place, record, r), place, first.text, first.words);
    // A townsman's answer that is no clue; else what is said across a counter (a merchant's own words, shops.ts).
    if (FIELDS.some((f) => flow(r[f]) === said)) return;
  }
  if (n.baseTile[slot] === LORD_BRITISH) {
    const words = cluesIn(g, plain);
    if (words.length) note(g, g.data.exe.names[LB_NAME], place, said, words);
    return;
  }
  // A pub's rumour, after its keeper's name and "says" (C_DE35): taken down by them.
  const pub = g.data.exe.shops.pub;
  pub.rumours.forEach((rumour, i) => {
    const told = flow(rumour);
    if (said.endsWith(told)) note(g, pub.keepers[i], place, told, cluesIn(g, told));
  });
}

/**
 * Something said taken down whole, clue or not (Hawkwind's counsel, SHP_hawkwind): `who` said it, where the party is;
 * under no topic of the quest's (his "strong stones" are none), so Other.
 */
export function noteSaid(g: U4Game, who: string, text: string): void {
  const said = flow(text);
  hearsOf(g, said);
  note(g, who, g.s.location, said, []);
}

/** C_E72C: the party at the shrine of virtue `v`, let in or kept out. */
export function cameTo(g: U4Game, v: number): void {
  add(g.journal.shrines, v);
}

/** Who a vision's note says told it (the port's word). */
export const VISION = 'A vision';

/** The vision of `cycles` granted at the shrine of virtue `v` (D_8332): seen, and taken down, a vision its teller. */
export function visionSeen(g: U4Game, v: number, cycles: number): void {
  add(g.journal.visions, v * 3 + cycles - 1);
  const said = flow(g.data.exe.shrine.visions[v][cycles - 1]);
  hearsOf(g, said);
  note(g, VISION, 0x19 + v, said, cluesIn(g, said));
}

/** The moongate at site `site` (0-7) seen open, or come out of: camp.ts's Gate Opens offered there. */
export function gateSeen(g: U4Game, site: number): void {
  add(g.journal.gates, site);
}

/** CMD_Enter: into place `loc`. */
export function entered(g: U4Game, loc: number): void {
  add(g.journal.entered, loc);
}

/** TLK_join: the companion of class `cls` would not join, their virtue too low. */
export function refused(g: U4Game, cls: number): void {
  add(g.journal.refused, cls);
}

/** TLK_join: the companion of class `cls` joined, or would not for another reason (experience): no longer refused for virtue. */
export function refusedNoMore(g: U4Game, cls: number): void {
  const j = g.journal;
  j.refused = j.refused.filter((c) => c !== cls);
}
