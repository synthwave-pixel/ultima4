/**
 * A fight set up for the tests: open grass, the members at (2, 5), (2, 6) ..., the foes where asked.
 */
import { beginBattle, muster, type Battle } from '../../src/u4/game/battle.ts';
import type { CombatView } from '../../src/u4/game/combat.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { fightMarks } from '../../src/u4/game/fightShow.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { FakePlatform } from '../helpers.ts';
import { u4Files } from './helpers.ts';

const data = loadU4Data(u4Files());
export const ORC = 0xc0;
export const SWORD = 6;

export interface Fight {
  g: U4Game;
  p: FakePlatform;
  b: Battle;
  view: CombatView;
  said: string[];
}

/**
 * A fight on open grass: `size` members (100 hit points, strength 20, dexterity 50, `weapon`), each foe of `tile`
 * (an orc) with 10 hit points where `foes` says. The rolls 100 each (`g.random`): a member's hit, 16 of damage.
 */
export function field(foes: [number, number][], size = 1, weapon = SWORD, tile = ORC): Fight {
  const p = new FakePlatform();
  const g = new U4Game(data, p);
  g.options.input = 'controller';
  g.s.size = size;
  for (let i = 0; i < size; i++)
    Object.assign(g.s.members[i], { status: 'G', hp: 100, maxHp: 100, str: 20, dex: 50, weapon, armour: 0, cls: 2 });
  g.s.karma = Array<number>(8).fill(50);
  const b = beginBattle(g, ORC, null);
  b.enemy = tile;
  b.field.fill(0x04);
  b.foes.fill(null);
  foes.forEach(([x, y], i) => (b.foes[i] = { tile, base: tile, x, y, prevX: x, prevY: y, hp: 10, asleep: false }));
  b.party.fill(null);
  for (let i = 0; i < size; i++) b.party[i] = { x: 2, y: 5 + i, prevX: 2, prevY: 5 + i };
  muster(b);
  g.random = () => 100;
  const said: string[] = [];
  // The view drawn, the fight's marks with it, as play.ts drawView draws them (the crosshair's among them).
  const view: CombatView = { draw: () => fightMarks(g), say: (t) => void said.push(t), idle: () => {}, panel: () => {} };
  return { g, p, b, view, said };
}

/** The rolls given in turn, then `rest` for ever. */
export function rolls(g: U4Game, given: number[], rest = 100): void {
  let i = 0;
  g.random = () => (i < given.length ? given[i++] : rest);
}
