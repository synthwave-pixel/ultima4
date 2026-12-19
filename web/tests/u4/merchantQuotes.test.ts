import { createHash } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { K, Pad } from '../../src/game/io.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import * as speech from '../../src/game/speech.ts';
import type { ShopKind } from '../../src/u4/data/shopText.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import type { U4Game } from '../../src/u4/game/game.ts';
import { parted } from '../../src/u4/game/merchantSpeech.ts';
import { paragraph, talkTo } from '../../src/u4/game/talk.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import type { FakePlatform } from '../helpers.ts';
import { steps, u4Files } from './helpers.ts';
import { atShop, fakeView } from './shopHelpers.ts';

/**
 * The merchants' words with the Dialog setting on Play (spec 2026-11-25 section 4, as Ultima V's merchantSpeech.ts
 * routes them): in the speech box only, in quotation marks; the shop's sign, who says it ("Winston says:") and the
 * party's answers in the log. With Dialog on the log, the log as it was, no marks added.
 */

const data = loadU4Data(u4Files());
beforeAll(() => useLexicon(u4Lexicon(data)));

const CASTLE = 1;
const MOONGLOW = 5;
const BRITAIN = 6;
const PAWS = 13;
const DEN = 14;

/** The message log's window and the speech box's (frame.ts, speech.ts SPEECH). */
const LOG = 2;

/** What each window is given while the game runs: the log's text, and the box's (written off the screen, then shown). */
function windows(g: U4Game): { log: string; box: string } {
  const out = { log: '', box: '' };
  const print = g.text.printChar.bind(g.text);
  g.text.printChar = (ch: number) => {
    const c = ch === 0x0a ? '\n' : ch >= 0x20 && ch < 0x7f ? String.fromCharCode(ch) : '';
    if (g.text.current === LOG) out.log += c;
    else if (g.text.current === speech.SPEECH) out.box += c;
    print(ch);
  };
  return out;
}

/** Runs of white space one space. */
const flat = (s: string): string => s.replace(/\s+/g, ' ').trim();

/** The quotations in the box's text, each without its marks. */
const quotations = (box: string): string[] => [...flat(box).matchAll(/"([^"]*)"/g)].map((m) => m[1].trim());

interface Visit {
  kind: ShopKind;
  /** The visit's own name, where it is not its kind's one short visit. */
  name?: string;
  loc: number;
  script: (string | number)[];
  setup?: (g: U4Game) => void;
}

/** One visit to each of the ten kinds, answered from the menus by label. */
const VISITS: Visit[] = [
  {
    kind: 'weapons',
    loc: BRITAIN,
    script: ['Buy', 'Daggers 2gp', K.Up, Pad.A, 'Keep it packed', 'No'],
    setup: (g) => {
      g.s.gold = 100;
      g.s.size = 1;
      Object.assign(g.s.members[0], { cls: 2, weapon: 1, status: 'G', hp: 100 }); // a class that may ready a dagger
    },
  },
  { kind: 'armour', loc: BRITAIN, script: ['Buy', 'Leather 200gp'], setup: (g) => void (g.s.gold = 0) },
  { kind: 'horses', loc: PAWS, script: ['Yes', 'Yes'], setup: (g) => void (g.s.gold = 1000) },
  { kind: 'food', loc: BRITAIN, script: ['Yes', K.Up, Pad.A, 'No'], setup: (g) => void (g.s.gold = 100) },
  // (The pub's visits in Classic: 1985's ale and question - Story and Modern pour a house spirit, provisions.test.)
  {
    kind: 'pub',
    loc: BRITAIN,
    script: ['Food', K.Up, K.Up, Pad.A, 'No'],
    setup: (g) => {
      g.options.rules = 'classic';
      g.s.gold = 10;
    },
  },
  { kind: 'reagents', loc: MOONGLOW, script: ['No'] },
  { kind: 'guild', loc: DEN, script: ['No'] },
  {
    kind: 'healer',
    loc: BRITAIN,
    script: ['No'],
    setup: (g) => void ([g.s.members[0].hp, g.s.members[0].maxHp, g.s.members[0].status] = [100, 100, 'G']),
  },
  {
    kind: 'inn',
    loc: BRITAIN,
    script: ['Yes', 'Yes'],
    setup: (g) => {
      g.s.gold = 100;
      g.random = (_lo, hi) => (hi === 49 ? 0 : 0xff); // no rats, no ambush, no ghost
    },
  },
  {
    kind: 'hawkwind',
    loc: CASTLE,
    script: ['Take leave'],
    setup: (g) => {
      g.s.members[0].name = 'Shamus';
      g.s.members[0].status = 'G';
    },
  },
];

/** Longer visits: the leads that ask, two leads after held words, selling, buying, counsel, the inn's refusals. */
const LONGER: Visit[] = [
  {
    kind: 'healer',
    name: 'healer-cure',
    loc: BRITAIN,
    script: ['Yes', 'Curing', 'Yes', 'No'],
    setup: (g) => {
      const s = g.s;
      [s.size, s.gold, s.members[1].name] = [2, 150, 'Iolo'];
      for (const m of s.members.slice(0, 2)) [m.hp, m.maxHp, m.status] = [100, 100, 'G'];
      s.members[1].status = 'P';
    },
  },
  {
    kind: 'weapons',
    name: 'weapons-sell',
    loc: BRITAIN,
    script: ['Sell', 'Mace (1)', 'Yes', 'Flaming Oil (2)', K.Up, Pad.A, 'Yes', Pad.B],
    setup: (g) => {
      g.s.gold = 0;
      [g.s.weapons[4], g.s.weapons[9]] = [1, 2]; // a mace, two flasks of oil
    },
  },
  {
    kind: 'pub',
    name: 'pub-rumour',
    loc: BRITAIN,
    script: ['Ale', K.Right, K.Right, Pad.A, 'Black stone', 'No'],
    setup: (g) => {
      g.options.rules = 'classic';
      g.s.gold = 100;
      g.words.add('black stone');
    },
  },
  {
    kind: 'reagents',
    name: 'reagents-buy',
    loc: MOONGLOW,
    script: ['Yes', 'Sulfur Ash 2gp', K.Up, K.Up, Pad.A, Pad.A, 'No'],
    setup: (g) => void (g.s.gold = 100),
  },
  {
    kind: 'guild',
    name: 'guild-buy',
    loc: DEN,
    script: ['Yes', 'Torches 50gp', 'Yes', 'No'],
    setup: (g) => {
      g.s.gold = 1000;
      g.s.torches = 0;
    },
  },
  {
    kind: 'hawkwind',
    name: 'hawkwind-counsel',
    loc: CASTLE,
    script: ['Honesty', 'Valor', 'Take leave'],
    setup: (g) => {
      g.s.members[0].name = 'Shamus';
      g.s.members[0].status = 'G';
      g.options.rules = 'classic'; // 1985's numbers
      [g.s.karma[0], g.s.karma[2]] = [30, 0]; // counsel for one, a partial Avatar's answer for the other
    },
  },
  {
    kind: 'hawkwind',
    name: 'hawkwind-asleep',
    loc: CASTLE,
    script: [],
    setup: (g) => {
      g.s.members[0].name = 'Shamus';
      g.s.members[0].status = 'S';
    },
  },
  { kind: 'inn', name: 'inn-horse', loc: BRITAIN, script: [], setup: (g) => void (g.s.transport = 0x14) },
  { kind: 'inn', name: 'inn-refused', loc: BRITAIN, script: ['No'] },
];
const ALL = [...VISITS, ...LONGER];
const nameOf = (v: Visit): string => v.name ?? v.kind;

/** The visit made with the Dialog setting `dialog`, in play: what the log and the box were given. */
async function visit(v: Visit, dialog: 'play' | 'log'): Promise<{ g: U4Game; p: FakePlatform; log: string; box: string }> {
  const { g, p, dir } = atShop(data, v.loc, v.kind);
  Object.assign(g, { inPlay: true });
  g.options.dialog = dialog;
  v.setup?.(g);
  const w = windows(g);
  steps(g, p, [...v.script]);
  // The box's pages turned with A as they wait; the menus answered by label.
  const menus = p.next!;
  let presses = 0;
  p.next = () => {
    if (++presses > 200) throw new Error('stuck');
    return speech.waitsForKey(g) ? Pad.A : menus();
  };
  await talkTo(g, dir, fakeView(g));
  return { g, p, ...w };
}

/**
 * The log of each visit with Dialog on the log, as it read before the merchants were put in quotes (sha-1) - everything
 * printed, the party box's border too: the weapons' and the armour's since have "Damage" and "Defence" there while
 * the panel weighs a ware (shops.ts weighing), and nothing else changed (checked against the earlier digests). Since,
 * the shopping's conveniences (as Ultima V's): "Held:" on the panel beside the weighing, the reagents' and the guild's
 * cards (stockCard.ts), and the dials' second line - held, or food, now and after; nothing else changed (the logs
 * compared before and after).
 */
const LOG_BEFORE: Record<string, string> = {
  weapons: '7479bf00740b165f54baf1e76c5a2a97652ffb56', // (the choice echoed by its word since, its price left off)
  armour: '33c89150835f570bf3d58169025f248842e9be2d',
  horses: '5d45f0ae493985fa827665e3b9f0cc4e569720b8',
  food: '110e775d5532071cd56fd845dab139a615399185',
  pub: '15e4a43b8aea65efb018b9e9d76ec8d0610073eb',
  reagents: '7c86bb48958490df31cb7e73a2090db3028f9959',
  guild: 'abeb292cfaaf75731da3042c6a4d326bd28fc1d5',
  healer: 'e6b67f60b6e37dff7eaa7881a6305855d4ee410c',
  inn: '94f48839d54cf54872fb5897112e3413db503d20',
  hawkwind: 'ac18e9ee923846786e25b2d7e96d2b92132b8fff',
  'healer-cure': 'd3d43e6ebd47266531b986c706be66e888b23c30',
  'weapons-sell': '969adb31c169512056ae8b73ae399449ce62284e',
  'pub-rumour': 'e7bd13229ccf4b4d6807943f95d36573a8d3b9fb',
  'reagents-buy': '1b567295b0e8dea04f1b235d19c8c6f3475c8926', // (the pay dial's box a line taller since, for its Short! caption)
  'guild-buy': '088198cd6be0566f3c8b2ca9fbceaa23d72b91b9',
  'hawkwind-counsel': '60823d050d1d8e52aac71f234f7a6386bd484b16',
  'hawkwind-asleep': '0b44dad0b415ef8d1f26fceed0dc5e4fc26ee734',
  'inn-horse': '833123a7961c53ebd5b02a82cee302a17b902ebe',
  'inn-refused': '2f2d94721c46b68096d8723940261903d601dae1',
};

describe('the merchants’ words, the Dialog on Play', () => {
  for (const v of ALL) {
    it(`puts the ${nameOf(v)} merchant’s words in the box in quotes, and none of them in the log`, async () => {
      const { log, box } = await visit(v, 'play');
      const said = quotations(box);
      expect(said.length, box).toBeGreaterThan(0);
      // Every letter the box was given is within a quotation: no narration, no lead in it.
      expect(
        flat(box)
          .replace(/"[^"]*"/g, '')
          .trim(),
        box,
      ).toBe('');
      // The log no second copy of their words.
      for (const q of said) expect(flat(log), q).not.toContain(q);
      // And no "<keeper> says:" in the box.
      for (const q of said) expect(q).not.toMatch(/^\S.* (says|asks):/);
    });
  }

  it('leaves the sign, who speaks and the party’s answers in the log', async () => {
    const arms = await visit(VISITS[0], 'play');
    expect(flat(arms.log)).toMatch(/^Welcome to .+ \S+ says: Buy /);
    expect(quotations(arms.box)[0]).toMatch(/^Welcome friend! .*Buy or Sell\?$/);
    expect(quotations(arms.box)).toContain('A fine choice!');
    expect(flat(arms.log)).toMatch(/ says: Fare thee well!$|says:$/);
    const pub = await visit(VISITS[4], 'play');
    expect(flat(pub.log)).toMatch(/^Sam says: Sam says: Food /);
    const pubLines = data.exe.shops.pub;
    expect(quotations(pub.box).slice(0, 2)).toEqual([
      paragraph(parted(`${pubLines.keepers[0]}${pubLines.lines.welcome}${pubLines.names[0]}`).words),
      paragraph(parted(`${pubLines.keepers[0]}${pubLines.lines.whatll}`).words),
    ]);
    const healer = await visit(VISITS[7], 'play');
    expect(flat(healer.log)).toMatch(/^Welcome unto .+ \S+ says: No /);
    const inn = await visit(VISITS[8], 'play');
    expect(flat(inn.log)).toMatch(/^The Innkeeper says: Yes /);
    const seer = await visit(VISITS[9], 'play');
    expect(flat(seer.log)).toMatch(/Take leave Hawkwind says:$/);
    expect(quotations(seer.box).at(-1)).toMatch(/^Fare thee well/);
  });

  it('keeps the blind woman’s turning away in the log, after her words', async () => {
    const { log, box } = await visit(VISITS[5], 'play');
    expect(flat(log)).toMatch(/^A blind woman turns to you and says: No \S+ says: and slowly turns away\.$/);
    expect(quotations(box).at(-1)).toBe('Perhaps another time then....');
  });

  it('marks their words once a question, not each line: one quotation, a line to each', async () => {
    const { box } = await visit(VISITS[5], 'play');
    // "Welcome to ..." and "I am ... Reagents?" one quotation, the second line begun on a row of its own.
    const first = /"[^"]*"/.exec(box)![0];
    expect(first).toMatch(/^"Welcome to [\s\S]*\nI am [\s\S]*Reagents\?"$/);
  });

  it('shows Hawkwind’s question before a word is typed in Keyboard input', async () => {
    const { g, p, dir } = atShop(data, CASTLE, 'hawkwind');
    Object.assign(g, { inPlay: true });
    g.options.dialog = 'play';
    g.options.input = 'letters';
    g.s.members[0].status = 'G';
    const w = windows(g);
    const typed = [K.Enter];
    let shownAtTyping: unknown = 'unasked';
    p.next = () => {
      if (speech.waitsForKey(g)) return Pad.A;
      if (shownAtTyping === 'unasked') shownAtTyping = speech.boxShown(g) !== null && /enlightenment\?"/.test(w.box);
      return typed.shift();
    };
    await talkTo(g, dir, fakeView(g));
    expect(shownAtTyping).toBe(true);
  });
});

describe('the merchants’ words, the Dialog on the log', () => {
  for (const v of ALL) {
    it(`prints the ${nameOf(v)} visit to the log as before, no marks added`, async () => {
      const { p, log, box } = await visit(v, 'log');
      expect(box).toBe('');
      // (Less the journal's "Journal updated", said since where a clue is taken down: Ultima V's, the owner's, 2026-11-27.)
      const before = p.log.replace(/\n?Journal updated\n/g, (m) => (m.startsWith('\n') ? '\n' : ''));
      expect(createHash('sha1').update(before).digest('hex'), log).toBe(LOG_BEFORE[nameOf(v)]);
    });
  }
});

describe('a line parted at its lead (merchantSpeech.ts parted)', () => {
  it('parts every line said with a lead at its own says: or asks:, no word lost', () => {
    const t = data.exe.shops;
    const k = 'Keeper';
    const lines = [
      ...[t.weapons, t.armour].flatMap((a) => [a.lines.buyOrSell, a.lines.fine, a.lines.bye].map((l) => k + l)),
      k + t.food.lines.good,
      ...[t.pub.lines.welcome, t.pub.lines.whatll, t.pub.lines.tooMany, t.pub.lines.says].map((l) => `${k}${l}words`),
      t.reagents.lines.blind + 'words',
      k + t.reagents.lines.bye,
      ...[t.guild.lines.welcome, t.guild.lines.goodMate.split('\n')[0], t.guild.lines.seeMore, t.guild.lines.bye].map(
        (l) => `${k}${l}words`,
      ),
      ...[
        t.healer.lines.asks + t.healer.lines.who,
        t.healer.lines.peace,
        t.healer.lines.perform.split('\n')[0],
        t.healer.lines.more,
        t.healer.lines.bye,
      ].map((l) => k + l),
      t.inn.lines.horse,
      t.inn.lines.welcome + 'words',
      k + t.inn.lines.wrongPlace,
      ...['onlyWith', 'otherPath', 'notSubject', 'partial', 'farewell'].map((n) => t.hawkwind.lines[n as 'onlyWith']),
    ];
    for (const line of lines) {
      const { lead, words } = parted(line);
      expect(lead, line).toMatch(/^\S.* (says|asks):$/);
      expect(words, line).not.toMatch(/\b(says|asks):/);
      expect(paragraph(`${lead} ${words}`), line).toBe(paragraph(line).replace(/:\s+/, ': '));
    }
  });
});

describe('a visit broken off', () => {
  it('leaves none of its merchant’s words held for the next visit', async () => {
    const { g, p, dir } = atShop(data, BRITAIN, 'inn');
    Object.assign(g, { inPlay: true });
    g.options.dialog = 'play';
    g.s.gold = 100;
    g.random = (_lo, hi) => (hi === 49 ? 0 : 0xff);
    const w = windows(g);
    const [x0, y0] = [g.s.x, g.s.y];
    const view = fakeView(g);
    // The panel fails in the night (the room's square): the innkeeper's goodnight still held, unwritten.
    view.panel = () => {
      if (g.s.x !== x0 || g.s.y !== y0) throw new Error('the panel failed');
    };
    steps(g, p, ['Yes', 'Yes']);
    const menus = p.next!;
    p.next = () => (speech.waitsForKey(g) ? Pad.A : menus());
    await expect(talkTo(g, dir, view)).rejects.toThrow('the panel failed');
    [g.s.x, g.s.y] = [x0, y0];
    w.box = '';
    steps(g, p, ['No']);
    const again = p.next;
    p.next = () => (speech.waitsForKey(g) ? Pad.A : again());
    await talkTo(g, dir, fakeView(g));
    const goodnight = flat(data.exe.shops.inn.lines.pleasant);
    expect(flat(w.box)).not.toContain(goodnight);
    expect(quotations(w.box).length).toBeGreaterThan(0);
  });
});
