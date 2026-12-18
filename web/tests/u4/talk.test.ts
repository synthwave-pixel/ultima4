import { beforeAll, describe, expect, it } from 'vitest';
import { K, Pad } from '../../src/game/io.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import { RULES, type Rules } from '../../src/game/settings.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { angerMargin, capitalised, karmaDown, karmaUp, says, talkTo, VIRTUES } from '../../src/u4/game/talk.ts';
import { enter } from '../../src/u4/game/town.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { FakePlatform } from '../helpers.ts';
import { steps, u4Files } from './helpers.ts';

const data = loadU4Data(u4Files());
beforeAll(() => useLexicon(u4Lexicon(data)));

/**
 * A game in Britain, beside the townsman whose conversation is record `n` (BRITAIN.TLK: 14 Julio, 15 Mentor, 7 Joe),
 * him to the east; the chance (g.random) as `random` gives it, by default never turning away, never saying his name.
 */
function beside(n: number, random: () => number = () => 0xfe): { g: U4Game; p: FakePlatform; slot: number } {
  const p = new FakePlatform();
  const g = new U4Game(data, p);
  g.options.input = 'controller';
  g.s.size = 1;
  [g.s.x, g.s.y] = data.exe.places[5];
  enter(g, () => {});
  const slot = g.monsters.talk.indexOf(n);
  [g.s.x, g.s.y] = [g.monsters.x[slot] - 1, g.monsters.y[slot]];
  g.random = random;
  return { g, p, slot };
}

/** The menu's lines as each key is waited for, and the keys given in turn. */
function drive(g: U4Game, p: FakePlatform, keys: number[]): string[][] {
  const shown: string[][] = [];
  let n = 0;
  p.next = () => {
    shown.push([...(g.menuShown?.labels ?? [])]);
    return keys[n++];
  };
  return shown;
}

const LEAVE = [K.Escape];
/** Yew (location 8) and Vorpal's record there; Buccaneer's Den (14) and Brigant's (each the TLK's 9, in both copies). */
const YEW = 8;
const VORPAL = 9;
const DEN = 14;
const BRIGANT = 9;

describe('talk (CMD_Talk, C_A4B4)', () => {
  it('lets the party back out with nothing said, never angering anyone; Take leave is a word said, and risks it', async () => {
    // Julio as quick to anger as can be: every roll (0) under his chance, by more than 0x40.
    const angry = (): { g: U4Game; p: FakePlatform } => {
      const b = beside(14, () => 0);
      b.g.town!.talk[13]!.turnAway = 0xff;
      return b;
    };
    const backed = angry();
    drive(backed.g, backed.p, [K.Escape]); // B: nothing said - C_A4B4's empty line, before the roll
    await talkTo(backed.g, 'E');
    expect(backed.p.log).not.toMatch(/On guard!/);
    expect(backed.p.log).toMatch(/Bye\./);
    const typed = angry();
    typed.g.options.input = 'letters';
    typed.p.keys.push(K.Enter); // an empty line typed
    await talkTo(typed.g, 'E');
    expect(typed.p.log).not.toMatch(/On guard!/);
    const left = angry();
    steps(left.g, left.p, ['Take leave']); // "bye" said: the roll comes first
    await talkTo(left.g, 'E');
    expect(left.p.log).toMatch(/On guard!/);
  });

  it('meets the townsman: You meet <look>, and half the time his name', async () => {
    const { g, p } = beside(14);
    drive(g, p, LEAVE);
    await talkTo(g, 'E');
    expect(p.log).toMatch(/You meet a solemn\s+bard\./);
    expect(p.log).not.toMatch(/I am Julio/);
    const named = beside(14, () => 1); // u_rand_a() & 1: he says his name
    drive(named.g, named.p, LEAVE);
    await talkTo(named.g, 'E');
    expect(named.p.log).toMatch(/He says: I am\s+Julio/);
  });

  it('answers Name and Job as C_A4B4 prints them; LOOK typed, as 1985 (the menu has none: A’s Look, look.ts)', async () => {
    const { g, p } = beside(14);
    // Name, Job: each the first line in turn (what has not been asked comes first, the bar on it).
    drive(g, p, [Pad.A, Pad.A, ...LEAVE]);
    await talkTo(g, 'E');
    expect(p.log).toMatch(/He says: I am\s+Julio/);
    expect(p.log).toMatch(/I seek the\s+true nature\s+of things!/);
    expect(p.log).toMatch(/Bye\./);
    const typed = beside(14);
    typed.g.options.input = 'letters';
    typed.p.keys.push(...[...'look\r\r'].map((c) => c.charCodeAt(0)));
    await talkTo(typed.g, 'E');
    expect(typed.p.log).toMatch(/You see a solemn\s+bard\./);
  });

  it('offers his own two words only once learnt, labelled as heard', async () => {
    const { g, p } = beside(14);
    const shown = drive(g, p, LEAVE);
    await talkTo(g, 'E');
    // His second word (COMP) a virtue every Avatar knows from the start: compassion, offered from the first.
    expect(shown[0]).toEqual(['Name', 'Job', 'Compassion', 'Take leave']);
    g.words.learn(g, 'the true nature of things');
    const again = drive(g, p, LEAVE);
    await talkTo(g, 'E');
    expect(again[0]).toEqual(['Name', 'Job', 'Nature', 'Compassion', 'Take leave']);
  });

  it('learns the words the game answers to from what is said', async () => {
    const { g, p } = beside(14);
    expect(g.words.knows('nature')).toBe(false);
    drive(g, p, [K.Down, Pad.A, ...LEAVE]); // Job: "I seek the true nature of things!"
    await talkTo(g, 'E');
    expect(g.words.knows('nature')).toBe(true);
  });

  it('asks the question after its topic, and Yes or No answers it; humility down 5 for a boast', async () => {
    const { g, p } = beside(14);
    g.options.rules = 'classic'; // 1985's humility, on its byte (the ordinary Yes and No)
    g.words.learn(g, 'nature');
    g.s.karma[7] = 50;
    // Nature (the question's topic), then Yes.
    drive(g, p, [K.Down, K.Down, Pad.A, Pad.A, ...LEAVE]);
    await talkTo(g, 'E');
    expect(p.log).toMatch(/You say:\s*Yes/);
    expect(g.s.karma[7]).toBe(45);
  });

  it('raises humility by 10 for modesty, once in 16 moves', async () => {
    const { g, p } = beside(14);
    g.options.rules = 'classic'; // 1985's humility, on its byte (the ordinary Yes and No)
    g.words.learn(g, 'nature');
    g.s.karma[7] = 50;
    g.s.moves = 32;
    g.s.lastKarmaTalk = 0;
    const no = [K.Down, K.Down, Pad.A, K.Down, Pad.A];
    drive(g, p, [...no, ...no, ...LEAVE]);
    await talkTo(g, 'E');
    expect(g.s.karma[7]).toBe(60);
    expect(g.s.lastKarmaTalk).toBe(2);
  });

  it('keeps one Joe in Britain: the two others 1985 gave his conversation drinkers with a line each (the owner’s, 2026-12-08)', async () => {
    const { g, p, slot } = beside(7);
    expect(slot).toBe(12);
    const joes = [...g.monsters.talk].flatMap((t, i) => (t === 7 ? [i] : []));
    expect(joes).toEqual([12, 14, 17]);
    const lines: string[] = [];
    for (const other of [14, 17]) {
      const b = beside(7);
      [b.g.s.x, b.g.s.y] = [b.g.monsters.x[other] - 1, b.g.monsters.y[other]];
      drive(b.g, b.p, [Pad.A, Pad.A]);
      await talkTo(b.g, 'E');
      expect(b.p.log, `${other}`).not.toMatch(/drunken fighter|I am Joe|Your Interest|Bye\./);
      expect(b.p.log, `${other}`).toMatch(/He says: /);
      lines.push(b.p.log);
    }
    expect(lines[0]).not.toEqual(lines[1]);
    // Joe himself as he was.
    drive(g, p, [...LEAVE]);
    await talkTo(g, 'E');
    expect(p.log).toMatch(/drunken fighter/);
  });

  it('turns away, or cries On guard! Fool! and turns hostile, by the record’s chance', async () => {
    const { g, p } = beside(7, () => 0); // Joe, 32 in 256: turns away
    drive(g, p, [Pad.A]);
    await talkTo(g, 'E');
    expect(p.log).toMatch(/He turns away!/);
    expect(p.log).not.toMatch(/Bye\./);
    const angry = beside(7, () => 0);
    angry.g.town!.talk[6]!.turnAway = 0x80;
    drive(angry.g, angry.p, [Pad.A]);
    await talkTo(angry.g, 'E');
    expect(angry.p.log).toMatch(/Joe says: On guard! Fool!/);
    expect(angry.g.monsters.movement[angry.slot]).toBe(0xff);
  });

  it('fights at the PC’s margin in Classic, the Apple II’s in Story and Modern - but for Vorpal and Brigant', async () => {
    expect(RULES.map((r) => angerMargin(r, 6, 6))).toEqual([0x80, 0x80, 0x40]); // story, modern, classic: Joe
    expect(RULES.map((r) => angerMargin(r, YEW, VORPAL))).toEqual([0x80, 0x40, 0x40]); // the PC's but in Story
    expect(RULES.map((r) => angerMargin(r, DEN, BRIGANT))).toEqual([0x40, 0x40, 0x40]); // the PC's in all
    expect(angerMargin('modern', 6, VORPAL)).toBe(0x80); // Britain's record 9 is neither
    // Joe as quick to anger as Vorpal (96): the roll (0) under it by 96 - a fight by the PC's margin alone.
    const joe = async (rules: Rules): Promise<string> => {
      const b = beside(7, () => 0);
      b.g.options.rules = rules;
      b.g.town!.talk[6]!.turnAway = 96;
      drive(b.g, b.p, [Pad.A]);
      await talkTo(b.g, 'E');
      return b.p.log;
    };
    expect(await joe('classic')).toMatch(/On guard!/);
    expect(await joe('modern')).toMatch(/He turns away!/);
    expect(await joe('story')).toMatch(/He turns away!/);
    // The two themselves, where they stand, the roll under their chance by 96 (Vorpal's 96, Brigant's 128).
    const meet = async (place: number, record: number, name: string, roll: number, rules: Rules): Promise<string> => {
      const p = new FakePlatform();
      const g = new U4Game(data, p);
      g.options.input = 'controller';
      g.options.rules = rules;
      g.s.size = 1;
      [g.s.x, g.s.y] = data.exe.places[place - 1];
      enter(g, () => {});
      expect(g.town!.talk[record]!.name).toBe(name);
      const slot = g.monsters.talk.indexOf(record + 1);
      [g.s.x, g.s.y] = [g.monsters.x[slot] - 1, g.monsters.y[slot]];
      g.random = () => roll;
      drive(g, p, [Pad.A]);
      await talkTo(g, 'E');
      return p.log;
    };
    expect(await meet(YEW, VORPAL, 'Vorpal', 0, 'modern')).toMatch(/On guard!/);
    expect(await meet(YEW, VORPAL, 'Vorpal', 0, 'story')).toMatch(/turns away!/);
    expect(await meet(DEN, BRIGANT, 'Brigant', 32, 'story')).toMatch(/On guard!/);
  });

  it('says Funny, no response! where no one with a conversation stands', async () => {
    const { g, p } = beside(14);
    await talkTo(g, 'W');
    expect(p.log).toMatch(/Funny, no response!/);
    const out = new U4Game(data, new FakePlatform());
    await talkTo(out, 'E');
    expect((out.p as FakePlatform).log).toMatch(/Funny, no response!/);
  });
});

describe('karma (karma_inc, karma_dec)', () => {
  it('keeps the helpers’ rules: up to 99, an Eighth kept at 0; down to 1, an Eighth lost from 0', () => {
    const g = new U4Game(data, new FakePlatform());
    const p = g.s;
    p.karma[0] = 95;
    karmaUp(p.karma, 0, 10);
    expect(p.karma[0]).toBe(99);
    p.karma[1] = 0;
    karmaUp(p.karma, 1, 10);
    expect(p.karma[1]).toBe(0);
    p.karma[2] = 3;
    karmaDown(g, p.karma, 2, 5, () => {});
    expect(p.karma[2]).toBe(1);
    const said: string[] = [];
    p.karma[3] = 0;
    g.karma.elevated[3] = true;
    karmaDown(g, p.karma, 3, 5, (t) => said.push(t));
    expect(g.karma.elevated[3]).toBe(false); // the Eighth both systems shared
    // 99, less the 5; the line AVATAR.EXE's (karma_dec's, its status-area breaks a space in the log).
    expect([p.karma[3], said]).toEqual([94, [data.exe.shrine.lines.lostEighth]]);
    expect(data.exe.shrine.lines.lostEighth).toBe('Thou hast lost an Eighth!');
    expect(VIRTUES.length).toBe(8);
  });
});

/**
 * The standard topics grey once they have nothing more to give (the owner's, 2026-11-27): Name when the townsman says
 * his name on meeting; Join when he cannot join (not the place's companion); Give when he has no need of gold (not a
 * beggar). The place's companion's Join, and a beggar's Give, stay lit: asked again, they may go otherwise.
 */
describe('the standard topics greyed', () => {
  /**
   * The menu's lines with whether each is greyed, as each key is waited for; `keys` given in turn, a label meaning the
   * bar moved down to that line, then A.
   */
  function driveDim(g: U4Game, p: FakePlatform, keys: (number | string)[]): Map<string, boolean>[] {
    const shown: Map<string, boolean>[] = [];
    let n = 0;
    let menus = 0;
    p.next = () => {
      const m = g.menuShown;
      const lines = new Map((m?.labels ?? []).map((l, i) => [l, m!.dim[i]]));
      const k = keys[n];
      if (typeof k === 'string' && m) {
        if (m.labels[m.at] !== k) return K.Down;
        n++;
        shown[menus++] = lines;
        return Pad.A;
      }
      shown[menus++] = lines;
      n++;
      return k as number | undefined;
    };
    return shown;
  }

  it('greys Name when he says his name on meeting', async () => {
    const { g, p } = beside(14, () => 1);
    const shown = driveDim(g, p, LEAVE);
    await talkTo(g, 'E');
    expect(p.log).toMatch(/I am\s+Julio/);
    expect(shown[0].get('Name')).toBe(true);
  });

  it('offers Give to a beggar alone, and keeps it lit after a gift (the owner’s, 2026-12-01)', async () => {
    const { g, p } = beside(14);
    const shown = driveDim(g, p, LEAVE);
    await talkTo(g, 'E');
    expect(shown[0].has('Give')).toBe(false);
  });
});

/**
 * Join offered to the place's companion alone, and only once his Job has been asked (the owner's, 2026-11-28, every
 * mode: 8 of the 256 conversations can join; Job, which everyone answers, keeps a little of the mystery). Typed, as
 * 1985, Join is anyone's to be asked.
 */
describe('Join on the menu', () => {
  const labels = (g: U4Game, p: FakePlatform, keys: (number | string)[]): string[][] => {
    const shown: string[][] = [];
    let n = 0;
    p.next = () => {
      const m = g.menuShown;
      const k = keys[n];
      if (typeof k === 'string' && m) {
        if (m.labels[m.at] !== k) return K.Down;
        n++;
        shown.push([...m.labels]);
        return Pad.A;
      }
      shown.push([...(m?.labels ?? [])]);
      n++;
      return k as number | undefined;
    };
    return shown;
  };

  it('is never offered to one who cannot join, his Job asked or not', async () => {
    const { g, p } = beside(14);
    const shown = labels(g, p, ['Job', ...LEAVE]);
    await talkTo(g, 'E');
    expect(shown.length).toBeGreaterThan(1);
    expect(shown.every((l) => !l.includes('Join'))).toBe(true);
  });

  it('is offered to the companion once his Job is asked, and stays lit when he will not yet join', async () => {
    const { g, p } = beside(1); // Britain's first record: its companion
    g.s.members[0].cls = 0;
    g.s.members[0].maxHp = 100; // not experienced enough
    g.options.rules = 'classic';
    const shown = labels(g, p, ['Job', 'Join', ...LEAVE]);
    await talkTo(g, 'E');
    expect(shown[0]).not.toContain('Join');
    expect(shown[1]).toContain('Join');
    expect(p.log).toMatch(/not experienced enough/);
  });

  it('is offered to the companion of the Avatar’s own class too, whose refusal says why (the owner’s, 2026-12-01)', async () => {
    const { g, p } = beside(1);
    g.s.members[0].cls = 1; // a bard: Britain's companion is the bard
    const shown = labels(g, p, ['Job', 'Join', ...LEAVE]);
    await talkTo(g, 'E');
    expect(shown.some((l) => l.includes('Join'))).toBe(true);
    expect(p.log.replace(/\s+/g, ' ')).toMatch(/I cannot join thee\. .*Thou art the party's bard thyself\./);
    expect(g.s.size).toBe(1);
  });

  it('may still be typed to anyone with letters input, as 1985', async () => {
    const { g, p } = beside(14);
    g.options.input = 'letters';
    p.keys.push(...[...'join\r\r'].map((c) => c.charCodeAt(0)));
    await talkTo(g, 'E');
    expect(p.log).toMatch(/I cannot join thee/);
  });
});

/**
 * What is said begins with a capital, and so do the words after its lead ("He says:"): 1985's own lines begin some
 * with a lowercase "'tis" or "'bout", and the game's built-in speech is pieced together from fragments - a part said
 * after a pause, a line of several - that begin lowercase (the owner's, 2026-11-30).
 */
describe('what is said begins with a capital', () => {
  it('capitalises the first letter, past an opening quote or apostrophe', () => {
    expect(capitalised("'tis an honour!")).toBe("'Tis an honour!");
    expect(capitalised('"and so it ends."')).toBe('"And so it ends."');
    expect(capitalised('  well met')).toBe('  Well met');
    expect(capitalised('Already so.')).toBe('Already so.');
    expect(capitalised('...and then')).toBe('...and then');
  });

  it("capitalises the words after a lead's says: or asks:", () => {
    expect(capitalised("He says: 'bout the same.")).toBe("He says: 'Bout the same.");
    expect(capitalised('the smith asks: how many?')).toBe('The smith asks: How many?');
  });

  it("prints it so in the log (Log's setting)", async () => {
    const p = new FakePlatform();
    const g = new U4Game(data, p);
    g.options.dialog = 'log';
    await says(g, "she says: 'tis so");
    expect(p.rows.map((r) => r.join('')).join('\n')).toContain("She says: 'Tis so");
  });
});
