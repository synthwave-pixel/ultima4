import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { K, Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { ABYSS, EAST, leaveDungeon } from '../../src/u4/game/dungeon.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { syncEighths } from '../../src/u4/game/karma/engine.ts';
import { Colour } from '../../src/ui/colours.ts';
import { enter } from '../../src/u4/game/town.ts';
import { ABYSS_MOUTH, useItem, type UseView } from '../../src/u4/game/use.ts';
import { DECEIT, inDungeon } from './dungeonHelpers.ts';
import { keys } from '../helpers.ts';
import { data, memoryStore, party } from './magicHelpers.ts';
import { script } from './menuScript.ts';
import { u4Effects } from '../../src/u4/audio/effects.ts';

const fx = u4Effects();
import { localSave } from '../../src/game/storage.ts';
import * as speech from '../../src/game/speech.ts';

/**
 * The Great Stygian Abyss (plan 9c): Enter at its mouth (C_3FB9, U4_EXPLO.C) - the bell, book and candle held and
 * used, or "Can't!" - and its altars (C_0311 at location 0x18, U4_USE.C).
 */

beforeEach(memoryStore);
afterEach(() => useStore());

/** U4.H's ST_ bits: the three held, and the three used. */
const HELD = { candle: 2, book: 3, bell: 4 };
const USED = { candle: 10, book: 11, bell: 12 };
const ALL_SIX = Object.values(HELD)
  .concat(Object.values(USED))
  .reduce((a, b) => a | (1 << b), 0);
const THREE_HELD = Object.values(HELD).reduce((a, b) => a | (1 << b), 0);
const ranOut = (play: Promise<unknown>) => expect(play).rejects.toThrow(/ran out of keys/);
/** Played till done, or till the script's keys run out (the eighth altar goes on into the Codex's chamber). */
const endsOrRunsOut = (play: Promise<unknown>): Promise<unknown> =>
  play.catch((e: unknown) => {
    if (!(e instanceof Error && /ran out of keys/.test(e.message))) throw e;
  });
const NAME = data.exe.placeNames[ABYSS - 1];

/** A party of one on foot at the Abyss's mouth holding `items`. */
function atMouth(items: number): ReturnType<typeof party> {
  const it = party();
  [it.g.s.x, it.g.s.y] = ABYSS_MOUTH;
  it.g.s.items = items;
  return it;
}

describe('the mouth (C_3FB9)', () => {
  it('goes in with the six, Can’t! without any one of them', () => {
    for (const bit of [...Object.values(HELD), ...Object.values(USED)]) {
      const { g, said } = atMouth(ALL_SIX & ~(1 << bit));
      expect(
        enter(g, (t) => void said.push(t)),
        `bit ${bit}`,
      ).toBe(false);
      expect(said).toEqual(["Enter Can't!"]);
      expect([g.s.location, g.inDungeon]).toEqual([0, false]);
    }
    const { g, said } = atMouth(ALL_SIX);
    expect(enter(g, (t) => void said.push(t))).toBe(true);
    expect(said.join('\n')).toMatch(new RegExp(`^Enter ${NAME.replace(/[!]/g, '\\$&')}`));
    expect([g.s.location, g.s.x, g.s.y, g.s.z, g.s.facing]).toEqual([ABYSS, 1, 1, 0, EAST]);
    expect([g.s.outX, g.s.outY]).toEqual(ABYSS_MOUTH);
    expect(g.dungeon!.levels[0][1 * 8 + 1]).toBe(0x10); // the ladder up, the way out
    expect(g.journal.entered).toContain(ABYSS);
  });

  it('goes in from lava on the mouth’s square too (TIL_4C falls through to C_3FB9)', () => {
    const { g, said } = atMouth(ALL_SIX);
    g.world[ABYSS_MOUTH[1] * 256 + ABYSS_MOUTH[0]] = 0x4c;
    expect(enter(g, (t) => void said.push(t))).toBe(true);
    expect(g.s.location).toBe(ABYSS);
  });

  it('puts the three’s lines first only at the mouth: the bell held and unrung elsewhere leaves Use in its place', async () => {
    const { g, p } = atMouth(THREE_HELD);
    [g.s.x, g.s.y] = data.exe.places[5]; // Britain's square: Enter first, as anywhere but the mouth
    p.keys.push(Pad.A);
    await ranOut(new U4Play(g).run());
    expect(g.menuShown!.labels[0]).toBe('Enter');
    expect(g.menuShown!.labels).toContain('Use');
  });

  it('goes in on foot only', () => {
    const { g, said } = atMouth(ALL_SIX);
    g.s.transport = 0x14; // a horse
    expect(enter(g, (t) => void said.push(t))).toBe(false);
    expect(said.at(-1)).toBe('Only on foot!');
    expect(g.s.location).toBe(0);
  });

  it('offers Use Bell first and Enter grey (Can’t!) till the three are used, then goes in - by pad alone', async () => {
    const { g, p } = atMouth(THREE_HELD);
    // Each line read with A in Dialog Play's box (the owner's, 2026-12-14), then the commands again.
    const seen = script(g, p, [Pad.A, 'Use Bell', Pad.A, Pad.A, 'Use Book', Pad.A, Pad.A, 'Use Candle', Pad.A, Pad.A, 'Enter']);
    await ranOut(new U4Play(g).run());
    const first = seen.find((m) => m.title === 'Commands')!;
    expect(first.labels[0]).toBe('Use Bell');
    const enterAt = first.labels.indexOf('Enter');
    expect(first.enabled[enterAt]).toBe(false);
    const commands = seen.filter((m) => m.title === 'Commands');
    const last = commands.at(-1)!;
    expect(last.labels[0]).not.toMatch(/^Use/);
    expect(last.enabled[last.labels.indexOf('Enter')]).not.toBe(false);
    expect([g.s.location, g.s.z, g.s.x, g.s.y]).toEqual([ABYSS, 0, 1, 1]);
  });

  it('says Enter Can’t! to E typed without the six, and stays in Britannia', async () => {
    const { g, p } = atMouth(THREE_HELD);
    g.options.input = 'letters';
    p.keys.push(0x45);
    await ranOut(new U4Play(g).run());
    expect(p.log.replace(/\s+/g, ' ')).toContain("Enter Can't!");
    expect(g.s.location).toBe(0);
  });

  it('klimbs out of level 1 to the mouth', async () => {
    const { g, p } = atMouth(ALL_SIX);
    script(g, p, [Pad.A, 'Enter', Pad.A, 'Climb']);
    await ranOut(new U4Play(g).run());
    expect([g.s.location, g.s.x, g.s.y]).toEqual([0, ...ABYSS_MOUTH]);
  });
});

const VIRTUES = data.exe.names.slice(151, 159);
const COLOURS = data.exe.items.stoneColours;
const end = data.exe.end;
/** The log without its spaces (the scroll's wrapping takes a space at each break). */
const log = (p: { log: string }): string => p.log.replace(/\s+/g, '');
/** Whether `text` says each of `lines` (spaces aside), in order. */
function inOrder(text: string, lines: string[]): boolean {
  let at = 0;
  for (const l of lines.map((w) => w.replace(/\s+/g, ''))) {
    at = text.indexOf(l, at);
    if (at < 0) return false;
    at += l.length;
  }
  return true;
}

/** The first altar (0xB0) of level z in the Abyss's file. */
function altarOf(z: number): [number, number] {
  const i = data.files
    .get('ABYSS.DNG')
    .subarray(z * 64, z * 64 + 64)
    .indexOf(0xb0);
  return [i & 7, i >> 3];
}

/** A party of one in the Abyss on level z's altar, every stone held, lit; a view keeping what is said. */
function onAltar(z: number, look: 'remastered' | 'classic' = 'remastered'): ReturnType<typeof party> & { use: UseView } {
  const it = atMouth(ALL_SIX);
  // The classic look's log, 1985's narration in it ("A voice rings out:", "Color:"); Remastered's goes without.
  if (look === 'classic') it.g.options.tileSet = 'original';
  enter(it.g, () => {});
  const s = it.g.s;
  [s.x, s.y] = altarOf(z);
  [s.z, s.stones, s.flying] = [z, 0xff, 99];
  it.said.length = 0;
  const use: UseView = { say: (t) => void it.said.push(t), panel: () => {}, draw: () => {} };
  return { ...it, use };
}

describe('the altars (C_0311 at 0x18)', () => {
  /** Each line the voice's after its narration's colon ("… rings out:", "… says:"). */
  const parts = (line: string): [string, string] => {
    const at = line.indexOf(': ') + 1;
    return [line.slice(0, at), line.slice(at).trim()];
  };
  const flat = (t: string): string => t.replace(/\s+/g, ' ');

  it('has the voice ask in the play area’s box with the Dialog setting’s Play; Remastered without its narration or “Color:” (the owner’s, 2026-12-13)', async () => {
    for (const look of ['remastered', 'classic'] as const) {
      for (const z of [0, 7]) {
        const at = `${look}, level ${z + 1}`;
        const { g, p, said, use } = onAltar(z);
        if (look === 'classic') g.options.tileSet = 'original';
        g.inPlay = true;
        g.options.dialog = 'play';
        const t = g.data.exe.end.altar;
        const question = z === 7 ? `${t.of[z]}?` : `${t.approach}${t.of[z]}?`;
        const boxAt: Record<string, boolean> = {};
        script(g, p, [VIRTUES[z], COLOURS[z]]);
        const next = p.next!;
        p.next = () => {
          const m = g.menuShown;
          if (m) boxAt[m.title] = speech.boxShown(g) !== null;
          return next();
        };
        await endsOrRunsOut(useItem(g, use, 'stones'));
        expect(boxAt, at).toEqual({ Virtue: true, Color: true });
        for (const line of [question, t.useStone]) {
          const [narration, voiced] = parts(line);
          expect(said.includes(narration), at).toBe(look === 'classic');
          expect(said.join(' '), at).not.toContain(voiced);
          expect(flat(p.log), at).toContain(flat(voiced));
        }
        // The list's own title says it: no prompt in the log for it in Remastered.
        expect(said.includes(t.colour), at).toBe(look === 'classic');
        // On into the chamber: the voice's Word question its own, without its narration in Remastered.
        if (z === 7) expect(said.includes(end.codex.voice), at).toBe(look === 'classic');
        expect(speech.boxShown(g), at).toBeNull();
      }
    }
  });

  it('says it all in the log with the Dialog setting’s Log; Remastered without the narration', async () => {
    for (const look of ['remastered', 'classic'] as const) {
      const { g, p, said, use } = onAltar(0);
      if (look === 'classic') g.options.tileSet = 'original';
      g.inPlay = true;
      g.options.dialog = 'log';
      const t = g.data.exe.end.altar;
      const question = `${t.approach}${t.of[0]}?`;
      script(g, p, [VIRTUES[0], COLOURS[0]]);
      await endsOrRunsOut(useItem(g, use, 'stones'));
      const whole = look === 'classic';
      expect(said.slice(0, 2), look).toEqual([whole ? question : parts(question)[1], VIRTUES[0]]);
      expect(said, look).toContain(whole ? t.useStone : parts(t.useStone)[1]);
      expect(said.includes(t.colour), look).toBe(whole);
    }
  });

  it('keeps “Color:” in Remastered where the stone is typed (Keyboard input): the prompt typed after', async () => {
    const { g, p, said, use } = onAltar(0);
    g.inPlay = true;
    g.options.input = 'letters';
    const t = g.data.exe.end.altar;
    p.keys.push(...keys(VIRTUES[0], K.Enter, COLOURS[0], K.Enter));
    await endsOrRunsOut(useItem(g, use, 'stones'));
    expect(said).toContain(t.colour);
    expect(said).not.toContain(parts(t.useStone)[0]);
  });

  it('asks the virtue and the stone in a small box low in the view, two columns, as the Codex asks (the owner’s, 2026-12-13)', async () => {
    for (const z of [0, 7]) {
      const { g, p } = onAltar(z);
      script(g, p, [Pad.A, 'Use stones', VIRTUES[z], COLOURS[z]]);
      const next = p.next!;
      const columns: Record<string, number | undefined> = {};
      p.next = () => {
        const m = g.menuShown;
        if (m && (m.title === 'Virtue' || m.title === 'Color')) columns[m.title] = m.columns;
        return next();
      };
      await ranOut(new U4Play(g).run());
      expect(columns, `level ${z + 1}`).toEqual({ Virtue: 2, Color: 2 });
    }
  });

  it('asks the virtue then the stone, by pad, on every level: the altar a ladder down, a turn spent', async () => {
    for (let z = 0; z < 7; z++) {
      const { g, p } = onAltar(z, 'classic');
      g.options.dialog = 'log'; // the whole exchange the log's (with Play the voice's words are the box's: below)
      const moves = g.s.moves;
      const seen = script(g, p, [Pad.A, 'Use stones', VIRTUES[z], COLOURS[z]]);
      await ranOut(new U4Play(g).run());
      expect(seen[0].labels[0], `level ${z + 1}`).toBe('Use stones');
      expect(seen.find((m) => m.title === 'Virtue')!.labels).toEqual(VIRTUES);
      expect(seen.find((m) => m.title === 'Color')!.labels).toEqual(COLOURS);
      const [x, y] = altarOf(z);
      expect(g.dungeon!.levels[z][y * 8 + x], `level ${z + 1}`).toBe(0x20);
      expect(g.s.moves).toBe(moves + 1);
      const question = `${end.altar.approach}${end.altar.of[z]}?`;
      expect(
        inOrder(log(p), [question, VIRTUES[z], end.altar.useStone, end.altar.colour, COLOURS[z], end.altar.changes]),
        `level ${z + 1}`,
      ).toBe(true);
    }
  });

  it('marks the level’s virtue and stone in Story and Modern, the cursor on each; Classic as 1985 (the owner’s, 2026-12-11)', async () => {
    for (const rules of ['modern', 'story', 'classic'] as const) {
      const z = 3;
      const { g, p } = onAltar(z);
      g.options.rules = rules;
      const inks: Record<string, number | undefined> = {};
      const seen = script(g, p, [Pad.A, 'Use stones', VIRTUES[z], COLOURS[z]]);
      const next = p.next!;
      p.next = () => {
        const m = g.menuShown;
        if (m && (m.title === 'Virtue' || m.title === 'Color') && !(m.title in inks)) {
          const cells = (g.text as unknown as { cells: { ch: string; fg: number; bg: number }[][] }).cells;
          const word = m.title === 'Virtue' ? VIRTUES[z] : COLOURS[z];
          const row = cells.find((r) =>
            r
              .map((c) => c.ch)
              .join('')
              .includes(word),
          )!;
          const c =
            row[
              row
                .map((c) => c.ch)
                .join('')
                .indexOf(word)
            ];
          inks[m.title] = c.fg || c.bg; // (the bar's line inverse: its ink the background)
        }
        return next();
      };
      await ranOut(new U4Play(g).run());
      const marks = rules !== 'classic';
      expect(seen.find((m) => m.title === 'Virtue')!.at, rules).toBe(marks ? z : 0);
      expect(seen.find((m) => m.title === 'Color')!.at, rules).toBe(marks ? z : 0);
      expect(inks.Virtue === Colour.virtueUp && inks.Color === Colour.virtueUp, rules).toBe(marks);
    }
  });

  it('says the virtue and the colour chosen after their questions, as typed words were echoed', async () => {
    const { g, p, said, use } = onAltar(0, 'classic');
    script(g, p, [VIRTUES[0], COLOURS[0]]);
    await useItem(g, use, 'stones');
    const a = end.altar;
    // The altar passed: experience for the quest, 0.03 of a level: 3 at the second (questXp.ts, Modern).
    expect(said).toEqual([`${a.approach}${a.of[0]}?`, VIRTUES[0], a.useStone, a.colour, COLOURS[0], a.changes, '+3 XP']);
  });

  it('tints an altar’s change blue where its deed moves the virtue (Story and Modern)', async () => {
    const { g, p, use, said } = onAltar(0);
    g.options.rules = 'story';
    syncEighths(g);
    g.text.select(2);
    use.say = (t) => {
      said.push(t);
      g.print(`${t}\n`);
    };
    script(g, p, [VIRTUES[0], COLOURS[0]]);
    await useItem(g, use, 'stones');
    expect(g.karma.done).toContain('d:altar:0');
    const cells = (g.text as unknown as { cells: { ch: string; fg: number }[][] }).cells;
    const changes = end.altar.changes.split('\n')[0].slice(0, 12);
    const row = cells.find((r) =>
      r
        .map((c) => c.ch)
        .join('')
        .includes(changes),
    )!;
    const at = row
      .map((c) => c.ch)
      .join('')
      .indexOf(changes);
    expect(row[at].fg).toBe(Colour.virtueUp);
  });

  it('offers no Use stones on an altar with no stone held', async () => {
    const { g, p } = onAltar(0);
    g.s.stones = 0;
    p.keys.push(Pad.A);
    await ranOut(new U4Play(g).run());
    expect(g.menuShown!.labels).not.toContain('Use stones');
  });

  it('spends the turn for B at the stone’s menu reached from A’s menu', async () => {
    const { g, p } = onAltar(0);
    const moves = g.s.moves;
    script(g, p, [Pad.A, 'Use stones', VIRTUES[0], Pad.B]);
    await ranOut(new U4Play(g).run());
    expect(g.s.moves).toBe(moves + 1);
    const [x, y] = altarOf(0);
    expect(g.dungeon!.levels[0][y * 8 + x]).toBe(0xb0);
  });

  it('offers only the stones held', async () => {
    const { g, p, use } = onAltar(0);
    g.s.stones = 0b101; // blue, red
    const seen = script(g, p, [VIRTUES[0], Pad.B]);
    await useItem(g, use, 'stones');
    expect(seen.find((m) => m.title === 'Color')!.labels).toEqual([COLOURS[0], COLOURS[2]]);
  });

  it('says No effect for a wrong virtue or stone, and nothing for B - a turn spent all the same', async () => {
    const noEffect = data.exe.items.use.lines.noEffect;
    const wrongVirtue = onAltar(0);
    script(wrongVirtue.g, wrongVirtue.p, [VIRTUES[1]]);
    await useItem(wrongVirtue.g, wrongVirtue.use, 'stones');
    expect(wrongVirtue.said.at(-1)).toBe(noEffect);
    expect(wrongVirtue.said).not.toContain(end.altar.useStone);
    const wrongStone = onAltar(0);
    script(wrongStone.g, wrongStone.p, [VIRTUES[0], COLOURS[1]]);
    await useItem(wrongStone.g, wrongStone.use, 'stones');
    expect(wrongStone.said.at(-1)).toBe(noEffect);
    for (const keysIn of [[Pad.B], [VIRTUES[0], Pad.B]]) {
      const b = onAltar(0);
      script(b.g, b.p, keysIn);
      await useItem(b.g, b.use, 'stones');
      expect(b.said.at(-1)).not.toBe(noEffect);
      expect(b.said).not.toContain(end.altar.changes);
      const [x, y] = altarOf(0);
      expect(b.g.dungeon!.levels[0][y * 8 + x]).toBe(0xb0);
    }
    // B at the virtue, on A's menu: the turn spent (1985's empty answer).
    const { g, p } = onAltar(0);
    const moves = g.s.moves;
    script(g, p, [Pad.A, 'Use stones', Pad.B]);
    await ranOut(new U4Play(g).run());
    expect(g.s.moves).toBe(moves + 1);
  });

  it('sounds the orb for a stone used right, and blocked for a wrong virtue or stone; nothing for B (the owner’s, 2026-12-13)', async () => {
    const heard = (p: ReturnType<typeof onAltar>['p']): string[] => {
      const names: string[] = [];
      p.sound.named = (name) => (name.startsWith('altar') && names.push(name), Promise.resolve());
      return names;
    };
    for (const [why, keysIn, expected] of [
      ['right', [VIRTUES[0], COLOURS[0]], ['altarRight']],
      ['wrong virtue', [VIRTUES[1]], ['altarWrong']],
      ['wrong stone', [VIRTUES[0], COLOURS[1]], ['altarWrong']],
      ['B', [Pad.B], []],
      ['B at the stone', [VIRTUES[0], Pad.B], []],
    ] as const) {
      const { g, p, use } = onAltar(0);
      const names = heard(p);
      script(g, p, [...keysIn]);
      await useItem(g, use, 'stones');
      expect(names, why).toEqual(expected);
    }
    // A stone not held (typed): blocked too.
    const red = onAltar(0, 'classic');
    red.g.options.input = 'letters';
    red.g.s.stones = 0xff & ~(1 << 2);
    const names = heard(red.p);
    red.p.keys.push(...keys('honesty', K.Enter, 'red', K.Enter));
    await useItem(red.g, red.use, 'stones');
    expect(names).toEqual(['altarWrong']);
    expect(fx.suite('altarRight')).toBe(fx.suite('orb'));
    expect(fx.suite('altarWrong')).toBe(fx.suite('blocked'));
  });

  it('takes typed answers in Keyboard input, on four letters: You have none! for a colour not held', async () => {
    const red = onAltar(0, 'classic');
    red.g.options.input = 'letters';
    red.g.s.stones = 0xff & ~(1 << 2); // no red
    red.p.keys.push(...keys('HoNeStY', K.Enter, 'RED', K.Enter));
    await useItem(red.g, red.use, 'stones');
    expect(red.said.at(-1)).toBe(end.altar.none);
    const four = onAltar(0, 'classic');
    four.g.options.input = 'letters';
    four.p.keys.push(...keys('hone', K.Enter, 'blue', K.Enter));
    await useItem(four.g, four.use, 'stones');
    expect(four.said.slice(-2)).toEqual([end.altar.changes, '+3 XP']); // and the quest's experience (questXp.ts)
    const mauve = onAltar(0, 'classic');
    mauve.g.options.input = 'letters';
    mauve.p.keys.push(...keys('honesty', K.Enter, 'mauve', K.Enter));
    await useItem(mauve.g, mauve.use, 'stones');
    expect(mauve.said.at(-1)).toBe(data.exe.items.use.lines.noEffect); // a word naming no colour (C_03A1 with a word)
    const nothing = onAltar(0, 'classic');
    nothing.g.options.input = 'letters';
    nothing.p.keys.push(K.Enter);
    await useItem(nothing.g, nothing.use, 'stones');
    expect(nothing.said).toEqual([`${end.altar.approach}${end.altar.of[0]}?`]); // an empty answer: nothing more
  });

  it('says No effect off an altar, and on another dungeon’s altar', async () => {
    const noEffect = data.exe.items.use.lines.noEffect;
    const bare = onAltar(0);
    [bare.g.s.x, bare.g.s.y] = [3, 5]; // bare corridor beside level 1's altar
    await useItem(bare.g, bare.use, 'stones');
    expect(bare.said).toEqual([noEffect]);
    const deceit = inDungeon(DECEIT);
    deceit.g.s.stones = 0xff;
    const levels = deceit.g.dungeon!.levels;
    const at = levels.findIndex((l) => l.includes(0xb0));
    const i = levels[at].indexOf(0xb0);
    [deceit.g.s.z, deceit.g.s.x, deceit.g.s.y] = [at, i & 7, i >> 3];
    const said: string[] = [];
    await useItem(deceit.g, { say: (t) => void said.push(t), panel: () => {}, draw: () => {} }, 'stones');
    expect(said).toEqual([noEffect]);
  });

  it('lifts the Standard look’s small map off the log while it asks, the question to be read', async () => {
    const { g, p, use } = onAltar(0);
    g.mapOverLog = true; // Enhanced below ground: the level's small map lies over the log
    let over: boolean | null = null;
    p.next = () => {
      over = g.mapOverLog;
      return Pad.B;
    };
    await useItem(g, use, 'stones');
    expect(g.menuShown).toBeNull();
    expect(over).toBe(false);
  });

  it('keeps the small map off the log through the whole exchange in Enhanced, the stone’s menu too - then lays it back', async () => {
    for (const dialog of ['play', 'log'] as const) {
      const { g, p } = onAltar(1);
      g.options.dialog = dialog;
      g.options.tileSet = 'standard'; // Enhanced: the small map over the log below ground
      const over: Record<string, boolean[]> = { Virtue: [], Color: [] };
      script(g, p, [Pad.A, 'Use stones', VIRTUES[1], COLOURS[1]]);
      const next = p.next!;
      p.next = () => {
        const title = g.menuShown?.title ?? '';
        if (title in over) over[title].push(g.mapOverLog);
        return next();
      };
      await ranOut(new U4Play(g).run());
      expect(over.Virtue.length).toBeGreaterThan(0);
      expect(over.Color.length).toBeGreaterThan(0);
      expect(
        [...over.Virtue, ...over.Color].every((o) => !o),
        dialog,
      ).toBe(true);
      expect(g.mapOverLog, dialog).toBe(true); // the exchange over: the map back on the next prompt
    }
  });

  it('saves nothing where the chamber sends the party out: the last save the Abyss’s last level’s (the owner’s, 2026-12-13)', async () => {
    const { g, p } = onAltar(7);
    let at = -1;
    script(g, p, [Pad.A, 'Use stones', VIRTUES[7], COLOURS[7]]);
    const next = p.next!;
    p.next = () => {
      if (g.menuShown?.title === 'Color') at = localSave.writes;
      return next();
    };
    await ranOut(new U4Play(g).run());
    expect(g.s.location).toBe(0); // out to the mouth, no Key of Three Parts
    expect(at).toBeGreaterThanOrEqual(0);
    expect(localSave.writes).toBe(at);
  });

  it('hands the eighth altar to the Codex, its own question asked', async () => {
    const { g, p, said, use } = onAltar(7, 'classic');
    script(g, p, [VIRTUES[7], COLOURS[7]]);
    await useItem(g, use, 'stones');
    expect(said[0]).toBe(`${end.altar.of[7]}?`);
    // The altar passed (+3 XP: questXp.ts), then the darkness.
    expect(said.slice(said.indexOf(COLOURS[7]) + 1, said.indexOf(COLOURS[7]) + 3)).toEqual(['+3 XP', end.codex.darkness]);
    // No Key of Three Parts here: out to the mouth (codex.test has the chamber).
    expect([said.at(-1), g.s.location]).toEqual([end.codex.noKey, 0]);
  });

  it('comes back whole: an altar answered asks again once the party has left and come in again (O6)', async () => {
    const { g, p, use } = onAltar(0);
    script(g, p, [VIRTUES[0], COLOURS[0]]);
    await useItem(g, use, 'stones');
    const [x, y] = altarOf(0);
    expect(g.dungeon!.levels[0][y * 8 + x]).toBe(0x20);
    leaveDungeon(g, () => {});
    expect(enter(g, () => {})).toBe(true);
    expect(g.dungeon!.levels[0][y * 8 + x]).toBe(0xb0);
  });
});
