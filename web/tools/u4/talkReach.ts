/**
 * talkReach.ts
 *
 * A player's way through every conversation of Ultima IV by the controller's menus alone (talk.ts interest, its
 * keywords offered by topicRules.ts offeredWord): what each townsman's menu offers, and when. The party begins knowing
 * the virtues; then, round and round until nothing more is learnt, it walks up to everyone (their look, their name),
 * asks every topic the menu offers - Job, Health where it leads, each keyword offered - hears each answer, answers each
 * question both ways, and guesses each riddle right (RIDDLES). What the shops, Lord British and the shrines say is
 * heard too.
 *
 * - `never`: a keyword no menu ever offers - content a player with a controller cannot reach.
 * - `early`: a keyword offered on walking up to someone, nothing of theirs yet asked, with everything everyone else
 *   says already heard - a topic shown before its townsman has led to it. Ruled acceptable where it is the virtue, a
 *   word the townsman's look says, or one of the game's common threads (rune, mantra, shrine...), and where another
 *   townsman sends the party to ask it.
 *
 * `node --import ./tools/node-ts.mjs tools/u4/talkReach.ts [legacy]` prints both; `legacy`, by the menu's rule before
 * topicRules.ts (any word heard of the townsman's own, or of the same root). tests/u4/talkReach.test.ts holds `never`.
 */

import { useLexicon } from '../../src/game/lexicon.ts';
import { key, Vocabulary } from '../../src/game/words.ts';
import { readTalk, type TalkRecord } from '../../src/u4/data/talk.ts';
import type { U4Data } from '../../src/u4/game/data.ts';
import type { U4Game } from '../../src/u4/game/game.ts';
import { healthLeads } from '../../src/u4/game/talk.ts';
import { learnPhrases, offeredWord, ownWords, RIDDLES, TOPIC_RULES, type Topic } from '../../src/u4/game/topicRules.ts';
import { PLACE_FILES } from '../../src/u4/game/town.ts';
import { learnSpaced, learnTurned, u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';

/** One keyword of one conversation. */
export interface Keyword {
  /** "place.record.KEY", as TOPIC_RULES keys it. */
  id: string;
  name: string;
  topic: 'keyword1' | 'keyword2';
  stub: string;
}

export interface Reach {
  /** Every keyword, and the word its menu offered it as (null: never). */
  offered: Map<string, string | null>;
  never: Keyword[];
  early: (Keyword & { as: string })[];
}

type Offer = (words: Vocabulary, stub: string, r: TalkRecord, id: string, heard: (t: Topic) => boolean, self: Topic) => string | null;

/** The menu's rule (topicRules.ts). */
const current: Offer = (words, stub, r, id, heard, self) => offeredWord(words, stub, ownWords(r), TOPIC_RULES[id], heard, self);
/** The menu's rule before it: words.ts forStub with the townsman's own words. */
const legacy: Offer = (words, stub, r) => words.forStub(stub, false, { own: new Set(ownWords(r)) });

const flow = (s: string): string => s.replace(/\s*\n\s*/g, ' ').trim();
const isKeyword = (k: string): boolean => key(k).length > 1;

/** Every string a table of the game's holds, for what the shops, Lord British and the shrines say. */
function strings(o: unknown, out: string[] = []): string[] {
  if (typeof o === 'string') out.push(o);
  else if (Array.isArray(o)) for (const x of o) strings(x, out);
  else if (o && typeof o === 'object' && !(o instanceof Uint8Array)) for (const x of Object.values(o)) strings(x, out);
  return out;
}

export function talkReach(data: U4Data, rule: 'current' | 'legacy' = 'current'): Reach {
  useLexicon(u4Lexicon(data));
  const offer = rule === 'current' ? current : legacy;
  const people: { place: number; record: number; r: TalkRecord }[] = [];
  PLACE_FILES.forEach((base, i) =>
    readTalk(data.files.get(`${base}.TLK`)).forEach((r, n) => {
      if (r) people.push({ place: i + 1, record: n + 1, r });
    }),
  );
  const keywords = (p: (typeof people)[number]): Keyword[] =>
    (['keyword1', 'keyword2'] as const)
      .filter((t) => isKeyword(p.r[t]))
      .map((t) => ({ id: `${p.place}.${p.record}.${key(p.r[t])}`, name: flow(p.r.name), topic: t, stub: p.r[t].trim() }));

  /** Learn from `text` as talk.ts's says does (learnWords). */
  const learn = (words: Vocabulary, text: string): void => {
    const g = { words, data } as unknown as U4Game;
    words.learn(g, text);
    learnTurned(g, text);
    learnSpaced(g, text);
    learnPhrases(words, text, data.exe.shops.pub.topics);
  };
  const others = strings({ shops: data.exe.shops, lb: [data.exe.lbAnswers, data.exe.lbHelp], shrine: data.exe.shrine });

  // Round and round, as a player would, until nothing more is learnt.
  const words = new Vocabulary();
  words.clear();
  for (const t of others) learn(words, t);
  const heard = new Set<string>();
  const offered = new Map<string, string | null>();
  for (let before = -1; before !== words.size + heard.size; ) {
    before = words.size + heard.size;
    for (const p of people) {
      const { r } = p;
      const who = `${p.place}.${p.record}`;
      const was = (t: string): boolean => heard.has(`${who}.${t}`);
      learn(words, r.look);
      learn(words, `${r.pronoun} says: I am ${flow(r.name)}`);
      const riddle = RIDDLES[who];
      const ask = (t: Topic): void => {
        if (was(t)) return;
        heard.add(`${who}.${t}`);
        learn(words, { job: r.job, health: r.health, keyword1: r.answer1, keyword2: r.answer2 }[t]);
        const asks = r.questionAfter === t;
        if (asks) for (const line of [r.question, r.yes, r.no]) learn(words, line);
        if (riddle && (riddle.at === t || (asks && riddle.at !== 'keyword1'))) for (const right of Object.values(riddle.right)) ask(right);
      };
      ask('job');
      if (healthLeads(r)) ask('health');
      for (const k of keywords(p)) {
        const as = offer(words, k.stub, r, k.id, was, k.topic);
        if (as) {
          offered.set(k.id, as);
          ask(k.topic);
        } else if (!offered.has(k.id)) offered.set(k.id, null);
      }
    }
  }

  // Early: each townsman walked up to with all that everyone else says heard, nothing of theirs asked.
  const said = people.map((p) => {
    const v = new Vocabulary();
    v.clear();
    const r = p.r;
    for (const line of [r.look, `${r.pronoun} says: I am ${flow(r.name)}`, r.job, r.health, r.answer1, r.answer2, r.question, r.yes, r.no])
      learn(v, line);
    return v.all();
  });
  const early: Reach['early'] = [];
  const shared = new Vocabulary();
  shared.clear();
  for (const t of others) learn(shared, t);
  const base = shared.all();
  people.forEach((p, i) => {
    const v = new Vocabulary();
    v.clear();
    for (const w of base) v.add(w);
    said.forEach((ws, j) => {
      if (j !== i) for (const w of ws) v.add(w);
    });
    for (const w of [p.r.look, `${p.r.pronoun} says: I am ${flow(p.r.name)}`]) learn(v, w);
    for (const k of keywords(p)) {
      const as = offer(v, k.stub, p.r, k.id, () => false, k.topic);
      if (as) early.push({ ...k, as });
    }
  });

  const all = people.flatMap(keywords);
  return { offered, never: all.filter((k) => !offered.get(k.id)), early };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { loadU4Data } = await import('../../src/u4/game/data.ts');
  const { u4Files } = await import('../../tests/u4/helpers.ts');
  const reach = talkReach(loadU4Data(u4Files()), process.argv[2] === 'legacy' ? 'legacy' : 'current');
  console.log(`never offered (${reach.never.length}):`);
  for (const k of reach.never) console.log(`  ${k.id} ${k.name}`);
  console.log(`offered on walking up (${reach.early.length}):`);
  for (const k of reach.early) console.log(`  ${k.id} ${k.name} as ${k.as}`);
}
