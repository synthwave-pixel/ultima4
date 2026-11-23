/**
 * u4sleep.ts (a measurement, run by hand)
 *
 * The Modern full run's Reaper room (docs/fixing-1985.md, "The Modern full run" and "Sleep in a fight"): the Abyss's
 * room 34 with its nine Reapers and its first Gazer, three members of the Late stage on the field (the rest walked out)
 * and all three asleep, fought by the port's own fight code under each rules - how many rounds (foes' halves) pass
 * before the first member's turn comes.
 *
 *   node --import ./tools/node-ts.mjs tools/sim/u4sleep.ts [runs=200] [rules=modern]
 */

import type { Rules } from '../../src/game/settings.ts';
import { RULES } from '../../src/game/settings.ts';
import { readDungeon } from '../../src/u4/data/dungeons.ts';
import { beginBattle } from '../../src/u4/game/battle.ts';
import { creatureIndex, foeHp } from '../../src/u4/game/blows.ts';
import { fight, type CombatView } from '../../src/u4/game/combat.ts';
import { foesTurn } from '../../src/u4/game/foes.ts';
import { partyAt, STAGES } from './u4party.ts';

const args = process.argv.slice(2).filter((a) => a !== '--');
const arg = (name: string): string | undefined => args.find((a) => a.startsWith(`${name}=`))?.slice(name.length + 1);
const runs = Number(arg('runs') ?? 200);
const rulesOnly = arg('rules');

const REAPER = 0xb0;
const GAZER = 0xb8;
const ROOM = 34;
const ON_FIELD = 3;
const quiet: CombatView = { draw() {}, say() {}, idle() {}, panel() {} };
/** Thrown at the first member's prompt: the turn come. */
const TURN = new Error('a member’s turn');

/** One run: the rounds before the first member's turn, or null where all three died asleep first. */
async function once(rules: Rules, seed: number): Promise<number | null> {
  const { g, p } = partyAt(STAGES[3], rules, seed);
  g.options.autoCombat = 'off';
  const room = readDungeon(g.data.files.get('ABYSS.DNG')).rooms[ROOM];
  const b = beginBattle(g, REAPER, null);
  b.field = room.map.slice();
  b.foes.fill(null);
  let gazer = false;
  room.foeTile.forEach((tile, i) => {
    if (tile !== REAPER && (tile !== GAZER || gazer)) return;
    gazer ||= tile === GAZER;
    const [x, y] = [room.foeX[i], room.foeY[i]];
    const hp = foeHp(g.data.exe.monsterHp[creatureIndex(tile)], () => g.random(0, 255));
    b.foes[i] = { tile, base: tile, x, y, prevX: x, prevY: y, hp, asleep: false };
  });
  b.party.fill(null);
  for (let i = 0; i < ON_FIELD; i++) {
    const [x, y] = [room.partyX[0][i], room.partyY[0][i]];
    b.party[i] = { x, y, prevX: x, prevY: y };
    g.s.members[i].status = 'S';
  }
  let rounds = 0;
  p.next = () => {
    throw TURN;
  };
  try {
    await fight(g, quiet, async () => {
      rounds++;
      await foesTurn(g, quiet);
    });
    return null; // every member dead before a turn
  } catch (e) {
    if (e !== TURN) throw e;
    return rounds;
  }
}

for (const rules of RULES.filter((r) => !rulesOnly || r === rulesOnly)) {
  const seen: number[] = [];
  let died = 0;
  for (let k = 0; k < runs; k++) {
    const r = await once(rules, 4000 + k * 7919);
    if (r === null) died++;
    else seen.push(r);
  }
  seen.sort((a, b) => a - b);
  const at = (q: number): number => seen[Math.min(seen.length - 1, Math.floor(q * seen.length))];
  const mean = seen.reduce((n, r) => n + r, 0) / seen.length;
  console.log(JSON.stringify({ rules, runs, died, mean: +mean.toFixed(2), median: at(0.5), p95: at(0.95), max: seen[seen.length - 1] }));
}
