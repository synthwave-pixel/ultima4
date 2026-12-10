import { beforeAll, describe, expect, it } from 'vitest';
import { K } from '../../src/game/io.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import { heardBy, readTalk } from '../../src/u4/data/talk.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { talkTo } from '../../src/u4/game/talk.ts';
import { enter, PLACE_FILES } from '../../src/u4/game/town.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { FakePlatform } from '../helpers.ts';
import { steps, u4Files } from './helpers.ts';

/**
 * Presto's riddle (Skara Brae): what his spells have in common - "What?" or "Guess!" - answered in 1985 by the word
 * typed, nightshade, which nothing before his own answer teaches. With the menus, a guess among the eight reagents
 * (the owner's, 2026-12-09, every mode): Nightshade is his answer about it; another, a line of the port's.
 */
const data = loadU4Data(u4Files());
beforeAll(() => useLexicon(u4Lexicon(data)));

const SKARA = 11;
const PRESTO = 4;

function meetPresto() {
  const p = new FakePlatform();
  const g = new U4Game(data, p);
  g.options.input = 'controller';
  g.s.size = 1;
  [g.s.x, g.s.y] = data.exe.places[SKARA - 1];
  enter(g, () => {});
  for (let i = 0; i < 32; i++) g.monsters.movement[i] = 0;
  const slot = g.monsters.talk.findIndex((t, i) => t === PRESTO && g.monsters.tile[i] !== 0);
  [g.s.x, g.s.y] = [g.monsters.x[slot] - 1, g.monsters.y[slot]];
  g.random = () => 0xfe;
  return { g, p };
}
const presto = readTalk(data.files.get(`${PLACE_FILES[SKARA - 1]}.TLK`))[PRESTO - 1]!;
const flat = (s: string): string => s.replace(/\s+/g, ' ');

describe("Presto's guess (topicRules.ts RIDDLES)", () => {
  it('is his: Spells asks it, and nightshade is no word known before', () => {
    expect(presto.name).toBe('Presto');
    expect(presto.keyword2.trim()).toBe('NIGH');
    const { g } = meetPresto();
    expect(g.words.forStub('NIGH', false)).toBeNull();
  });

  for (const answer of ['Yes', 'No'])
    it(`after "${answer}", a guess among the reagents: Nightshade, his answer about it, the word learnt`, async () => {
      const { g, p } = meetPresto();
      const shown: string[][] = [];
      steps(g, p, ['Job', 'Spells', answer, 'Nightshade', 'Take leave']);
      const next = p.next!;
      p.next = () => {
        if (g.menuShown?.title === 'Thy guess') shown.push([...g.menuShown.labels]);
        return next();
      };
      await talkTo(g, 'E');
      expect(shown[0]).toEqual(data.exe.reagentNames);
      expect(flat(p.log)).toContain(flat(presto.answer2));
      expect(g.words.wasHeard(SKARA, heardBy(PRESTO), 'keyword2')).toBe(true);
      expect(g.words.forStub('NIGH', false)).not.toBeNull(); // Virgil's, in Trinsic, may be asked now
    });

  it('a wrong guess: his line of the port’s, nothing heard nor learnt; asked again, guessed right', async () => {
    const { g, p } = meetPresto();
    steps(g, p, ['Job', 'Spells', 'No', 'Garlic', 'Take leave']);
    await talkTo(g, 'E');
    expect(flat(p.log)).toContain('He says: Ha! Wrong! Guess again!');
    expect(flat(p.log)).not.toContain(flat(presto.answer2));
    expect(g.words.wasHeard(SKARA, heardBy(PRESTO), 'keyword2')).toBe(false);
    steps(g, p, ['Job', 'Spells', 'No', 'Nightshade', 'Take leave']);
    await talkTo(g, 'E');
    expect(flat(p.log)).toContain(flat(presto.answer2));
  });

  it('B at the guess: no guess, the talk goes on', async () => {
    const { g, p } = meetPresto();
    steps(g, p, ['Job', 'Spells', 'No', K.Escape, 'Take leave']);
    await talkTo(g, 'E');
    expect(flat(p.log)).not.toContain(flat(presto.answer2));
    expect(flat(p.log)).not.toContain('Guess again');
  });
});
