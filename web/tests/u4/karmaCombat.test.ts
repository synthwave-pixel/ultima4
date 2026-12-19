import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useStore } from '../../src/game/keyStore.ts';
import { K, Pad } from '../../src/game/io.ts';
import { Colour } from '../../src/ui/colours.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import type { Rules } from '../../src/game/settings.ts';
import { worldTile } from '../../src/u4/data/maps.ts';
import { attackAt } from '../../src/u4/game/attack.ts';
import { beginRoom } from '../../src/u4/game/battle.ts';
import { endFight, fight, shipBoarded, type CombatView } from '../../src/u4/game/combat.ts';
import { raised } from '../../src/u4/game/death.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { foesTurn } from '../../src/u4/game/foes.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { elevate, syncEighths } from '../../src/u4/game/karma/engine.ts';
import { enter } from '../../src/u4/game/town.ts';
import { COMPASSION, HONOR, JUSTICE, SACRIFICE, VALOR } from '../../src/u4/game/virtue.ts';
import { fire } from '../../src/u4/game/wanderers.ts';
import { useItem, type UseView } from '../../src/u4/game/use.ts';
import { ITEM } from '../../src/u4/game/search.ts';
import { FakePlatform } from '../helpers.ts';
import { DECEIT, inDungeon } from './dungeonHelpers.ts';
import { memoryStore } from './magicHelpers.ts';
import { field, SWORD, type Fight } from './fightHelpers.ts';
import { steps, u4Files } from './helpers.ts';
import { meterOf } from '../../src/u4/game/karma/engine.ts';
import { WRONGS } from '../../src/u4/game/karma/sources.ts';
import { actionPoints } from './karmaHelpers.ts';

const data = loadU4Data(u4Files());
// A store and the saves' codec: play (U4Play) saves as it goes.
beforeEach(memoryStore);
afterEach(() => useStore());

const ORC = 0xc0;
const RAT = 0x90;
/** The party's own horse, facing west (move.ts HORSE_W). */
const HORSE_W = 0x14;
const ROGUE = 0xc8;
const SEAHORSE = 0x8a;
const ON_FOOT = 0x1f;
const SHIP_N = 0x11;
const HUMBLED = 'You feel... humbled.';
const SELFLESS = 'You feel... selfless.';
const PIRATE = 0x80;
const CREW = 0xc8;

/** A creature's base tile by its name (sources.ts tileOf). */
function tileNamed(name: string): number {
  const i = data.exe.monsterNames.indexOf(name);
  return i < 8 ? 0x80 + 2 * i : 0x80 + 4 * (i - 4);
}
const DRAGON = tileNamed('Dragon');

/** A square of Britannia's surface more than 8 squares from every town and castle (no patrol paid there). */
const LONELY: [number, number] = ((): [number, number] => {
  const far = (x: number, y: number): boolean =>
    data.exe.places.slice(0, 16).every(([px, py]) => Math.max(Math.abs(px - x), Math.abs(py - y)) > 8);
  for (let y = 20; y < 236; y += 4) for (let x = 20; x < 236; x += 4) if (far(x, y)) return [x, y];
  throw new Error('nowhere lonely');
})();

/** A square of open sea, four squares of it each way along both axes. */
const SEA: [number, number] = ((): [number, number] => {
  for (let y = 20; y < 236; y++)
    for (let x = 20; x < 236; x++) {
      let all = true;
      for (let d = -4; d <= 4 && all; d++) all = worldTile(data.world, x + d, y) === 0 && worldTile(data.world, x, y + d) === 0;
      if (all) return [x, y];
    }
  throw new Error('no sea');
})();

/** A fight (fightHelpers.ts field) under `rules`, the new model live (synced), on foot far from any place. */
function fightIn(rules: Rules, foes: [number, number][], tile = ORC): Fight {
  const f = field(foes, 1, SWORD, tile);
  f.g.options.rules = rules;
  f.b.foe = tile;
  f.g.s.transport = ON_FOOT;
  [f.g.s.location, f.g.s.x, f.g.s.y] = [0, ...LONELY];
  syncEighths(f.g);
  return f;
}

/** The ink of the first cell of each log row holding `needle`, by row (karmaTint.test.ts's). */
function inkOf(g: U4Game, needle: string): number[] {
  const cells = (g.text as unknown as { cells: { ch: string; fg: number }[][] }).cells;
  return cells.flatMap((row) => {
    const at = row
      .map((c) => c.ch)
      .join('')
      .indexOf(needle);
    return at >= 0 ? [row[at].fg] : [];
  });
}

const debt = (g: U4Game, v: number): number[] => Object.values(g.karma.debt[v]);
const times = (g: U4Game, id: string): number => g.karma.done.filter((d) => d === id).length;

describe('karma in combat: victories', () => {
  // No Justice for sparing a fleeing evil foe (the owner's, 2026-12-04: 1985 has none, and it went against the grain).
  it('pays a victory over orcs: Valor, and noneFled to Honor - nothing to Justice, a fleeing foe struck or not', async () => {
    const f = fightIn('story', [[3, 5]]);
    f.b.foes[0]!.hp = 30; // not fleeing (24 or more)
    f.g.s.members[0].str = 99; // one blow kills (damage 100)
    f.p.keys.push(K.Right);
    expect(await fight(f.g, f.view)).toBe('won');
    endFight(f.g, f.view, 'won');
    const k = f.g.karma;
    expect([actionPoints(f.g, VALOR), k.counts.victory]).toEqual([1, 1]);
    expect([actionPoints(f.g, HONOR), k.counts.noneFled]).toEqual([1, 1]);
    expect(actionPoints(f.g, JUSTICE)).toBe(0);
    expect(f.said).toContain('Victory!');
    // A blow at a fleeing foe (under 24 hit points): the same.
    const h = fightIn('story', [[3, 5]]);
    h.p.keys.push(K.Right);
    expect(await fight(h.g, h.view)).toBe('won');
    endFight(h.g, h.view, 'won');
    expect([actionPoints(h.g, VALOR), actionPoints(h.g, JUSTICE)]).toEqual([1, 0]);
    expect('mercy' in h.g.karma.counts).toBe(false);
  });

  it('pays a first win against a dragon once (a:strong)', () => {
    const f = fightIn('story', [[8, 5]], DRAGON);
    f.b.foes.fill(null);
    endFight(f.g, f.view, 'won');
    endFight(f.g, f.view, 'won');
    expect(times(f.g, `a:strong:${DRAGON}`)).toBe(1);
    expect(actionPoints(f.g, VALOR)).toBe(3); // two victories and the first of the strongest
  });

  it('catches a rogue that robbed the party: a:robbed once, and thiefCaught Justice +2', async () => {
    const f = fightIn('story', [[3, 5]], ROGUE);
    f.b.foes[0]!.hp = 30;
    f.g.s.gold = 100;
    f.g.random = () => 4; // the rogue beside the member steals 4 gold
    await foesTurn(f.g, f.view);
    expect(f.g.s.gold).toBeLessThan(100);
    await foesTurn(f.g, f.view);
    expect(times(f.g, 'a:robbed')).toBe(1);
    expect(f.said.filter((t) => t === HUMBLED)).toHaveLength(1);
    f.b.foes.fill(null);
    endFight(f.g, f.view, 'won');
    expect(f.g.karma.counts.thiefCaught).toBe(1);
    // thiefCaught 2, the first outlaw (the rogue) 1, an outlaws' fight won 1.
    expect(actionPoints(f.g, JUSTICE)).toBe(4);
    expect(f.g.karma.done).toContain(`a:outlaw:${ROGUE}`);
  });

  it('pays a room cleared Valor +1 in Story (not only Modern), and the undead kinds it held', () => {
    const it = inDungeon(DECEIT);
    it.g.options.rules = 'story';
    syncEighths(it.g);
    [it.g.s.z, it.g.s.x, it.g.s.y, it.g.s.facing] = [1, 0, 1, 0]; // room 1: wisps
    const said: string[] = [];
    const view: CombatView = { draw: () => {}, say: (t) => void said.push(t), idle: () => {}, panel: () => {} };
    beginRoom(it.g, () => {}).foes.fill(null);
    endFight(it.g, view, 'won');
    expect([actionPoints(it.g, VALOR), it.g.karma.counts.roomCleared]).toEqual([1, 1]);
    expect(it.g.karma.done).toContain(`a:undead:${tileNamed('Wisp')}`);
  });

  it('pays no Valor for a room whose foes were not all evil: a room of evil foes only', () => {
    const it = inDungeon(DECEIT);
    it.g.options.rules = 'story';
    syncEighths(it.g);
    [it.g.s.z, it.g.s.x, it.g.s.y, it.g.s.facing] = [1, 0, 1, 0]; // room 1: wisps
    const view: CombatView = { draw: () => {}, say: () => {}, idle: () => {}, panel: () => {} };
    const b = beginRoom(it.g, () => {});
    b.room!.began = [...b.room!.began, 0x94]; // a bat among them: not evil
    b.foes.fill(null);
    endFight(it.g, view, 'won');
    expect([actionPoints(it.g, VALOR), it.g.karma.counts.roomCleared]).toEqual([0, 0]);
  });
});

describe('karma in combat: the victories’ firsts', () => {
  it('pays a win against more foes than members, near a town (each place within 8), with a companion dead', () => {
    const f = field([
      [8, 4],
      [8, 6],
    ]);
    f.g.options.rules = 'story';
    f.g.s.size = 2;
    Object.assign(f.g.s.members[1], { status: 'D', hp: 0 });
    f.g.s.transport = ON_FOOT;
    const [bx, by] = data.exe.places[5]; // Britain
    [f.g.s.location, f.g.s.x, f.g.s.y] = [0, bx + 3, by - 2];
    syncEighths(f.g);
    f.b.foes.fill(null);
    endFight(f.g, f.view, 'won');
    expect(f.g.karma.done).toEqual(expect.arrayContaining(['a:outnumbered', 'a:patrol:6', 'a:wonWithDead']));
    expect(f.g.karma.done).not.toContain('a:seaWin');
    expect(f.said).toContain(SELFLESS);
    // The fallen companion did not flee: noneFled still pays.
    expect(f.g.karma.counts.noneFled).toBe(1);
  });

  it('pays a pirate beaten aboard ship as the outlaw of its ship (not its crew), a win at sea, and its ship taken when boarded', () => {
    const f = field([[8, 5]], 1, SWORD, CREW);
    f.g.options.rules = 'story';
    f.b.foe = PIRATE;
    f.g.s.transport = SHIP_N;
    [f.g.s.location, f.g.s.x, f.g.s.y] = [0, ...LONELY];
    f.b.from = { slot: 0, x: LONELY[0] + 1, y: LONELY[1], ground: 0 };
    syncEighths(f.g);
    f.b.foes.fill(null);
    endFight(f.g, f.view, 'won');
    expect(f.g.karma.done).toEqual(expect.arrayContaining([`a:outlaw:${PIRATE}`, 'a:seaWin']));
    expect(f.g.karma.done).not.toContain(`a:outlaw:${CREW}`);
    const [slot] = [...f.g.prizes.keys()];
    expect(f.g.monsters.baseTile[slot]).toBe(0x10);
    // Another ship boarded first: the first boarded, no pirate ship.
    [f.g.s.x, f.g.s.y] = LONELY;
    shipBoarded(f.g, slot === 31 ? 30 : 31, () => {}, 0);
    expect(f.g.karma.done).toContain('a:boarded');
    expect(f.g.karma.done).not.toContain('a:pirateShip');
    [f.g.s.x, f.g.s.y] = [LONELY[0] + 1, LONELY[1]];
    shipBoarded(f.g, slot, () => {}, 0);
    expect(times(f.g, 'a:pirateShip')).toBe(1);
    expect(f.g.prizes.size).toBe(0);
  });
});

describe('karma in combat: flight', () => {
  it('charges a member fleeing orcs unhurt Valor 4 (no Sacrifice), and pays a:fled with the humbled line', async () => {
    const f = fightIn('story', [[8, 5]]);
    f.b.party[0] = { x: 0, y: 5, prevX: 0, prevY: 5 };
    const sacrifice = meterOf(f.g, SACRIFICE);
    f.p.keys.push(K.Left);
    expect(await fight(f.g, f.view)).toBe('fled');
    expect(debt(f.g, VALOR)).toEqual([4]);
    expect([debt(f.g, SACRIFICE), meterOf(f.g, SACRIFICE)]).toEqual([[], sacrifice]);
    expect(f.g.karma.done).toContain('a:fled');
    expect(f.said).toContain(HUMBLED);
  });

  it('tints the words of a flight unhurt from orcs red in Story', async () => {
    const f = fightIn('story', [[8, 5]]);
    f.b.party[0] = { x: 0, y: 5, prevX: 0, prevY: 5 };
    f.g.text.select(2);
    f.view.say = (t) => f.g.print(`${t}\n`);
    f.p.keys.push(K.Left);
    expect(await fight(f.g, f.view)).toBe('fled');
    expect(inkOf(f.g, 'West')).toEqual([Colour.virtueDown]);
    expect(inkOf(f.g, HUMBLED)).toEqual([Colour.virtueUp]);
  });

  it('tints a flight’s step red after steps that fold in the log, never blue with the humbled line', async () => {
    // Steps said again fold into the turn before ("West (x2)", ui/text.ts): the flight's own step, folded and then
    // taken back by the humbled line, is on the row the misfortune marks from.
    const f = fightIn('story', [[8, 5]]);
    f.b.party[0] = { x: 2, y: 5, prevX: 2, prevY: 5 };
    f.g.text.select(2);
    f.view.say = (t) => f.g.print(`${t}\n`);
    f.p.keys.push(K.Left, K.Left, K.Left);
    expect(await fight(f.g, f.view)).toBe('fled');
    expect(debt(f.g, VALOR)).toEqual([4]);
    expect(inkOf(f.g, HUMBLED)).toEqual([Colour.virtueUp]);
    expect(inkOf(f.g, 'West')).not.toContain(Colour.virtueUp);
    expect(inkOf(f.g, 'West').at(-1)).toBe(Colour.virtueDown);
  });

  it('leaves the words of a hurt member’s first flight from orcs untinted: only the humbled line is blue', async () => {
    const f = fightIn('story', [[8, 5]]);
    f.b.party[0] = { x: 0, y: 5, prevX: 0, prevY: 5 };
    f.g.s.members[0].hp = f.g.s.members[0].maxHp - 1; // hurt: no Valor cost
    f.g.text.select(2);
    f.view.say = (t) => f.g.print(`${t}\n`);
    f.p.keys.push(K.Left);
    expect(await fight(f.g, f.view)).toBe('fled');
    expect(f.g.karma.done).toContain('a:fled');
    expect(inkOf(f.g, 'West')).toEqual([Colour.brightWhite]);
    expect(inkOf(f.g, HUMBLED)).toEqual([Colour.virtueUp]);
  });

  // The owner's, 2026-12-04: the harmless left in peace pays once, by hand - auto combat and quick fights leave such a
  // fight on their own, and karma for what the game did unasked made no sense; a count of them kept all the same.
  it('pays fleeing the harmless once, by hand and none harmed; charges "Battle is lost" Valor 4', () => {
    for (const harmed of [false, true]) {
      const f = fightIn('story', [[8, 5]], RAT);
      f.b.harmed = harmed;
      endFight(f.g, f.view, 'fled');
      expect([harmed, f.g.karma.counts.fledInnocent, actionPoints(f.g, COMPASSION)]).toEqual(harmed ? [true, 0, 0] : [false, 1, 2]);
    }
    // Once: a second such fight counted, its karma not paid again.
    const twice = fightIn('story', [[8, 5]], RAT);
    endFight(twice.g, twice.view, 'fled');
    const again = fightIn('story', [[8, 5]], RAT);
    again.g.karma = twice.g.karma;
    endFight(again.g, again.view, 'fled');
    expect([again.g.karma.counts.fledInnocent, actionPoints(again.g, COMPASSION), actionPoints(again.g, JUSTICE)]).toEqual([2, 2, 2]);
    // Auto combat played a turn of it (or a quick fight did): counted, never paid.
    const auto = fightIn('story', [[8, 5]], RAT);
    auto.b.auto = true;
    endFight(auto.g, auto.view, 'fled');
    expect([auto.g.karma.counts.fledInnocent, actionPoints(auto.g, COMPASSION)]).toEqual([1, 0]);
    const lost = fightIn('story', [[8, 5]]);
    endFight(lost.g, lost.view, 'fled');
    expect(lost.said).toContain('Battle is lost!');
    expect(debt(lost.g, VALOR)).toEqual([4]);
  });

  it('asks in Story by the new model before a flight would lose an Eighth: Valor’s, never Sacrifice’s', async () => {
    const f = fightIn('story', [[8, 5]]);
    f.b.party[0] = { x: 0, y: 5, prevX: 0, prevY: 5 };
    elevate(f.g, SACRIFICE); // Classic's flight lowered it; the new model's does not
    f.p.keys.push(K.Left);
    expect(await fight(f.g, f.view)).toBe('fled');
    expect(f.g.karma.elevated[SACRIFICE]).toBe(true);
    const v = fightIn('story', [[8, 5]]);
    v.b.party[0] = { x: 0, y: 5, prevX: 0, prevY: 5 };
    elevate(v.g, VALOR);
    steps(v.g, v.p, [K.Left, 'Yes, lose it']);
    expect(await fight(v.g, v.view)).toBe('fled');
    expect(v.g.karma.elevated[VALOR]).toBe(false);
  });

  it('pays the party’s first fall with the humbled line, once', () => {
    const f = fightIn('story', [[8, 5]]);
    raised(f.g, (t) => f.view.say(t));
    raised(f.g, (t) => f.view.say(t));
    expect(times(f.g, 'a:fell')).toBe(1);
    expect(f.said.filter((t) => t === HUMBLED)).toHaveLength(1);
  });

  // The owner's, 2026-12-04: a harmless creature flees only once wounded - the new model pays nothing for it (it paid
  // for harming the harmless till they ran); Classic's 1985 deed keeps it. Counted all the same.
  it('pays nothing in the new model for a non-evil foe that flees, but counts it', async () => {
    const f = fightIn(
      'story',
      [
        [10, 4],
        [10, 6],
      ],
      RAT,
    );
    for (const foe of f.b.foes) if (foe) foe.hp = 5;
    f.g.random = () => 1;
    await foesTurn(f.g, f.view);
    expect(f.b.foes.every((foe) => foe === null)).toBe(true);
    const k = f.g.karma;
    expect([actionPoints(f.g, COMPASSION), actionPoints(f.g, JUSTICE), k.counts.foeFlees]).toEqual([0, 0, 2]);
  });

  // The owner's, 2026-12-04: Justice's repeatable source - outlaws brought to justice, each fight won against rogues,
  // pirates or gremlins, on top of the first of each kind; whoever plays the fight, as a victory's Valor.
  it('pays Justice +1 for every fight won against outlaws, the first of a kind +1 more', () => {
    const f = fightIn('story', [[8, 5]], ROGUE);
    f.b.foes.fill(null);
    endFight(f.g, f.view, 'won');
    expect(actionPoints(f.g, JUSTICE)).toBe(2); // the rogue first beaten, and the outlaws' fight
    endFight(f.g, f.view, 'won');
    expect([actionPoints(f.g, JUSTICE), f.g.karma.counts.outlawBeaten]).toEqual([3, 2]);
    // Orcs: no outlaws.
    const o = fightIn('story', [[8, 5]]);
    o.b.foes.fill(null);
    endFight(o.g, o.view, 'won');
    expect(actionPoints(o.g, JUSTICE)).toBe(0);
  });
});

describe('karma in combat: harm to the innocent', () => {
  /** A party in Britain beside a townsman (to its east), `rules` live. */
  function besideTownsman(rules: Rules): U4Game {
    const g = new U4Game(data, new FakePlatform());
    g.options.input = 'controller';
    g.options.rules = rules;
    g.s.size = 1;
    g.s.karma.fill(50);
    [g.s.x, g.s.y] = data.exe.places[5];
    enter(g, () => {});
    const n = g.monsters;
    for (let i = 0; i < 32; i++) n.movement[i] = 0;
    const slot = n.talk.findIndex((t, i) => t > 0 && n.baseTile[i] < 0x80);
    [g.s.x, g.s.y] = [n.x[slot] - 1, n.y[slot]];
    syncEighths(g);
    return g;
  }

  it('charges attacking a townsman Compassion 16, Justice 10, Honor 10; counted in Classic too, with no new-model change seen', () => {
    const g = besideTownsman('story');
    expect(attackAt(g, 'E', () => {})).not.toBeNull();
    expect([debt(g, COMPASSION), debt(g, JUSTICE), debt(g, HONOR)]).toEqual([[16], [10], [10]]);
    expect(g.karma.counts.innocentAttacks).toBe(1);
    const c = besideTownsman('classic');
    expect(attackAt(c, 'E', () => {})).not.toBeNull();
    expect(c.karma.counts.innocentAttacks).toBe(1);
    // Classic's numbers alone moved, by 1985's deed (5, 3, 3).
    expect(c.s.karma).toEqual([50, 45, 50, 47, 50, 47, 50, 50]);
  });

  it('charges Modern alone a non-evil creature killed in a fight the party began (Compassion 4); every mode counts it, never one fought off', async () => {
    for (const rules of ['modern', 'story', 'classic'] as const)
      for (const provoked of [true, false]) {
        const f = fightIn(rules, [[3, 5]], RAT);
        f.b.provoked = provoked;
        f.p.keys.push(K.Right);
        expect(await fight(f.g, f.view)).toBe('won');
        const charged = rules === 'modern' && provoked;
        expect([rules, provoked, debt(f.g, COMPASSION), f.g.karma.counts.innocentKills]).toEqual([
          rules,
          provoked,
          charged ? [4] : [],
          provoked ? 1 : 0,
        ]);
      }
  });

  it('charges Modern the party’s own horse killed as a townsman, not a creature (the townsman rate: the owner’s, 2026-12-18)', async () => {
    const f = fightIn('modern', [[3, 5]], HORSE_W);
    f.b.provoked = true;
    f.p.keys.push(K.Right);
    expect(await fight(f.g, f.view)).toBe('won');
    // The townsman's wrong as the scale has it (Compassion 10, Justice 10 on the new scale; 5 and 5 when ruled).
    const rate = (v: number): number[] => WRONGS.killTownsman.pays.filter(([pv]) => pv === v).map(([, n]) => -n);
    expect([debt(f.g, COMPASSION), debt(f.g, JUSTICE)]).toEqual([rate(COMPASSION), rate(JUSTICE)]);
    expect(rate(COMPASSION)).toEqual([10]);
  });

  // 1985 (C_7DFE, C_837A): the fight is the creature's that began it, its partners its group - a nixie's seahorses
  // fight as nixies, and 1985 charged no kill. The party that attacked an evil creature chose no innocent's death.
  it('never charges nor counts a harmless partner killed in an evil creature’s fight the party began', async () => {
    for (const rules of ['modern', 'story', 'classic'] as const) {
      const f = fightIn(rules, [[3, 5]], RAT);
      f.b.foe = ORC; // the orc's fight, its group brought a harmless creature
      f.b.provoked = true;
      f.p.keys.push(K.Right);
      expect(await fight(f.g, f.view)).toBe('won');
      expect([rules, debt(f.g, COMPASSION), f.g.karma.counts.innocentKills]).toEqual([rules, [], 0]);
    }
  });

  it('charges a broadside that kills a non-evil creature as attacking the innocent, recorded in Classic too', () => {
    for (const rules of ['story', 'classic'] as const) {
      const g = new U4Game(data, new FakePlatform());
      g.options.rules = rules;
      g.s.size = 1;
      [g.s.location, g.s.x, g.s.y, g.s.transport] = [0, ...SEA, SHIP_N];
      g.s.karma.fill(50);
      const n = g.monsters;
      [n.baseTile[0], n.tile[0], n.x[0], n.y[0]] = [SEAHORSE, SEAHORSE, g.s.x + 2, g.s.y];
      syncEighths(g);
      g.random = () => 0; // the creature struck down
      fire(g, 'E', () => {});
      expect(n.baseTile[0]).toBe(0);
      // Both systems run in every mode: the new model's debt kept; Classic's numbers (never charged the cannon) as they were.
      expect([rules, debt(g, COMPASSION), debt(g, JUSTICE), debt(g, HONOR)]).toEqual([rules, [16], [10], [10]]);
      expect([g.karma.counts.innocentAttacks, g.karma.counts.innocentKills]).toEqual([1, 1]);
      if (rules === 'classic') expect(g.s.karma).toEqual(Array<number>(8).fill(50));
    }
  });

  it('asks in Story before a Fire whose broadside would lose an Eighth: No fires nothing, no turn', async () => {
    const p = new FakePlatform();
    const g = new U4Game(data, p);
    g.options.input = 'controller';
    g.options.rules = 'story';
    g.s.size = 1;
    Object.assign(g.s.members[0], { status: 'G', hp: 100, maxHp: 100 });
    [g.s.location, g.s.x, g.s.y, g.s.transport, g.s.moves] = [0, ...SEA, SHIP_N, 100];
    const n = g.monsters;
    [n.baseTile[0], n.tile[0], n.x[0], n.y[0], n.movement[0]] = [SEAHORSE, SEAHORSE, g.s.x + 2, g.s.y, 0];
    syncEighths(g);
    elevate(g, COMPASSION);
    g.random = () => 0;
    steps(g, p, [Pad.A, 'Fire! (east)', 'No']);
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(p.log).not.toMatch(/Fire Cannon!/);
    expect([n.baseTile[0], g.s.moves, g.karma.elevated[COMPASSION]]).toEqual([SEAHORSE, 100, true]);
    steps(g, p, [Pad.A, 'Fire! (east)', 'Yes, lose it']);
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(p.log).toMatch(/Fire Cannon!/);
    // Shot (the turn after may fill its slot again): the attack charged, the Eighth lost.
    expect([debt(g, COMPASSION), g.karma.elevated[COMPASSION]]).toEqual([[16], false]);
  });
});

describe('the skull ending a fight, and the cannon (2026-12-18)', () => {
  /** The skull held aloft, as Use takes it, mid-fight: every foe gone. */
  async function skullAloft(g: U4Game): Promise<void> {
    g.s.items |= 1 << ITEM.skull;
    const view: UseView = { say: () => {}, panel: () => {}, draw: () => {} };
    await useItem(g, view, 'skull');
  }

  it('pays no new-model victory, room cleared or kinds beaten for a fight the skull ended', async () => {
    const f = fightIn('story', [[3, 5]]);
    await skullAloft(f.g);
    expect(f.b.foes.every((x) => x === null)).toBe(true);
    endFight(f.g, f.view, 'won');
    expect(actionPoints(f.g, VALOR)).toBe(0);
    expect(f.g.karma.counts.victory ?? 0).toBe(0);
    const it = inDungeon(DECEIT);
    it.g.options.rules = 'story';
    syncEighths(it.g);
    [it.g.s.z, it.g.s.x, it.g.s.y, it.g.s.facing] = [1, 0, 1, 0]; // room 1: wisps
    const view: CombatView = { draw: () => {}, say: () => {}, idle: () => {}, panel: () => {} };
    beginRoom(it.g, () => {});
    await skullAloft(it.g);
    endFight(it.g, view, 'won');
    expect(it.g.karma.counts.roomCleared ?? 0).toBe(0);
    expect(it.g.karma.done).not.toContain(`a:undead:${tileNamed('Wisp')}`);
    expect(actionPoints(it.g, VALOR)).toBe(0);
  });

  it("still pays Classic's victory deed for it (1985's)", async () => {
    const f = fightIn('classic', [[3, 5]]);
    f.g.s.karma.fill(50);
    await skullAloft(f.g);
    const before = f.g.s.karma[VALOR];
    f.g.random = () => 0xff; // Classic's coin for Valor at a victory, heads
    endFight(f.g, f.view, 'won');
    expect(f.g.s.karma[VALOR]).toBe(before + 1);
  });

  /** A ship at sea, a seahorse two squares east; the command menu's lines as A opens it. */
  async function fireLabels(rules: Rules, tile = SEAHORSE): Promise<string[]> {
    const p = new FakePlatform();
    const g = new U4Game(data, p);
    g.options.input = 'controller';
    g.options.rules = rules;
    g.s.size = 1;
    Object.assign(g.s.members[0], { status: 'G', hp: 100, maxHp: 100 });
    [g.s.location, g.s.x, g.s.y, g.s.transport] = [0, ...SEA, SHIP_N];
    const n = g.monsters;
    [n.baseTile[0], n.tile[0], n.x[0], n.y[0], n.movement[0]] = [tile, tile, g.s.x + 2, g.s.y, 0];
    syncEighths(g);
    let labels: string[] = [];
    const keys = [Pad.A];
    p.next = () => {
      if (g.menuShown && !labels.length) labels = g.menuShown.labels;
      return keys.shift();
    };
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    return labels.filter((l) => l.startsWith('Fire'));
  }

  it('labels Fire with "!" when a broadside would hit a creature not evil (Modern and Story)', async () => {
    expect(await fireLabels('modern')).toEqual(['Fire (west)', 'Fire! (east)']);
    expect(await fireLabels('story')).toEqual(['Fire (west)', 'Fire! (east)']);
    expect(await fireLabels('classic')).toEqual(['Fire (west)', 'Fire (east)']);
    expect(await fireLabels('modern', ORC)).toEqual(['Fire (west)', 'Fire (east)']); // an evil creature: no mark
  });

  it('charges killCreature too for a harmless creature shot away in Modern, not in Story', () => {
    for (const rules of ['modern', 'story'] as const) {
      const g = new U4Game(data, new FakePlatform());
      g.options.rules = rules;
      g.s.size = 1;
      [g.s.location, g.s.x, g.s.y, g.s.transport] = [0, ...SEA, SHIP_N];
      const n = g.monsters;
      [n.baseTile[0], n.tile[0], n.x[0], n.y[0]] = [SEAHORSE, SEAHORSE, g.s.x + 2, g.s.y];
      syncEighths(g);
      g.random = () => 0; // the creature struck down
      fire(g, 'E', () => {});
      expect(n.baseTile[0]).toBe(0);
      expect([rules, debt(g, COMPASSION).sort((a, b) => a - b)]).toEqual([rules, rules === 'modern' ? [4, 16] : [16]]);
    }
  });
});
