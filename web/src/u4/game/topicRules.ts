/**
 * topicRules.ts
 *
 * Which of a townsman's two keywords the talk menu offers, and as what word (talk.ts interest): a keyword is a stub of
 * four letters, and any word heard anywhere in Britannia that begins the same way would otherwise put it on the menu.
 * That gave away riddles before they were asked, sang a song's second verse before its first, and offered a topic by a
 * word that only looks like it - Virgil's nightshade as "Night", Little Jon's Earth after a ghost's "earthbound" (the
 * dialog audit, the owner's, 2026-12-10). Typed, every word answers as it did in 1985: this is the menu's alone.
 *
 * - By default (offeredWord), a keyword the townsman says themselves is offered once that word, or a form of it
 *   (stem: "healer", "healed", "healing"), has been heard from anyone, and labelled as the townsman says it; one they
 *   never say, by any word heard that fits it, as before. The eight virtues are known from the start (u4Lexicon.ts),
 *   and a keyword that is a virtue's stub is always offered: they are the quest, and 1985 expected them asked of anyone.
 * - TOPIC_RULES, read by hand against each conversation: an everyday word ("it", "one", "this", "help") or a verse's
 *   next line waits for the townsman's own lead to it, heard from them; a word with a lookalike is offered only by the
 *   word itself; a riddle's answer only once guessed (RIDDLES). Nothing gated is locked away: every lead named is the
 *   townsman's own, said whenever they are asked it.
 * - RIDDLES: where 1985 asked a riddle and waited for a word typed, the menus offer a guess among a few (the owner's,
 *   2026-12-09 and 2026-12-10, every mode).
 */

import { lexicon } from '../../game/lexicon.ts';
import { key, type Vocabulary } from '../../game/words.ts';
import type { TalkRecord } from '../data/talk.ts';
import { matches } from './u4Lexicon.ts';

/** A topic of a conversation, as talk.ts says it. */
export type Topic = 'job' | 'health' | 'keyword1' | 'keyword2';

/** A reviewed keyword: the word the menu offers it as, and what must have been heard first. */
export interface TopicRule {
  /** The menu's word for it, as the townsman says it. */
  word: string;
  /**
   * Offered once this topic of the townsman's own has been heard from them (an everyday word's or a verse's lead);
   * 'solved' - a riddle's answer, offered once guessed (RIDDLES) and asked after then. Without it, offered once `word`
   * (or a form of it) has been heard from anyone, and never by a word that only begins the same way.
   */
  after?: Topic | 'solved';
}

/** By place, record (the TLK's, 1-16) and keyword as the TLK writes it. */
export const TOPIC_RULES: Readonly<Record<string, TopicRule>> = {
  // The castle: Joshua's, Juliet's and Zorin's Help is their job's ("I can help").
  '1.1.HELP': { word: 'Help', after: 'job' },
  '1.2.HELP': { word: 'Help', after: 'job' },
  // Juliet's "what one thing the three principles combine into": the next step from her first, not any "one" heard.
  '1.2.ONE': { word: 'One', after: 'keyword1' },
  // The reaper's "There is a thing which can kill many!" - the thing.
  '1.6.THIN': { word: 'Thing', after: 'keyword1' },
  '1.8.HELP': { word: 'Help', after: 'job' },
  // The Lycaeum: Palamar's "much to show"; Tymus's welcome, and his riddle's four (RIDDLES).
  '2.4.SHOW': { word: 'Show', after: 'job' },
  '2.9.WELC': { word: 'Welcome', after: 'job' },
  '2.9.FOUR': { word: 'Four', after: 'solved' },
  // Empath Abbey: Lastro's "my own inner being".
  '3.13.BEIN': { word: 'Being', after: 'keyword1' },
  // Moonglow: Tyrone's blue stone, "used within the dungeon altar rooms".
  '5.16.USE': { word: 'Use', after: 'keyword1' },
  // Yew: the ranger's "Home on the range" - the range after the home.
  '8.11.RANG': { word: 'Range', after: 'keyword1' },
  // Minoc: Julia's care of the poor; Bob's help; Jude's skull (not Skullface's); Alkerion's hearing; Alex's kindness;
  // Damon's thinking; Mischief's "This and that"; the guard's life in the line of duty.
  '9.1.CARE': { word: 'Care', after: 'job' },
  '9.1.POOR': { word: 'Poor', after: 'job' },
  '9.3.HELP': { word: 'Help', after: 'job' },
  '9.6.SKUL': { word: 'Skull' },
  '9.7.HEAR': { word: 'Hear', after: 'job' },
  '9.9.KIND': { word: 'Kind', after: 'keyword1' },
  '9.12.THIN': { word: 'Think', after: 'job' },
  '9.13.THIS': { word: 'This', after: 'job' },
  '9.16.LIFE': { word: 'Life', after: 'keyword1' },
  // Trinsic: Virgil's nightshade, not the night; Rigmore the welcomer; Publius's riddle's answer (RIDDLES).
  '10.2.NIGH': { word: 'Nightshade' },
  '10.3.NOTH': { word: 'Nothing', after: 'solved' },
  '10.8.WELC': { word: 'Welcome', after: 'job' },
  // Skara Brae: Presto's nightshade; Granted's money.
  '11.4.NIGH': { word: 'Nightshade' },
  '11.5.MONE': { word: 'Money', after: 'job' },
  // Paws: Asemly's dance and song; Little Jon's world (RIDDLES).
  '13.14.DANC': { word: 'Dance', after: 'keyword1' },
  '13.15.EART': { word: 'Earth', after: 'solved' },
  // Buccaneer's Den: the sailor's song, verse by verse; Brigant's "Shove it!"; Green Beard's mystic armour, bought
  // nowhere (RIDDLES); Sniflet, hiding, and the something he knows (1985's HIDE no menu could reach: "hiding").
  '14.3.LIFE': { word: 'Life', after: 'keyword1' },
  '14.10.IT': { word: 'It', after: 'health' },
  '14.13.NOWH': { word: 'Nowhere', after: 'solved' },
  '14.16.HIDE': { word: 'Hiding', after: 'job' },
  '14.16.SOME': { word: 'Something', after: 'keyword1' },
  // Vesper: the Twin Gates' welcome; Servile's help; Friday's gold.
  '15.1.WELC': { word: 'Welcome', after: 'job' },
  '15.3.HELP': { word: 'Help', after: 'job' },
  '15.10.GOLD': { word: 'Gold', after: 'job' },
  // Cove: Paul's song, Linda's, and Circe's axiom - each line after the one before; Charm's key to the axiom.
  '16.6.PROB': { word: 'Problems', after: 'keyword1' },
  '16.7.WORL': { word: 'World', after: 'keyword1' },
  '16.15.KEY': { word: 'Key', after: 'job' },
  '16.16.PART': { word: 'Parts', after: 'keyword1' },
};

/** A riddle's guess: where it is asked, the menu's title, the guesses, the right ones' topics, and a wrong one's reply. */
export interface Riddle {
  /** Asked after this topic's answer, after the question ('question', either reply), or after its Yes alone. */
  at: 'keyword1' | 'question' | 'yes';
  title: string;
  /** The guesses, or the eight reagents' names. */
  options: readonly string[] | 'reagents';
  /** Each right guess, and the topic it answers (said as the conversation says a topic). */
  right: Readonly<Record<string, Topic>>;
  /** The riddler's line to a wrong guess (after "He says: "), none where every guess is right. */
  wrong: string;
}

/**
 * The riddles and open questions 1985 answered only by a word typed. By place and record. The wrong lines are the
 * port's, and teach no keyword anyone answers to (topicRules.test).
 */
export const RIDDLES: Readonly<Record<string, Riddle>> = {
  // The three Antos, each asking what the party would know of him: the relic he knows of, among the three (the
  // owner's, 2026-12-14) - Father Antos the book, Brother Antos the candle, Sister Antos the bell.
  '2.5': {
    at: 'keyword1',
    title: 'Thou seekest',
    options: ['Bell', 'Book', 'Candle'],
    right: { Book: 'keyword2' },
    wrong: 'Of that I cannot tell thee.',
  },
  '3.16': {
    at: 'keyword1',
    title: 'Thou askest',
    options: ['Bell', 'Book', 'Candle'],
    right: { Candle: 'keyword2' },
    wrong: 'Of that I cannot tell thee.',
  },
  '4.14': {
    at: 'keyword1',
    title: 'The subject',
    options: ['Bell', 'Book', 'Candle'],
    right: { Bell: 'keyword2' },
    wrong: 'Of that I cannot tell thee.',
  },
  // Tymus: "Know ye how many cities follow the principles of truth?" - "How many?" (Jon: four townes).
  '2.9': {
    at: 'yes',
    title: 'How many?',
    options: ['Three', 'Four', 'Eight'],
    right: { Four: 'keyword2' },
    wrong: 'Nay, that is not the number!',
  },
  // Lord Terence: "Which book?" - the book of truth.
  '2.12': {
    at: 'yes',
    title: 'Which book?',
    options: ['Courage', 'Love', 'Truth'],
    right: { Truth: 'keyword2' },
    wrong: 'Nay, look elsewhere for that.',
  },
  // Nigel: what he calls the spell - Shazom's word for it, or the spell's own name as the Mix menu has it (the
  // owner's, 2026-12-14: either right).
  '2.15': {
    at: 'yes',
    title: 'The spell',
    options: ['Raise', 'Recall', 'Resurrect', 'Revive'],
    right: { Recall: 'keyword2', Resurrect: 'keyword2' },
    wrong: 'No, no. That is not its name.',
  },
  // Lori and Samuel, guarding the passage: "Who?" - Garam to the west, Durham to the east.
  '4.11': { at: 'yes', title: 'Who?', options: ['Garam', 'Durham'], right: { Garam: 'keyword1', Durham: 'keyword2' }, wrong: '' },
  '4.12': { at: 'yes', title: 'Who?', options: ['Garam', 'Durham'], right: { Garam: 'keyword1', Durham: 'keyword2' }, wrong: '' },
  // Publius: "What is left when honor is lost?"
  '10.3': {
    at: 'keyword1',
    title: 'Thy answer',
    options: ['Shame', 'Nothing', 'Sorrow'],
    right: { Nothing: 'keyword2' },
    wrong: 'Nay! Drink, and ponder anew!',
  },
  // Swindrik: "What is the most powerful reagent?" or "Dost thou know their main ingredient?"
  '10.10': { at: 'question', title: 'Thy guess', options: 'reagents', right: { Mandrake: 'keyword2' }, wrong: 'Nay, not that!' },
  // Presto: what his jinx, kill and view have in common - "What?" or "Guess!"
  '11.4': { at: 'question', title: 'Thy guess', options: 'reagents', right: { Nightshade: 'keyword2' }, wrong: 'Ha! Wrong! Guess again!' },
  // Little Jon: "I hear that thou art from another world?" - "What is it called?"
  '13.15': {
    at: 'yes',
    title: 'Thy world',
    options: ['Albion', 'Earth', 'Avalon'],
    right: { Earth: 'keyword2' },
    wrong: 'Never was there such a place!',
  },
  // Jeremy James Scirlock: "Dost thou seek a special dungeon?" - "Which?"
  '14.8': {
    at: 'yes',
    title: 'Which?',
    options: ['Despise', 'Hythloth', 'Shame'],
    right: { Hythloth: 'keyword2' },
    wrong: 'Any fool can find that!',
  },
  // Green Beard: "Know where to buy mystic armour?" - "Where?"
  '14.13': {
    at: 'yes',
    title: 'Where?',
    options: ['Britain', 'Minoc', 'Nowhere'],
    right: { Nowhere: 'keyword2' },
    wrong: 'Looked there, mate. None to be had!',
  },
};

/** A word's stem, for its forms: "healer", "healed", "healing" and "heal"; "quests", not "questions"; not "lovely". */
export function stem(word: string): string {
  let w = word
    .toLowerCase()
    .replace(/^'+|'+$/g, '')
    .replace(/'s$/, '');
  for (const s of ['ings', 'ing', 'ers', 'er', 'es', 'ed', 's'])
    if (w.length - s.length >= 3 && w.endsWith(s)) {
      w = w.slice(0, -s.length);
      break;
    }
  return w.replace(/e$/, '');
}

/** Whether two words are forms of one (stem). */
export const sameWord = (a: string, b: string): boolean => stem(a) === stem(b);

/** Whether a word heard says the keyword `stub`, as the game matches what is typed (u4Lexicon.ts says). */
const fits = (stub: string, word: string): boolean => (lexicon()?.says ?? matches)(key(stub), key(word));

/** The word heard (as first heard) that is a form of `word`, or null. */
export const heardForm = (words: Vocabulary, word: string): string | null => words.all().find((w) => sameWord(w, word)) ?? null;

/** A townsman's own words, in the order their conversation says them - every line, as talk.ts's menu reads them. */
export function ownWords(r: TalkRecord): string[] {
  const text = [r.name, r.look, r.job, r.health, r.answer1, r.answer2, r.question, r.yes, r.no].join(' ').replace(/\s*\n\s*/g, ' ');
  return [...new Set(text.toLowerCase().split(/[^a-z']+/))].filter(Boolean);
}

/**
 * The word the talk menu offers keyword `stub` as, or null where it is not yet offered: by its rule where it has one
 * (TOPIC_RULES; `heard` says whether a topic of the townsman's own has been heard from them, `self` this keyword's),
 * else by the townsman's own word for it (`own`, ownWords), else by any word heard that fits it.
 */
export function offeredWord(
  words: Vocabulary,
  stub: string,
  own: readonly string[],
  rule: TopicRule | undefined,
  heard: (topic: Topic) => boolean,
  self: Topic,
): string | null {
  if (rule) {
    if (rule.after === 'solved') return heard(self) ? rule.word : null;
    if (rule.after) return heard(rule.after) ? rule.word : null;
    return heardForm(words, rule.word) ? rule.word : null;
  }
  const theirs = own.filter((w) => fits(stub, w));
  const virtue = (lexicon()?.startingWords ?? []).find((v) => fits(stub, v));
  if (theirs.length) {
    // The word heard as they say it, the shortest first ("room" over "rooms"); else a form of theirs heard, labelled
    // as they say it ("healed" heard, Calabrini's "healer").
    const byLength = (a: string, b: string): number => a.length - b.length;
    const known = words
      .all()
      .filter((w) => fits(stub, w))
      .sort(byLength);
    const said = known.find((w) => theirs.includes(w.toLowerCase()));
    if (said) return said;
    const form = known.find((w) => theirs.some((o) => sameWord(o, w)));
    if (form) {
      // Theirs, a possessive as the name ("mondain's", Mondain), a past tense as the word heard ("quested", quest).
      const own = theirs
        .filter((o) => sameWord(o, form))
        .sort(byLength)[0]
        .replace(/'s$/, '');
      return own.endsWith('ed') && form.length < own.length ? form : own;
    }
    return virtue ? theirs[0] : null;
  }
  // A virtue's stub the townsman never says as such: the virtue (Iolo's COMP is compassion, not "complete").
  return virtue ? virtue.toLowerCase() : words.forStub(stub);
}

/**
 * Whether a topic named by a word or a phrase has been heard - Lord British's (D_6FF0) and the pubs' (D_5F34), which
 * their menus offer once heard: the word itself or a form of it ("quests"; not "questions", nor "of course" for
 * courage), a phrase whole ("the black stone", kept by learnPhrases; not "black" alone).
 */
export function heardOf(words: Vocabulary, topic: string): boolean {
  const t = topic.trim().toLowerCase();
  return t.includes(' ') ? words.knows(t) : heardForm(words, t) !== null;
}

/** The phrases among `topics` said in `text` ("black stones" too), each kept as one word heard (heardOf). */
export function learnPhrases(words: Vocabulary, text: string, topics: readonly string[]): void {
  const flat = text.replace(/\s+/g, ' ');
  for (const t of topics) {
    const parts = t.trim().toLowerCase().split(/ +/);
    if (parts.length < 2) continue;
    if (new RegExp(`(?<![a-z])${parts.join('\\s+')}(?:s|es)?(?![a-z])`, 'i').test(flat)) words.add(parts.join(' '));
  }
}
