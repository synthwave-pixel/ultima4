import { beforeAll, describe, expect, it } from 'vitest';
import { useLexicon } from '../../src/game/lexicon.ts';
import { key, Vocabulary } from '../../src/game/words.ts';
import { readTalk, type TalkRecord } from '../../src/u4/data/talk.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import type { U4Game } from '../../src/u4/game/game.ts';
import { heardOf, learnPhrases, offeredWord, ownWords, RIDDLES, stem, TOPIC_RULES, type Topic } from '../../src/u4/game/topicRules.ts';
import { PLACE_FILES } from '../../src/u4/game/town.ts';
import { matches, STANDARD_TOPICS, u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { talkReach } from '../../tools/u4/talkReach.ts';
import { u4Files } from './helpers.ts';

/**
 * The talk menu's keywords, offered when the townsman has led to them and as the word they say (topicRules.ts; the
 * dialog audit, the owner's, 2026-12-10): no riddle given away, no verse sung out of turn, no topic offered by a word
 * that only looks like its own - and nothing locked away (tools/u4/talkReach.ts).
 */
const data = loadU4Data(u4Files());
beforeAll(() => useLexicon(u4Lexicon(data)));

const records = PLACE_FILES.map((b) => readTalk(data.files.get(`${b}.TLK`)));
const rec = (place: number, record: number): TalkRecord => records[place - 1][record - 1]!;

/** A vocabulary that has heard `lines`. */
function heard(...lines: string[]): Vocabulary {
  const v = new Vocabulary();
  v.clear();
  const g = { words: v, data } as unknown as U4Game;
  for (const l of lines) {
    v.learn(g, l);
    learnPhrases(v, l, data.exe.shops.pub.topics);
  }
  return v;
}

/** What townsman `place.record`'s keyword `topic` is offered as, given `v` and the topics of theirs asked. */
function offer(v: Vocabulary, place: number, record: number, topic: 'keyword1' | 'keyword2', asked: Topic[] = []): string | null {
  const r = rec(place, record);
  const stub = r[topic].trim();
  return offeredWord(v, stub, ownWords(r), TOPIC_RULES[`${place}.${record}.${key(stub)}`], (t) => asked.includes(t), topic);
}

describe('the rules, read against the conversations', () => {
  it('name keywords that are there', () => {
    for (const id of Object.keys(TOPIC_RULES)) {
      const [place, record, k] = id.split('.');
      const r = rec(+place, +record);
      expect([key(r.keyword1), key(r.keyword2)], id).toContain(k);
    }
  });

  it("name a riddle's right answers as its townsman's keywords, after a question they ask", () => {
    for (const [id, riddle] of Object.entries(RIDDLES)) {
      const [place, record] = id.split('.').map(Number);
      const r = rec(place, record);
      if (riddle.at !== 'keyword1') expect(r.questionAfter, id).not.toBeNull();
      for (const t of Object.values(riddle.right)) expect(key(r[t as 'keyword1' | 'keyword2']), id).not.toBe('A');
      const options = riddle.options === 'reagents' ? data.exe.reagentNames : riddle.options;
      for (const right of Object.keys(riddle.right)) expect(options, id).toContain(right);
    }
  });

  it("teach no keyword in a riddle's wrong line", () => {
    const standard = new Set(STANDARD_TOPICS.map(key));
    for (const [id, riddle] of Object.entries(RIDDLES)) {
      const before = new Set(heard().all());
      const learnt = heard(`He says: ${riddle.wrong}`)
        .all()
        .filter((w) => !before.has(w) && !standard.has(key(w)) && !STANDARD_TOPICS.some((s) => matches(s, w)));
      expect(learnt, id).toEqual([]);
    }
  });
});

describe('offered when led to', () => {
  it("sings the Den sailor's song in turn: Life after the first verse, not for any life heard", () => {
    const v = heard('My life is my own.');
    expect(offer(v, 14, 3, 'keyword2')).toBeNull();
    expect(offer(v, 14, 3, 'keyword2', ['keyword1'])).toBe('Life');
  });

  it("keeps an everyday word for its townsman's lead: Brigant's It after his Shove it!, Mischief's This after his job", () => {
    const v = heard('It is this one.');
    expect(offer(v, 14, 10, 'keyword1')).toBeNull();
    expect(offer(v, 14, 10, 'keyword1', ['health'])).toBe('It');
    expect(offer(v, 9, 13, 'keyword1')).toBeNull();
    expect(offer(v, 9, 13, 'keyword1', ['job'])).toBe('This');
  });

  it("offers Sniflet's HIDE after his job, as he says it (no word heard ever began so: 1985's, unreachable by menu)", () => {
    expect(offer(heard(), 14, 16, 'keyword1', ['job'])).toBe('Hiding');
  });

  it('keeps a riddle answer off the menu till guessed, though the word is heard', () => {
    const v = heard('nothing at all, four of them, earth and sky, nowhere to go');
    expect(offer(v, 10, 3, 'keyword2')).toBeNull();
    expect(offer(v, 10, 3, 'keyword2', ['keyword2'])).toBe('Nothing');
    expect(offer(v, 2, 9, 'keyword2')).toBeNull();
    expect(offer(v, 13, 15, 'keyword2')).toBeNull();
    expect(offer(v, 14, 13, 'keyword2')).toBeNull();
  });
});

describe('offered by its own word, not a lookalike', () => {
  it("Virgil's nightshade: not by the night, and as Nightshade", () => {
    expect(offer(heard('on the darkest night'), 10, 2, 'keyword2')).toBeNull();
    expect(offer(heard('Ask the barkeep about nightshade.'), 10, 2, 'keyword2')).toBe('Nightshade');
  });

  it("Jude's skull: not by Skullface", () => {
    expect(offer(heard('I am Skullface'), 9, 6, 'keyword2')).toBeNull();
    expect(offer(heard('Ask at the pub of the skull'), 9, 6, 'keyword2')).toBe('Skull');
  });

  it("Life's love: not by a lovely lady; by love's", () => {
    expect(offer(heard('A lovely lady'), 3, 4, 'keyword2')).toBeNull();
    expect(offer(heard("love's part"), 3, 4, 'keyword2')).toBe('love');
  });

  it('a form of their own word as they say it: Calabrini\'s healer by "healed", Dergin\'s quest by "quest"', () => {
    expect(offer(heard('Just now fully healed!'), 5, 13, 'keyword2')).toBe('healer');
    expect(offer(heard('the quest of the avatar'), 10, 13, 'keyword2')).toBe('quest');
  });

  it('a virtue by its name, offered from the start: Iolo\'s compassion, not "complete"', () => {
    expect(offer(heard('Thy quest is complete'), 6, 1, 'keyword2')).toBe('compassion');
  });

  it('stems forms, not lookalikes', () => {
    expect(stem('healer')).toBe(stem('healed'));
    expect(stem('quests')).toBe(stem('quest'));
    expect(stem('questions')).not.toBe(stem('quest'));
    expect(stem('lovely')).not.toBe(stem('love'));
    expect(stem('course')).not.toBe(stem('courage'));
  });
});

describe("Lord British's and the pubs' topics, heard as words (heardOf)", () => {
  it('not by a word that only begins the same', () => {
    const v = heard('Of course! I am British. Questions? Night falls, black as pitch.');
    for (const t of ['courage', 'britannia', 'quest', 'nightshade', 'black stone']) expect(heardOf(v, t), t).toBe(false);
  });

  it('by the word, a form of it, or the phrase whole', () => {
    const v = heard('Courage! Britannia needs quests. Nightshade grows. Those who seek the black stone, ask at the pub!');
    for (const t of ['courage', 'britannia', 'quest', 'nightshade', 'black stone']) expect(heardOf(v, t), t).toBe(true);
  });
});

describe('every conversation by the menus alone (tools/u4/talkReach.ts)', () => {
  it('offers every keyword somewhere along the way', () => {
    expect(talkReach(data).never.map((k) => k.id)).toEqual([]);
  });
});
