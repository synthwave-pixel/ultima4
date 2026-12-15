import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { K } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import { waitsForKey } from '../../src/game/speech.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { talkTo } from '../../src/u4/game/talk.ts';
import { enter } from '../../src/u4/game/town.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { FakePlatform, keys } from '../helpers.ts';
import { u4Files } from './helpers.ts';
import { memoryStore } from './magicHelpers.ts';

const data = loadU4Data(u4Files());
beforeAll(() => {
  useLexicon(u4Lexicon(data));
  memoryStore();
});
afterAll(() => useStore());

const LYCAEUM = 2;

/**
 * The Lycaeum's townsman named `name` asked his question's topic in the Dialog setting's Play, the question answered
 * No: everything written (a character a cell), and how much of it was written each time a page waited for a key.
 */
async function asked(name: string): Promise<{ text: string; pages: number[]; answer: string; question: string }> {
  const p = new FakePlatform();
  const g = new U4Game(data, p);
  g.options.input = 'letters';
  g.options.dialog = 'play';
  g.inPlay = true;
  g.s.size = 1;
  [g.s.x, g.s.y] = data.exe.places[LYCAEUM - 1];
  enter(g, () => {});
  for (let i = 0; i < 32; i++) g.monsters.movement[i] = 0;
  const who = g.town!.talk.findIndex((r) => r?.name.trim() === name) + 1;
  const slot = g.monsters.talk.indexOf(who);
  [g.s.x, g.s.y] = [g.monsters.x[slot] - 1, g.monsters.y[slot]];
  g.random = () => 0xfe;
  const r = g.town!.talk[who - 1]!;
  const t = r.questionAfter!;
  const topic = (t === 'keyword1' ? r.keyword1 : t === 'keyword2' ? r.keyword2 : t).trim().toLowerCase();
  const chars: string[] = [];
  const print = g.text.printChar.bind(g.text);
  g.text.printChar = (ch: number) => {
    chars.push(ch >= 0x20 && ch < 0x7f ? String.fromCharCode(ch) : ' ');
    print(ch);
  };
  const pages: number[] = [];
  const script = [...keys(`${topic}\r`, 'n', '\r'), K.Enter];
  p.next = () => {
    if (!waitsForKey(g)) return script.shift();
    pages.push(chars.length);
    return K.Space;
  };
  await talkTo(g, 'E');
  const answer = t === 'keyword1' ? r.answer1 : t === 'keyword2' ? r.answer2 : r[t];
  return { text: chars.join(''), pages, answer, question: r.question };
}

/** A text's first `n` words, as written (1985's spaces as they fall). */
const words = (t: string, n: number): string[] => t.trim().split(/\s+/).slice(0, n);

describe('a townsman’s question after a topic’s answer (Dialog: Play)', () => {
  it('begins a page of its own: the answer read first, then the question whole (Tymus, at the Lycaeum)', async () => {
    const { text, pages, answer, question } = await asked('Tymus');
    const answerAt = text.indexOf(words(answer, 1)[0]);
    const questionAt = text.indexOf(words(question, 1)[0], answerAt + 1);
    expect(answerAt).toBeGreaterThan(0);
    expect(questionAt).toBeGreaterThan(answerAt);
    // A page waited for a key after the answer was written and before the question's first word.
    expect(pages.some((n) => n > answerAt && n <= questionAt)).toBe(true);
  });
});
