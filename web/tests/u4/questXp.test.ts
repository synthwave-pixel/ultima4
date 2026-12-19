import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useStore } from '../../src/game/keyStore.ts';
import type { U4Game } from '../../src/u4/game/game.ts';
import { pay } from '../../src/u4/game/karma/engine.ts';
import { levelGap, milestoneXp, QUEST_WEIGHT, questXp } from '../../src/u4/game/questXp.ts';
import { parseU4, restoreU4, serializeU4 } from '../../src/u4/game/saves.ts';
import { memoryStore, party } from './magicHelpers.ts';

/**
 * Experience for the quest (the owner's, 2026-12-04: docs/superpowers/specs/2026-12-04-u4-quest-xp-design.md): Story
 * and Modern pay each living member once for each milestone of the quest done; Classic is 1985's. Each pays a fraction
 * of the member's own level, about three levels in all (the owner's, 2026-12-19:
 * docs/superpowers/specs/2026-12-19-u4-quest-xp-levels-design.md).
 */

beforeEach(memoryStore);
afterEach(() => useStore());

/** A party of three on Britannia's grass, the third dead, their experience 100 each; the rules `rules`. */
function three(rules: 'story' | 'modern' | 'classic' = 'modern'): { g: U4Game; said: string[] } {
  const { g, said } = party(3);
  g.options.rules = rules;
  g.s.members.slice(0, 3).forEach((m) => (m.xp = 100));
  g.s.members[2].status = 'D';
  return { g, said };
}
const xp = (g: U4Game): number[] => g.s.members.slice(0, 3).map((m) => m.xp);

describe('experience for the quest', () => {
  it('pays each living member a fraction of their own level, once, says the average, and pays nothing under Classic', () => {
    const { g, said } = three();
    // 100 (the second level, 100 to the third) and 400 (the fourth, 400 to the fifth), 0.12 of a level: 12 and 48.
    g.s.members[1].xp = 400;
    expect(questXp(g, 'test', 0.12, (t) => void said.push(t))).toBe(true);
    expect(xp(g)).toEqual([112, 448, 100]);
    expect(said).toEqual(['+30 XP']); // (12 + 48) / 2
    expect(questXp(g, 'test', 0.12, (t) => void said.push(t))).toBe(false);
    expect(xp(g)).toEqual([112, 448, 100]);
    const classic = three('classic');
    expect(questXp(classic.g, 'test', 0.12, () => {})).toBe(false);
    expect(xp(classic.g)).toEqual([100, 100, 100]);
  });

  it('measures each payment from the level the experience earns, not the hit points', () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8].map(levelGap)).toEqual([100, 100, 200, 400, 800, 1600, 3200, 0]);
    expect(milestoneXp(0, QUEST_WEIGHT.rune)).toBe(2); // a rune at the first level
    expect(milestoneXp(200, QUEST_WEIGHT.place)).toBe(6); // a place at the third
    expect(milestoneXp(1600, QUEST_WEIGHT.elevation)).toBe(192); // an elevation at the sixth
    expect(milestoneXp(6400, QUEST_WEIGHT.elevation)).toBe(0);
    expect(milestoneXp(9999, QUEST_WEIGHT.elevation)).toBe(0);
    // The hit points' level lags (Lord British raises it): the payment does not.
    const { g } = three();
    g.s.members[0].xp = 1600;
    g.s.members[0].maxHp = 200;
    questXp(g, 'test', QUEST_WEIGHT.elevation, () => {});
    expect(g.s.members[0].xp).toBe(1792);
  });

  it('weighs the whole quest at about three levels', () => {
    const counts = {
      rune: 8,
      place: 16,
      reagent: 2,
      moongates: 1,
      beggars: 1,
      companions: 1,
      deepest: 7,
      elevation: 8,
      keyPart: 3,
      word: 1,
      altar: 7,
    };
    const all = Object.entries(counts).reduce((n, [k, c]) => n + c * QUEST_WEIGHT[k as keyof typeof QUEST_WEIGHT], 0);
    expect(all).toBeCloseTo(3.01, 5);
  });

  it('stops a payment at the cap, and says the average of only what was added', () => {
    const { g, said } = three();
    g.s.members[0].xp = 6390; // the seventh level: 0.12 of 3200 is 384, 10 of it added
    questXp(g, 'test', 0.12, (t) => void said.push(t));
    expect(xp(g)).toEqual([6400, 112, 100]);
    expect(said).toEqual(['+11 XP']); // (10 + 12) / 2
  });

  it('marks a milestone paid with every living member at the cap, adds nothing and says nothing', () => {
    const { g, said } = three();
    g.s.members[0].xp = 6400;
    g.s.members[1].xp = 9999; // a save's from before the cap: kept
    expect(questXp(g, 'test', 0.12, (t) => void said.push(t))).toBe(true);
    expect(xp(g)).toEqual([6400, 9999, 100]);
    expect(said).toEqual([]);
    expect(questXp(g, 'test', 0.12, (t) => void said.push(t))).toBe(false);
  });

  it('says +N XP for one member alone', () => {
    const one = party(1);
    one.g.options.rules = 'story';
    one.g.s.members[0].xp = 0;
    questXp(one.g, 'x', 0.05, (t) => void one.said.push(t));
    expect(one.said).toEqual(['+5 XP']);
  });

  it('pays the milestones that are karma sources as they are first paid: rune, reagents, deepest level, altar, alms, the last moongate', () => {
    const { g } = three();
    const say = (): void => {};
    // Each at the second level (100 to the third): a weight of 0.02 pays 2, 0.05 pays 5, 0.1 pays 10.
    pay(g, 'd:rune:0', say);
    expect(xp(g)).toEqual([102, 102, 100]);
    pay(g, 'd:rune:0', say); // paid once
    expect(xp(g)[0]).toBe(102);
    pay(g, 'd:find:mandrake', say);
    pay(g, 'd:find:nightshade', say);
    expect(xp(g)[0]).toBe(112);
    pay(g, 'd:find:bell', say); // 1985's own find experience is search.ts's, the Avatar's: nothing here
    expect(xp(g)[0]).toBe(112);
    pay(g, 'd:depth:0:7', say); // not the deepest
    pay(g, 'd:depth:7:8', say); // the Abyss's deepest: its altars' instead
    expect(xp(g)[0]).toBe(112);
    pay(g, 'd:depth:0:8', say);
    expect(xp(g)[0]).toBe(122);
    pay(g, 'd:altar:3', say);
    expect(xp(g)[0]).toBe(125);
    pay(g, 'a:almsAll', say);
    expect(xp(g)[0]).toBe(130);
    for (let n = 0; n < 7; n++) pay(g, `a:gate:${n}`, say);
    expect(xp(g)[0]).toBe(130); // not every gate yet
    pay(g, 'a:gate:7', say);
    expect(xp(g)).toEqual([135, 135, 100]);
  });

  it('pays nothing under Classic for the same sources', () => {
    const { g } = three('classic');
    for (const id of ['d:rune:0', 'd:find:mandrake', 'd:depth:0:8', 'd:altar:3', 'a:almsAll']) pay(g, id, () => {});
    expect(xp(g)).toEqual([100, 100, 100]);
  });

  it('keeps what it has paid in the save, so nothing is paid twice across a reload', () => {
    const { g } = three();
    pay(g, 'd:rune:2', () => {});
    const back = party(3).g;
    restoreU4(back, parseU4(JSON.stringify(serializeU4(g))));
    expect([...back.questXp]).toEqual(['rune:2']);
    back.options.rules = 'modern';
    expect(questXp(back, 'rune:2', QUEST_WEIGHT.rune, () => {})).toBe(false);
    // An older save has none.
    const old = serializeU4(g) as unknown as Record<string, unknown>;
    delete old.quests;
    const fresh = party(3).g;
    restoreU4(fresh, parseU4(JSON.stringify(old)));
    expect(fresh.questXp.size).toBe(0);
  });
});
