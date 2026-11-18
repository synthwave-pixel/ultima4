import { describe, expect, it } from 'vitest';
import { readTalk } from '../../src/u4/data/talk.ts';
import { steamFiles, u4Files } from './helpers.ts';

describe('conversations (.TLK)', () => {
  it("reads Britain's first, Iolo", () => {
    expect(readTalk(u4Files().get('BRITAIN.TLK'))[0]).toEqual({
      questionAfter: 'keyword1',
      humility: false,
      turnAway: 0,
      name: 'Iolo',
      pronoun: 'He',
      look: 'Charming bard',
      job: 'I play for\nthe people.',
      health: 'Good.',
      answer1: 'I play my lute\nand receive the\ngood wishes of\nthe people.',
      answer2: 'If you treat\nsomeone else\nwell then they\nwill have reason\nto do the same.',
      question: 'Do you like\nmy music?',
      yes: 'I would\njoin thee!',
      no: 'A shame.',
      keyword1: 'PLAY',
      keyword2: 'COMP',
    });
  });
  it('reads 16 entries from every .TLK in both copies', () => {
    for (const files of [u4Files(), steamFiles()])
      for (const name of files.names().filter((n) => n.endsWith('.TLK'))) expect(readTalk(files.get(name)).length, name).toBe(16);
  });
  it('gives null for an empty entry', () => {
    expect(readTalk(new Uint8Array(4608))[3]).toBeNull();
  });
  it('refuses a short file', () => {
    expect(() => readTalk(new Uint8Array(4607))).toThrow(/TLK/);
  });
});
