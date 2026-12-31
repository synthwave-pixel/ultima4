import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { arrangementsFor, arrangementsOf, SOUNDTRACKS, type Occasion } from '../../src/audio/soundtracks.ts';
import { useTunes } from '../../src/audio/tuneSet.ts';
import { xmiSequenceCount } from '../../src/audio/xmi.ts';
import { MUSIC_MAP, type MusicEntry } from '../../src/u4/audio/soundMap.ts';
import { U4_PICKS, U4_TUNE_NAMES, U4_TUNES, U4Tune } from '../../src/u4/audio/tunes.ts';
import { beginBattle } from '../../src/u4/game/battle.ts';
import {
  FAIR_PAGE,
  musicAtPrompt,
  musicForPlace,
  musicForStoryPage,
  placeMusic,
  playedThrough,
  playSetPiece,
} from '../../src/u4/game/music.ts';
import { K, Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import { readTitleExe } from '../../src/u4/data/titleExe.ts';
import { holeUp } from '../../src/u4/game/camp.ts';
import { fightRoom, type CombatView } from '../../src/u4/game/combat.ts';
import { raised } from '../../src/u4/game/death.ts';
import { foesTurn } from '../../src/u4/game/foes.ts';
import { lordBritish } from '../../src/u4/game/lordBritish.ts';
import { peer, vision } from '../../src/u4/game/peer.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { openShop } from '../../src/u4/game/shops.ts';
import { shrine } from '../../src/u4/game/shrine.ts';
import { tellStory } from '../../src/u4/game/storyPages.ts';
import { StoryScreen } from '../../src/u4/game/storyScreen.ts';
import { U4Title } from '../../src/u4/game/title.ts';
import { enter, klimb } from '../../src/u4/game/town.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { ABYSS_MOUTH, useItem, type UseView } from '../../src/u4/game/use.ts';
import { renderJobs } from '../../tools/music/render.ts';
import { DECEIT, inDungeon } from './dungeonHelpers.ts';
import { data, memoryStore, party } from './magicHelpers.ts';
import { script } from './menuScript.ts';

/**
 * Ultima IV's music (plan 11c): the Upgrade's nine rendered in every arrangement the Sound choices play, and played
 * where the owner placed them (docs/u4-sound-audit.md §2.3-2.4, §8: the owner's answers 1(a) and 2(b)).
 */

beforeEach(memoryStore);
afterEach(() => {
  useTunes(null);
  useStore();
  useLexicon(null);
});

const PUBLIC = fileURLToPath(new URL('../../public/u4music', import.meta.url));
const OCCASIONS: (Occasion | undefined)[] = [undefined, 'title', 'shrine', 'introduction', 'closing'];

describe('Ultima IV’s tunes, as rendered', () => {
  it('pick each tune’s arrangements, borrowed from Ultima V’s tune of the same role', () => {
    const borrowed: [string, string][] = [
      ['TOWNS', 'TRNTLLA.XMI'],
      ['BRITANNIA', 'BRITLAND.XMI'],
      ['DUNGEONS', 'HALLS.XMI'],
      ['CASTLES', 'MONARCH.XMI'],
      ['COMBAT', 'ENGGMNT.XMI'],
      ['SHRINES', 'STONES.XMI'],
      ['RULEBRITANNIA', 'RULEBRIT.XMI'],
    ];
    for (const [u4, u5] of borrowed)
      for (const s of ['classical', 'electronic'] as const)
        expect(arrangementsFor(s, u4, undefined, U4_PICKS), `${s} ${u4}`).toEqual(arrangementsFor(s, u5));
    // The title's and the story's own (Ultima V's title theme's and introduction's choices).
    expect(arrangementsFor('classical', 'TOWNS', 'title', U4_PICKS)).toEqual(['consort']);
    expect(arrangementsFor('electronic', 'TOWNS', 'title', U4_PICKS)).toEqual(['upsidedown']);
    expect(arrangementsFor('classical', 'TOWNS', 'introduction', U4_PICKS)).toEqual(['consort']);
    expect(arrangementsFor('classical', 'SHRINES', 'shrine', U4_PICKS)).toEqual(['piano']);
    expect(arrangementsFor('classical', 'RULEBRITANNIA', 'closing', U4_PICKS)).toEqual(['piano']);
    // No night in Ultima IV; the two with no Ultima V match have picks of their own.
    expect(arrangementsFor('classical', 'BRITANNIA', 'night', U4_PICKS)).toEqual(
      arrangementsFor('classical', 'BRITANNIA', undefined, U4_PICKS),
    );
    expect(arrangementsFor('classical', 'SHOPS', undefined, U4_PICKS)).toEqual(['consort', 'celtic']);
    expect(arrangementsFor('classical', 'FANFARE', undefined, U4_PICKS)).toEqual(['orchestra']);
    for (const name of Object.keys(U4_PICKS)) expect(U4_TUNE_NAMES).toContain(name);
  });

  it('has every tune in every arrangement a Sound choice plays, each file shipped', () => {
    for (const name of U4_TUNE_NAMES)
      for (const soundtrack of SOUNDTRACKS)
        for (const occasion of OCCASIONS)
          for (const a of arrangementsFor(soundtrack, name, occasion, U4_PICKS)) {
            const entry = U4_TUNES.manifest[name]?.[a];
            expect(entry, `${name} ${a}`).toBeDefined();
            expect(existsSync(join(PUBLIC, entry!.file)), entry!.file).toBe(true);
            expect(entry!.loopStart).toBeGreaterThan(0);
            expect(entry!.loopEnd).toBeGreaterThan(entry!.loopStart);
          }
  });

  it('ships its source and its credits', () => {
    expect(xmiSequenceCount(new Uint8Array(readFileSync(join(PUBLIC, 'LARGE.XMI'))))).toBe(9);
    const readme = readFileSync(join(PUBLIC, 'README.txt'), 'utf8');
    for (const credit of ['Aridindae Dragon', 'SpiritWind', 'Minstrel', 'MuseScore General', 'Origin Systems'])
      expect(readme).toContain(credit);
    for (const name of U4_TUNE_NAMES) expect(readme).toContain(name);
    expect(existsSync(join(PUBLIC, 'MuseScore_General_License.md'))).toBe(true);
  });

  it('is rendered whole: the nine in every arrangement, each from its sequence of LARGE.XMI', () => {
    const jobs = renderJobs(U4_TUNES, []);
    const want = U4_TUNE_NAMES.flatMap((tune, i) =>
      arrangementsOf(tune, U4_PICKS).map((arrangement) => ({
        tune,
        arrangement,
        source: { file: 'LARGE.XMI', sequence: i },
        rest: tune === 'FANFARE' ? 5 : 0,
      })),
    );
    expect(jobs).toEqual(want);
    expect(jobs.length).toBeGreaterThan(9 * 2);
  });
});

/** A party in Britannia whose sound keeps each tune asked for (and its occasion), and each sleep's length. */
function listening(): ReturnType<typeof party> & { asked: [number, Occasion | undefined][]; slept: number[] } {
  const it = party(1);
  const asked: [number, Occasion | undefined][] = [];
  const slept: number[] = [];
  it.p.sound.music = (tune, occasion) => void asked.push([tune, occasion]);
  it.p.sleep = async (ms?: number) => void slept.push(ms ?? 0);
  return { ...it, asked, slept };
}

const T = U4Tune;
const last = (asked: [number, Occasion | undefined][]) => asked.at(-1);

describe('Ultima IV’s music, by where the party is', () => {
  it('plays each place’s tune: Britannia, the castles, the towns and villages, the dungeons, a fight', () => {
    const { g, asked } = listening();
    const at = (location: number): number => {
      g.s.location = location;
      musicForPlace(g);
      return last(asked)![0];
    };
    expect(at(0)).toBe(T.Britannia);
    for (const transport of [0x10, 0x14, 0x18]) {
      g.s.transport = transport; // a ship, a horse, the balloon: Britannia's still
      expect(at(0)).toBe(T.Britannia);
    }
    for (let l = 1; l <= 4; l++) expect(at(l), `castle ${l}`).toBe(T.Castles);
    for (let l = 5; l <= 0x10; l++) expect(at(l), `town ${l}`).toBe(T.Towns);
    for (let l = 0x11; l <= 0x18; l++) expect(at(l), `dungeon ${l}`).toBe(T.Dungeons);
    g.s.location = 0;
    beginBattle(g, 0x80, null);
    expect(placeMusic(g)).toBe('combat');
    expect(at(0)).toBe(T.Combat);
    expect(asked.every(([, o]) => o === undefined)).toBe(true);
  });

  it('holds a set piece till the next prompt, then the place’s tune', () => {
    const pieces: [keyof typeof MUSIC_MAP, number, Occasion | undefined][] = [
      ['lordBritish', T.RuleBritannia, undefined],
      ['shop', T.Shops, undefined],
      ['shrine', T.Shrines, 'shrine'],
      ['peer', T.Shrines, undefined],
      ['camp', T.None, undefined],
      ['death', T.None, undefined],
      ['chamber', T.Shrines, 'shrine'],
      ['emptyChamber', T.None, undefined],
      ['title', T.Towns, 'title'],
      ['story', T.None, undefined],
      ['fair', T.Towns, 'introduction'],
    ];
    for (const [name, tune, occasion] of pieces) {
      const { g, asked } = listening();
      g.s.location = 1;
      playSetPiece(g, name);
      expect(last(asked), name).toEqual([tune, occasion]);
      musicForPlace(g); // a fight's end, say: the set piece still
      expect(last(asked), name).toEqual([tune, occasion]);
      musicAtPrompt(g);
      expect(last(asked), name).toEqual([T.Castles, undefined]);
      musicAtPrompt(g);
      expect(last(asked), name).toEqual([T.Castles, undefined]);
    }
  });

  it('lets a fight sound over a set piece, and gives the set piece the music back after it', () => {
    const { g, asked } = listening();
    playSetPiece(g, 'camp');
    beginBattle(g, 0x80, null);
    musicForPlace(g);
    expect(last(asked)).toEqual([T.Combat, undefined]);
    g.battle = null;
    musicForPlace(g);
    expect(last(asked)).toEqual([T.None, undefined]); // the camp's silence again, as the Upgrade's
    musicAtPrompt(g);
    expect(last(asked)).toEqual([T.Britannia, undefined]);
  });

  it('plays the Fanfare through once as the infinity is shown, then Rule Britannia over the voice', async () => {
    const { g, asked, slept } = listening();
    playSetPiece(g, 'infinity');
    expect(asked[0]).toEqual([T.Fanfare, undefined]);
    musicAtPrompt(g); // the end holds through anything that might ask
    expect(last(asked)).toEqual([T.Fanfare, undefined]);
    await Promise.resolve();
    await Promise.resolve();
    expect(slept).toEqual([playedThrough(T.Fanfare)]);
    expect(last(asked)).toEqual([T.RuleBritannia, 'closing']);
    musicAtPrompt(g);
    expect(last(asked)).toEqual([T.RuleBritannia, 'closing']);
  });

  it('forgets the Fanfare’s follow-on when something else has taken the music first', async () => {
    const { g, p, asked } = listening();
    let wake = (): void => {};
    p.sleep = () => new Promise<void>((r) => (wake = r));
    playSetPiece(g, 'infinity');
    playSetPiece(g, 'title');
    wake();
    await Promise.resolve();
    await Promise.resolve();
    expect(asked).toEqual([
      [T.Fanfare, undefined],
      [T.Towns, 'title'],
    ]);
  });

  it('times the Fanfare by its render (less the five seconds’ rest, then three seconds into it, for a cold fetch and decode), else by the Upgrade’s 43 s', () => {
    const file = (loopStart: number, loopEnd: number) => ({ file: 'x', loopStart, loopEnd });
    expect(playedThrough(T.Fanfare, { FANFARE: { original: file(4.5, 52.5), orchestra: file(4.5, 51) } })).toBe(46000);
    expect(playedThrough(T.Fanfare, {})).toBe(46000);
    const real = playedThrough(T.Fanfare);
    expect(real).toBeGreaterThan(40000);
    expect(real).toBeLessThan(48000);
  });

  it('keeps the story silent till the fair’s page, then Towns, kept as the pages are turned back', () => {
    const { g, asked } = listening();
    expect(FAIR_PAGE).toBe(0x2b);
    musicForStoryPage(g, 0x1d);
    expect(last(asked)).toEqual([T.None, undefined]);
    musicForStoryPage(g, FAIR_PAGE - 1);
    expect(last(asked)).toEqual([T.None, undefined]);
    musicForStoryPage(g, FAIR_PAGE);
    expect(last(asked)).toEqual([T.Towns, 'introduction']);
    musicForStoryPage(g, FAIR_PAGE - 1);
    expect(last(asked)).toEqual([T.Towns, 'introduction']);
    musicForStoryPage(g, 0x34);
    expect(last(asked)).toEqual([T.Towns, 'introduction']);
  });

  it('is the map’s: every place and set piece with its tune and how long it holds', () => {
    const map: Readonly<Record<string, MusicEntry>> = MUSIC_MAP;
    const table = Object.fromEntries(Object.entries(map).map(([n, e]) => [n, [e.tune, e.occasion, e.holds]]));
    expect(table).toEqual({
      britannia: [T.Britannia, undefined, 'place'],
      towns: [T.Towns, undefined, 'place'],
      castles: [T.Castles, undefined, 'place'],
      dungeons: [T.Dungeons, undefined, 'place'],
      combat: [T.Combat, undefined, 'place'],
      title: [T.Towns, 'title', 'prompt'],
      story: [T.None, undefined, 'prompt'],
      fair: [T.Towns, 'introduction', 'prompt'],
      lordBritish: [T.RuleBritannia, undefined, 'prompt'],
      shop: [T.Shops, undefined, 'prompt'],
      shrine: [T.Shrines, 'shrine', 'prompt'],
      peer: [T.Shrines, undefined, 'prompt'],
      camp: [T.None, undefined, 'prompt'],
      death: [T.None, undefined, 'prompt'],
      chamber: [T.Shrines, 'shrine', 'prompt'],
      emptyChamber: [T.None, undefined, 'prompt'],
      infinity: [T.Fanfare, undefined, 'end'],
      voice: [T.RuleBritannia, 'closing', 'end'],
    });
    // Every tune of the nine is placed somewhere.
    for (let t = 1; t <= 9; t++)
      expect(
        Object.values(map).some((e) => e.tune === t),
        `tune ${t}`,
      ).toBe(true);
  });
});

/** Whatever is asked after the keys run out (a menu, a prompt): the run ended there. */
const ranOut = (run: Promise<unknown>) => expect(run).rejects.toThrow(/ran out of keys/);
/** The game's rolls: `first` in order, then a sequence that goes round (camp.test's). */
function rolls(first: number[]): (lo: number, hi: number) => number {
  let i = 0;
  let seed = 7;
  return () => {
    if (i < first.length) return first[i++];
    seed = (Math.imul(seed, 1103515245) + 12345) >>> 0;
    return (seed >>> 16) & 0xff;
  };
}
const combatView = (): CombatView => ({ draw: () => {}, say: () => {}, idle: () => {}, panel: () => {} });

describe('Ultima IV’s music, as the game plays', () => {
  it('plays the place’s tune at each prompt, the title let go: Britannia, a town, a castle, a dungeon', async () => {
    const cases: [number, number][] = [
      [0, T.Britannia],
      [6, T.Towns], // Britain
      [1, T.Castles], // Lord British's
      [DECEIT, T.Dungeons],
    ];
    for (const [location, tune] of cases) {
      const { g, asked } = listening();
      playSetPiece(g, 'title');
      if (location) {
        [g.s.x, g.s.y] = data.exe.places[location - 1];
        enter(g, () => {});
      }
      await ranOut(new U4Play(g).run());
      expect(last(asked), `location ${location}`).toEqual([tune, undefined]);
    }
  });

  it('plays Combat for a dungeon’s room, and the dungeon’s again as it is left', async () => {
    const { g, p } = inDungeon(DECEIT);
    const asked: number[] = [];
    p.sound.music = (tune) => void asked.push(tune);
    [g.s.z, g.s.x, g.s.y, g.s.facing] = [1, 0, 1, 0]; // room 1 (rooms.test's)
    // Lost at once: the party raised in Lord British's castle, silent till the prompt there.
    g.s.members[0].status = 'D';
    g.s.members[0].hp = 0;
    expect(await fightRoom(g, combatView(), foesTurn)).toBe('lost');
    expect(asked).toEqual([T.Combat, T.None, T.None]);
    p.keys.push(Pad.A); // All is lost (death.ts allIsLost): no save, Lord British's aid
    await ranOut(new U4Play(g).run());
    expect(asked.at(-1)).toBe(T.Castles);
  });

  it('keeps a camp silent, an ambush Combat, then silent again till the prompt', async () => {
    const { g, asked } = listening();
    g.options.rules = 'classic'; // the one-turn camp: no wait asked first (campWait.test)
    g.random = rolls([0x08, 0x02]); // ambushed by rogues (camp.test's)
    const combat = combatView();
    combat.draw = () => void g.battle?.foes.fill(null); // beaten at once
    await holeUp(g, { say: () => {}, panel: () => {}, show: () => {}, combat });
    expect(asked.map(([t]) => t)).toEqual([T.None, T.Combat, T.None]);
  });

  it('plays the party dead silent, then the castle’s at the prompt once raised', async () => {
    const { g, p, asked } = listening();
    raised(g, () => {});
    expect(asked).toEqual([[T.None, undefined]]);
    p.keys.push(Pad.A); // All is lost (death.ts allIsLost): no save, Lord British's aid
    await ranOut(new U4Play(g).run());
    expect(last(asked)).toEqual([T.Castles, undefined]);
  });

  it('plays Rule Britannia for Lord British’s audience, the castle’s after', async () => {
    useLexicon(u4Lexicon(data));
    const { g, p, asked } = listening();
    g.s.metLordBritish = 1;
    [g.s.x, g.s.y] = data.exe.places[0];
    enter(g, () => {});
    const ladder = g.town!.map.indexOf(0x1b);
    [g.s.x, g.s.y] = [ladder % 32, ladder >> 5];
    klimb(g, () => {});
    p.keys.push(K.Escape);
    await lordBritish(g);
    expect(last(asked)).toEqual([T.RuleBritannia, undefined]);
    await ranOut(new U4Play(g).run());
    expect(last(asked)).toEqual([T.Castles, undefined]);
  });

  it('plays Shops in a shop', async () => {
    const { g, asked } = listening();
    [g.s.x, g.s.y] = data.exe.places[5];
    enter(g, () => {});
    await ranOut(openShop(g, 0, null));
    expect(asked).toEqual([[T.Shops, undefined]]);
  });

  it('plays the shrine tune, looped, in the Codex’s chamber; the Upgrade (2001) keeps its silence (the owner’s, 2026-12-13)', () => {
    for (const [choice, tune, occasion] of [
      ['classical', T.Shrines, 'shrine'],
      ['electronic', T.Shrines, 'shrine'],
      ['ambient', T.Shrines, 'shrine'],
      ['upgrade', T.None, undefined],
    ] as const) {
      const { g, asked } = listening();
      g.options.soundChoice = choice;
      playSetPiece(g, 'chamber');
      expect(last(asked), choice).toEqual([tune, occasion]);
      // The music's own, whatever the effects.
      g.options.effectsChoice = choice === 'upgrade' ? 'classical' : 'speaker';
      playSetPiece(g, 'chamber');
      expect(last(asked), `${choice}, other effects`).toEqual([tune, occasion]);
    }
  });

  it('plays the shrine tune once the rune seats the party, and none without it', async () => {
    const { g, asked } = listening();
    const view = { say: () => {}, panel: () => {}, show: () => {}, draw: () => {}, idle: () => {} };
    g.s.runes = 0;
    await shrine(g, view, 0x19);
    expect(asked).toEqual([]);
    g.s.runes = 0xff;
    await ranOut(shrine(g, view, 0x19));
    expect(asked).toEqual([[T.Shrines, 'shrine']]);
  });

  it('plays the shrine tune over a gem’s map (the Apple II’s Peer and View), the place’s at the next prompt', async () => {
    const { g, p, asked } = listening();
    g.s.gems = 1;
    p.keys.push(Pad.A);
    await peer(g, { draw: () => {} }, () => {});
    expect(asked).toEqual([[T.Shrines, undefined]]);
    await ranOut(new U4Play(g).run());
    expect(last(asked)).toEqual([T.Britannia, undefined]);
    // The View spell shows the same map, by the same routine (the Apple II's do_view).
    asked.length = 0;
    p.keys.push(Pad.A);
    await vision(g, { draw: () => {} });
    expect(asked).toEqual([[T.Shrines, undefined]]);
  });

  it('plays Towns at the title from the opening on, and as its menu comes round', async () => {
    const { g, p, asked } = listening();
    const content = new U4Title(g).content();
    p.keys.push(K.Escape); // the opening cut short
    await content.opening();
    expect(asked[0]).toEqual([T.Towns, 'title']);
    asked.length = 0;
    content.playTheme();
    expect(asked).toEqual([[T.Towns, 'title']]);
  });

  it('keeps the story silent till the fair’s page, then Towns; B to the gypsy’s table too', async () => {
    const t = readTitleExe(data.files.get('TITLE.EXE'));
    const run = (keys: number[]) => {
      const { g, p, asked } = listening();
      const waits: ([number, Occasion | undefined] | undefined)[] = [];
      let n = 0;
      p.next = () => {
        waits.push(last(asked));
        return n < keys.length ? keys[n++] : undefined;
      };
      return { waits, asked, done: tellStory(g, t, new StoryScreen(g)) };
    };
    const read = run(Array<number>(24).fill(Pad.A));
    await read.done;
    expect(read.waits[0]).toEqual([T.None, undefined]);
    expect(read.waits[FAIR_PAGE - 0x1d - 1]).toEqual([T.None, undefined]);
    expect(read.waits[FAIR_PAGE - 0x1d]).toEqual([T.Towns, 'introduction']);
    expect(read.waits.at(-1)).toEqual([T.Towns, 'introduction']);
    const skipped = run([Pad.B, K.Up, Pad.A]); // B, and Yes at "Skip the story?"
    await skipped.done;
    expect(last(skipped.asked)).toEqual([T.Towns, 'introduction']);
  });
});

/** The Codex's answers (codex.test's): the altar's, the Word, the eleven, infinity. */
const VIRTUES = data.exe.names.slice(151, 159);
const ALTAR = [VIRTUES[7], data.exe.items.stoneColours[7]];
const WORD = ['ver', 'amo', 'cor'];
const ELEVEN = [...VIRTUES, ...data.exe.codex.principles.map((p) => p.charAt(0).toUpperCase() + p.slice(1))];
const SIX = [2, 3, 4, 10, 11, 12, 5, 6, 7].reduce((a, b) => a | (1 << b), 0);

describe('Ultima IV’s music at the end', () => {
  it('keeps the empty chamber quiet, the shrine tune begun with passage granted (the owner’s, 2026-12-13)', async () => {
    for (const look of ['standard', 'original'] as const) {
      const { g, p } = listening();
      g.options.tileSet = look;
      g.s.size = 8;
      for (let i = 0; i < 8; i++) Object.assign(g.s.members[i], { status: 'G', hp: 100, maxHp: 100, name: `M${i}` });
      [g.s.x, g.s.y] = ABYSS_MOUTH;
      g.s.items = SIX;
      g.s.karma.fill(0);
      g.journal.syllables = [0, 1, 2];
      enter(g, () => {});
      const i = g.dungeon!.levels[7].indexOf(0xb0);
      [g.s.z, g.s.x, g.s.y, g.s.stones, g.s.flying] = [7, i & 7, i >> 3, 0xff, 99];
      // From the altar's sound: the tunes asked for, and the darkness, the grant and the other words said, in order.
      const { darkness, granted } = g.data.exe.end.codex;
      const heard: string[] = [];
      let from = false;
      p.sound.named = (name) => (name === 'altarRight' && (from = true), Promise.resolve());
      p.sound.music = (tune) => void (from && heard.push(`tune ${tune}`));
      const print = g.print.bind(g);
      g.print = (text: string) => {
        const t = text.trim();
        if (from && t) heard.push(t === granted.trim() ? 'granted' : t === darkness.trim() ? 'darkness' : 'word');
        return print(text);
      };
      script(g, p, [...ALTAR, ...WORD]);
      const say = (text: string): void => void g.print(text);
      await useItem(g, { say, panel: () => {}, draw: () => {} }, 'stones').catch(() => {});
      const tunes = heard.filter((h) => h.startsWith('tune'));
      expect(tunes.slice(0, 2), look).toEqual([`tune ${T.None}`, `tune ${T.Shrines}`]);
      // Quiet with the darkness, through the key and the Word; the tune just as the grant is said.
      expect(heard.indexOf(`tune ${T.None}`), look).toBe(heard.indexOf('darkness') + 1);
      const at = heard.indexOf(`tune ${T.Shrines}`);
      expect(heard.slice(heard.indexOf('darkness'), at).filter((h) => h === 'word').length, look).toBeGreaterThan(3);
      expect(heard[at + 1], look).toBe('granted');
    }
  });

  it('plays the shrine tune in the chamber, then the Fanfare as the infinity is shown, played through, then Rule Britannia', async () => {
    vi.stubGlobal('location', { reload: () => {} });
    try {
      const { g, p, asked, slept } = listening();
      g.s.size = 8;
      for (let i = 0; i < 8; i++) Object.assign(g.s.members[i], { status: 'G', hp: 100, maxHp: 100, name: `M${i}` });
      [g.s.x, g.s.y] = ABYSS_MOUTH;
      g.s.items = SIX;
      g.s.karma.fill(0);
      g.journal.syllables = [0, 1, 2];
      enter(g, () => {});
      const i = g.dungeon!.levels[7].indexOf(0xb0);
      [g.s.z, g.s.x, g.s.y, g.s.stones, g.s.flying] = [7, i & 7, i >> 3, 0xff, 99];
      script(g, p, [...ALTAR, ...WORD, ...ELEVEN, Pad.A, 'Infinity', ...Array<number>(11).fill(Pad.A)]);
      const use: UseView = { say: () => {}, panel: () => {}, draw: () => {} };
      await ranOut(useItem(g, use, 'stones'));
      const at = asked.findIndex(([t]) => t === T.Fanfare);
      expect(asked.slice(at - 1, at + 2)).toEqual([
        [T.Shrines, 'shrine'],
        [T.Fanfare, undefined],
        [T.RuleBritannia, 'closing'],
      ]);
      expect(slept).toContain(playedThrough(T.Fanfare));
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
