import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { readTown } from '../../src/u4/data/maps.ts';
import { drawVision } from '../../src/u4/game/peer.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { search, somethingHere, type SearchView } from '../../src/u4/game/search.ts';
import { enter } from '../../src/u4/game/town.ts';
import { steps } from './helpers.ts';
import * as speech from '../../src/game/speech.ts';
import { flashFor } from '../../src/u4/game/codexStars.ts';
import { data, memoryStore, party } from './magicHelpers.ts';

beforeEach(memoryStore);
afterEach(() => useStore());

const HONOR = 5;
const BELL = 1 << 4;
const SKULL = 1 << 0;
const CAST_SKULL = 1 << 1;
const BOOK = 1 << 3;
const CANDLE = 1 << 2;
const MANDRAKE = 7;
const NIGHTSHADE = 6;

/** Where the search table puts `what` (the first such square). */
const square = (what: string): { place: number; x: number; y: number } => data.exe.items.search.finds.find((f) => f.what === what)!;

/** A party of one standing on `what`'s square (in its place, entered), the moons new, honor 50; and a view keeping what is said. */
function on(what: string): { g: ReturnType<typeof party>['g']; p: ReturnType<typeof party>['p']; said: string[]; view: SearchView } {
  const { g, p, said } = party();
  const at = square(what);
  if (at.place) {
    [g.s.x, g.s.y] = data.exe.places[at.place - 1];
    enter(g, () => {});
  }
  [g.s.x, g.s.y] = [at.x, at.y];
  [g.s.trammel, g.s.felucca] = [0, 0];
  g.s.karma.fill(50);
  g.s.moves = 0x1234;
  g.s.lastFound = 0;
  g.s.members[0].xp = 100;
  const view: SearchView = { say: (t) => void said.push(t), panel: () => {}, draw: () => {} };
  return { g, p, said, view };
}

describe('Search (CMD_Search)', () => {
  // The cap (the owner's, 2026-12-19): 1985's finds stop at 6400 in every rule set; an old save's more is kept.
  it('stops a find’s experience at 6400, and keeps an old save’s more, in every rule set', async () => {
    for (const rules of ['classic', 'modern'] as const)
      for (const [from, to] of [
        [6200, 6400],
        [9999, 9999],
      ]) {
        const { g, view } = on('bell');
        g.options.rules = rules;
        g.s.members[0].xp = from;
        expect(await search(g, view)).toBe(true);
        expect(g.s.items & BELL).toBe(BELL);
        expect([rules, g.s.members[0].xp]).toEqual([rules, to]);
      }
  });

  it('finds nothing where nothing is', async () => {
    const { g, said, view } = on('bell');
    g.s.x++;
    expect(await search(g, view)).toBe(true);
    expect(said).toEqual(['Search...', 'Nothing Here!']);
  });

  it('finds the bell by controller alone, once: honor 5, 400 experience', async () => {
    const { g, p } = on('bell');
    g.inPlay = true;
    g.options.dialog = 'log'; // the find's words the log's (Play's box: below)
    g.s.gems = 1; // (the bar steps over a grey line: none on the way to Search, now near the foot)
    steps(g, p, [Pad.A, 'Search', Pad.A, 'Search']);
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    // (The log's window wraps the words: read as one line.)
    expect(p.log.replace(/\s+/g, ' ')).toMatch(/Search\.\.\. You find\.\.\. The Bell of Courage! .*Search\.\.\. Nothing Here!/);
    expect(g.s.items & BELL).toBe(BELL);
    expect(g.s.karma[HONOR]).toBe(55); // Classic's honor 5, in every mode
    expect(g.s.members[0].xp).toBe(500);
    // And by the keyboard's S, the horn's.
    const horn = on('horn');
    horn.g.inPlay = true;
    horn.g.options.dialog = 'log';
    horn.g.options.input = 'letters';
    horn.p.keys.push(0x53);
    await expect(new U4Play(horn.g).run()).rejects.toThrow(/ran out of keys/);
    expect(horn.p.log).toMatch(/A Silver Horn!/);
    expect(horn.g.s.items & (1 << 8)).toBeTruthy();
  });

  it('puts Search first in the menu where something lies, and not once it is found (the owner’s, as Ultima V)', async () => {
    const { g, p } = on('bell');
    g.inPlay = true;
    g.options.dialog = 'log';
    let first: string[] = [];
    steps(g, p, [Pad.A, 'Search', Pad.A]);
    const next = p.next!;
    p.next = () => {
      const k = next();
      if (g.menuShown) first.push(g.menuShown.labels[0]);
      return k;
    };
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    first = [...new Set(first)];
    expect(first[0]).toBe('Search');
    expect(first.at(-1)).not.toBe('Search');
    expect(somethingHere(g)).toBe(false);
  });

  it('finds mandrake and nightshade only at the new moons, once a tier, and drops what passes 99 (Classic; stock.test for Story and Modern)', async () => {
    const { g, said, view } = on('mandrake');
    g.options.rules = 'classic';
    g.s.trammel = 1;
    await search(g, view);
    expect(said.at(-1)).toBe('Nothing Here!');
    g.s.trammel = 0;
    g.s.reagents[MANDRAKE] = 95;
    said.length = 0;
    await search(g, view);
    expect(said).toEqual(['Search...', 'You find...', 'Mandrake Root!', 'Dropped some!']);
    expect(g.s.reagents[MANDRAKE]).toBe(99);
    expect(g.s.lastFound).toBe(0x1234 & 0xf0);
    // Again in the same sixteen moves (moves & 0xF0): nothing; in the next, more.
    said.length = 0;
    await search(g, view);
    expect(said.at(-1)).toBe('Nothing Here!');
    g.s.moves += 16;
    g.s.reagents[MANDRAKE] = 10;
    await search(g, view);
    expect(g.s.reagents[MANDRAKE]).toBeGreaterThanOrEqual(12);
    expect(g.s.reagents[MANDRAKE]).toBeLessThanOrEqual(19);
    const n = on('nightshade');
    await search(n.g, n.view);
    expect(n.said).toContain('Nightshade!');
    expect(n.g.s.reagents[NIGHTSHADE]).toBeGreaterThanOrEqual(2);
  });

  it('keeps the reagents’ cooldown for the reagents alone', async () => {
    // The bell found in the same sixteen moves leaves the mandrake to be found (both 1985 versions set it for any find).
    const bell = on('bell');
    await search(bell.g, bell.view);
    expect(bell.g.s.lastFound).toBe(0);
    const { g, said, view } = on('mandrake');
    g.s.lastFound = 0x40;
    g.s.moves = 0x1234; // its tier 0x30: not the bell's
    await search(g, view);
    expect(said).toContain('Mandrake Root!');
  });

  it('finds the skull and the black stone at the new moons only', async () => {
    for (const [what, line] of [
      ['skull', 'The Skull of Mondain the Wizard!'],
      ['blackStone', 'The Black Stone!'],
    ]) {
      const { g, said, view } = on(what);
      g.s.felucca = 3;
      await search(g, view);
      expect(said.at(-1)).toBe('Nothing Here!');
      g.s.felucca = 0;
      await search(g, view);
      expect(said.at(-1)).toBe(line);
    }
    const skull = on('skull');
    skull.g.s.items = CAST_SKULL; // cast into the Abyss: gone for good
    await search(skull.g, skull.view);
    expect(skull.said.at(-1)).toBe('Nothing Here!');
    const found = on('skull');
    await search(found.g, found.view);
    expect(found.g.s.items & SKULL).toBe(SKULL);
    expect(found.g.s.members[0].xp).toBe(500);
    const black = on('blackStone');
    await search(black.g, black.view);
    expect([black.g.s.stones, black.g.s.members[0].xp]).toEqual([0x80, 300]);
    // The white stone, under any moons.
    const white = on('whiteStone');
    white.g.s.trammel = 5;
    await search(white.g, white.view);
    expect(white.said.at(-1)).toBe('The White Stone!');
    expect(white.g.s.stones).toBe(0x40);
  });

  it('finds the runes, the book, the candle in their places', async () => {
    const { g, p, said, view } = on('rune'); // Moonglow's: Honesty
    p.next = () => Pad.A; // Enhanced's rune shown in the view, till a key
    expect(g.s.location).toBe(5);
    await search(g, view);
    expect(said).toEqual(['Search...', 'You find...', 'The rune of Honesty!', '+2 XP']);
    // The quest's 0.02 of a level to each living member first (2 at the second: questXp.ts, Modern), then 1985's 100 to the Avatar.
    expect([g.s.runes, g.s.members[0].xp, g.s.karma[HONOR]]).toEqual([0x01, 202, 55]);
    await search(g, view);
    expect(said.at(-1)).toBe('Nothing Here!');
    // Paws' rune is Humility's (D_2904's last), its bit the eighth.
    const paws = on('rune');
    paws.p.next = () => Pad.A;
    paws.g.s.location = 0;
    [paws.g.s.x, paws.g.s.y] = data.exe.places[12];
    enter(paws.g, () => {});
    [paws.g.s.x, paws.g.s.y] = [0x1d, 0x1d];
    await search(paws.g, paws.view);
    expect(paws.said.slice(-2)).toEqual(['The rune of Humility!', '+2 XP']); // and the quest's experience (questXp.ts)
    expect(paws.g.s.runes).toBe(0x80);
    for (const [what, bit, line] of [
      ['book', BOOK, 'The Book of Truth!'],
      ['candle', CANDLE, 'The Candle of Love!'],
    ] as const) {
      const f = on(what);
      await search(f.g, f.view);
      expect(f.said.at(-1)).toBe(line);
      expect(f.g.s.items).toBe(bit);
    }
    // In Britannia, a town's square finds nothing.
    const out = party();
    [out.g.s.x, out.g.s.y] = [6, 6];
    const said2: string[] = [];
    await search(out.g, { say: (t) => void said2.push(t), panel: () => {}, draw: () => {} });
    expect(said2.at(-1)).toBe('Nothing Here!');
  });

  it('sounds each of the quest’s finds; in Enhanced flashes a rune or stone in its virtue’s colour and the bell, book and candle in their principles’ (the owner’s, 2026-12-14)', async () => {
    for (const retro of [false, true])
      for (const [what, flash] of [
        ['rune', [flashFor(0), false]], // Moonglow's: Honesty
        ['whiteStone', [flashFor(6), false]],
        ['blackStone', ['dark', false]],
        ['bell', [flashFor(10), true]],
        ['book', [flashFor(8), true]],
        ['candle', [flashFor(9), true]],
        ['skull', null],
        ['horn', null],
        ['wheel', null],
        ['mandrake', undefined],
      ] as const) {
        const { g, p, view } = on(what);
        if (retro) g.options.tileSet = 'original';
        const heard: string[] = [];
        const flashes: unknown[] = [];
        p.sound.named = (name) => (heard.push(name), Promise.resolve());
        p.fx.tintFlash = (colour, whole) => void flashes.push([colour, whole]);
        p.next = () => Pad.A; // Enhanced's rune shown, till a key
        await search(g, view);
        const why = `${what} retro ${retro}`;
        expect(heard.includes('questFind'), why).toBe(flash !== undefined);
        expect(flashes, why).toEqual(flash && !retro ? [flash] : []);
      }
  });

  it('shows a rune found in the view in Enhanced, its picture as at an elevation, till a key; Retro’s view untouched (the owner’s, 2026-12-14)', async () => {
    for (const retro of [false, true]) {
      const { g, p, said, view } = on('rune'); // Moonglow's: Honesty
      if (retro) g.options.tileSet = 'original';
      let plotted = 0;
      let drawn = 0;
      let keyAt: [number, number] | null = null;
      g.p.draw.plot = () => void plotted++;
      view.draw = () => void drawn++;
      p.next = () => {
        keyAt ??= [plotted, drawn];
        return Pad.A;
      };
      await search(g, view);
      const why = `retro ${retro}`;
      expect(said, why).toContain('The rune of Honesty!');
      if (retro) expect([plotted, keyAt], why).toEqual([0, null]);
      else {
        expect(keyAt?.[0], why).toBeGreaterThan(50); // the rune's picture in the view when the key is asked for
        expect(keyAt?.[1], why).toBe(0);
        expect(drawn, why).toBeGreaterThan(0); // and the view drawn again after
      }
    }
  });

  it('keeps a rune found under its words in Dialog Play: the box’s redraws the rune, not the map (play-tested 2026-12-14)', async () => {
    const { g, p, view } = on('rune'); // Moonglow's: Honesty
    g.options.dialog = 'play';
    g.inPlay = true;
    let plotted = 0;
    let drawn = 0;
    let keyAt: [number, number] | null = null;
    g.p.draw.plot = () => void plotted++;
    view.draw = () => void drawn++;
    // As play.ts's: the box put up and waiting draws the map again, and goes on animating it.
    speech.useSpeaker(g, { at: () => ({ dx: 0, dy: 0 }), redraw: () => view.draw(), animate: () => () => view.draw() });
    p.next = () => {
      if (speech.boxShown(g) === null) return undefined;
      keyAt ??= [plotted, drawn];
      return Pad.A;
    };
    await search(g, view);
    expect(keyAt?.[0]).toBeGreaterThan(50); // the rune's picture in the view as the box waits
    expect(keyAt?.[1]).toBe(0); // the map not drawn over it
    expect(drawn).toBeGreaterThan(0); // and drawn again after
  });

  it('tells a find in the dialog box in Dialog Play, read with A (the owner’s, 2026-12-14)', async () => {
    const { g, p, said, view } = on('bell');
    g.options.dialog = 'play';
    g.inPlay = true;
    let boxedAtA = false;
    p.next = () => {
      if (speech.boxShown(g) === null) return undefined;
      boxedAtA = true;
      return Pad.A;
    };
    await search(g, view);
    expect(boxedAtA).toBe(true);
    expect(said.join(' ')).not.toContain('Bell');
    expect(speech.boxShown(g)).toBeNull();
    expect(g.s.items & BELL).toBe(BELL);
  });

  it('gives the mystic arms to an Avatar of all eight only', async () => {
    for (const [what, line] of [
      ['mysticArmour', 'Mystic Armour!'],
      ['mysticWeapons', 'Mystic Weapons!'],
    ]) {
      const { g, said, view } = on(what);
      await search(g, view);
      expect(said.at(-1)).toBe('Nothing Here!');
      g.s.karma.fill(0);
      g.karma.elevated.fill(true); // all eight, on both tracks
      await search(g, view);
      expect(said.at(-1)).toBe(line);
      expect(what === 'mysticArmour' ? g.s.armours[7] : g.s.weapons[15]).toBe(8);
      expect(g.s.members[0].xp).toBe(500);
      await search(g, view);
      expect(said.at(-1)).toBe('Nothing Here!');
    }
  });

  it('finds the mystic arms once: those readied count as held (audit A7, a bug of both versions fixed)', async () => {
    for (const what of ['mysticArmour', 'mysticWeapons'] as const) {
      const { g, said, view } = on(what);
      g.s.karma.fill(0);
      g.karma.elevated.fill(true); // all eight, on both tracks
      g.s.size = 2;
      await search(g, view);
      // All eight readied by the party's members: none in stock, yet none to find again.
      const m = g.s.members[1];
      if (what === 'mysticArmour') [g.s.armours[7], m.armour] = [0, 7];
      else [g.s.weapons[15], m.weapon] = [0, 15];
      expect(somethingHere(g)).toBe(false);
      await search(g, view);
      expect(said.at(-1)).toBe('Nothing Here!');
      expect(what === 'mysticArmour' ? g.s.armours[7] : g.s.weapons[15]).toBe(0);
      // Readied by one beyond the party (its size): not the party's.
      g.s.size = 1;
      expect(somethingHere(g)).toBe(true);
    }
  });

  it('turns the telescope’s knob to a place’s map, and B to nothing', async () => {
    const { g, p, said, view } = on('telescope');
    let dots = 0;
    p.draw.plot = () => void dots++;
    // The knob: A-P (1985 marks it no more than that); F, Britain's (D_0824's sixth).
    steps(g, p, ['F', Pad.A]);
    expect(await search(g, view)).toBe(true);
    expect(said).toEqual(['Search...', 'You see a knob on the Telescope marked A-P']);
    expect(g.menuShown).toBeNull();
    expect(dots).toBeGreaterThan(500);
    // The map was Britain's (BRITAIN.ULT), as its own dots count it - not the Lycaeum's.
    const count = (map: Uint8Array): number => {
      let n = 0;
      p.draw.plot = () => void n++;
      drawVision(g, map);
      return n;
    };
    expect(dots).toBe(count(readTown(data.files.get('BRITAIN.ULT')).map));
    expect(dots).not.toBe(count(g.town!.map));
    // B at the knob: nothing, and no turn.
    const back = on('telescope');
    back.p.keys.push(Pad.B);
    expect(await search(back.g, back.view)).toBe(false);
    expect(back.g.s.karma[HONOR]).toBe(50);
  });

  it('keeps the walls of the place it shows on that place’s map, as a gem (Modern and Story); Classic nothing', async () => {
    const BRITAIN = 6; // F on the knob (D_0824's sixth)
    const map = readTown(data.files.get('BRITAIN.ULT')).map;
    const where = (t: (v: number) => boolean): number[] => [...map.keys()].filter((i) => t(map[i]));
    const walls = where((v) => v === 0x7f || v === 0x39);
    const floor = where((v) => v === 0x3e);
    expect(walls.length).toBeGreaterThan(0);
    for (const rules of ['modern', 'story', 'classic'] as const) {
      const { g, p, view } = on('telescope');
      g.options.rules = rules;
      steps(g, p, ['F', Pad.A]);
      await search(g, view);
      const seen = (i: number): boolean => (g.fog.placeSeen(BRITAIN, 0)?.[i] ?? 0) !== 0;
      expect(walls.every(seen), rules).toBe(rules !== 'classic');
      expect(floor.some(seen), rules).toBe(false);
    }
  });

  it('searches from the balloon aloft, as the Apple II', async () => {
    const { g, said, view } = on('wheel');
    [g.s.transport, g.s.flying] = [0x18, 1];
    await search(g, view);
    expect(said.at(-1)).toBe('The Wheel from the H.M.S. Cape!');
  });
});
