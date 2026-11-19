/**
 * u4fuzz.ts (a fuzzer, run by hand)
 *
 * Ultima V's fuzz.ts for Ultima IV's fights: thousands of careless fights - random rules, stage, creature, statuses,
 * weapons, mixtures and magic, the items to Use (the skull among them), now and then a camp's ambush (the Good asleep
 * on CAMP.CON: camp.ts), now and then a dungeon's room (a random dungeon's, its room and side: battle.ts beginRoom -
 * its triggers, its common exit, foes that never end it), Auto combat and Solo, and keys pressed at random (the d-pad, A's menus, B, X, LB, RB, Y, the letters) -
 * checking each time the fight draws or asks for a key what must always hold: no two on a square, the dead off the
 * field, every member's hit points within 0 and their most, every foe's 0 or more, and the fight over within its keys.
 *
 *   node --import ./tools/node-ts.mjs tools/sim/u4fuzz.ts [fights=1000] [seed=1]
 */

import { K, Pad } from '../../src/game/io.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import { AUTO_COMBAT, RULES } from '../../src/game/settings.ts';
import { beginBattle, beginRoom } from '../../src/u4/game/battle.ts';
import { DUNGEON_FILES, loadDungeon } from '../../src/u4/game/dungeon.ts';
import { fight, type CombatView } from '../../src/u4/game/combat.ts';
import { foesTurn } from '../../src/u4/game/foes.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { faults, partyAt, seeded, STAGES, u4Data } from './u4party.ts';

const KEYS = [K.Up, K.Down, K.Left, K.Right, Pad.A, Pad.B, Pad.X, Pad.Y, Pad.LB, Pad.RB, K.Space, K.Enter, K.Escape, 0x41, 0x52, 0x43, 0x47, 0x5a, 0x55]; // prettier-ignore
/** A fight's keys at most: 4000, as a fight bare-handed against a reaper or a mimic, which never move, runs past 3000. */
const MOST_KEYS = 4000;

const args = process.argv.slice(2).filter((a) => a !== '--');
const arg = (name: string): string | undefined => args.find((a) => a.startsWith(`${name}=`))?.slice(name.length + 1);
const fights = Number(arg('fights') ?? 1000);
const seed0 = Number(arg('seed') ?? 1);
const d = u4Data();
useLexicon(u4Lexicon(d));
const LAND = Array.from({ length: 28 }, (_, i) => 0x90 + i * 4);

let bad = 0;
for (let n = 0; n < fights; n++) {
  const seed = seed0 * 100003 + n;
  const r = seeded(seed ^ 0x5eed);
  const pick = <T>(xs: readonly T[]): T => xs[Math.floor(r() * xs.length)];
  const { g, p } = partyAt(pick(STAGES), pick(RULES), seed);
  g.options.autoCombat = pick(AUTO_COMBAT);
  g.options.autoAim = r() < 0.8;
  for (let i = 0; i < g.s.size; i++) {
    const m = g.s.members[i];
    m.status = pick(['G', 'G', 'G', 'P', 'S']);
    m.hp = 1 + Math.floor(r() * m.maxHp);
    if (r() < 0.3) m.weapon = Math.floor(r() * 16);
  }
  for (let w = 0; w < 16; w++) g.s.weapons[w] = Math.floor(r() * 3);
  // Magic to cast at random (C, Y and A's Cast among the keys): mixtures of every spell, and magic to spend.
  for (let sp = 0; sp < 26; sp++) g.s.mixtures[sp] = Math.floor(r() * 3);
  for (let i = 0; i < g.s.size; i++) g.s.members[i].mp = Math.floor(r() * 100);
  // The things to Use (U, A's Use): the horn, the wheel, the skull now and then, a stone, the key's parts.
  g.s.items = Math.floor(r() * 0x400) & (r() < 0.3 ? 0x3ff : 0x3fe);
  g.s.stones = Math.floor(r() * 256);
  // A camp's ambush one fight in eight (camp.ts C_8A5A): one of its eight creatures, those Good asleep, on CAMP.CON.
  const camp = r() < 0.125;
  // A dungeon's room one fight in eight: a room cell of a random dungeon (not the Abyss), come into from a random side.
  const room = !camp && r() < 0.15;
  const foe = camp ? pick(d.exe.items.camp.ambushers) : pick(LAND);
  if (camp) for (let i = 0; i < g.s.size; i++) if (g.s.members[i].status === 'G') g.s.members[i].status = 'S';
  const found: string[] = [];
  let keys = 0;
  const check = (when: string): void => {
    for (const f of faults(g)) found.push(`${when}: ${f}`);
    if (found.length) throw new Error('fault');
  };
  p.next = () => {
    check(`key ${keys}`);
    if (++keys > MOST_KEYS) throw new Error('never ended');
    return pick(KEYS);
  };
  // Keys pressed between turns too, as a player would while auto combat plays (B among them, now and then twice).
  const view: CombatView = {
    draw: () => {
      check('drawn');
      if (r() < 0.15) p.keys.push(pick(KEYS));
      if (r() < 0.02) p.keys.push(Pad.B, Pad.B);
    },
    say() {},
    idle() {},
    panel() {},
  };
  try {
    if (room) {
      g.s.location = 0x11 + Math.floor(r() * 7);
      loadDungeon(g);
      const cells: [number, number, number][] = [];
      g.dungeon!.levels.forEach((l, z) => l.forEach((c, i) => void ((c & 0xf0) === 0xd0 && cells.push([z, i & 7, i >> 3]))));
      [g.s.z, g.s.x, g.s.y] = pick(cells);
      g.s.facing = Math.floor(r() * 4);
      beginRoom(g, () => {});
    } else beginBattle(g, foe, null, camp ? d.exe.items.camp.fields.outdoors : undefined);
    if (g.s.size > 1 && r() < 0.2) g.battle!.solo = Math.floor(r() * g.s.size);
    await fight(g, view, foesTurn);
    check('the end');
  } catch (e) {
    const msg = (e as Error).message;
    // A room ends only when every member has walked out of it (C_837A): keys at random need not find the way, so a
    // room's fight at the end of its keys is checked, not counted as never ending.
    if (msg === 'never ended' && room) g.battle = null;
    else if (msg !== 'fault') found.push(msg === 'never ended' ? 'never ended' : ((e as Error).stack ?? msg));
  }
  if (found.length) {
    bad++;
    const where = room ? `, ${DUNGEON_FILES[g.s.location - 0x11]} room ${g.battle?.room?.number ?? '?'}` : '';
    console.log(`fight ${n} (seed ${seed}, ${g.options.rules}, auto ${g.options.autoCombat}, foe ${foe.toString(16)}${camp ? ', camp' : ''}${where}): ${found[0]}`); // prettier-ignore
  }
}
console.log(`${fights} fights, ${bad} with faults`);
