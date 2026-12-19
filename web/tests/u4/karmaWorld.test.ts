import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { K, Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import { Colour } from '../../src/ui/colours.ts';
import type { Rules } from '../../src/game/settings.ts';
import { openChest } from '../../src/u4/game/chest.ts';
import { descend, ignite, intoHythloth, setCell } from '../../src/u4/game/dungeon.ts';
import type { U4Game } from '../../src/u4/game/game.ts';
import { atRisk, atRiskAll, elevate, pay, syncEighths } from '../../src/u4/game/karma/engine.ts';
import { beginRoom } from '../../src/u4/game/battle.ts';
import { endFight, stepMember, type CombatView } from '../../src/u4/game/combat.ts';
import { levelUp } from '../../src/u4/game/lordBritish.ts';
import { castSpell } from '../../src/u4/game/magic.ts';
import { GATE_OPEN } from '../../src/u4/game/moons.ts';
import { move } from '../../src/u4/game/move.ts';
import { peer } from '../../src/u4/game/peer.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { search, type SearchView } from '../../src/u4/game/search.ts';
import { shrine, type ShrineView } from '../../src/u4/game/shrine.ts';
import { learnFrom, says } from '../../src/u4/game/talk.ts';
import { readTalk } from '../../src/u4/data/talk.ts';
import { enter } from '../../src/u4/game/town.ts';
import { TURNED_MANTRA, turnedMantra, u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { ABYSS_MOUTH, useCommand, useItem, type UseView } from '../../src/u4/game/use.ts';
import { hundred } from '../../src/u4/game/virtue.ts';
import { DECEIT, inDungeon } from './dungeonHelpers.ts';
import { steps } from './helpers.ts';
import { data, memoryStore, party, SP } from './magicHelpers.ts';
import { fillVirtue, liveMeters } from './karmaHelpers.ts';

beforeAll(() => useLexicon(u4Lexicon(data)));
beforeEach(memoryStore);
afterEach(() => useStore());

const [HONESTY, , , JUSTICE, , HONOR, SPIRITUALITY] = [0, 1, 2, 3, 4, 5, 6];
const TRINSIC = 10;
const PAWS = 13;
const SHRINE_OF_HONOR = 0x19 + HONOR;
const CHEST = 0x3c;
const SKULL = 1 << 0;
const t = data.exe.shrine;

/** `g` under `rules`, its new model live (synced). */
function live<T extends { g: U4Game }>(it: T, rules: Rules = 'story'): T {
  it.g.options.rules = rules;
  syncEighths(it.g);
  return it;
}

/** How often `id` is in the record's done. */
const times = (g: U4Game, id: string): number => g.karma.done.filter((d) => d === id).length;
/** What virtue v owes, all its entries together. */
const owed = (g: U4Game, v: number): number => Object.values(g.karma.debt[v]).reduce((a, b) => a + b, 0);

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

/** A party of one in Britannia on the Shrine of Honor's square, every rune held, every mantra heard; the log kept. */
function atShrine(): { g: U4Game; p: ReturnType<typeof party>['p']; view: ShrineView; log: string[] } {
  const { g, p } = party(1);
  const s = g.s;
  [s.x, s.y] = data.exe.places[SHRINE_OF_HONOR - 1];
  s.runes = 0xff;
  s.moves = 250;
  s.lastMeditation = 0;
  for (const m of t.mantras) g.words.add(m.toLowerCase());
  const log: string[] = [];
  const view: ShrineView = {
    say: (text) => void log.push(text),
    panel: () => {},
    show: () => {},
    draw: () => {},
  };
  return { g, p, view, log };
}
const mantra = (v: number): string => t.mantras[v].charAt(0).toUpperCase() + t.mantras[v].slice(1).toLowerCase();

describe('karma in the world (Story and Modern)', () => {
  it('pays a virtue’s town first entered, once', () => {
    const { g } = live(party());
    for (let k = 0; k < 2; k++) {
      g.s.location = 0;
      [g.s.x, g.s.y] = data.exe.places[TRINSIC - 1];
      expect(enter(g, () => {})).toBe(true);
    }
    expect(times(g, `d:town:${HONOR}`)).toBe(1);
  });

  it('pays a mantra first heard', () => {
    const { g } = live(party());
    const trinsic = readTalk(data.files.get('TRINSIC.TLK'));
    learnFrom(g, trinsic[11 - 1]!.answer1); // Honor's mantra's lead (karma/sources.ts MANTRA_LEADS)
    expect(g.words.forStub(t.mantras[HONOR], true)).not.toBeNull();
    expect(g.karma.done).toContain(`d:mantra:${HONOR}`);
    learnFrom(g, trinsic[11 - 1]!.answer1);
    expect(times(g, `d:mantra:${HONOR}`)).toBe(1);
  });

  it('tints the words that teach a mantra blue, its deed paid with them, not after', async () => {
    const { g } = live(party());
    const trinsic = readTalk(data.files.get('TRINSIC.TLK'));
    const text = trinsic[11 - 1]!.answer1; // Honor's mantra's lead (karma/sources.ts MANTRA_LEADS)
    g.text.select(2);
    await says(g, text);
    expect(g.karma.done).toContain(`d:mantra:${HONOR}`);
    const first = text.replace(/\s+/g, ' ').trim().split(' ').slice(0, 2).join(' ');
    expect(inkOf(g, first)).toEqual([Colour.virtueUp]);
  });

  it('tints a dungeon’s entry blue the first time: by its mouth, and down the ladder to Hythloth', () => {
    const { g } = live(party());
    g.text.select(2);
    const say = (s: string): void => void g.print(`${s}\n`);
    const name = data.exe.placeNames[DECEIT - 1];
    [g.s.x, g.s.y] = data.exe.places[DECEIT - 1];
    expect(enter(g, say)).toBe(true);
    expect(g.karma.done).toContain(`d:dungeon:${HONESTY}`);
    expect(inkOf(g, name)).toEqual([Colour.virtueUp]);
    const hythloth = live(party()).g;
    hythloth.text.select(2);
    const said: string[] = [];
    intoHythloth(hythloth, (s) => {
      said.push(s);
      hythloth.print(`${s}\n`);
    });
    expect(hythloth.karma.done).toContain('d:dungeon:7');
    expect(inkOf(hythloth, said[0].split(' ')[0])).toEqual([Colour.virtueUp]);
  });

  it('tints a moongate’s first step blue, on a line of its own that no step folds into', () => {
    const { g } = live(party());
    const play = new U4Play(g);
    g.text.select(2);
    const ground = { here: 0, north: 0, south: 0, east: 0x04, west: 0 };
    play.around = () => ground;
    const stepEast = (gate: boolean): void => {
      ground.east = gate ? GATE_OPEN : 0x04;
      g.text.moving = true;
      expect(move(play, 'E')).toBe('moved');
      g.text.endTurn();
    };
    [g.s.trammel, g.s.felucca] = [0, 3];
    stepEast(false);
    stepEast(true);
    stepEast(false);
    expect(g.karma.done).toContain('a:gate:3');
    expect(inkOf(g, 'East')).toEqual([Colour.brightWhite, Colour.virtueUp, Colour.brightWhite]);
  });

  it('pays a shrine’s entry, its first cycle and visions, and atones 6 a cycle of the virtue’s own debt', async () => {
    const { g, p, view } = live(atShrine());
    g.karma.debt[HONOR] = { townChest: 19 };
    steps(g, p, ['Honor', '3', ...Array<string>(3).fill(mantra(HONOR)), Pad.A, Pad.A]);
    await shrine(g, view, SHRINE_OF_HONOR);
    expect(g.karma.done).toEqual(expect.arrayContaining([`d:shrine:${HONOR}`, `a:shrine:${HONOR}`, `d:vision1:${HONOR}`]));
    expect(g.karma.done).not.toContain(`d:vision2:${HONOR}`);
    expect(owed(g, HONOR)).toBeCloseTo(1);
    // A second meditation, another vision: the second vision's deed.
    g.s.moves += 100;
    steps(g, p, ['Honor', '1', mantra(HONOR), Pad.A, Pad.A]);
    await shrine(g, view, SHRINE_OF_HONOR);
    expect(g.karma.done).toContain(`d:vision2:${HONOR}`);
    expect(owed(g, HONOR)).toBe(0);
    expect(times(g, `a:shrine:${HONOR}`)).toBe(1);
  });

  it('atones an elevated virtue’s debt without losing its Eighth; a weary party pays nothing', async () => {
    const { g, p, view, log } = live(atShrine());
    g.karma.debt[HONOR] = { townChest: 10 };
    elevate(g, HONOR);
    steps(g, p, ['Honor', '1', mantra(HONOR), Pad.A, Pad.A]);
    await shrine(g, view, SHRINE_OF_HONOR);
    expect(owed(g, HONOR)).toBeCloseTo(4);
    expect(g.karma.elevated[HONOR]).toBe(true);
    expect(g.s.karma[HONOR]).toBe(0);
    expect(log).not.toContain(t.lines.lostEighth);
    // Weary: 1985's rest between meditations stays, and pays nothing.
    const done = g.karma.done.length;
    expect(g.s.lastMeditation).toBe(hundred(g.s));
    steps(g, p, ['Honor', '3']);
    await shrine(g, view, SHRINE_OF_HONOR);
    expect(owed(g, HONOR)).toBeCloseTo(4);
    expect(g.karma.done.length).toBe(done);
  });

  it('costs nothing of Story’s meters for a wrong mantra (Classic’s deed stays)', async () => {
    const { g, p, view } = live(atShrine());
    const meters = liveMeters(g);
    const classic = g.s.karma[SPIRITUALITY];
    steps(g, p, ['Honor', '1', mantra(HONESTY)]);
    await shrine(g, view, SHRINE_OF_HONOR);
    const after = liveMeters(g);
    expect(after).toEqual(meters.map((m, v) => (v === HONOR ? after[HONOR] : m)));
    expect(after[SPIRITUALITY]).toBe(meters[SPIRITUALITY]);
    expect(g.s.karma[SPIRITUALITY]).toBe(classic - 3);
  });

  it('pays the rune of Honor found: its deed and the find', async () => {
    const { g, p, said } = live(party());
    p.next = () => K.Space; // the rune's picture, held till a key (search.ts)
    [g.s.x, g.s.y] = data.exe.places[TRINSIC - 1];
    enter(g, () => {});
    const row = data.exe.items.search.finds.find((f) => f.what === 'rune' && f.place === TRINSIC)!;
    [g.s.x, g.s.y] = [row.x, row.y];
    const view: SearchView = { say: (s) => void said.push(s), panel: () => {}, draw: () => {} };
    await search(g, view);
    expect(said.at(-2)).toContain(data.exe.names[151 + HONOR]);
    expect(said.at(-1)).toBe('+10 XP'); // experience for the quest (questXp.ts)
    expect(g.karma.done).toEqual(expect.arrayContaining([`d:rune:${HONOR}`, `d:find:rune${HONOR}`]));
  });

  it('pays a dungeon first entered and each level first reached, once', () => {
    const { g, said } = live(inDungeon(DECEIT));
    expect(g.karma.done).toContain(`d:dungeon:${HONESTY}`);
    const say = (s: string): void => void said.push(s);
    for (let k = 0; k < 2; k++) {
      g.s.z = 1;
      setCell(g, 1, g.s.x, g.s.y, 0x20);
      expect(descend(g, say)).toBe(true);
    }
    expect(g.s.z).toBe(2);
    expect(times(g, 'd:depth:0:3')).toBe(1);
    // The first torch lit below.
    g.s.torches = 2;
    ignite(g, say);
    ignite(g, say);
    expect(times(g, 'a:torch')).toBe(1);
  });

  it('adds 5 to the skull’s mark each time it is held aloft; cast into the Abyss, the mark lifted and the deed paid', async () => {
    const { g, said } = live(party());
    g.s.items = SKULL;
    const view: UseView = { say: (s) => void said.push(s), panel: () => {}, draw: () => {} };
    await useItem(g, view, 'skull');
    expect(g.karma.mark).toBe(5);
    await useItem(g, view, 'skull');
    expect(g.karma.mark).toBe(10);
    [g.s.x, g.s.y] = ABYSS_MOUTH;
    await useItem(g, view, 'skull');
    expect(g.karma.mark).toBe(0);
    expect(g.karma.done).toContain('d:skull');
    expect(g.karma.done).not.toContain('a:judeKept');
  });

  it('breaks Jude’s promise once with the skull aloft; keeps it with the skull cast', async () => {
    const broken = live(party());
    pay(broken.g, 'w:9.6', () => {});
    broken.g.s.items = SKULL;
    const view: UseView = { say: () => {}, panel: () => {}, draw: () => {} };
    await useItem(broken.g, view, 'skull');
    await useItem(broken.g, view, 'skull');
    expect(broken.g.karma.debt[HONOR]).toEqual({ judeBroken: 20 });
    [broken.g.s.x, broken.g.s.y] = ABYSS_MOUTH;
    await useItem(broken.g, view, 'skull');
    expect(broken.g.karma.done).not.toContain('a:judeKept');
    const kept = live(party());
    pay(kept.g, 'w:9.6', () => {});
    kept.g.s.items = SKULL;
    [kept.g.s.x, kept.g.s.y] = ABYSS_MOUTH;
    await useItem(kept.g, view, 'skull');
    expect(kept.g.karma.done).toEqual(expect.arrayContaining(['d:skull', 'a:judeKept']));
    expect(kept.g.karma.debt[HONOR]).toEqual({});
  });

  it('pays a spell first cast, and a first Cure on another member', async () => {
    const { g, view } = live(party(2));
    g.s.members[1].status = 'P';
    g.s.mixtures[SP.Cure] = 1;
    expect(SP.Cure).toBe(2);
    expect(await castSpell(g, view, 0, SP.Cure, 1)).toBe('cast');
    expect(g.s.members[1].status).toBe('G');
    expect(g.karma.done).toEqual(expect.arrayContaining(['a:curedOther', 'a:spell:2']));
  });

  it('pays a Heal on another and a companion raised', async () => {
    const { g, view } = live(party(2));
    g.s.members[1].hp = 10;
    g.s.mixtures[SP.Heal] = 1;
    await castSpell(g, view, 0, SP.Heal, 1);
    expect(g.karma.done).toEqual(expect.arrayContaining(['a:healedOther', `a:spell:${SP.Heal}`]));
    g.s.members[1].status = 'D';
    g.s.members[0].mp = 60;
    g.s.mixtures[SP.Resurrect] = 1;
    await castSpell(g, view, 0, SP.Resurrect, 1);
    expect(g.karma.done).toEqual(expect.arrayContaining(['a:raised', `a:spell:${SP.Resurrect}`]));
  });

  it('pays each reagent of a successful mix, once', async () => {
    const { g, p } = live(party());
    g.inPlay = true;
    const [ASH, GINSENG, MOSS] = [0, 1, 4];
    for (let k = 0; k < 2; k++) {
      [g.s.reagents[ASH], g.s.reagents[GINSENG], g.s.reagents[MOSS]] = [1, 1, 1];
      steps(g, p, [Pad.A, 'Mix', `Quickness x${k}`, K.Up, Pad.A, Pad.B]);
      await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
      expect(g.s.mixtures[SP.Quickness]).toBe(k + 1);
    }
    for (const r of [ASH, GINSENG, MOSS]) expect(times(g, `a:mix:${r}`)).toBe(1);
    expect(g.karma.done).not.toContain('a:mix:2');
  });

  it('pays a moongate travelled, once a gate', () => {
    const { g } = live(party());
    const play = new U4Play(g);
    play.around = () => ({ here: 0, north: 0, south: 0, east: GATE_OPEN, west: 0 });
    for (const phase of [3, 3, 5]) {
      [g.s.trammel, g.s.felucca] = [0, phase];
      expect(move(play, 'E')).toBe('moved');
      expect([g.s.x, g.s.y]).toEqual(data.exe.moongates[phase]);
    }
    expect([times(g, 'a:gate:3'), times(g, 'a:gate:5')]).toEqual([1, 1]);
  });

  it('pays a gem first peered into', async () => {
    const { g, p } = live(party());
    g.s.gems = 2;
    p.keys.push(Pad.A, Pad.A);
    await peer(g, { draw: () => {} }, () => {});
    expect(g.karma.done).toContain('a:peer');
  });

  it('says which levels Lord British raised', () => {
    const { g } = party(2);
    g.s.members[0].xp = 450; // level 4
    g.s.members[0].maxHp = 100;
    g.s.members[1].xp = 0;
    g.s.members[1].maxHp = 100;
    const raised = levelUp(g.s, () => 0);
    expect(raised.map((r) => r.levels)).toEqual([[2, 3, 4]]);
  });

  it('charges a town’s chest, and nothing more where an asker of intent was answered (role play alone)', () => {
    const { g, said } = live(party());
    [g.s.x, g.s.y] = data.exe.places[PAWS - 1];
    enter(g, () => {});
    [g.s.x, g.s.y] = [10, 10];
    const say = (s: string): void => void said.push(s);
    g.town!.map[10 * 32 + 10] = CHEST;
    openChest(g, 0, say);
    expect([owed(g, HONESTY), owed(g, JUSTICE), owed(g, HONOR)]).toEqual([6, 6, 6]);
    expect(g.karma.debt[HONESTY]).toEqual({ townChest: 6 });
    expect(g.karma.counts.townChests).toBe(1);
    g.town!.map[10 * 32 + 10] = CHEST;
    openChest(g, 0, say);
    expect([owed(g, HONESTY), owed(g, JUSTICE), owed(g, HONOR)]).toEqual([12, 12, 12]);
    expect(g.karma.counts.townChests).toBe(2);
  });

  it('tints a town’s chest’s words red, and a find’s blue', async () => {
    const { g, p } = live(party());
    p.next = () => K.Space; // the rune's picture, held till a key (search.ts)
    [g.s.x, g.s.y] = data.exe.places[PAWS - 1];
    enter(g, () => {});
    [g.s.x, g.s.y] = [10, 10];
    g.town!.map[10 * 32 + 10] = CHEST;
    g.text.select(2);
    const say = (s: string): void => void g.print(`${s}\n`);
    openChest(g, 0, say);
    expect(inkOf(g, 'The Chest Holds:')).toEqual([Colour.virtueDown]);
    const row = data.exe.items.search.finds.find((f) => f.what === 'rune' && f.place === PAWS)!;
    [g.s.x, g.s.y] = [row.x, row.y];
    await search(g, { say, panel: () => {}, draw: () => {} });
    expect(inkOf(g, 'You find...')).toEqual([Colour.virtueUp]);
  });

  it('belies no confession where none was made', () => {
    const { g } = live(party());
    [g.s.x, g.s.y] = data.exe.places[PAWS - 1];
    enter(g, () => {});
    [g.s.x, g.s.y] = [10, 10];
    g.town!.map[10 * 32 + 10] = CHEST;
    openChest(g, 0, () => {});
    expect(g.karma.debt[HONESTY]).toEqual({ townChest: 6 });
  });

  it('pays Humility’s mantra, heard only turned about (Magincia’s ghost)', () => {
    const { g } = live(party());
    const magincia = readTalk(data.files.get('MAGINCIA.TLK'));
    learnFrom(g, magincia[5 - 1]!.answer2); // Humility's mantra's lead (karma/sources.ts MANTRA_LEADS)
    expect(g.words.forStub(t.mantras[TURNED_MANTRA], true)).toBeNull();
    expect(g.words.forStub(turnedMantra(data), true)).not.toBeNull();
    expect(g.karma.done).toContain(`d:mantra:${TURNED_MANTRA}`);
  });

  it('asks Story before Cast Open on a town’s chest would lose an Eighth: No spends nothing', async () => {
    for (const answer of ['No', 'Yes, lose it']) {
      const { g, p, view } = live(party());
      [g.s.x, g.s.y] = data.exe.places[PAWS - 1];
      enter(g, () => {});
      [g.s.x, g.s.y] = [10, 10];
      g.town!.map[10 * 32 + 10] = CHEST;
      elevate(g, HONESTY);
      g.s.mixtures[SP.Open] = 1;
      const mp = g.s.members[0].mp;
      const asked: string[] = [];
      const keys = [answer];
      steps(g, p, keys);
      const next = p.next;
      p.next = () => {
        if (g.menuShown) asked.push(g.menuShown.title);
        return next?.();
      };
      const cast = await castSpell(g, view, 0, SP.Open);
      expect(asked).toContain('Lose an Eighth?');
      if (answer === 'No') {
        expect(cast).toBe('unasked');
        expect([g.s.mixtures[SP.Open], g.s.members[0].mp]).toEqual([1, mp]);
        expect(g.town!.map[10 * 32 + 10]).toBe(CHEST);
        expect(g.karma.elevated[HONESTY]).toBe(true);
      } else {
        expect(cast).toBe('cast');
        expect(g.town!.map[10 * 32 + 10]).not.toBe(CHEST);
        expect(g.karma.elevated[HONESTY]).toBe(false);
      }
    }
  });

  it("pays a dungeon's deepest level first reached as a Valor action, once (the owner's, 2026-12-18)", () => {
    const { g, said } = live(inDungeon(DECEIT));
    const say = (s: string): void => void said.push(s);
    for (let k = 0; k < 2; k++) {
      g.s.z = 6;
      setCell(g, 6, g.s.x, g.s.y, 0x20);
      expect(descend(g, say)).toBe(true);
    }
    expect(g.s.z).toBe(7); // level 8
    expect(times(g, 'd:depth:0:8')).toBe(1);
    expect(times(g, 'a:deepest:0')).toBe(1);
    // Level 7 is no deepest.
    expect(g.karma.done).not.toContain('a:deepest:1');
  });

  it('pays the dungeon an altar room leads into, and its level reached', () => {
    const { g, said } = live(inDungeon(DECEIT));
    [g.s.z, g.s.x, g.s.y, g.s.facing] = [7, 1, 1, 2]; // Deceit's level 8, room 15: the Altar Room of Truth
    const view: CombatView = { draw: () => {}, say: (s) => void said.push(s), idle: () => {}, panel: () => {} };
    const b = beginRoom(g, (s) => void said.push(s));
    b.foes.fill(null);
    b.party[0] = { x: 10, y: 5, prevX: 10, prevY: 5 };
    stepMember(g, view, 0, 'E');
    endFight(g, view, 'fled');
    expect(g.s.location).toBe(0x16); // Shame: Honor's
    expect(g.karma.done).toEqual(expect.arrayContaining([`d:dungeon:${HONOR}`, 'd:depth:5:8', 'a:deepest:5']));
  });

  /** Honor elevated at 99, its good at the cap: any wrong or mark comes off it and takes the Eighth (the new scale). */
  function onTheEdge(): ReturnType<typeof party> {
    const it = live(party());
    const { g } = it;
    fillVirtue(g, HONOR);
    elevate(g, HONOR);
    return it;
  }

  it('warns at the skull of the Eighth its mark and Jude’s promise broken would take, alone or together (atRiskAll)', async () => {
    const { g, p, said } = onTheEdge();
    expect(g.karma.done).toContain('w:9.6'); // Jude's promise made
    expect(atRisk(g, 'mark')).toEqual([HONOR]);
    expect(atRisk(g, 'judeBroken', 'judeBroken')).toEqual([HONOR]);
    expect(atRiskAll(g, [['mark'], ['judeBroken', 'judeBroken']])).toEqual([HONOR]);
    // At the skull's line, Story asks; No holds it, nothing done.
    g.s.items = SKULL;
    const asked: string[] = [];
    const keys = ['Skull!', 'No'];
    steps(g, p, keys);
    const next = p.next;
    p.next = () => {
      if (g.menuShown) asked.push(g.menuShown.title);
      return next?.();
    };
    await useCommand(g, { say: (s) => void said.push(s), panel: () => {}, draw: () => {} });
    expect(asked).toContain('Lose an Eighth?');
    expect(g.karma.mark).toBe(0);
    expect(g.karma.elevated[HONOR]).toBe(true);
  });
});
