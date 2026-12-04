import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useStore } from '../../src/game/keyStore.ts';
import type { U4Game } from '../../src/u4/game/game.ts';
import { pay } from '../../src/u4/game/karma/engine.ts';
import { QUEST_XP, questXp } from '../../src/u4/game/questXp.ts';
import { parseU4, restoreU4, serializeU4 } from '../../src/u4/game/saves.ts';
import { memoryStore, party } from './magicHelpers.ts';

/**
 * Experience for the quest (the owner's, 2026-12-04: docs/superpowers/specs/2026-12-04-u4-quest-xp-design.md): Story
 * and Modern pay each living member once for each milestone of the quest done; Classic is 1985's.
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
  it('pays each living member once, says so, and pays nothing under Classic', () => {
    const { g, said } = three();
    expect(questXp(g, 'test', 25, (t) => void said.push(t))).toBe(true);
    expect(xp(g)).toEqual([125, 125, 100]);
    expect(said).toEqual(['+25 XP each']);
    expect(questXp(g, 'test', 25, (t) => void said.push(t))).toBe(false);
    expect(xp(g)).toEqual([125, 125, 100]);
    const classic = three('classic');
    expect(questXp(classic.g, 'test', 25, () => {})).toBe(false);
    expect(xp(classic.g)).toEqual([100, 100, 100]);
    // Alone: no "each".
    const one = party(1);
    one.g.options.rules = 'story';
    questXp(one.g, 'x', 10, (t) => void one.said.push(t));
    expect(one.said).toEqual(['+10 XP']);
  });

  it('pays the milestones that are karma sources as they are first paid: rune, reagents, deepest level, altar, alms, the last moongate', () => {
    const { g } = three();
    const say = (): void => {};
    pay(g, 'd:rune:0', say);
    expect(xp(g)).toEqual([100 + QUEST_XP.rune, 100 + QUEST_XP.rune, 100]);
    pay(g, 'd:rune:0', say); // paid once
    expect(xp(g)[0]).toBe(110);
    pay(g, 'd:find:mandrake', say);
    pay(g, 'd:find:nightshade', say);
    expect(xp(g)[0]).toBe(110 + 2 * QUEST_XP.reagent);
    pay(g, 'd:find:bell', say); // 1985's own find experience is search.ts's, the Avatar's: nothing here
    expect(xp(g)[0]).toBe(210);
    pay(g, 'd:depth:0:7', say); // not the deepest
    pay(g, 'd:depth:7:8', say); // the Abyss's deepest: its altars' instead
    expect(xp(g)[0]).toBe(210);
    pay(g, 'd:depth:0:8', say);
    expect(xp(g)[0]).toBe(210 + QUEST_XP.deepest);
    pay(g, 'd:altar:3', say);
    expect(xp(g)[0]).toBe(310 + QUEST_XP.altar);
    pay(g, 'a:almsAll', say);
    expect(xp(g)[0]).toBe(350 + QUEST_XP.beggars);
    for (let n = 0; n < 7; n++) pay(g, `a:gate:${n}`, say);
    expect(xp(g)[0]).toBe(375); // not every gate yet
    pay(g, 'a:gate:7', say);
    expect(xp(g)).toEqual([375 + QUEST_XP.moongates, 375 + QUEST_XP.moongates, 100]);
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
    expect(questXp(back, 'rune:2', 10, () => {})).toBe(false);
    // An older save has none.
    const old = serializeU4(g) as unknown as Record<string, unknown>;
    delete old.quests;
    const fresh = party(3).g;
    restoreU4(fresh, parseU4(JSON.stringify(old)));
    expect(fresh.questXp.size).toBe(0);
  });
});
