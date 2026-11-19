import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { GAME_ID } from '../../src/brand.ts';
import { K, Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { saveCodec, toBase64, useSaves } from '../../src/game/saveCodec.ts';
import { characters, localSave } from '../../src/game/storage.ts';
import { TitleMenu } from '../../src/game/titleMenu.ts';
import { readTitleExe } from '../../src/u4/data/titleExe.ts';
import { loadU4Data } from '../../src/u4/game/data.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import { parseU4, restoreU4, serializeU4, ultima4Saves } from '../../src/u4/game/saves.ts';
import { DEFAULT_APPEARANCE } from '../../src/game/appearance.ts';
import { U4Title } from '../../src/u4/game/title.ts';
import { FakePlatform } from '../helpers.ts';
import { u4Files } from './helpers.ts';

const files = u4Files();
const t = readTitleExe(files.get('TITLE.EXE'));

/** Local storage's shape over a map: the tests' own, apart from any other. */
function memory(): Storage {
  const m = new Map<string, string>();
  return {
    get length() {
      return m.size;
    },
    key: (i) => [...m.keys()][i] ?? null,
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => void m.set(k, String(v)),
    removeItem: (k) => void m.delete(k),
    clear: () => m.clear(),
  };
}

function make(): { g: U4Game; p: FakePlatform } {
  const p = new FakePlatform();
  const g = new U4Game(loadU4Data(files), p);
  g.options.input = 'controller';
  return { g, p };
}

beforeEach(() => {
  useStore(memory());
  useSaves(ultima4Saves);
});
afterEach(() => useStore());

describe("Ultima IV's saves (saves.ts)", () => {
  it('keeps the party and the creatures, and reads them back', () => {
    const { g } = make();
    g.s.members[0].name = 'Shalom';
    g.s.x = 12;
    g.monsters.tile[3] = 0x80;
    const text = JSON.stringify(serializeU4(g));
    const d = parseU4(text);
    const { g: other } = make();
    saveCodec().restore(other, d, true);
    expect(other.s.members[0].name).toBe('Shalom');
    expect(other.s.x).toBe(12);
    expect(other.monsters.tile[3]).toBe(0x80);
  });

  it('keeps the looks made at the mirror beside PARTY.SAV, as Ultima V keeps them (plan 8g)', () => {
    const { g } = make();
    const party = serializeU4(g).save;
    g.appearance = { ...DEFAULT_APPEARANCE, figure: 2, main: 4 };
    g.companionLooks.set('Jaana', { ...DEFAULT_APPEARANCE, main: 1, trim: 9 });
    const d = serializeU4(g);
    expect(d.save).toBe(party); // PARTY.SAV's bytes untouched by a look
    expect(d.companions).toEqual({ Jaana: { ...DEFAULT_APPEARANCE, main: 1, trim: 9 } });
    const { g: other } = make();
    restoreU4(other, parseU4(JSON.stringify(d)));
    expect(other.appearance).toEqual(g.appearance);
    expect([...other.companionLooks]).toEqual([['Jaana', { ...DEFAULT_APPEARANCE, main: 1, trim: 9 }]]);
  });

  it('takes up a save from before the mirror, or a damaged look, as each begins', () => {
    const { g } = make();
    const d = serializeU4(g);
    delete d.companions;
    const { g: other } = make();
    other.companionLooks.set('Iolo', { ...DEFAULT_APPEARANCE, main: 3 });
    restoreU4(other, parseU4(JSON.stringify(d)));
    expect(other.companionLooks.size).toBe(0);
    const damaged = { ...serializeU4(g), companions: { Mariah: { figure: 0, skin: 99, hair: 0, main: 0, trim: 0 } } };
    restoreU4(other, parseU4(JSON.stringify(damaged)));
    expect(other.companionLooks.get('Mariah')).toEqual(DEFAULT_APPEARANCE);
  });

  it('refuses an Ultima V save, and one of another game', () => {
    const { g } = make();
    const d = serializeU4(g);
    expect(() => parseU4(JSON.stringify({ ...d, save: toBase64(new Uint8Array(4192)) }))).toThrow(/damaged/);
    expect(() => parseU4(JSON.stringify({ ...d, game: 'ultima3' }))).toThrow(/not a save/);
    expect(d.game).toBe(GAME_ID);
  });

  it('names the Avatar, the level by the hundred hit points, and where', () => {
    const { g } = make();
    g.s.members[0].maxHp = 340;
    g.s.location = 0x06;
    const d = serializeU4(g);
    const c = saveCodec();
    expect([c.avatarName(d), c.level(d), c.where(g, d)]).toEqual(['Mariah', 3, g.data.exe.placeNames[5]]);
  });

  it('goes out and comes back in through Manage Saves’ export and import (transfer.ts)', async () => {
    const { exportText, readImport } = await import('../../src/game/transfer.ts');
    const { g } = make();
    g.s.members[0].name = 'Shalom';
    g.inPlay = true;
    const back = readImport(exportText(g)!);
    expect(back.settings).toMatchObject({ input: 'controller' });
    const { g: other } = make();
    saveCodec().restore(other, back, true);
    expect(other.s.members[0].name).toBe('Shalom');
  });

  it('saves itself only in Britannia, with someone alive', () => {
    const { g } = make();
    g.s.size = 1;
    expect(saveCodec().canAutosave(g)).toBe(true);
    g.s.location = 0x06;
    expect(saveCodec().canAutosave(g)).toBe(false);
    g.s.location = 0;
    g.s.members[0].status = 'D';
    expect(saveCodec().canAutosave(g)).toBe(false);
  });
});

describe("Ultima IV's title, by controller alone", () => {
  it('makes a new game and journeys onward into it', async () => {
    const { g, p } = make();
    const keys = [
      Pad.A, // Initiate New Game (the bar starts there: no game is saved yet)
      K.Down, // the name: Continue
      Pad.A,
      K.Left, // Lady
      Pad.A,
      Pad.A, // Modern
      K.Down, // Thy Virtue: Valor, setting out from Jhelom
      K.Down,
      Pad.A,
      Pad.A, // Journey Onward, lit now and the bar on it
    ];
    let n = 0;
    // One queue, read in turn by the title menu (which polls, titleMenu.ts run) and the questions (which wait).
    p.next = () => keys[n++];
    p.pollKey = () => keys[n++] ?? 0;
    await new TitleMenu(g, new U4Title(g).content()).run();
    expect(n).toBe(keys.length);
    expect(characters().length).toBe(1);
    expect(localSave.read()).not.toBeNull();
    expect(g.s.members[0].sex.charCodeAt(0)).toBe(0x0c);
    expect([g.s.x, g.s.y]).toEqual([t.startX[2], t.startY[2]]);
    expect(g.s.size).toBe(1);
  });
});
