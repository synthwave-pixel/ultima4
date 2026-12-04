import { beforeAll, describe, expect, it } from 'vitest';
import { K } from '../../src/game/io.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import { readAvatarExe } from '../../src/u4/data/avatarExe.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { helpFor, levelFor, levelUp, lordBritish } from '../../src/u4/game/lordBritish.ts';
import { talkTo } from '../../src/u4/game/talk.ts';
import { enter, klimb } from '../../src/u4/game/town.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { FakePlatform } from '../helpers.ts';
import { steamFiles, steps, u4Files } from './helpers.ts';

const data = loadU4Data(u4Files());
/** The words, as the log or the box wraps them: any run of spaces and line ends between. */
const said = (text: string): RegExp =>
  new RegExp(
    text
      .split(' ')
      .map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
      .join('\\s+'),
  );
beforeAll(() => useLexicon(u4Lexicon(data)));

/** A game on the second floor of Lord British's castle, the party west of him; met before unless `first`. */
function before(setUp: (g: U4Game) => void = () => {}, first = false): { g: U4Game; p: FakePlatform } {
  const p = new FakePlatform();
  const g = new U4Game(data, p);
  g.options.input = 'controller';
  g.s.size = 1;
  g.s.members[0].name = 'Avatar';
  g.s.metLordBritish = first ? 0 : 1;
  [g.s.x, g.s.y] = data.exe.places[0];
  enter(g, () => {});
  const ladder = g.town!.map.indexOf(0x1b);
  [g.s.x, g.s.y] = [ladder % 32, ladder >> 5];
  klimb(g, () => {});
  const lb = g.monsters.baseTile.indexOf(0x5e);
  expect(lb).toBeGreaterThanOrEqual(0);
  [g.s.x, g.s.y] = [g.monsters.x[lb] - 1, g.monsters.y[lb]];
  g.random = () => 0xfe;
  setUp(g);
  return { g, p };
}

describe('Lord British (C_E59B)', () => {
  it('meets the Avatar the first time with his welcome, and levels no one then', async () => {
    const { g, p } = before((g) => {
      g.s.members[0].xp = 800;
      g.s.members[0].maxHp = 100;
    }, true);
    steps(g, p, [K.Escape]);
    await lordBritish(g);
    expect(p.log).toMatch(said('At long last!'));
    expect(p.log).toMatch(said('Avatar, thou hast come!'));
    expect(p.log).toMatch(said('How may I help thee?'));
    expect(p.log).toMatch(said('Fare thee well my friend!'));
    expect(g.s.metLordBritish).toBe(1);
    expect(g.s.members[0].maxHp).toBe(100);
  });

  it('levels each member whose experience has doubled, to eight at most', async () => {
    expect([0, 99, 100, 199, 200, 400, 799, 800, 6400, 9999, 65535].map(levelFor)).toEqual([1, 1, 2, 2, 3, 4, 4, 5, 8, 8, 8]);
    const { g, p } = before((g) => {
      g.s.size = 2;
      const [a, b] = g.s.members;
      [a.xp, a.maxHp, a.hp, a.str, a.dex, a.int, a.status] = [800, 100, 30, 48, 20, 20, 'P'];
      [b.xp, b.maxHp, b.hp, b.name] = [99, 100, 50, 'Iolo'];
    });
    steps(g, p, [K.Escape]);
    await lordBritish(g);
    const [a, b] = g.s.members;
    expect([a.maxHp, a.hp, a.status]).toEqual([500, 500, 'G']);
    expect(a.str).toBe(50); // up 1-8, 50 at most
    expect(a.dex).toBeGreaterThan(20);
    expect(a.dex).toBeLessThanOrEqual(28);
    expect([b.maxHp, b.hp]).toEqual([100, 50]);
    expect(p.log).toMatch(said('Welcome Avatar and thee also Iolo!'));
    expect(p.log).toMatch(said('Thou art now Level 5'));
    expect(p.log).toMatch(/^Avatar\s*\nThou art now/m); // the name a line of its own, as C_E4C3 prints it
    expect(p.log).toMatch(said('What would thou ask of me?'));
    expect(p.log).toMatch(said('my friends!'));
    expect(levelUp(g.s, () => 0)).toEqual([]); // levelled already: nothing more
  });

  // Ultima V's (combat.ts blessings), the owner's 2026-12-04: Quick fights off by default, a tip as the Avatar rises.
  it('tips Quick fights as the Avatar rises a level with them off, and never otherwise', async () => {
    const rise = async (quick: boolean, avatarXp: number): Promise<string> => {
      const { g, p } = before((g) => {
        g.s.size = 2;
        const [a, b] = g.s.members;
        [a.xp, a.maxHp, a.hp] = [avatarXp, 100, 100];
        [b.xp, b.maxHp, b.hp, b.name] = [400, 100, 100, 'Iolo'];
        g.options.quickFights = quick;
      });
      steps(g, p, [K.Escape]);
      await lordBritish(g);
      return p.log.replace(/\s+/g, ''); // the log wraps the tip where it will
    };
    const TIP = 'Tip:TurnonQuickfightsinGameplaytodefeatweakmonstersatonce!';
    expect(await rise(false, 400)).toContain(TIP);
    expect(await rise(true, 400)).not.toContain(TIP);
    expect(await rise(false, 0)).not.toContain(TIP); // Iolo alone raised
  });

  it('heals the party on Health, the dead staying dead', async () => {
    const { g, p } = before((g) => {
      g.s.size = 3;
      const [a, b, c] = g.s.members;
      [a.hp, a.maxHp, a.status, a.xp] = [10, 200, 'P', 0];
      [b.hp, b.maxHp, b.status, b.xp] = [0, 200, 'D', 0];
      [c.hp, c.maxHp, c.status, c.xp] = [5, 300, 'G', 0];
    });
    steps(g, p, ['Health', 'No', K.Escape]);
    await lordBritish(g);
    const [a, b, c] = g.s.members;
    expect(p.log).toMatch(said('Art thou well?'));
    expect(p.log).toMatch(said('Let me heal thy wounds!'));
    expect([a.hp, a.status]).toEqual([200, 'G']);
    expect([b.hp, b.status]).toEqual([0, 'D']);
    expect([c.hp, c.status]).toEqual([300, 'G']);
  });

  it('says That is good. to a party that is well, and heals no one', async () => {
    const { g, p } = before((g) => {
      [g.s.members[0].hp, g.s.members[0].maxHp] = [10, 200];
    });
    steps(g, p, ['Health', 'Yes', K.Escape]);
    await lordBritish(g);
    expect(p.log).toMatch(said('That is good.'));
    expect(g.s.members[0].hp).toBe(10);
  });

  it('raises a dead Avatar: Thou shalt live again!', async () => {
    const { g, p } = before((g) => {
      g.s.size = 2;
      const [a, b] = g.s.members;
      [a.hp, a.maxHp, a.status, a.xp] = [0, 200, 'D', 0];
      [b.hp, b.maxHp, b.status, b.xp] = [0, 200, 'D', 0];
    });
    steps(g, p, [K.Escape]);
    await lordBritish(g);
    expect(p.log).toMatch(said('Avatar, Thou shalt live again!'));
    const [a, b] = g.s.members;
    expect([a.hp, a.status]).toEqual([200, 'G']);
    expect([b.hp, b.status]).toEqual([0, 'D']);
  });

  it('gives the help C_E21E’s first holding rule names', async () => {
    const s = before().g.s;
    const all = (k: number): number[] => Array<number>(8).fill(k);
    const BELL_BOOK_CANDLE = (1 << 4) | (1 << 3) | (1 << 2);
    const KEY = (1 << 5) | (1 << 6) | (1 << 7);
    const rule = (moves: number, size: number, runes: number, karma: number[], stones: number, items: number): number => {
      Object.assign(s, { moves, size, runes, karma, stones, items });
      return helpFor(s);
    };
    expect(rule(999, 8, 1, all(0), 1, 0)).toBe(0); // first travels
    expect(rule(1000, 1, 1, all(0), 1, 0)).toBe(1); // alone: Join
    expect(rule(1000, 2, 0, all(0), 1, 0)).toBe(2); // no runes
    expect(rule(1000, 2, 1, all(50), 0, 0)).toBe(3); // no virtue elevated: Hawkwind
    // The fix pass (docs/fixing-1985.md): none elevated, though the karmas share no bit - the PC's & said otherwise.
    expect(rule(1000, 2, 1, [32, 64, 50, 50, 50, 50, 50, 50], 0, 0)).toBe(3);
    expect(rule(1000, 2, 1, [0, 64, 50, 50, 50, 50, 50, 50], 0, 0)).toBe(4); // no stones
    expect(rule(1000, 2, 1, [0, 64, 50, 50, 50, 50, 50, 50], 1, 0)).toBe(5); // not elevated in all
    expect(rule(1000, 2, 1, all(0), 1, 0)).toBe(6); // bell, book and candle
    expect(rule(1000, 2, 1, all(0), 1, BELL_BOOK_CANDLE)).toBe(7); // the key of three parts
    expect(rule(1000, 2, 1, all(0), 1, BELL_BOOK_CANDLE | KEY)).toBe(8); // ready
    const { g, p } = before((g) => void (g.s.moves = 0));
    steps(g, p, ['Help', K.Escape]);
    await lordBritish(g);
    expect(p.log).toMatch(said('He says: To survive in this hostile land'));
    expect(p.log).toMatch(said('travel not far from the safety of the townes!'));
  });

  it('answers his topics from AVATAR.EXE, offering those the party has learnt', async () => {
    const { g, p } = before();
    g.words.learn(g, 'the great stygian abyss');
    let labels: string[] = [];
    steps(g, p, ['Abyss', K.Escape]);
    const see = p.next!;
    p.next = () => {
      labels = labels.length ? labels : [...(g.menuShown?.labels ?? [])];
      return see();
    };
    await lordBritish(g);
    expect(labels.slice(0, 4)).toEqual(['Help', 'Health', 'Name', 'Job']);
    expect(labels).not.toContain('Look');
    expect(labels).toContain('Honesty'); // the virtues known from the start
    expect(labels).toContain('Abyss');
    expect(labels).not.toContain('Mondain');
    expect(labels.at(-1)).toBe('Take leave');
    expect(p.log).toMatch(said('Stygian Abyss is the darkest'));
    expect(p.log).toMatch(said('such as an Avatar!!!')); // read on past the PC's broken bytes (docs/fixing-1985.md)
    // Typed in Keyboard input, matched on four letters as C_E37E matches: anything else he cannot help with.
    const kb = before();
    kb.g.options.input = 'letters';
    const type = (w: string): number[] => [...w].map((c) => c.charCodeAt(0));
    kb.p.keys.push(...type('mond'), K.Enter, ...type('xyzzy'), K.Enter, K.Enter);
    await lordBritish(kb.g);
    expect(kb.p.log).toMatch(said('Mondain is dead!'));
    expect(kb.p.log).toMatch(said('I cannot help thee with that.'));
    expect(kb.p.log).toMatch(said('What else?'));
  });

  it('reads his topics at their place in both copies', () => {
    for (const files of [u4Files(), steamFiles()]) {
      const t = readAvatarExe(files.get('AVATAR.EXE'));
      expect(t.lbTopics.length).toBe(27);
      expect([t.lbTopics[0], t.lbTopics[1], t.lbTopics[2], t.lbTopics[26]]).toEqual(['bye', 'help', 'health', 'virtue']);
      expect(t.lbAnswers.length).toBe(24);
      expect(t.lbAnswers[0]).toMatch(/My name is\nLord British/);
      expect(t.lbAnswers[23]).toMatch(/and Humility!\n$/);
      expect(t.lbAnswers[19]).toMatch(/^[\n -~]*Chamber of the\nCodex![\n -~]*Avatar!!!\n$/);
      expect(t.lbHelp.length).toBe(9);
      expect(t.lbHelp[0][0]).toMatch(/^To survive in this hostile land/);
      expect(t.lbHelp[8][2]).toMatch(/Take care, my friend\.\n$/);
      expect(t.lbSays.farewell).toBe('Lord British says: Fare thee well my friend');
    }
  });
});

describe('Lord British by controller alone', () => {
  it('asks Lord British for help and health by controller alone', async () => {
    const { g, p } = before((g) => {
      g.s.moves = 5000;
      [g.s.members[0].hp, g.s.members[0].maxHp] = [10, 200];
    });
    steps(g, p, ['Help', 'Health', 'No', 'Take leave']);
    await talkTo(g, 'E');
    expect(p.log).toMatch(said('Travel not the open lands alone.'));
    expect(g.s.members[0].hp).toBe(200);
    expect(p.log).toMatch(said('Fare thee well my friend!'));
    expect(p.log).not.toMatch(said('You meet'));
  });
});
