import { beforeAll, describe, expect, it } from 'vitest';
import { useLexicon } from '../../src/game/lexicon.ts';
import { saveCodec, useSaves } from '../../src/game/saveCodec.ts';
import { exportText } from '../../src/game/transfer.ts';
import { abyssOpen, ABYSS_MOUTH, onAbyssAltar } from '../../src/u4/game/abyss.ts';
import { ABYSS, ahead } from '../../src/u4/game/dungeon.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { isShip, ON_FOOT } from '../../src/u4/game/move.ts';
import { worldTile } from '../../src/u4/data/maps.ts';
import { GATE_OPEN, Moons } from '../../src/u4/game/moons.ts';
import { ITEM, search } from '../../src/u4/game/search.ts';
import { restoreU4, ultima4Saves, type U4SaveData } from '../../src/u4/game/saves.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { IMPORT_SET, SHOWCASES } from '../../tools/saves/showcase.ts';
import { FakePlatform } from '../helpers.ts';
import { data } from './magicHelpers.ts';

beforeAll(() => {
  useLexicon(u4Lexicon(data));
  useSaves(ultima4Saves);
});

/** Showcase `file` made, exported and taken up again, as Import and Journey Onward would. */
async function taken(file: string): Promise<{ g: U4Game; options: Record<string, unknown> }> {
  const sc = SHOWCASES.find((s) => s.file === file)!;
  const text = exportText(await sc.make())!;
  const d = saveCodec().parse(text) as U4SaveData & { settings: Record<string, unknown> };
  const g = new U4Game(data, new FakePlatform());
  restoreU4(g, d, true);
  return { g, options: d.settings };
}

describe('the showcase saves (tools/saves/showcase.ts, showcase4/)', () => {
  it('are twenty, each the Avatar "Avatar" under Modern rules, taken up whole', async () => {
    expect(SHOWCASES.map((s) => s.file)).toHaveLength(20);
    for (const sc of SHOWCASES) {
      const { g, options } = await taken(sc.file);
      expect(g.s.members[0].name, sc.file).toBe('Avatar');
      expect(options.rules, sc.file).toBe('modern');
      expect(
        g.s.members.slice(0, g.s.size).every((m) => m.status === 'G' && m.hp === m.maxHp),
        sc.file,
      ).toBe(true);
    }
  });

  it("carries the gypsy's seven questions in each export, for Ultima V's import to test with (the U4 -> U5 contract)", async () => {
    for (const sc of SHOWCASES) {
      const text = exportText(await sc.make())!;
      const d = saveCodec().parse(text) as U4SaveData;
      const asked = d.gypsy?.asked ?? [];
      expect(asked, sc.file).toHaveLength(7);
      for (const q of asked) expect(q.a < q.b && (q.won === q.a || q.won === q.b), sc.file).toBe(true);
      // The class's virtue, chosen wherever it is offered (newGame.ts readingFor), wins the last question.
      const { g } = await taken(sc.file);
      expect(g.gypsy, sc.file).toEqual(asked);
      expect(asked[6].won, sc.file).toBe(g.s.members[0].cls);
    }
  });

  it('addresses the Avatar as Sir (0x0b, as a new game writes it), and has come to the shrine of each virtue elevated', async () => {
    for (const sc of SHOWCASES) {
      const { g } = await taken(sc.file);
      expect(g.s.members[0].sex.charCodeAt(0), sc.file).toBe(0x0b);
      const elevated = g.karma.elevated.flatMap((e, v) => (e ? [v] : []));
      for (const v of elevated) expect(g.journal.shrines, `${sc.file} shrine ${v}`).toContain(v);
    }
  });

  it('begins the new game alone, as the gypsy sends the Avatar out', async () => {
    const { g } = await taken('01-new-game');
    expect([g.s.size, g.s.location, g.s.members[0].maxHp]).toEqual([1, 0, 200]);
  });

  it('puts the frigate and the balloon under the party', async () => {
    expect(isShip((await taken('07-frigate')).g.s.transport)).toBe(true);
    const { g } = await taken('08-balloon');
    expect([g.s.transport, g.s.flying]).toEqual([0x18, 1]);
  });

  it('stands the party before Deceit’s altar, its stone still there to find', async () => {
    const { g } = await taken('11-dungeon-altar');
    expect(g.s.location).toBe(17);
    expect(ahead(g) & 0xf0).toBe(0xb0);
    expect(g.s.stones).toBe(0);
  });

  it('gives the level-8 party its companions and nothing more of the quest', async () => {
    const { g } = await taken('12-castle-level-8');
    const s = g.s;
    expect(s.size).toBe(8);
    expect(s.members.every((m) => m.maxHp === 800)).toBe(true);
    expect([s.runes, s.stones, s.items]).toEqual([0, 0, 0]);
    expect(s.karma.every((k) => k >= 40)).toBe(true);
    expect([s.location, s.x, s.y]).toEqual([0, ...data.exe.places[0]]);
  });

  it('makes a partial Avatar in all eight for Lord British’s audience', async () => {
    const { g } = await taken('13-avatarhood');
    expect(g.s.karma).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);
    expect(g.s.runes).toBe(0xff);
  });

  it('brings the quest done to the Abyss: on foot by its mouth, its first level, its last altar', async () => {
    // On foot on the hills by the mouth, two lava squares away - no ship sails the lava (the owner's, 2026-12-14) - their
    // ship moored at the landing where the inlet ends, on water it sails.
    const mouth = (await taken('14-abyss-mouth')).g;
    expect([mouth.s.transport, mouth.s.x, mouth.s.y]).toEqual([ON_FOOT, ABYSS_MOUTH[0] + 2, ABYSS_MOUTH[1] - 1]);
    expect(worldTile(mouth.world, mouth.s.x, mouth.s.y)).toBe(0x07);
    const n = mouth.monsters;
    const ship = Array.from({ length: 32 }, (_, i) => i).find((i) => isShip(n.baseTile[i]))!;
    expect(ship).toBeDefined();
    expect([n.x[ship], n.y[ship]]).toEqual([0xe6, 0xe0]);
    expect(worldTile(mouth.world, n.x[ship], n.y[ship])).toBeLessThan(2);
    expect([mouth.s.stones, mouth.s.karma.every((k) => k === 0)]).toEqual([0xff, true]);
    expect(mouth.words.knows(data.exe.codex.passage)).toBe(true);
    expect(abyssOpen(mouth)).toBe(false); // the bell, book and candle still to use there
    const first = (await taken('15-abyss')).g;
    expect([first.s.location, first.s.z, abyssOpen(first)]).toEqual([ABYSS, 0, true]);
    const last = (await taken('16-codex')).g;
    expect([last.s.location, last.s.z, onAbyssAltar(last)]).toEqual([ABYSS, 7, true]);
    expect(last.s.members.every((m) => m.weapon === 15 && m.armour === 7)).toBe(true);
  });

  it('puts the quest done but its Bell aboard ship on the Bell’s square: Search finds it, then sail to the Abyss (the owner’s, 2026-12-14)', async () => {
    const { g } = await taken('17-bell');
    const bell = data.exe.items.search.finds.find((f) => f.what === 'bell')!;
    expect(isShip(g.s.transport)).toBe(true);
    expect([g.s.location, g.s.x, g.s.y]).toEqual([0, bell.x, bell.y]);
    expect(g.s.items & (1 << ITEM.bell)).toBe(0);
    expect(g.s.items & (1 << ITEM.book) && g.s.items & (1 << ITEM.candle) && g.s.items & (1 << ITEM.skull)).toBeTruthy();
    expect(g.s.stones).toBe(0xff);
    const said: string[] = [];
    await search(g, { say: (t) => void said.push(t), panel: () => {}, draw: () => {} });
    expect(g.s.items & (1 << ITEM.bell)).toBe(1 << ITEM.bell);
  });

  it('stands the party beside the gate that opens under both full moons, Spirituality ready: a wait, and through to its shrine (the owner’s, 2026-12-14)', async () => {
    const { g } = await taken('18-spirituality');
    const gates = data.exe.moongates;
    const [gx, gy] = gates[4]; // Trammel's full phase: the gate it opens
    expect([g.s.location, g.s.transport]).toEqual([0, ON_FOOT]);
    expect(Math.abs(g.s.x - gx) + Math.abs(g.s.y - gy)).toBe(1); // beside it: Hole up's wait for the gate offered
    expect(g.s.runes & (1 << 6)).toBe(1 << 6);
    expect(g.words.knows(data.exe.shrine.mantras[6])).toBe(true);
    // The moons as Journey Onward takes them up (play.ts), stepped a turn at a time: the gate opens there, both full.
    const m = new Moons(g.s, gates);
    const p = { trammel: g.s.trammel, felucca: g.s.felucca };
    let turns = 0;
    while (!(m.gateTile === GATE_OPEN && m.gateX === gx && m.gateY === gy) && turns < 100) {
      m.step(p, gates);
      turns++;
    }
    expect(turns).toBeGreaterThan(4);
    expect(turns).toBeLessThanOrEqual(30);
    expect([p.trammel, p.felucca]).toEqual([4, 4]);
  });

  it('lands the party above the daemons’ valley, the Horn held and their ship moored in the channel: the Shrine of Humility below (the owner’s, 2026-12-14)', async () => {
    const { g } = await taken('19-humility');
    const s = g.s;
    expect([s.location, s.transport, s.x, s.y]).toEqual([0, ON_FOOT, 0xe7, 0xd3]);
    expect(s.items & (1 << ITEM.horn)).toBe(1 << ITEM.horn);
    expect(s.runes & (1 << 7)).toBe(1 << 7);
    expect(g.words.knows(data.exe.shrine.mantras[7])).toBe(true);
    const n = g.monsters;
    const ship = Array.from({ length: 32 }, (_, i) => i).find((i) => isShip(n.baseTile[i]))!;
    expect([n.x[ship], n.y[ship]]).toEqual([0xe7, 0xcf]);
    expect(worldTile(g.world, 0xe7, 0xcf)).toBeLessThan(2);
    // The way down: straight south to the shrine, every step of it in the daemons' reach (move.ts C_2C8A).
    for (let y = 0xd4; y < 0xd8; y++) expect(worldTile(g.world, 0xe7, y), y.toString(16)).toBe(0x07);
    expect(worldTile(g.world, 0xe7, 0xd8)).toBe(0x1e);
  });

  it('puts the party aboard ship on the Skull’s square under two new moons: Search finds it (the owner’s, 2026-12-14)', async () => {
    const { g } = await taken('20-skull');
    const skull = data.exe.items.search.finds.find((f) => f.what === 'skull')!;
    expect(isShip(g.s.transport)).toBe(true);
    expect([g.s.location, g.s.x, g.s.y, g.s.trammel, g.s.felucca]).toEqual([0, skull.x, skull.y, 0, 0]);
    expect(g.s.items & ((1 << ITEM.skull) | (1 << ITEM.castSkull))).toBe(0);
    const said: string[] = [];
    await search(g, { say: (t) => void said.push(t), panel: () => {}, draw: () => {} });
    expect(g.s.items & (1 << ITEM.skull)).toBe(1 << ITEM.skull);
  });
});

describe("the saves for testing Ultima V's import (showcase4/u5-import/)", () => {
  /** Case `file`'s export, parsed, and the Avatar's name and address byte from its PARTY.SAV. */
  async function made(file: string) {
    const text = await IMPORT_SET.find((c) => c.file === file)!.make();
    const d = JSON.parse(text) as U4SaveData & { settings?: Record<string, unknown>; karma: { starts?: number[] } };
    const raw = Uint8Array.from(atob(d.save), (ch) => ch.charCodeAt(0));
    const name = String.fromCharCode(...raw.subarray(0x1c, 0x2c)).split('\0')[0];
    return {
      d,
      name,
      sex: raw[0x2c],
      cls: raw[0x2d],
      karma: Array.from({ length: 8 }, (_, i) => raw[0x146 + 2 * i] | (raw[0x147 + 2 * i] << 8)),
    };
  }

  it('gives each its own name, Sir and Lady both, and all three rule sets', async () => {
    const all = await Promise.all(IMPORT_SET.map((c) => made(c.file)));
    expect(all.map((m) => m.name)).toEqual(['Gwenllian', 'Jo', 'Ravenna', 'Bartholomew', 'Thessaly', 'Oswin', 'Ann Marie', 'Corwin']);
    expect(all.map((m) => m.sex)).toEqual([0x0c, 0x0b, 0x0c, 0x0b, 0x0c, 0x0b, 0x0c, 0x0b]);
    expect(new Set(all.map((m) => m.d.settings?.rules))).toEqual(new Set(['classic', 'story', 'modern', undefined]));
  });

  it("keeps the gypsy's answers where a new game would, and takes out what an older save lacks", async () => {
    for (const c of IMPORT_SET) {
      const { d, cls } = await made(c.file);
      const older = c.file === 'u5-05-thessaly' || c.file === 'u5-06-oswin';
      expect(d.gypsy === undefined, c.file).toBe(older);
      if (d.gypsy) expect(d.gypsy.asked[6].won, c.file).toBe(cls);
      expect(d.karma.starts === undefined, c.file).toBe(c.file === 'u5-06-oswin');
      expect(d.settings === undefined, c.file).toBe(c.file === 'u5-08-corwin');
      // A real export's settings: the game's own alone, no device settings.
      if (d.settings) expect(d.settings.input, c.file).toBeUndefined();
    }
  });

  it("covers some mantras and shrines, Spirituality's among them, all eight elevated, and the companions' looks", async () => {
    const jo = await made('u5-02-jo');
    expect([jo.d.journal?.shrines, Object.keys(jo.d.companions ?? {}).sort()]).toEqual([
      [0, 2],
      ['Dupre', 'Iolo', 'Shamino'],
    ]);
    expect((await made('u5-03-ravenna')).d.journal?.shrines).toEqual([1, 6]);
    const bart = await made('u5-04-bartholomew');
    expect([bart.karma, Object.keys(bart.d.companions ?? {}).length]).toEqual([[0, 0, 0, 0, 0, 0, 0, 0], 8]);
    const ann = await made('u5-07-ann-marie');
    expect([
      (ann.d.companions as Record<string, { v?: number }>).Katrina.v,
      (ann.d.companions as Record<string, { v?: number }>).Julia.v,
    ]).toEqual([undefined, 2]);
  });

  it('is taken up whole by this game too', async () => {
    for (const c of IMPORT_SET) {
      const d = saveCodec().parse(await c.make()) as U4SaveData;
      const g = new U4Game(data, new FakePlatform());
      restoreU4(g, d, true);
      expect(g.s.members[0].status, c.file).toBe('G');
    }
  });
});
