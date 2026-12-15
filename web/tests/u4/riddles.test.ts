import { beforeAll, describe, expect, it } from 'vitest';
import { K } from '../../src/game/io.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import { unshownText, waitsForKey } from '../../src/game/speech.ts';
import { heardBy, readTalk } from '../../src/u4/data/talk.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { talkTo } from '../../src/u4/game/talk.ts';
import { enter, PLACE_FILES } from '../../src/u4/game/town.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { FakePlatform } from '../helpers.ts';
import { steps, u4Files } from './helpers.ts';

/**
 * The riddles 1985 answered only by a word typed, guessed among a few with the menus (topicRules.ts RIDDLES; the
 * owner's, 2026-12-10, every mode): Publius's in a topic's answer, Tymus's after his question's Yes - its answer not
 * offered till guessed - and Lori's "Who?", either of two right.
 */
const data = loadU4Data(u4Files());
beforeAll(() => useLexicon(u4Lexicon(data)));
const flat = (s: string): string => s.replace(/\s+/g, ' ');

function meet(place: number, record: number) {
  const p = new FakePlatform();
  const g = new U4Game(data, p);
  g.options.input = 'controller';
  g.s.size = 1;
  [g.s.x, g.s.y] = data.exe.places[place - 1];
  enter(g, () => {});
  for (let i = 0; i < 32; i++) g.monsters.movement[i] = 0;
  const slot = g.monsters.talk.findIndex((t, i) => t === record && g.monsters.tile[i] !== 0);
  [g.s.x, g.s.y] = [g.monsters.x[slot] - 1, g.monsters.y[slot]];
  g.random = () => 0xfe; // never turned away, nor named
  const r = readTalk(data.files.get(`${PLACE_FILES[place - 1]}.TLK`))[record - 1]!;
  return { g, p, r };
}

/** The labels of each menu titled `title` while `script` is stepped through a talk. */
async function talk(g: U4Game, p: FakePlatform, script: string[], title: string): Promise<string[][]> {
  const shown: string[][] = [];
  steps(g, p, script);
  const next = p.next!;
  p.next = () => {
    if (g.menuShown?.title === title) shown.push([...g.menuShown.labels]);
    return next();
  };
  await talkTo(g, 'E');
  return shown;
}

describe('riddles guessed (topicRules.ts RIDDLES)', () => {
  it('Publius: Honor asks what is left when honor is lost; Nothing his answer, then on his menu', async () => {
    const { g, p, r } = meet(10, 3);
    expect(r.name).toBe('Publius');
    const menus = await talk(g, p, ['Honor', 'Nothing', 'Yes', 'Take leave'], 'Your Interest');
    expect(menus[0]).not.toContain('Nothing');
    expect(flat(p.log)).toContain(flat(r.answer2));
    expect(menus.at(-1)).toContain('Nothing');
  });

  it('Publius: a wrong guess has his line, and Nothing stays off the menu', async () => {
    const { g, p, r } = meet(10, 3);
    const menus = await talk(g, p, ['Honor', 'Shame', 'Take leave'], 'Your Interest');
    expect(flat(p.log)).toContain('He says: Nay! Drink, and ponder anew!');
    expect(flat(p.log)).not.toContain(flat(r.answer2));
    expect(menus.at(-1)).not.toContain('Nothing');
  });

  it("Tymus: his question's Yes asks how many; Four, though four is heard everywhere, only once guessed", async () => {
    const { g, p, r } = meet(2, 9);
    expect(r.name).toBe('Tymus');
    g.words.learn(g, 'There are four townes that follow the principle of truth.');
    const guesses = await talk(g, p, ['Job', 'Welcome', 'Yes', 'Four', 'Take leave'], 'How many?');
    expect(guesses[0]).toEqual(['Three', 'Four', 'Eight']);
    expect(flat(p.log)).toContain(flat(r.answer2));
    expect(g.words.wasHeard(2, heardBy(9), 'keyword2')).toBe(true);
  });

  it.each([
    { who: 'Tymus', place: 2, record: 9, said: ['Job', 'Welcome', 'Yes', 'Four', 'Take leave'], title: 'How many?' },
    { who: 'Nigel', place: 2, record: 15, said: ['Job', 'Spells', 'Yes', 'Recall', 'Take leave'], title: 'The spell' },
  ])('$who, in the Dialog setting’s Play: what he asks shown while the guesses are up, his answer begun anew', async (c) => {
    const { g, p, r } = meet(c.place, c.record);
    g.options.dialog = 'play';
    g.inPlay = true;
    const unshownAtGuess: string[] = [];
    steps(g, p, c.said);
    const next = p.next!;
    p.next = () => {
      if (waitsForKey(g)) return K.Space; // a page read on
      if (g.menuShown?.title === c.title) unshownAtGuess.push(unshownText(g));
      return next();
    };
    await talkTo(g, 'E');
    expect(unshownAtGuess.length).toBeGreaterThan(0);
    // Nothing he has said left unshown under the guesses: what he asked read, and his answer begun anew after.
    expect(unshownAtGuess.every((t) => t === '')).toBe(true);
    expect(flat(p.log)).toContain(flat(r.answer2));
  });

  it.each([
    { who: 'Father Antos', place: 2, record: 5, topic: 'Knowledge', title: 'Thou seekest', right: 'Book', then: [] },
    // (Brother's and Sister's answers ask a question after: Yes.)
    { who: 'Brother Antos', place: 3, record: 16, topic: 'Wisdom', title: 'Thou askest', right: 'Candle', then: ['Yes'] },
    { who: 'Sister Antos', place: 4, record: 14, topic: 'Information', title: 'The subject', right: 'Bell', then: ['Yes'] },
  ])('$who: what is sought guessed among the bell, book and candle; $right his answer', async (c) => {
    const { g, p, r } = meet(c.place, c.record);
    expect(r.name).toBe(c.who);
    const guesses = await talk(g, p, ['Job', c.topic, c.right, ...c.then, 'Take leave'], c.title);
    expect(guesses[0]).toEqual(['Bell', 'Book', 'Candle']);
    expect(flat(p.log)).toContain(flat(r.answer2));
  });

  it('Father Antos: a wrong guess has his line, not the answer', async () => {
    const { g, p, r } = meet(2, 5);
    await talk(g, p, ['Job', 'Knowledge', 'Bell', 'Take leave'], 'Thou seekest');
    expect(flat(p.log)).not.toContain(flat(r.answer2));
  });

  it.each(['Recall', 'Resurrect'])('Nigel: %s names his spell - Shazom’s word for it, or the one the Mix menu knows', async (said) => {
    const { g, p, r } = meet(2, 15);
    expect(r.name).toMatch(/^Nigel/);
    const guesses = await talk(g, p, ['Job', 'Spells', 'Yes', said, 'Take leave'], 'The spell');
    expect(guesses[0]).toEqual(['Raise', 'Recall', 'Resurrect', 'Revive']);
    expect(flat(p.log)).toContain(flat(r.answer2));
  });

  it('Nigel: a wrong guess blames no apprentice (none told the party)', async () => {
    const { g, p, r } = meet(2, 15);
    await talk(g, p, ['Job', 'Spells', 'Yes', 'Raise', 'Take leave'], 'The spell');
    expect(flat(p.log)).not.toContain(flat(r.answer2));
    expect(p.log).not.toMatch(/apprentice/i);
  });

  it('Tymus: No asks nothing', async () => {
    const { g, p } = meet(2, 9);
    const guesses = await talk(g, p, ['Job', 'Welcome', 'No', 'Take leave'], 'How many?');
    expect(guesses).toEqual([]);
  });

  it('Lori: Who? - Garam or Durham, each his answer', async () => {
    for (const [name, line] of [
      ['Garam', 'answer1'],
      ['Durham', 'answer2'],
    ] as const) {
      const { g, p, r } = meet(4, 11);
      expect(r.name).toBe('Lori');
      await talk(g, p, ['Job', 'Yes', name, 'Take leave'], 'Who?');
      expect(flat(p.log)).toContain(flat(r[line]));
    }
  });

  it('typed, as 1985: no guess menu', async () => {
    const { g, p } = meet(10, 3);
    g.options.input = 'letters';
    const typed = 'honor\rbye\r';
    let i = 0;
    p.next = () => (i < typed.length ? typed.charCodeAt(i++) : undefined);
    const menus: string[] = [];
    const next = p.next;
    p.next = () => {
      if (g.menuShown) menus.push(g.menuShown.title);
      return next();
    };
    await talkTo(g, 'E');
    expect(menus).not.toContain('Thy answer');
  });
});
