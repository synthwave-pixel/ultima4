/**
 * journalPages.ts
 *
 * The journal's lines (the port's, the virtue audit's section 6 and the owner's answer 10): how the quest stands, read
 * from PARTY.SAV and what the journal remembers (journal.ts) - a line for each part, its count at the right, opening
 * onto a line for each of its own; each line's state (its note, at the list's foot as the bar comes to it), a page to
 * read where there is more (a virtue's visions, a place's clues), and its hint (journalHints.ts). Nothing is shown
 * before the party has found, held, seen or heard it: a mantra once heard (whole, `forStub(m, true)`: Mu is not
 * "much"), a syllable once heard, a thing or a stone by its name once heard of or held, a companion by name once met,
 * each rune's letter on its own virtue's line once elevated - never the eight in a row.
 */

import { dungeonAdvice } from './dungeonAdvice.ts';
import { runeLetter, syllables } from '../data/codexText.ts';
import type { U4Game } from './game.ts';
import {
  clueFields,
  dungeonNotes,
  dungeonsNamed,
  placeName,
  placeTalk,
  runeHeard,
  shrineHeard,
  VISION,
  whoIs,
  type JournalNote,
} from './journal.ts';
import { FIRST_SHRINE, SPIRITUALITY } from './britFog.ts';
import {
  companionHint,
  hints,
  ITEM_TELLERS,
  keyHint,
  placeHint,
  principles,
  runeHint,
  stoneHint,
  syllableHint,
  THING_TELLERS,
  thingHint,
  THINGS_BARRED,
  tips,
  type Tip,
  virtueHint,
} from './journalHints.ts';
import { hintGroups, poolBands, statLines } from './karma/hints.ts';
import { readVirtue } from './karma/model.ts';
import { buildSources, type Source } from './karma/sources.ts';
import { ITEM } from './search.ts';
import { bandWord } from './virtue.ts';
import { TURNED_MANTRA, turnedMantra } from './u4Lexicon.ts';
import { bandOf } from './karma/bands.ts';
import { isEighth } from './karma/engine.ts';

/** A line of the journal: what it says, its state (the note under the list), its hint, and what A opens or reads. */
export interface JournalLine {
  label: string;
  /** Its name, without its count or state (a page's title, journalScreen.ts); none for a mystery. */
  name?: string;
  /** What it is, at the list's foot while the bar is on it (menu.ts Item.note). */
  note?: string;
  hint: string;
  /** The lines under it (a virtue's each, a place's each, the clues' topics). */
  open?: { title: string; lines: JournalLine[] };
  /** A page of its own to read (a virtue's visions, a place's clues): each line's text, and whether it is greyed. */
  read?: { text: string; dim: boolean }[];
  /** More of the page, shown when Y asks for it there (journalScreen.ts): a virtue's counts. Its page ends "Y: Hint". */
  more?: { text: string; dim: boolean }[];
  /** Nothing to open or hint (a list with nothing in it yet). */
  enabled?: boolean;
  /** The map's mark to open the map on (X: View), for a place the party has entered (worldMap.ts u4Marks' key). */
  view?: string;
}

/** What the journal says of what nothing is known of (Ultima V's journal's). */
export const MYSTERY = 'A mystery...';
const UNKNOWN = 'Mystery...';

/**
 * The menu's width, in letters: a count or a state set against its right edge. A name and its state too long for the
 * line together (Spirituality, Steadfast) give the line to the name, whole: the state is the note's (virtueLine).
 */
const WIDTH = 21;
export function row(name: string, right: string): { label: string; name: string } {
  if (right && name.length + 1 + right.length > WIDTH) return { label: name.slice(0, WIDTH), name };
  return { label: `${name}${right.padStart(WIDTH - name.length)}`, name };
}

const cap = (w: string): string => `${w.charAt(0).toUpperCase()}${w.slice(1)}`;
const has = (g: U4Game, bit: number): boolean => (g.s.items & (1 << bit)) !== 0;
const bits = (n: number): number => [...n.toString(2)].filter((c) => c === '1').length;
const EIGHT = [0, 1, 2, 3, 4, 5, 6, 7];
/** D_1E98[151 + v]: the virtues' names. */
const virtueName = (g: U4Game, v: number): string => g.data.exe.names[151 + v];
/** The vision seen of virtue `v` after `cycles` (journal.ts visions). */
const sawVision = (g: U4Game, v: number, cycles: number): boolean => g.journal.visions.includes(v * 3 + cycles - 1);
/** A mantra heard, whole (shrine.ts's own test: Mu is not "much"). */
const mantraHeard = (g: U4Game, v: number): string | null => g.words.forStub(g.data.exe.shrine.mantras[v], true);

/** The Abyss's mouth's three, U4.H's ST_ bits held and used (ST_USE_*), and the vision that orders each (third of each). */
const ITEMS = [
  { what: 'bell', held: ITEM.bell, used: 12, vision: 2 },
  { what: 'book', held: ITEM.book, used: 11, vision: 0 },
  { what: 'candle', held: ITEM.candle, used: 10, vision: 1 },
] as const;
/** The white and black stones' visions: Spirituality's and Humility's third (D_8332). */
const STONE_VISION: Record<number, number> = { 6: 6, 7: 7 };
/** U4.H's ST_KEY_T, ST_KEY_L, ST_KEY_C: the key's parts, by principle. */
const KEY_BITS = [ITEM.keyT, ITEM.keyL, ITEM.keyC];

/** The use words (D_0434's), as names: Bell, Book, Candle, Horn, Wheel, Skull. */
const useName = (g: U4Game, what: string): string => cap(g.data.exe.items.use.words.find((w) => w.what === what)?.word ?? what);

// --- The virtues -------------------------------------------------------------------------------------------------

/**
 * Virtue v's quests (the deed part, Story and Modern): each deed paying it in its offer - never one paid after its
 * elevation, a bonus or one had along the way, nor the Avatar's own calling's companion, who never joins.
 */
const questsOf = (g: U4Game, all: readonly Source[], v: number): Source[] =>
  all.filter(
    (q) =>
      q.pool === 'deed' &&
      q.pays.some(([pv]) => pv === v) &&
      !q.late &&
      !q.bonus &&
      !q.incidental &&
      q.id !== `d:companion:${g.s.members[0].cls}`,
  );

/** A quest on its virtue's page, short to fit a row (the virtue is the page's): "Moonglow entered", "Its rune found". */
function questLabel(g: U4Game, q: Source): string {
  const [, kind, what] = q.id.split(':');
  switch (kind) {
    case 'town':
      return `${placeName(g, q.where!)} entered`;
    case 'mantra':
      return 'Its mantra heard';
    case 'rune':
      return 'Its rune found';
    case 'shrine':
      return 'Its shrine entered';
    case 'vision1':
      return 'Its first vision';
    case 'vision2':
      return 'Its second vision';
    case 'companion':
      return 'Its companion joined';
    case 'dungeon':
      return 'Its dungeon entered';
    case 'stone':
      return 'Its stone found';
    case 'thing':
      // The bell, book and candle unnamed till heard of (none in the 1985 manuals: the owner's, 2026-12-08).
      return g.journal.named.includes(what) ? `The ${what} found` : 'A relic found';
    default:
      return q.label;
  }
}

/** A virtue's line: its band at the right (the Virtues screen's word, virtue.ts), its state, its page, its hint. */
function virtueLine(g: U4Game, v: number): JournalLine {
  const j = g.journal;
  const s = g.s;
  const elevated = isEighth(g, v);
  const found = j.shrines.includes(v);
  const told = found ? null : shrineHeard(g, v);
  const rune = (s.runes & (1 << v)) !== 0;
  const mantra = mantraHeard(g, v);
  // Humility's heard only turned about, as pride's (u4Lexicon.ts learnTurned): shown as heard, never as it is.
  const turned = mantra ? null : v === TURNED_MANTRA ? g.words.forStub(turnedMantra(g.data), true) : null;
  const seen = [1, 2, 3].filter((c) => sawVision(g, v, c));
  const state: string[] = [];
  if (found) state.push('Shrine found.');
  else if (told) state.push('Shrine: heard where.');
  if (rune) state.push('Rune held.');
  else if (runeHeard(g, v)) state.push('Rune: heard where.');
  if (mantra) state.push(`Mantra: ${mantra.toUpperCase()}.`);
  else if (turned) state.push(`Mantra heard: ${turned.toUpperCase()}.`);
  if (seen.length) state.push(`Visions seen: ${seen.length}.`);
  if (elevated) state.push(`Elevated: its rune ${runeLetter(g.data.exe.codex, v)}.`);
  const read: { text: string; dim: boolean }[] = [
    {
      text: found ? 'Its shrine: found.' : told ? 'Its shrine: not yet found, but heard of:' : 'Its shrine: not yet found.',
      dim: !found && !told,
    },
    ...(told ? [{ text: `${told.text} (${told.who}, ${placeName(g, told.place)})`, dim: false }] : []),
    { text: rune ? 'Its rune: held.' : 'Its rune: not held.', dim: !rune },
    {
      text: mantra
        ? `Its mantra: ${mantra.toUpperCase()}.`
        : turned
          ? `Its mantra, as heard: ${turned.toUpperCase()}.`
          : 'Its mantra: not yet heard.',
      dim: !mantra && !turned,
    },
  ];
  // Story's and Modern's karma (karma/hints.ts): its words and actions in words, its deeds as the quests they are (each
  // named, dim till done: the owner's, 2026-12-18), and the counts of its acts - never a number of karma. Classic's card
  // shows none of it: Hawkwind tells how a virtue fares (the owner's, 2026-12-18).
  // Its counts behind Y, as the list's hints are (the owner's, 2026-12-02): "Y: Hint" at the page's foot.
  const karma = g.options.rules !== 'classic';
  const stats = karma ? statLines(g, v) : [];
  if (karma) {
    const src = buildSources(g.data);
    const bands = poolBands(readVirtue(g.karma, src, v, s.members[0].cls));
    read.push(
      { text: '', dim: false },
      { text: `In word: ${bands.word}`, dim: false },
      { text: `In action: ${bands.action}`, dim: false },
      { text: '', dim: false },
      { text: 'Quests:', dim: false },
      ...questsOf(g, src.all, v).map((q) => ({ text: questLabel(g, q), dim: !g.karma.done.includes(q.id) })),
    );
  } else read.push({ text: '', dim: false }, { text: `How it fares: ask Hawkwind, in ${placeName(g, 1)}.`, dim: false });
  for (const c of seen) read.push({ text: '', dim: false }, { text: g.data.exe.shrine.visions[v][c - 1], dim: false });
  if (elevated) read.push({ text: '', dim: false }, { text: `Elevated. Its rune: ${runeLetter(g.data.exe.codex, v)}.`, dim: false });
  const more = stats.length ? [{ text: '', dim: false }, ...stats.map((text) => ({ text, dim: false }))] : undefined;
  if (more) read.push({ text: '', dim: false }, { text: 'Y: Hint', dim: true });
  // Classic's row says no band (Hawkwind tells it): Elevated alone.
  const band = elevated ? 'Elevated' : karma ? bandWord(bandOf(g, v) ?? 0) : '';
  const line = row(virtueName(g, v), band);
  // (Too long beside its name - Spirituality, Steadfast - the band leads the note.)
  if (band && !line.label.endsWith(band)) state.unshift(`${band}.`);
  // X: View, the world map on its shrine, once it is found or heard of (the owner's, 2026-12-01) - but Spirituality's,
  // which stands on no land of Britannia (worldMap.ts u4Marks).
  const shrine = FIRST_SHRINE + v;
  return {
    ...line,
    note: state.length ? state.join(' ') : 'Nothing yet known of its shrine.',
    hint: virtueHint(g, v, karma ? hintGroups(g, v) : undefined),
    read,
    ...(more ? { more } : {}),
    ...((found || told) && shrine !== SPIRITUALITY ? { view: `place:${shrine}` } : {}),
  };
}

// --- The runes, stones, the bell, book and candle, the key, the Word ----------------------------------------------

function runeLines(g: U4Game): JournalLine[] {
  return EIGHT.map((v) => {
    const held = (g.s.runes & (1 << v)) !== 0;
    const told = held ? null : runeHeard(g, v);
    return {
      ...row(virtueName(g, v), held ? 'held' : ''),
      note: held ? 'Held.' : told ? 'Heard where.' : MYSTERY,
      hint: runeHint(g, v),
      ...(told ? { read: [{ text: `${told.text} (${told.who}, ${placeName(g, told.place)})`, dim: false }] } : {}),
    };
  });
}

/** Whether a stone is known: held, heard of by its colour, or (the white and black) its vision seen. */
function stoneKnown(g: U4Game, i: number): boolean {
  return (g.s.stones & (1 << i)) !== 0 || g.journal.named.includes(`stone:${i}`) || (i in STONE_VISION && sawVision(g, STONE_VISION[i], 3));
}

function stoneLines(g: U4Game): JournalLine[] {
  return g.data.exe.items.stoneColours.map((colour, i) => {
    const held = (g.s.stones & (1 << i)) !== 0;
    const known = stoneKnown(g, i);
    return {
      ...(known ? row(colour, held ? 'held' : '') : { label: UNKNOWN }),
      // Held, its virtue's (the altar it was found on, or the land's): the Abyss's altars ask it by virtue.
      note: held ? `Held. ${virtueName(g, i)}'s stone.` : known ? 'Heard of.' : MYSTERY,
      hint: stoneHint(g, i, known),
    };
  });
}

/**
 * The bell, book and candle: those known in the order the party learnt of them (as heard of: `named`'s order; those
 * held unheard of after), then the mysteries - never in the order the Abyss asks for them, which their places in a
 * fixed list would give away.
 */
function itemLines(g: U4Game): JournalLine[] {
  const learnt = (what: string): number => {
    const i = g.journal.named.indexOf(what);
    return i < 0 ? Infinity : i;
  };
  const lines = ITEMS.map(({ what, held, used, vision }): JournalLine => {
    const hold = has(g, held);
    const known = hold || g.journal.named.includes(what) || sawVision(g, vision, 3);
    const hint = thingHint(g, ITEM_TELLERS[what], THINGS_BARRED[what]);
    if (!known) return { label: UNKNOWN, note: MYSTERY, hint };
    const use = has(g, used);
    const seen = sawVision(g, vision, 3);
    return {
      ...row(useName(g, what), hold ? (use ? 'used' : 'held') : ''),
      note: `${hold ? (use ? 'Held, and used.' : 'Held.') : 'Heard of.'}${seen ? ' A vision told of it.' : ''}`,
      hint,
      ...(seen ? { read: [{ text: g.data.exe.shrine.visions[vision][2], dim: false }] } : {}),
    };
  });
  const order = ITEMS.map((it, i) => ({ i, known: lines[i].label !== UNKNOWN, at: learnt(it.what) }));
  order.sort((a, b) => Number(b.known) - Number(a.known) || a.at - b.at || a.i - b.i);
  return order.map(({ i }) => lines[i]);
}

function keyLines(g: U4Game): JournalLine[] {
  return principles(g).map((p, i) => {
    const held = has(g, KEY_BITS[i]);
    return { ...row(p, held ? 'held' : ''), note: held ? 'Held.' : 'Not held.', hint: keyHint(p) };
  });
}

function wordLines(g: U4Game): JournalLine[] {
  const parts = syllables(g.data.exe.codex.passage);
  return principles(g).map((p, i) => {
    const heard = g.journal.syllables.includes(i);
    const syl = parts[i].toUpperCase();
    return { ...row(p, heard ? syl : ''), note: heard ? `Its syllable: ${syl}.` : 'Not yet heard.', hint: syllableHint(g, i) };
  });
}

// --- The other things --------------------------------------------------------------------------------------------

/** The other things: each name from the files, whether held (and how many), and whether cast (the skull). */
function things(g: U4Game): { what: string; name: string; held: number; note?: string }[] {
  const s = g.s;
  const l = g.data.exe.items.search.lines;
  const mystic = (at: number, of: 'armour' | 'weapon'): number =>
    (of === 'armour' ? s.armours : s.weapons)[at] +
    s.members.slice(0, s.size).filter((m) => (of === 'armour' ? m.armour : m.weapon) === at).length;
  return [
    { what: 'horn', name: useName(g, 'horn'), held: has(g, ITEM.horn) ? 1 : 0 },
    { what: 'wheel', name: useName(g, 'wheel'), held: has(g, ITEM.wheel) ? 1 : 0 },
    {
      what: 'skull',
      name: useName(g, 'skull'),
      held: has(g, ITEM.skull) ? 1 : 0,
      ...(has(g, ITEM.castSkull) ? { note: 'Cast into the Abyss.' } : {}),
    },
    { what: 'sextant', name: cap(g.data.exe.shops.pub.topics[1]), held: s.sextants },
    { what: 'telescope', name: /on the (\w+)/.exec(l.knob)?.[1] ?? '', held: 0 },
    { what: 'mysticArmour', name: l.mysticArmour.replace(/!$/, ''), held: mystic(7, 'armour') },
    { what: 'mysticWeapons', name: l.mysticWeapons.replace(/!$/, ''), held: mystic(15, 'weapon') },
  ];
}

function thingLines(g: U4Game): JournalLine[] {
  return things(g).map((t) => {
    const hint = thingHint(g, THING_TELLERS[t.what], THINGS_BARRED[t.what]);
    const cast = t.note !== undefined;
    if (!t.held && !cast && !g.journal.named.includes(t.what)) return { label: UNKNOWN, note: MYSTERY, hint };
    const right = t.held > 1 ? `${t.held}` : t.held ? 'held' : cast ? 'cast' : '';
    return { ...row(t.name, right), note: t.note ?? (t.held ? 'Held.' : 'Heard of.'), hint };
  });
}

// --- The places, the dungeons, the companions ---------------------------------------------------------------------

/**
 * A place's clues (journal.ts clueFields, of all its records) and how many have been heard. A humility question's Yes
 * is a boast, which costs karma: taken down when said, but never a clue the place counts (the owner's), so a humble
 * player can hear them all.
 */
export function placeCount(g: U4Game, place: number): { heard: number; all: number; left: string[] } {
  const j = g.journal;
  const talk = placeTalk(g, place);
  const gone = companionJoined(g, place);
  let all = 0;
  let heard = 0;
  const left: string[] = [];
  talk.forEach((r, i) => {
    if (!r) return;
    for (const id of clueFields(g, r).keys()) {
      if (id === 'yes' && r.humility) continue;
      const had = j.heard.includes(`${place}.${i + 1}.${id}`);
      // A town's companion (its record 1) in the party is not met there again (town.ts enter, C_3F4A): what they did
      // not tell before joining is counted no more (Ultima V's #64: the place could never be done).
      if (gone && i === 0 && !had) continue;
      all++;
      if (had) heard++;
      // Who still has a clue to tell, each once as the place's talk lists them (whoIs: their look till their name).
      else if (left.at(-1) !== `${i}`) left.push(`${i}`);
    }
  });
  return { heard, all, left: left.map((i) => whoIs(g, place, +i + 1, talk[+i]!)) };
}

/** Whether town `place`'s companion (5-12: its record 1, class place - 5) has joined the party. */
function companionJoined(g: U4Game, place: number): boolean {
  const s = g.s;
  if (place < 5 || place > 12) return false;
  for (let i = 1; i < s.size; i++) if (s.members[i].cls === place - 5) return true;
  return false;
}

/** A note's heading: who said it, where (if not themselves), and the move. */
const heading = (g: U4Game, n: JournalNote): string => {
  const where = placeName(g, n.place);
  return `${[n.who, where !== n.who ? where : ''].filter(Boolean).join(', ')}, move ${n.move}:`;
};

/** Whether a place is done with: entered, and all its clues heard (`count`, its placeCount). */
function placeDone(g: U4Game, place: number, count: { heard: number; all: number; left: string[] }): boolean {
  return g.journal.entered.includes(place) && count.heard === count.all;
}

/** A place's line: entered or not, its clues heard of all; A, the notes taken there. */
function placeLine(g: U4Game, place: number, count: { heard: number; all: number; left: string[] }): JournalLine {
  const name = g.data.exe.placeNames[place - 1];
  const where = placeHint(g, place);
  if (!g.journal.entered.includes(place)) return { ...row(name, ''), note: 'Not yet entered.', hint: where };
  const { heard, all, left } = count;
  // Once entered, Y names who still has a clue to tell (Ultima V's, discussions #82 and #86: a stuck player saw only
  // "N more to hear"), by their look till their name is heard - no one once all are.
  const hint = left.length ? `${where} Still to hear from: ${left.join(', ')}.` : where;
  const read: { text: string; dim: boolean }[] = [];
  for (const n of [...g.journal.notes].reverse().filter((n) => n.place === place))
    read.push({ text: heading(g, n), dim: false }, { text: n.text, dim: false }, { text: '', dim: false });
  if (all > heard) read.push({ text: `${all - heard} more to hear.`, dim: true });
  if (!read.length) read.push({ text: 'Nothing here bears on the quest.', dim: true });
  return {
    ...row(name, all ? `${heard}/${all}` : 'entered'),
    note: all ? `Entered. ${heard} of its ${all} clues heard.` : 'Entered.',
    hint,
    read,
    view: `place:${place}`,
  };
}

/**
 * A dungeon's line (17-24, the Abyss the last): entered, or heard of (journal.ts dungeonNotes: who named it, read with
 * A; the owner's, 2026-12-10), its stone held (D_0884's, by the dungeon); X: View, the world map on it, either way;
 * and the party recommended for its push to the bottom (dungeonAdvice.ts, the owner's, 2026-12-18), entered or not.
 */
function dungeonLine(g: U4Game, place: number): JournalLine {
  // (The Abyss's name, too long for its line beside "entered", by its last word: "The Great Stygian Abyss!", the Abyss.)
  const full = g.data.exe.placeNames[place - 1].replace(/!+$/, '');
  const name = full.length > WIDTH - 8 ? `The ${full.split(' ').at(-1)}` : full;
  const been = g.journal.entered.includes(place);
  const d = place - 17;
  const stone = d < 6 && (g.s.stones & (1 << d)) !== 0;
  const told = dungeonNotes(g, d);
  const read: { text: string; dim: boolean }[] = [];
  for (const n of told) read.push({ text: heading(g, n), dim: false }, { text: n.text, dim: false }, { text: '', dim: false });
  const state = been ? 'Entered.' : told.length ? 'Heard of.' : 'Not yet entered.';
  return {
    ...row(name, been ? 'entered' : told.length ? 'heard' : ''),
    note: `${state}${stone ? ' Its stone held.' : ''} ${dungeonAdvice(d)}`,
    hint: placeHint(g, place),
    ...(read.length ? { read } : {}),
    ...(been || told.length ? { view: `place:${place}` } : {}),
  };
}

/** The companions (the roster but the Avatar's own class), each by calling until met. */
function companionLines(g: U4Game): JournalLine[] {
  const s = g.s;
  const exe = g.data.exe;
  const out: JournalLine[] = [];
  s.members.forEach((m, i) => {
    if (i === 0 || m.cls === s.members[0].cls || m.cls > 7) return;
    const joined = i < s.size;
    const calling = exe.classNames[m.cls];
    const met = joined || g.journal.named.includes(`companion:${m.cls}`);
    const hint = companionHint(g, m.cls);
    const refused = g.journal.refused.includes(m.cls);
    if (!met) return void out.push({ label: `${calling}...?`, note: `A ${calling.toLowerCase()}, not yet met.`, hint });
    const note = joined
      ? 'In the party.'
      : refused
        ? `Would not join: ${exe.names[151 + m.cls]} too low.`
        : `In ${exe.placeNames[4 + m.cls]}.`;
    out.push({ ...row(m.name, joined ? 'in party' : ''), note, hint });
  });
  return out;
}

// --- The clues heard ----------------------------------------------------------------------------------------------

/** The topics, in the journal's order, by the clue words that put a note under one (journal.ts CLUES) or its teller. */
const TOPICS: { name: string; words?: string[]; who?: 'vision' | 'lb' }[] = [
  { name: 'Mantras', words: ['mantra', 'shrine'] },
  { name: 'Runes', words: ['rune'] },
  { name: 'Stones', words: ['stone', 'key'] },
  { name: 'Dungeons', words: ['dungeon'] },
  { name: 'The Abyss', words: ['abyss', 'codex', 'bell', 'book', 'candle', 'skull'] },
  { name: 'Word of Passage', words: ['syllable', 'word of passage'] },
  { name: 'Visions', who: 'vision' },
  { name: 'Lord British', who: 'lb' },
  { name: 'Other' },
];

/** A note's topics: each whose words it holds or whose teller told it; Other where none. */
function topicsOf(g: U4Game, n: JournalNote): string[] {
  const lb = g.data.exe.names[92];
  const out = TOPICS.filter(
    (t) => t.words?.some((w) => n.words.includes(w)) || (t.who === 'vision' && n.who === VISION) || (t.who === 'lb' && n.who === lb),
  ).map((t) => t.name);
  return out.length ? out : ['Other'];
}

/**
 * Whether a note is about things all done with, and so greyed: everything it names that the party can finish with - a
 * rune (of its virtue, named), a stone (by colour), the bell, book, candle, horn, wheel (held), the skull (held or
 * cast), a mantra (its virtue elevated) - is done; one that names none of these is never greyed.
 */
function clueDone(g: U4Game, n: JournalNote): boolean {
  const s = g.s;
  const text = n.text;
  const targets: boolean[] = [];
  const named = (w: string): boolean => new RegExp(`(^|[^a-z])${w.replace(/[^a-z ]/gi, '')}([^a-z]|$)`, 'i').test(text);
  if (/\brunes?\b/i.test(text)) for (const v of EIGHT) if (named(virtueName(g, v))) targets.push((s.runes & (1 << v)) !== 0);
  g.data.exe.items.stoneColours.forEach((c, i) => {
    if (named(`${c} stone`)) targets.push((s.stones & (1 << i)) !== 0);
  });
  for (const { what, held } of ITEMS) if (named(what)) targets.push(has(g, held));
  if (named('horn')) targets.push(has(g, ITEM.horn));
  if (named('wheel')) targets.push(has(g, ITEM.wheel));
  if (named('skull')) targets.push(has(g, ITEM.skull) || has(g, ITEM.castSkull));
  g.data.exe.shrine.mantras.forEach((m, v) => {
    if (named(m)) targets.push(isEighth(g, v));
  });
  // A dungeon named, done with once entered (the owner's, 2026-12-10) - not the Abyss, the quest's end, which its things'
  // notes ("the candle of love to enter the abyss") name: theirs are done with once the things are held, as before.
  for (const d of dungeonsNamed(g, text)) if (d < 7) targets.push(g.journal.entered.includes(17 + d));
  return targets.length > 0 && targets.every(Boolean);
}

/** The clues heard by topic: each a page, those still to be acted on first, newest first, then those done, greyed. */
function clueLines(g: U4Game): JournalLine[] {
  const notes = g.journal.notes;
  if (!notes.length) return [{ label: 'Nothing yet.', note: 'Talk to everyone.', hint: '', enabled: false }];
  const out: JournalLine[] = [];
  for (const t of TOPICS) {
    const mine = notes
      .filter((n) => topicsOf(g, n).includes(t.name))
      .reverse()
      .map((n) => ({ n, done: clueDone(g, n) }));
    if (!mine.length) continue;
    const read: { text: string; dim: boolean }[] = [];
    for (const { n, done } of [...mine.filter((m) => !m.done), ...mine.filter((m) => m.done)])
      read.push({ text: heading(g, n), dim: done }, { text: n.text, dim: done }, { text: '', dim: done });
    const live = mine.filter((m) => !m.done).length;
    out.push({ ...row(t.name, live === mine.length ? `${mine.length}` : `${live}/${mine.length}`), hint: '', read });
  }
  return out;
}

// --- The tips ---------------------------------------------------------------------------------------------------

/** The Tips (journalHints.ts tips): each a line by its title, its note at the foot, A its page. */
function tipLines(advice: Tip[]): JournalLine[] {
  return advice.map((t) => ({ ...row(t.title, ''), note: t.note, hint: '', read: [{ text: t.detail, dim: false }] }));
}

// --- The top ---------------------------------------------------------------------------------------------------

/**
 * The quest's last things as the journal names them before they are heard of (the owner's, 2026-12-08: none is named
 * in the 1985 manuals, so a name would give them away): each row's name, and its hint.
 */
const UNHEARD = {
  items: { name: 'Three relics', hint: 'Three things the quest will ask for. Listen for them.' },
  key: { name: 'A key', hint: 'Something to be had in parts. Listen for it.' },
  word: { name: 'A word', hint: 'Something to be heard, a part at a time. Listen for it.' },
} as const;

/**
 * Whether the party has heard of the bell, book and candle (any of them heard of, held, or told of by a vision, or a
 * note taken down of one), the key (a part held, or a note of it) and the Word (a syllable heard, or a note of it).
 */
function questNamed(g: U4Game): Record<'items' | 'key' | 'word', boolean> {
  const j = g.journal;
  const noted = (...words: string[]): boolean => j.notes.some((n) => n.words.some((w) => words.includes(w)));
  return {
    items: ITEMS.some((i) => has(g, i.held) || j.named.includes(i.what) || sawVision(g, i.vision, 3)) || noted('bell', 'book', 'candle'),
    key: KEY_BITS.some((b) => has(g, b)) || noted('key'),
    word: j.syllables.length > 0 || noted('syllable', 'word of passage'),
  };
}

/** The journal's first page: the quest's parts, each with its count, opening onto its own lines. */
export function journalTop(g: U4Game): JournalLine[] {
  const s = g.s;
  const j = g.journal;
  const h = hints(g);
  const places = Array.from({ length: 16 }, (_, i) => i + 1);
  const counts = places.map((p) => placeCount(g, p));
  const dungeons = Array.from({ length: 8 }, (_, i) => 17 + i);
  // Had: held, or spent (the skull cast: its held bit gone, use.ts) - a count that never falls (Ultima V's #65).
  const held = things(g).filter((t) => t.held > 0 || t.note !== undefined).length;
  const page = (title: string, lines: JournalLine[]): NonNullable<JournalLine['open']> => ({ title, lines });
  const advice = tips(g);
  // The bell, book and candle, the key and the Word by their names only once heard of (questNamed).
  const known = questNamed(g);
  const items = known.items ? 'Bell Book Candle' : UNHEARD.items.name;
  const key = known.key ? 'Three-part key' : UNHEARD.key.name;
  const word = known.word ? 'Word of Passage' : UNHEARD.word.name;
  return [
    {
      ...row('Virtues', `${EIGHT.filter((v) => isEighth(g, v)).length}/8`),
      note: 'The eight, each by how far the Avatar has come in it.',
      hint: h.virtues,
      open: page(
        'Virtues',
        EIGHT.map((v) => virtueLine(g, v)),
      ),
    },
    { ...row('Runes', `${bits(s.runes)}/8`), hint: h.runes, open: page('Runes', runeLines(g)) },
    { ...row('Stones', `${bits(s.stones)}/8`), hint: h.stones, open: page('Stones', stoneLines(g)) },
    {
      ...row(items, `${ITEMS.filter((i) => has(g, i.held)).length}/3`),
      hint: known.items ? h.items : UNHEARD.items.hint,
      open: page(items, itemLines(g)),
    },
    {
      ...row(key, `${KEY_BITS.filter((b) => has(g, b)).length}/3`),
      hint: known.key ? h.key : UNHEARD.key.hint,
      open: page(key, keyLines(g)),
    },
    { ...row(word, `${j.syllables.length}/3`), hint: known.word ? h.word : UNHEARD.word.hint, open: page(word, wordLines(g)) },
    { ...row('Other things', `${held}/6`), hint: h.things, open: page('Other things', thingLines(g)) },
    {
      ...row('Places', `${places.filter((p, i) => placeDone(g, p, counts[i])).length}/16`),
      note: 'Each entered, and all its clues heard.',
      hint: h.places,
      open: page(
        'Places',
        places.map((p, i) => placeLine(g, p, counts[i])),
      ),
    },
    {
      ...row('Dungeons', `${dungeons.filter((d) => j.entered.includes(d)).length}/8`),
      hint: h.dungeons,
      open: page(
        'Dungeons',
        dungeons.map((d) => dungeonLine(g, d)),
      ),
    },
    { ...row('Companions', `${s.size - 1}/7`), hint: h.companions, open: page('Companions', companionLines(g)) },
    { ...row('Clues heard', `${j.notes.length}`), hint: '', open: page('Clues heard', clueLines(g)) },
    { ...row('Tips', `${advice.length}`), note: 'Advice for the way: no clue given away.', hint: '', open: page('Tips', tipLines(advice)) },
  ];
}
