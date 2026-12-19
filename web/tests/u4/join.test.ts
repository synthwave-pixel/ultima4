import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { useStore } from '../../src/game/keyStore.ts';
import { useSaves } from '../../src/game/saveCodec.ts';
import { ultima4Saves } from '../../src/u4/game/saves.ts';
import { K, Pad } from '../../src/game/io.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { talkTo } from '../../src/u4/game/talk.ts';
import { SPEECH } from '../../src/game/speech.ts';
import { enter } from '../../src/u4/game/town.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { FakePlatform } from '../helpers.ts';
import { steps, u4Files } from './helpers.ts';

const data = loadU4Data(u4Files());
beforeAll(() => {
  useLexicon(u4Lexicon(data));
  useSaves(ultima4Saves);
  const m = new Map<string, string>();
  useStore({
    get length() {
      return m.size;
    },
    key: (i) => [...m.keys()][i] ?? null,
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => void m.set(k, String(v)),
    removeItem: (k) => void m.delete(k),
    clear: () => m.clear(),
  });
});
afterAll(() => useStore());

/** A game in Britain (Iolo's town: a bard, compassion), beside the townsman whose record is `n`, to the east. */
function beside(n: number, setUp: (g: U4Game) => void = () => {}): { g: U4Game; p: FakePlatform; slot: number } {
  const p = new FakePlatform();
  const g = new U4Game(data, p);
  g.options.input = 'controller';
  g.s.size = 1;
  g.s.members[0].maxHp = 400;
  g.options.rules = 'classic'; // 1985's numbers
  g.s.karma[1] = 50;
  setUp(g);
  [g.s.x, g.s.y] = data.exe.places[5];
  enter(g, () => {});
  for (let i = 0; i < 32; i++) g.monsters.movement[i] = 0;
  const slot = g.monsters.talk.indexOf(n);
  [g.s.x, g.s.y] = [g.monsters.x[slot] - 1, g.monsters.y[slot]];
  g.random = () => 0xfe;
  // His Job asked before: the menu's Join is the companion's, once his Job is heard (talk.ts, the owner's, 2026-11-28).
  g.words.markHeard(g.s.location, slot, 'job');
  return { g, p, slot };
}

describe('JOIN (TLK_join)', () => {
  it('lets the town’s companion join an Avatar compassionate and strong enough', async () => {
    const { g, p, slot } = beside(1); // Iolo
    const iolo = g.monsters;
    expect(slot).toBe(31);
    steps(g, p, ['Join']);
    await talkTo(g, 'E');
    expect(p.log).toMatch(/I am honored to\s+join thee!/);
    expect(g.s.size).toBe(2);
    expect(g.s.members[1].name).toBe('Iolo');
    expect([iolo.baseTile[31], iolo.talk[31]]).toEqual([0, 0]);
    expect(p.log).not.toMatch(/Bye\./); // joined: no farewell
  });

  it('refuses as the original orders it: not compassionate enough, then not experienced enough', async () => {
    const meek = beside(1, (g) => void (g.s.karma[1] = 30));
    steps(meek.g, meek.p, ['Join', K.Escape]);
    await talkTo(meek.g, 'E');
    expect(meek.p.log).toMatch(/Thou art not\s+compassionate\s+enough/);
    const weak = beside(1, (g) => {
      g.options.rules = 'classic'; // (Modern reads the party's experience too: below)
      g.s.members[0].maxHp = 199;
    });
    steps(weak.g, weak.p, ['Join', K.Escape]);
    await talkTo(weak.g, 'E');
    expect(weak.p.log).toMatch(/not experienced\s+enough/);
    expect(weak.g.s.size).toBe(1);
  });

  it('reads the party’s whole experience in Story and Modern, the Avatar’s hit points in Classic (the owner’s; Story’s since 2026-12-19)', async () => {
    for (const rules of ['modern', 'story', 'classic'] as const) {
      // A party of two whose Avatar has 200 hit points (a third wants 300): the Avatar 100 experience, the other 300,
      // 400 in all - level 4, as if every fight's had gone to the Avatar.
      const { g, p } = beside(1, (g) => {
        g.options.rules = rules;
        const iolo = g.s.members.findIndex((m) => m.cls === 1);
        if (iolo === 1) [g.s.members[1], g.s.members[2]] = [g.s.members[2], g.s.members[1]];
        g.s.size = 2;
        g.s.members[0].maxHp = 200;
        [g.s.members[0].xp, g.s.members[1].xp] = [100, 300];
      });
      steps(g, p, ['Join', K.Escape]);
      await talkTo(g, 'E');
      expect([rules, g.s.size]).toEqual([rules, rules === 'classic' ? 2 : 3]);
    }
    // Story and Modern never stricter than 1985: hit points enough are enough, whatever the experience.
    for (const rules of ['modern', 'story'] as const) {
      const strong = beside(1, (g) => {
        g.options.rules = rules;
        g.s.members[0].xp = 0;
      });
      steps(strong.g, strong.p, ['Join']);
      await talkTo(strong.g, 'E');
      expect([rules, strong.g.s.size]).toEqual([rules, 2]);
    }
  });

  // Experience for the quest (questXp.ts, the owner's, 2026-12-04): a companion joins at the Avatar's level less two at
  // the least (Story and Modern), as Lord British raises one; and every companion joined pays each member 100.
  it('brings a joining companion up to the Avatar’s level less two in Story and Modern, never in Classic', async () => {
    for (const rules of ['modern', 'story', 'classic'] as const) {
      const { g, p } = beside(1, (g) => {
        g.options.rules = rules;
        g.s.members[0].maxHp = 600; // level 6
        g.s.members[0].xp = 1600;
      });
      steps(g, p, ['Join']);
      await talkTo(g, 'E');
      const iolo = g.s.members[1];
      expect(iolo.name).toBe('Iolo');
      if (rules === 'classic') {
        expect([rules, iolo.xp, iolo.maxHp]).toEqual([rules, 240, 300]); // as he comes (PARTY.NEW)
        continue;
      }
      // Level 4: 400 experience, 400 hit points, whole and Good; his strength up by Lord British's raise (1-8).
      expect([rules, iolo.xp, iolo.maxHp, iolo.hp, iolo.status]).toEqual([rules, 400, 400, 400, 'G']);
      expect(iolo.str).toBeGreaterThan(16);
    }
    // One already as high is left as they come.
    const low = beside(1, (g) => {
      g.s.members[0].maxHp = 400; // level 4: 2 the floor, Iolo's 3 above it
      g.s.members[0].xp = 400;
    });
    steps(low.g, low.p, ['Join']);
    await talkTo(low.g, 'E');
    expect([low.g.s.members[1].xp, low.g.s.members[1].maxHp]).toEqual([240, 300]);
  });

  it('pays each member 0.1 of a level as the last companion joins: the party whole', async () => {
    const { g, p } = beside(1, (g) => {
      g.options.rules = 'modern';
      g.s.size = 7; // every companion but Iolo, who waits in the last place
      const iolo = g.s.members.findIndex((m) => m.cls === 1);
      [g.s.members[iolo], g.s.members[7]] = [g.s.members[7], g.s.members[iolo]];
      g.s.members.forEach((m) => Object.assign(m, { status: 'G', xp: 3200, maxHp: 800 })); // the seventh level: 3200 to the eighth
    });
    steps(g, p, ['Join']);
    await talkTo(g, 'E');
    expect(g.s.size).toBe(8);
    expect(g.s.members.map((m) => m.xp)).toEqual(Array<number>(8).fill(3520));
  });

  it('lets an Avatar of an Eighth of compassion (karma 0) be joined', async () => {
    const { g, p } = beside(1, (g) => void (g.s.karma[1] = 0));
    steps(g, p, ['Join']);
    await talkTo(g, 'E');
    expect(g.s.size).toBe(2);
  });

  it('says I cannot join thee for anyone but the companion', async () => {
    const { g, p } = beside(14); // Julio: no Join on his menu, but typed, as 1985
    g.options.input = 'letters';
    p.keys.push(...[...'join\r\r'].map((c) => c.charCodeAt(0)));
    await talkTo(g, 'E');
    expect(p.log).toMatch(/He says: I\s+cannot join thee\./);
    expect(g.s.size).toBe(1);
  });

  it('offers Join after his question offers it, and says why the companion of the Avatar’s own class cannot join (the owner’s, 2026-12-01)', async () => {
    // Iolo's music liked, then Join: he joins a mage.
    const mage = beside(1, (g) => void (g.s.members[0].cls = 0));
    steps(mage.g, mage.p, ['Job', 'Play', 'Yes', 'Join']);
    await talkTo(mage.g, 'E');
    expect(mage.g.s.size).toBe(2);
    // A bard Avatar: Join is on his menu still, and his refusal says why - Iolo's place in the party is the Avatar's
    // (newGame.ts newParty).
    const bard = beside(1, (g) => void (g.s.members[0].cls = 1));
    steps(bard.g, bard.p, ['Join', K.Escape]);
    await talkTo(bard.g, 'E');
    expect(bard.p.log).toMatch(/He says: I\s+cannot join thee\./);
    expect(bard.p.log.replace(/\s+/g, ' ')).toMatch(/Thou art the party's bard thyself\./);
    expect(bard.g.s.size).toBe(1);
  });

  it('dims Join once the companion of the Avatar’s own class has said why he cannot; a refusal that may change, lit (the owner’s, 2026-12-08)', async () => {
    const joinDim = (g: U4Game): boolean | undefined => {
      const m = g.menuShown!;
      return m.dim?.[m.labels.indexOf('Join')];
    };
    const bard = beside(1, (g) => void (g.s.members[0].cls = 1));
    steps(bard.g, bard.p, ['Join', K.Escape]);
    let first: boolean | undefined;
    const next = bard.p.next;
    bard.p.next = () => ((first ??= joinDim(bard.g)), next!());
    await talkTo(bard.g, 'E');
    expect(first).toBeFalsy();
    steps(bard.g, bard.p, [K.Escape]);
    let again: boolean | undefined;
    const next2 = bard.p.next;
    bard.p.next = () => ((again ??= joinDim(bard.g)), next2());
    await talkTo(bard.g, 'E');
    expect(again).toBe(true);
    // Not compassionate enough: Join lit still, the Avatar may come back.
    const meek = beside(1, (g) => void (g.s.karma[1] = 30));
    steps(meek.g, meek.p, ['Join', K.Escape]);
    await talkTo(meek.g, 'E');
    steps(meek.g, meek.p, [K.Escape]);
    let lit: boolean | undefined;
    const next3 = meek.p.next;
    meek.p.next = () => ((lit ??= joinDim(meek.g)), next3!());
    await talkTo(meek.g, 'E');
    expect(lit).toBeFalsy();
  });

  it('says why, with Dialog on Play, in the speech box after the refusal - not in the log behind it (the owner’s, 2026-12-01)', async () => {
    const { g, p } = beside(1, (g) => {
      g.s.members[0].cls = 1;
      g.options.dialog = 'play';
      g.inPlay = true;
    });
    const printed: [number, string][] = [];
    const print = g.print.bind(g);
    g.print = (text: string) => {
      printed.push([g.text.current, text]);
      print(text);
    };
    steps(g, p, ['Join', K.Escape]);
    // (The box's last page waits for a key the script has no more of.)
    await talkTo(g, 'E').catch((e: Error) => expect(e.message).toMatch(/ran out of keys/));
    const where = (word: string): number[] => printed.filter(([, t]) => t.includes(word)).map(([w]) => w);
    expect(where('thyself.')).toEqual([SPEECH]);
    expect(where('cannot')).toEqual([SPEECH]);
  });

  it('never takes a ninth, nor one already in the party', async () => {
    const full = beside(1, (g) => {
      g.s.size = 8;
      g.s.members[0].maxHp = 800;
    });
    steps(full.g, full.p, ['Join', K.Escape]);
    await talkTo(full.g, 'E');
    expect(full.g.s.size).toBe(8);
    // Iolo in the party already: Britain is entered without him (C_3F4A), and no one is there to ask.
    const p = new FakePlatform();
    const g = new U4Game(data, p);
    g.s.size = 2;
    g.s.members[1].cls = 1;
    [g.s.x, g.s.y] = data.exe.places[5];
    enter(g, () => {});
    expect(g.monsters.baseTile[31]).toBe(0); // C_3F4A clears him from the map (his conversation's index stays)
  });

  it('shows the new member in the party’s panel', async () => {
    const { g, p } = beside(1);
    steps(g, p, ['Join']);
    await talkTo(g, 'E');
    g.options.tileSet = 'original'; // 1985's panel
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(p.rows[2].join('').slice(24, 30)).toBe('2-Iolo');
    g.options.tileSet = 'standard'; // and the Enhanced one's
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(p.rows[2].join('').slice(24, 28)).toBe('Iolo');
  });
});

describe('GIVE (TLK_give)', () => {
  it('gives a beggar gold, a compassion gain once in 16 moves', async () => {
    const { g, p, slot } = beside(16); // Sprite, the beggar
    expect(g.monsters.baseTile[slot]).toBe(0x58);
    g.s.gold = 100;
    g.s.moves = 32;
    g.s.lastKarmaTalk = 0;
    steps(g, p, ['Give', K.Right, Pad.A, 'Give', K.Up, Pad.A, K.Escape]); // 10 gold, then 1
    await talkTo(g, 'E');
    expect(g.s.gold).toBe(89);
    expect(g.s.karma[1]).toBe(52); // +2 the first time, none the second in the same 16 moves
    expect(p.log).toMatch(/Oh, Thank thee!/);
  });

  it('says Thou hast not that much gold! and takes none', async () => {
    const { g, p } = beside(16);
    g.s.gold = 5;
    steps(g, p, ['Give', K.Right, Pad.A, K.Escape]);
    await talkTo(g, 'E');
    expect(g.s.gold).toBe(5);
    expect(p.log).toMatch(/Thou hast not\s+that much gold!/);
  });

  it('keeps his gold from anyone not a beggar, asked by typing GIVE as 1985: no Give on his menu (the owner’s, 2026-12-01)', async () => {
    const shown = beside(14);
    steps(shown.g, shown.p, ['Job', K.Escape]);
    await talkTo(shown.g, 'E');
    expect(shown.g.menuShown?.labels ?? []).not.toContain('Give');
    const { g, p } = beside(14);
    g.options.input = 'letters';
    g.s.gold = 100;
    p.keys.push(...[...'give\r\r'].map((c) => c.charCodeAt(0)));
    await talkTo(g, 'E');
    expect(g.s.gold).toBe(100);
    expect(p.log).toMatch(/I do not need\s+thy gold\./);
  });
});
