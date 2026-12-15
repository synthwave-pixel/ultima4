import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useStore } from '../../src/game/keyStore.ts';
import { beginBattle } from '../../src/u4/game/battle.ts';
import { endFight, type CombatView } from '../../src/u4/game/combat.ts';
import { flashFor } from '../../src/u4/game/codexStars.ts';
import { ITEM } from '../../src/u4/game/search.ts';
import { useCommand, type UseView } from '../../src/u4/game/use.ts';
import { steps } from './helpers.ts';
import { memoryStore, party } from './magicHelpers.ts';

beforeEach(memoryStore);
afterEach(() => useStore());

const DAEMON = 0xf0;
/** Courage's flash in the Codex's finale: the Bell's (questShow.ts PRINCIPLE_FLASH). */
const COURAGE = flashFor(10);

/** A party of one in the Shrine of Humility's valley, holding the horn, under `rules`; the daemons out below it. */
function inValley(rules: 'classic' | 'story' | 'modern', at: [number, number] = [0xe7, 0xd4]) {
  const { g, p, said } = party();
  g.options.rules = rules;
  g.s.items = 1 << ITEM.horn;
  g.s.karma.fill(50);
  [g.s.x, g.s.y] = at;
  // As the valley's way south brings them out (move.ts C_27D9): eight daemons on the square below.
  const n = g.monsters;
  for (let i = 0; i < 8; i++) [n.baseTile[i], n.tile[i], n.x[i], n.y[i]] = [DAEMON, DAEMON, 0xe7, 0xd5];
  const flashes: unknown[] = [];
  p.fx.tintFlash = (colour, whole) => void flashes.push([colour, whole]);
  const view: UseView = { say: (t) => void said.push(t), panel: () => {}, draw: () => {} };
  const blow = async (): Promise<void> => {
    steps(g, p, ['Horn']);
    await useCommand(g, view);
    await g.sounding;
  };
  return { g, p, said, flashes, blow };
}

const daemons = (g: ReturnType<typeof party>['g']): number => g.monsters.baseTile.filter((t) => t === DAEMON).length;

describe('the Silver Horn blown in the Shrine of Humility’s valley (the owner’s, 2026-12-14)', () => {
  it('flashes the screen in Courage’s colour wherever it sounds, in Enhanced', async () => {
    const { flashes, blow, g } = inValley('story', [86, 109]); // by Lord British's castle, far from the valley
    await blow();
    expect(flashes).toEqual([[COURAGE, true]]);
    expect(daemons(g)).toBe(8); // the valley's daemons untouched from afar
  });

  it('drives off every daemon in the valley under Story and Modern: gone, no XP, no karma, nothing left behind', async () => {
    for (const rules of ['story', 'modern'] as const) {
      const { g, blow, said } = inValley(rules);
      const xp = g.s.members[0].xp;
      const karma = [...g.s.karma];
      await blow();
      expect(daemons(g), rules).toBe(0);
      expect(
        g.monsters.baseTile.slice(0, 32).every((t) => t === 0),
        rules,
      ).toBe(true); // no chest
      expect(g.s.members[0].xp, rules).toBe(xp);
      expect(g.s.karma, rules).toEqual(karma);
      expect(said.at(-1), rules).toBe('The daemons flee!');
    }
  });

  it('leaves daemons alone outside the valley, and Classic’s everywhere, as 1985', async () => {
    const far = inValley('story', [0xe7, 0xc0]); // north of the valley, across the water
    await far.blow();
    expect(daemons(far.g)).toBe(8);
    const classic = inValley('classic');
    await classic.blow();
    expect(daemons(classic.g)).toBe(8);
  });

  it('ends a fight with the valley’s daemons, blown on the field: no Victory, no XP, no karma, no chest', async () => {
    const { g, blow } = inValley('story');
    const xp = g.s.members[0].xp;
    const karma = [...g.s.karma];
    const n = g.monsters;
    // The one that came at the party taken off the map into the fight, as play.ts does; the seven still about.
    n.baseTile[7] = n.tile[7] = 0;
    const b = beginBattle(g, DAEMON, { x: 0xe7, y: 0xd5, ground: 0x07, slot: 7 });
    expect(b.foes.some((f) => f !== null)).toBe(true);
    await blow();
    expect(b.foes.every((f) => f === null)).toBe(true);
    expect(daemons(g)).toBe(0);
    const lines: string[] = [];
    const view: CombatView = { draw: () => {}, say: (t) => void lines.push(t), idle: () => {}, panel: () => {} };
    endFight(g, view, 'won');
    expect(lines).not.toContain('Victory!');
    expect(g.monsters.baseTile.every((t) => t === 0)).toBe(true); // no chest left
    expect(g.s.members[0].xp).toBe(xp);
    expect(g.s.karma).toEqual(karma);
  });
});
