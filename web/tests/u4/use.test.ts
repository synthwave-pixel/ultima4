import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { K, Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { auraIs, auraSign, setAura } from '../../src/u4/game/aura.ts';
import { beginBattle } from '../../src/u4/game/battle.ts';
import { fight, type CombatView } from '../../src/u4/game/combat.ts';
import { move, type MoveWorld } from '../../src/u4/game/move.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { enter } from '../../src/u4/game/town.ts';
import { ABYSS_MOUTH, useCommand, type UseView } from '../../src/u4/game/use.ts';
import { SKULL_FLASH } from '../../src/u4/game/questShow.ts';
import { flashFor } from '../../src/u4/game/codexStars.ts';
import { afterStep } from '../../src/u4/game/wanderers.ts';
import { steps } from './helpers.ts';
import * as speech from '../../src/game/speech.ts';
import { data, memoryStore, party } from './magicHelpers.ts';

beforeEach(memoryStore);
afterEach(() => useStore());

const ST = { skull: 0, castSkull: 1, candle: 2, book: 3, bell: 4, keyC: 5, keyL: 6, keyT: 7, horn: 8, wheel: 9 };
const USED = { candle: 10, book: 11, bell: 12 };
const bit = (n: number): number => 1 << n;

/** A party of one in Britannia holding `items`, its karma 50; a view keeping what is said. */
function holding(items: number): { g: ReturnType<typeof party>['g']; p: ReturnType<typeof party>['p']; said: string[]; view: UseView } {
  const { g, p, said } = party();
  g.s.items = items;
  g.s.karma.fill(50);
  const view: UseView = { say: (t) => void said.push(t), panel: () => {}, draw: () => {} };
  return { g, p, said, view };
}

describe('Use (CMD_Use)', () => {
  it('lists what is held, and uses nothing on B', async () => {
    const { g, p, said, view } = holding(bit(ST.bell) | bit(ST.horn) | bit(ST.keyT) | bit(ST.keyL));
    g.s.stones = 0x81;
    p.keys.push(Pad.B);
    expect(await useCommand(g, view)).toBe(false);
    // D_0434's words, one line a thing held: the stones and the key's parts in the plural where more than one.
    expect(g.menuShown).toBeNull();
    expect(said).toEqual([]);
    const shown: string[][] = [];
    p.next = () => {
      shown.push(g.menuShown!.labels);
      return Pad.B;
    };
    await useCommand(g, view);
    expect(shown[0]).toEqual(['Stones', 'Bell', 'Keys', 'Horn']);
    expect(g.s.items).toBe(bit(ST.bell) | bit(ST.horn) | bit(ST.keyT) | bit(ST.keyL));
    // By controller alone from A's menu, B: nothing said, no turn passed.
    const pad = holding(bit(ST.bell));
    pad.g.inPlay = true;
    const moves = pad.g.s.moves;
    steps(pad.g, pad.p, [Pad.A, 'Use', Pad.B]);
    await expect(new U4Play(pad.g).run()).rejects.toThrow(/ran out of keys/);
    expect(pad.g.s.moves).toBe(moves);
    // Nothing held: no Use on A's menu.
    const none = holding(0);
    none.g.inPlay = true;
    none.p.keys.push(Pad.A);
    await expect(new U4Play(none.g).run()).rejects.toThrow(/ran out of keys/);
    expect(none.g.menuShown!.labels).not.toContain('Use');
  });

  it('rings the bell, reads the book and lights the candle at the Abyss’s mouth, in order', async () => {
    expect(ABYSS_MOUTH).toEqual(data.exe.places[23]); // the Abyss's square (place 24): 0xE9, 0xE9
    const { g, p, said, view } = holding(bit(ST.bell) | bit(ST.book) | bit(ST.candle));
    steps(g, p, ['Book']);
    await useCommand(g, view);
    expect(said).toEqual(['Use which item: book', 'Hmm...No effect!']); // not here
    [g.s.x, g.s.y] = ABYSS_MOUTH;
    for (const [word, line, used] of [
      ['Candle', 'Hmm...No effect!', 0], // the book not read yet
      ['Book', 'Hmm...No effect!', 0], // the bell not rung yet
      ['Bell', 'The Bell rings on and on!', bit(USED.bell)],
      ['Book', 'The words resonate with the ringing!', bit(USED.bell) | bit(USED.book)],
      ['Candle', 'As you light the Candle the Earth Trembles!', bit(USED.bell) | bit(USED.book) | bit(USED.candle)],
    ] as const) {
      said.length = 0;
      steps(g, p, [word]);
      await useCommand(g, view);
      expect(said.at(-1)).toBe(line);
      expect(g.s.items >> 10).toBe(used >> 10);
    }
    // Kept: the bell, book and candle are not spent.
    expect(g.s.items & 0x1c).toBe(0x1c);
  });

  it('keeps the daemons away after a step in play too (afterStep, C_27D9), while the horn sounds', () => {
    const { g } = holding(bit(ST.horn));
    setAura(g, 'H', 10);
    [g.s.x, g.s.y] = [0xe7, 0xd5];
    afterStep(g, 'S');
    expect(g.monsters.baseTile.slice(0, 8).every((t) => t === 0)).toBe(true);
    setAura(g, 'H', 0);
    afterStep(g, 'S');
    expect(g.monsters.baseTile.slice(0, 8).every((t) => t === 0xf0)).toBe(true);
  });

  it('sounds the horn for ten turns, and the daemons stay away', async () => {
    const { g, p, said, view } = holding(bit(ST.horn));
    steps(g, p, ['Horn']);
    await useCommand(g, view);
    expect(said.at(-1)).toBe('The Horn sounds an eerie tone!');
    expect(auraIs(g, 'H')).toBe(true);
    expect(g.aura.turns).toBe(10);
    expect(auraSign(g)).toBe(1); // spell_sta 1
    // South onto the Isle of Deeds' way (C_2C8A): no daemons while it sounds (C_27D9); with it silent, eight.
    const world = (horn: boolean): MoveWorld => ({
      p: g.s,
      npcs: g.monsters,
      around: () => ({ here: 4, north: 4, south: 4, east: 4, west: 4 }),
      wind: 0,
      gallop: false,
      shipX: 0,
      shipY: 0,
      gates: data.exe.moongates,
      rand: () => 1,
      say: () => {},
      tick: () => {},
      hornSounding: horn,
    });
    [g.s.x, g.s.y] = [0xe7, 0xd4];
    move(world(true), 'S');
    expect(g.monsters.baseTile.slice(0, 8).every((t) => t === 0)).toBe(true);
    [g.s.x, g.s.y] = [0xe7, 0xd4];
    move(world(false), 'S');
    expect(g.monsters.baseTile.slice(0, 8).every((t) => t === 0xf0)).toBe(true);
    // In a town, no effect.
    const town = holding(bit(ST.horn));
    [town.g.s.x, town.g.s.y] = data.exe.places[5];
    enter(town.g, () => {});
    steps(town.g, town.p, ['Horn']);
    await useCommand(town.g, town.view);
    expect(town.said.at(-1)).toBe('Hmm...No effect!');
    expect(auraIs(town.g, 'H')).toBe(false);
  });

  it('sounds the horn blown and the wheel mounted, and nothing where they have no effect (the owner’s, 2026-12-14)', async () => {
    const { g, p, view } = holding(bit(ST.horn) | bit(ST.wheel));
    const heard: string[] = [];
    p.sound.named = (name) => (heard.push(name), Promise.resolve());
    steps(g, p, ['Wheel']); // on foot: no effect
    await useCommand(g, view);
    steps(g, p, ['Horn']);
    await useCommand(g, view);
    [g.s.transport, g.s.hull] = [0x12, 50];
    steps(g, p, ['Wheel']);
    await useCommand(g, view);
    expect(heard.filter((n) => n === 'hornBlown' || n === 'wheelMounted')).toEqual(['hornBlown', 'wheelMounted']);
  });

  it('mounts the wheel aboard ship at a hull of 50', async () => {
    const { g, p, said, view } = holding(bit(ST.wheel));
    steps(g, p, ['Wheel']);
    await useCommand(g, view);
    expect(said.at(-1)).toBe('Hmm...No effect!'); // on foot
    [g.s.transport, g.s.hull] = [0x12, 49];
    steps(g, p, ['Wheel']);
    await useCommand(g, view);
    expect(said.at(-1)).toBe('Hmm...No effect!'); // the hull not whole
    g.s.hull = 50;
    steps(g, p, ['Wheel']);
    await useCommand(g, view);
    expect(said.at(-1)).toBe('Once mounted, the Wheel glows with a blue light!');
    expect(g.s.hull).toBe(99);
  });

  it('holds the skull aloft: the creatures gone, karma 5 down, the skull kept', async () => {
    const { g, p, said, view } = holding(bit(ST.skull));
    const n = g.monsters;
    for (const i of [0, 3, 7, 8, 20]) [n.tile[i], n.baseTile[i], n.x[i], n.y[i]] = [0xa0, 0xa0, 80, 100];
    n.baseTile[20] = n.tile[20] = 0x10; // a ship, a thing (8-31): kept
    g.options.rules = 'classic'; // 1985's numbers
    g.s.karma[2] = 0; // an Eighth (Valor's) lost
    // Its line says so: it costs karma (Ultima V's port), "Skull!" away from the Abyss.
    let label = '';
    p.next = () => {
      label = g.menuShown!.labels[0];
      return Pad.A;
    };
    await useCommand(g, view);
    expect(label).toBe('Skull!');
    expect(said).toEqual(['Use which item: skull', 'You hold the evil Skull of Mondain the Wizard aloft....', 'Thou hast lost an Eighth!']);
    expect([n.baseTile[0], n.baseTile[3], n.baseTile[7], n.baseTile[8], n.baseTile[20]]).toEqual([0, 0, 0, 0xa0, 0x10]);
    expect(g.s.karma).toEqual([45, 45, 94, 45, 45, 45, 45, 45]);
    expect(g.s.items & bit(ST.skull)).toBe(bit(ST.skull)); // the Apple II's: kept
    // In a town, everyone but Lord British.
    const town = holding(bit(ST.skull));
    [town.g.s.x, town.g.s.y] = data.exe.places[5];
    enter(town.g, () => {});
    town.g.monsters.baseTile[5] = town.g.monsters.tile[5] = 0x5e; // Lord British, come to Britain
    expect([...town.g.monsters.baseTile].filter((t) => t !== 0).length).toBeGreaterThan(10);
    steps(town.g, town.p, ['Skull!']);
    await useCommand(town.g, town.view);
    const left = [...town.g.monsters.baseTile].filter((t) => t !== 0);
    expect(left).toEqual([0x5e]);
  });

  it('shakes the view as 1985 did: once for the candle lit, three times for the skull cast in or held aloft', async () => {
    const shakes = async (items: number, words: string[], at: [number, number] | null): Promise<number> => {
      const { g, p, view } = holding(items);
      if (at) [g.s.x, g.s.y] = at;
      let steps8 = 0;
      g.p.draw.scroll = () => void steps8++;
      for (const word of words) {
        steps(g, p, [word]);
        await useCommand(g, view);
      }
      await g.sounding;
      return steps8 / 8; // shakefx: up and down four times
    };
    expect(await shakes(bit(ST.bell) | bit(ST.book) | bit(ST.candle), ['Bell', 'Book'], ABYSS_MOUTH)).toBe(0);
    expect(await shakes(bit(ST.bell) | bit(ST.book) | bit(ST.candle), ['Bell', 'Book', 'Candle'], ABYSS_MOUTH)).toBe(1);
    expect(await shakes(bit(ST.skull), ['Skull'], ABYSS_MOUTH)).toBe(3);
    expect(await shakes(bit(ST.skull), ['Skull!'], null)).toBe(3);
  });

  it('sounds the bell, book and candle at the mouth, each flashed in its principle’s colour in Enhanced (the Codex finale’s: Courage, Truth, Love); Retro flashes none (the owner’s, 2026-12-14)', async () => {
    for (const retro of [false, true]) {
      const { g, p, view } = holding(bit(ST.bell) | bit(ST.book) | bit(ST.candle));
      if (retro) g.options.tileSet = 'original';
      [g.s.x, g.s.y] = ABYSS_MOUTH;
      const heard: string[] = [];
      const flashes: [number | 'dark', boolean][] = [];
      p.sound.named = (name) => (heard.push(name), Promise.resolve());
      p.fx.tintFlash = (colour, whole) => void flashes.push([colour, whole]);
      for (const word of ['Book', 'Bell', 'Book', 'Candle']) {
        steps(g, p, [word]);
        await useCommand(g, view);
      }
      await g.sounding;
      expect(
        heard.filter((n) => n !== 'badCommand' && n !== 'failed'),
        `retro ${retro}`,
      ).toEqual(['bellRung', 'bookRead', 'candleLit', 'tremor', 'shakeClicks']);
      expect(flashes, `retro ${retro}`).toEqual(retro ? [] : [10, 8, 9].map((q) => [flashFor(q), true]));
    }
  });

  it('flashes the view purple between the skull’s three shakes in Enhanced; Retro inverts it, as 1985’s Gra_09 (the owner’s, 2026-12-14)', async () => {
    for (const [retro, words, at] of [
      [false, ['Skull'], ABYSS_MOUTH],
      [true, ['Skull'], ABYSS_MOUTH],
      [false, ['Skull!'], null],
    ] as const) {
      const { g, p, view } = holding(bit(ST.skull));
      if (retro) g.options.tileSet = 'original';
      if (at) [g.s.x, g.s.y] = at;
      const seen: string[] = [];
      const heard: string[] = [];
      p.sound.named = (name) => (heard.push(name), Promise.resolve());
      g.p.draw.savePage = () => void seen.push('shake');
      g.p.draw.invert = () => void seen.push('invert');
      p.fx.tintFlash = (colour, whole) => void seen.push(`${colour === SKULL_FLASH ? 'purple' : colour} ${whole ? 'screen' : 'view'}`);
      steps(g, p, [...words]);
      await useCommand(g, view);
      await g.sounding;
      const flash = retro ? 'invert' : 'purple view';
      expect(seen, `${retro} ${words.join()}`).toEqual(['shake', flash, 'shake', flash, 'shake']);
      expect(heard[0] === 'skullCast', `${retro} ${words.join()}`).toBe(at !== null);
    }
    expect(SKULL_FLASH).toBe(0xa850ff);
  });

  it('speaks the bell’s, book’s, candle’s and skull’s lines in the dialog box in Dialog Play, each read with A (the owner’s, 2026-12-14)', async () => {
    const { g, p, said, view } = holding(bit(ST.bell) | bit(ST.book) | bit(ST.candle) | bit(ST.skull));
    g.options.dialog = 'play';
    g.inPlay = true;
    [g.s.x, g.s.y] = ABYSS_MOUTH;
    const lines = g.data.exe.items.use.lines;
    for (const [word, line] of [
      ['Bell', lines.bell],
      ['Book', lines.book],
      ['Candle', lines.candle],
      ['Skull', lines.skullCast],
    ] as const) {
      said.length = 0;
      steps(g, p, [word, Pad.A]);
      const next = p.next;
      let boxedAtA = false;
      p.next = () => {
        const k = next?.();
        if (k === Pad.A && speech.boxShown(g) !== null) boxedAtA = true;
        return k;
      };
      await useCommand(g, view);
      expect(boxedAtA, word).toBe(true);
      expect(said.join(' '), word).not.toContain(line);
      expect(speech.boxShown(g), word).toBeNull();
    }
  });

  it('casts the skull into the Abyss: karma 10 up, gone for good', async () => {
    const { g, p, said, view } = holding(bit(ST.skull));
    [g.s.x, g.s.y] = ABYSS_MOUTH;
    g.s.karma[4] = 0; // an Eighth: stays 0
    steps(g, p, ['Skull']);
    await useCommand(g, view);
    expect(said.at(-1)).toBe('You cast the Skull of Mondain into the Abyss!');
    expect(g.s.karma).toEqual([60, 60, 60, 60, 0, 60, 60, 60]);
    expect(g.s.items).toBe(bit(ST.castSkull));
  });

  it('says No place to Use them! for the stones and the key', async () => {
    const { g, p, said, view } = holding(bit(ST.keyC));
    g.s.stones = 0x01;
    steps(g, p, ['Stone']);
    await useCommand(g, view);
    expect(said).toEqual(['Use which item: stone', 'No place to Use them!']); // and nothing more (the PC's C_01E1 after it)
    said.length = 0;
    steps(g, p, ['Key']);
    await useCommand(g, view);
    expect(said).toEqual(['Use which item: key', 'No place to Use them!']);
  });

  it('uses the skull in a fight: the foes gone but Lord British, the fight won', async () => {
    const { g, p } = holding(bit(ST.skull));
    g.options.input = 'letters';
    beginBattle(g, 0xc0, null); // orcs
    const b = g.battle!;
    b.foes[15] = { tile: 0x5e, base: 0x5e, x: 1, y: 1, prevX: 1, prevY: 1, hp: 255, asleep: false };
    const said: string[] = [];
    const view: CombatView = { draw: () => {}, say: (t) => void said.push(t), idle: () => {}, panel: () => {} };
    // U, the skull (A on its line): every foe gone but Lord British; then his fight goes on (B flees him no more...).
    p.keys.push(0x55, Pad.A);
    await expect(fight(g, view, async () => {})).rejects.toThrow(/ran out of keys/);
    expect(said).toContain('You hold the evil Skull of Mondain the Wizard aloft....');
    expect(b.foes.filter((f) => f !== null).map((f) => f.base)).toEqual([0x5e]);
    // Without him, the fight ends won.
    const won = holding(bit(ST.skull));
    won.g.options.input = 'letters';
    beginBattle(won.g, 0xc0, null);
    won.p.keys.push(0x55, Pad.A);
    expect(await fight(won.g, view, async () => {})).toBe('won');
    // From the Commands menu by controller, B leaves the list for the menu: the member's turn not spent.
    const pad = holding(bit(ST.skull));
    beginBattle(pad.g, 0xc0, null);
    steps(pad.g, pad.p, [Pad.A, 'Use', Pad.B, 'Use', 'Skull!']); // B on the list: the Commands menu again (playList.ts BACK)
    expect(await fight(pad.g, view, async () => {})).toBe('won');
    expect(pad.g.s.karma[0]).toBe(45);
  });

  it('says Hmm...No effect! in a town for what works in Britannia', async () => {
    const { g, p, said, view } = holding(bit(ST.bell) | bit(ST.wheel));
    [g.s.x, g.s.y] = data.exe.places[5];
    enter(g, () => {});
    for (const word of ['Bell', 'Wheel']) {
      steps(g, p, [word]);
      await useCommand(g, view);
      expect(said.at(-1)).toBe('Hmm...No effect!');
    }
    // And by the keyboard's U in Britannia.
    const kb = holding(bit(ST.horn));
    kb.g.inPlay = true;
    kb.g.options.input = 'letters';
    kb.p.keys.push(0x55, K.Enter);
    await expect(new U4Play(kb.g).run()).rejects.toThrow(/ran out of keys/);
    expect(kb.p.log.replace(/\s+/g, ' ')).toMatch(/The Horn sounds ?an eerie tone!/); // (its first fifteen letters the log's width)
  });
});
