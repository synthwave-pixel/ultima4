/**
 * u4party.ts (the Ultima IV fight simulator's parties and fight)
 *
 * Ultima IV's parties at four stages of a game - the Avatar alone as the game begins, then three, five and all eight
 * companions, each stage's levels, strength, dexterity and arms - and one fight of a stage against a creature on
 * Britannia's grass, played headless to its end with auto combat on (autocombat.ts) and the foes' own turns (foes.ts).
 * No spells: Ultima IV's magic is a later plan's.
 */

import type { Ranged } from '../../src/u4/game/ranged.ts';
import { K } from '../../src/game/io.ts';
import { FakePlatform } from '../../tests/helpers.ts';
import { u4Files } from '../../tests/u4/helpers.ts';
import type { Rules } from '../../src/game/settings.ts';
import { worldTile } from '../../src/u4/data/maps.ts';
import { beginBattle } from '../../src/u4/game/battle.ts';
import { endFight, fight, type CombatView, type Ending } from '../../src/u4/game/combat.ts';
import { loadU4Data, type U4Data } from '../../src/u4/game/data.ts';
import { foesTurn } from '../../src/u4/game/foes.ts';
import { U4Game } from '../../src/u4/game/game.ts';

/** Weapons and armour by name (AVATAR.EXE's tables). */
export const W = { hands: 0, staff: 1, dagger: 2, sling: 3, mace: 4, axe: 5, sword: 6, bow: 7, crossbow: 8, halberd: 10, magicAxe: 11, magicSword: 12, magicBow: 13 } as const; // prettier-ignore
export const A = { skin: 0, cloth: 1, leather: 2, chain: 3, plate: 4, magicChain: 5, magicPlate: 6 } as const;

/** A member: their strength, dexterity, weapon and armour. */
export interface Kit {
  str: number;
  dex: number;
  weapon: number;
  armour: number;
}

/** A party at a stage of the game: its members' level (hit points a hundred a level) and kit. */
export interface Stage {
  name: string;
  level: number;
  party: Kit[];
}

const kit = (str: number, dex: number, weapon: number, armour: number): Kit => ({ str, dex, weapon, armour });

export const STAGES: Stage[] = [
  { name: 'Start (L1)', level: 1, party: [kit(15, 15, W.staff, A.cloth)] },
  {
    name: 'Early (L3)',
    level: 3,
    party: [kit(18, 18, W.mace, A.leather), kit(17, 22, W.sling, A.leather), kit(20, 16, W.axe, A.leather)],
  },
  {
    name: 'Mid (L5)',
    level: 5,
    party: [
      kit(22, 22, W.sword, A.chain), kit(20, 25, W.bow, A.leather), kit(24, 18, W.sword, A.chain),
      kit(18, 24, W.crossbow, A.leather), kit(25, 18, W.axe, A.chain),
    ],
  },
  {
    name: 'Late (L8)',
    level: 8,
    party: [
      kit(30, 30, W.magicSword, A.magicPlate), kit(28, 30, W.magicBow, A.magicChain), kit(30, 26, W.magicAxe, A.plate),
      kit(26, 30, W.magicBow, A.magicChain), kit(30, 24, W.halberd, A.plate), kit(24, 28, W.magicSword, A.magicChain),
      kit(22, 30, W.magicBow, A.chain), kit(30, 25, W.magicAxe, A.plate),
    ],
  },
]; // prettier-ignore

/** The creatures fought, by tile (AVATAR.EXE's names): rats to the Balron. */
export const CREATURES = [0x90, 0xc0, 0xc4, 0xa4, 0xd0, 0xe0, 0xf0, 0xf8, 0xfc];

let data: U4Data | null = null;
export const u4Data = (): U4Data => (data ??= loadU4Data(u4Files()));

/** A small seeded generator (mulberry32): the same seed, the same fight. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A square of Britannia's grass with grass all about it, where the fights are fought (the grass field, GRASS.CON). */
function grass(d: U4Data): [number, number] {
  for (let y = 20; y < 230; y++)
    for (let x = 20; x < 230; x++)
      if ([-1, 0, 1].every((k) => worldTile(d.world, x + k, y) === 4 && worldTile(d.world, x, y + k) === 4)) return [x, y];
  throw new Error('no grass');
}

/** A game with `stage`'s party, whole, standing on grass, under `rules`, its rolls from `seed`. */
export function partyAt(stage: Stage, rules: Rules, seed: number, ranged: Ranged = 'u4'): { g: U4Game; p: FakePlatform } {
  const d = u4Data();
  const p = new FakePlatform();
  const g = new U4Game(d, p);
  Object.assign(g.options, { input: 'controller', rules, autoCombat: 'all', autoAim: true, ranged });
  const rand = seeded(seed);
  g.random = (low: number, high: number) => low + Math.floor(rand() * (high - low + 1));
  const s = g.s;
  s.size = stage.party.length;
  stage.party.forEach((k, i) => {
    Object.assign(s.members[i], { ...k, status: 'G', hp: stage.level * 100, maxHp: stage.level * 100 });
  });
  s.food = 5000;
  [s.x, s.y] = grass(d);
  [s.location, s.transport] = [0, 0x1f];
  return { g, p };
}

/** What a fight cost: how it ended, the fraction of the party's hit points lost (the fallen all of theirs), the fallen. */
export interface Result {
  how: Ending;
  lost: number;
  fell: number;
  /** Each virtue's change over the fight and its end (C_837A), from 50 each: the deed table's (virtue.ts). */
  karma: number[];
}

const quiet: CombatView = { draw() {}, say() {}, idle() {}, panel() {} };

/** One fight of `stage` against `foe` under `rules` from `seed`, played by auto combat to its end - aimed as `ranged` (ranged.ts). */
export async function u4Fight(stage: Stage, foe: number, rules: Rules, seed: number, view = quiet, ranged: Ranged = 'u4'): Promise<Result> {
  const { g, p } = partyAt(stage, rules, seed, ranged);
  // The player: a turn auto combat leaves to them (oil, a halberd with a foe beside) passed, as Ultima V's armour.ts
  // passes; a fight handed back, played no further.
  let presses = 0;
  p.next = () => {
    if (g.options.autoCombat === 'off' || ++presses > 500) throw new Error('script ran out of keys');
    return K.Space;
  };
  const start = stage.party.map((_, i) => g.s.members[i].hp);
  g.s.karma.fill(50);
  beginBattle(g, foe, null);
  const how = await fight(g, view, foesTurn);
  endFight(g, view, how);
  let [lost, fell] = [0, 0];
  stage.party.forEach((_, i) => {
    const m = g.s.members[i];
    if (m.status === 'D') fell++;
    lost += m.status === 'D' ? start[i] : Math.max(0, start[i] - m.hp);
  });
  return { how, lost: lost / start.reduce((a, b) => a + b, 0), fell, karma: g.s.karma.map((k) => k - 50) };
}

/** What must hold of the fight now: a message for each fault. */
export function faults(g: U4Game): string[] {
  const b = g.battle;
  if (!b) return [];
  const out: string[] = [];
  const taken = new Map<number, string>();
  const stand = (x: number, y: number, who: string): void => {
    if (x < 0 || y < 0 || x > 10 || y > 10) out.push(`${who} off the field at ${x},${y}`);
    const at = y * 11 + x;
    if (taken.has(at)) out.push(`${who} on ${taken.get(at)}'s square ${x},${y}`);
    taken.set(at, who);
  };
  for (let i = 0; i < g.s.size; i++) {
    const m = g.s.members[i];
    const at = b.party[i];
    if (m.hp < 0 || m.hp > m.maxHp) out.push(`${m.name}'s hit points ${m.hp} of ${m.maxHp}`);
    if (m.status === 'D' && at) out.push(`${m.name} dead on the field`);
    if (m.status === 'D' && m.hp !== 0) out.push(`${m.name} dead with ${m.hp}`);
    // A room may put the whole party on one square (the audit's O4, kept): members may share one there.
    if (at && !b.room) stand(at.x, at.y, m.name);
    else if (at && (at.x < 0 || at.y < 0 || at.x > 10 || at.y > 10)) out.push(`${m.name} off the field at ${at.x},${at.y}`);
  }
  b.foes.forEach((f, i) => {
    if (!f) return;
    if (!(f.hp >= 0)) out.push(`foe ${i} at ${f.hp}`);
    stand(f.x, f.y, `foe ${i}`);
  });
  return out;
}
