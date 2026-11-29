/**
 * Ultima V's journal fixes (#64, #65, #67: ultima5 13c3234) as Ultima IV's journal has them: a companion's clues
 * counted no more once they have joined (they are not met in their town again), the party's own names no clue, and a
 * thing spent (the skull cast) still counted among the things had.
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { useStore } from '../../src/game/keyStore.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import { readTalk } from '../../src/u4/data/talk.ts';
import { clueFields, flow, heard } from '../../src/u4/game/journal.ts';
import { journalTop, placeCount } from '../../src/u4/game/journalPages.ts';
import { ITEM } from '../../src/u4/game/search.ts';
import { PLACE_FILES } from '../../src/u4/game/town.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { data, memoryStore, party } from './magicHelpers.ts';

beforeAll(() => useLexicon(u4Lexicon(data)));
beforeEach(memoryStore);
afterEach(() => useStore());

/** Every clue id of a place but those of record `skip` (1-based), heard. */
function hearAll(g: ReturnType<typeof party>['g'], place: number, skip: number): void {
  readTalk(data.files.get(`${PLACE_FILES[place - 1]}.TLK`)).forEach((r, i) => {
    if (!r || i + 1 === skip) return;
    for (const id of clueFields(g, r).keys()) g.journal.heard.push(`${place}.${i + 1}.${id}`);
  });
}

describe('a companion joined', () => {
  it('leaves their unheard clues out of their town’s count (Moonglow’s Mariah, Skara Brae’s Shamino)', () => {
    for (const [place, cls] of [
      [5, 0],
      [11, 6],
    ]) {
      const { g } = party(2);
      g.s.members[0].cls = cls === 0 ? 1 : 0;
      g.s.members[1].cls = cls;
      g.journal.entered.push(place);
      hearAll(g, place, 1);
      const c = placeCount(g, place);
      expect(c.all).toBeGreaterThan(0);
      expect(c.heard).toBe(c.all);
    }
  });

  it('still counts them while the companion is in their town', () => {
    const { g } = party(1);
    g.s.members[0].cls = 1;
    hearAll(g, 5, 1);
    const c = placeCount(g, 5);
    expect(c.heard).toBeLessThan(c.all);
  });

  it('keeps a clue of theirs already heard', () => {
    const { g } = party(2);
    [g.s.members[0].cls, g.s.members[1].cls] = [1, 0];
    const r = readTalk(data.files.get(`${PLACE_FILES[4]}.TLK`))[0]!;
    const ids = [...clueFields(g, r).keys()];
    expect(ids.length).toBeGreaterThan(0);
    g.journal.heard.push(`5.1.${ids[0]}`);
    hearAll(g, 5, 1);
    const c = placeCount(g, 5);
    expect(c.heard).toBe(c.all);
    const without = party(2).g;
    [without.s.members[0].cls, without.s.members[1].cls] = [1, 0];
    hearAll(without, 5, 1);
    expect(c.all).toBe(placeCount(without, 5).all + 1);
  });
});

describe('the party’s own names', () => {
  it('are no thing heard of: an Avatar named Bell welcomed by name', () => {
    const { g } = party(1);
    g.s.members[0].name = 'Bell';
    heard(g, 'Welcome Bell');
    expect(g.journal.named).not.toContain('bell');
  });

  it('leave the rest of the line heard: a bell named beside the name still is', () => {
    const { g } = party(1);
    g.s.members[0].name = 'Orin';
    heard(g, 'Orin, seek the bell');
    expect(g.journal.named).toContain('bell');
  });
});

describe('the things had', () => {
  it('counts the skull once cast (its held bit gone)', () => {
    const { g } = party(1);
    const count = () => journalTop(g).find((l) => l.label.startsWith('Other things'))!.label;
    g.s.items = 1 << ITEM.skull;
    const before = count();
    g.s.items = 1 << ITEM.castSkull;
    expect(count()).toBe(before);
  });
});

describe('a place’s hint (Y)', () => {
  const placeLine = (g: ReturnType<typeof party>['g'], place: number) =>
    journalTop(g)
      .find((l) => l.label.startsWith('Places'))!
      .open!.lines.find((l) => l.view === `place:${place}`)!;
  const talk = () => readTalk(data.files.get(`${PLACE_FILES[4]}.TLK`));
  const look = (i: number) => flow(talk()[i]!.look).replace(/[.!]$/, '');

  it('names who still has a clue to tell, by their look till their name is heard (Ultima V’s #82, #86)', () => {
    const { g } = party(1);
    g.s.members[0].cls = 1;
    g.journal.entered.push(5);
    // The first townsman after the companion with a clue to tell: every clue heard but theirs.
    const i = talk().findIndex((r, k) => k > 0 && r && clueFields(g, r).size > 0);
    hearAll(g, 5, i + 1);
    const hint = placeLine(g, 5).hint!;
    expect(hint.endsWith(` Still to hear from: ${look(i)}.`)).toBe(true);
    // Their name, once heard, in place of their look.
    g.journal.heard.push(`5.${i + 1}.name`);
    expect(placeLine(g, 5).hint!.endsWith(` Still to hear from: ${flow(talk()[i]!.name)}.`)).toBe(true);
  });

  it('names no one once all are heard, nor a companion who has joined', () => {
    const { g } = party(2);
    [g.s.members[0].cls, g.s.members[1].cls] = [1, 0];
    g.journal.entered.push(5);
    hearAll(g, 5, 1);
    expect(placeLine(g, 5).hint).not.toMatch(/Still to hear from/);
  });
});
