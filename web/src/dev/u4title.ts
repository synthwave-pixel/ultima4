/**
 * u4title.ts
 *
 * Development only (u4title.html): Ultima IV's title (u4/game/title.ts) on the engine's own title menu, its new game
 * (u4/game/newGame.ts) and its saves (u4/game/saves.ts), in Retro's PC EGA - or with ?ux=standard in the Enhanced
 * interface, in Remastered (?tiles=pc-ega for PC EGA). Journeying onward plays in Britannia (u4/game/play.ts).
 *
 * The page keeps its characters, saves and settings in memory, gone with the page: this origin's own are Ultima V's
 * (the brand is still ultima5's until the switch), and nothing here may read or write them.
 */

import { u4Lexicon } from '../u4/game/u4Lexicon.ts';
import { GameFiles } from '../data/files.ts';
import { useStore } from '../game/keyStore.ts';
import { useLexicon } from '../game/lexicon.ts';
import { useSaves } from '../game/saveCodec.ts';
import { loadOptions, looksOffered, useLooks, type Tiles } from '../game/settings.ts';
import { TitleMenu } from '../game/titleMenu.ts';
import { readTitleExe } from '../u4/data/titleExe.ts';
import { useU4Sound } from '../u4/audio/effects.ts';
import { useU4SettingWords } from '../u4/game/settingWords.ts';
import { loadU4Data } from '../u4/game/data.ts';
import { U4Game } from '../u4/game/game.ts';
import { u4ChromeTone } from '../u4/game/tone.ts';
import { newParty, readingFor } from '../u4/game/newGame.ts';
import { U4Play } from '../u4/game/play.ts';
import { ultima4Saves } from '../u4/game/saves.ts';
import { U4Title } from '../u4/game/title.ts';
import { ABYSS_MOUTH, USED } from '../u4/game/abyss.ts';
import { ABYSS, EAST, loadDungeon } from '../u4/game/dungeon.ts';
import { ITEM } from '../u4/game/search.ts';
import { copyNpcs } from '../u4/game/town.ts';
import { u4Fonts, type BakedFonts } from '../u4/ui/fonts.ts';
import { loadLettering, U4Looks } from '../u4/ui/looks.ts';
import { u4LookNotes, u4LooksOffered } from '../u4/ui/periodLooks.ts';
import { loadStandardFont } from '../ui/loadArt.ts';
import { u4Tiles } from '../u4/ui/tiles.ts';
import { Screen } from '../ui/screen.ts';

/** Local storage's shape, kept in a map for the page's life. */
class MemoryStore implements Storage {
  private readonly m = new Map<string, string>();
  get length(): number {
    return this.m.size;
  }
  key(i: number): string | null {
    return [...this.m.keys()][i] ?? null;
  }
  getItem(k: string): string | null {
    return this.m.get(k) ?? null;
  }
  setItem(k: string, v: string): void {
    this.m.set(k, String(v));
  }
  removeItem(k: string): void {
    this.m.delete(k);
  }
  clear(): void {
    this.m.clear();
  }
}

/**
 * ?play&start=abyss: the party of eight from PARTY.NEW on foot at the Abyss's mouth, the bell, book and candle held
 * but not yet used there, the Key of Three Parts, every stone, mystic arms, every virtue 0 (Avatarhood), torches and
 * food; &level=n (1-8) straight in at level n's way in (under level n-1's first altar; level 1 at (1,1)), facing east,
 * lit, the three used.
 */
function abyssStart(g: U4Game, level: number): void {
  const s = g.s;
  s.size = 8;
  for (const m of s.members) Object.assign(m, { status: 'G', hp: m.maxHp, weapon: 15, armour: 7 });
  s.karma.fill(0);
  [s.stones, s.torches, s.food, s.transport, s.flying] = [0xff, 99, 999900, 0x1f, 0];
  s.items |= (1 << ITEM.bell) | (1 << ITEM.book) | (1 << ITEM.candle) | (1 << ITEM.keyC) | (1 << ITEM.keyL) | (1 << ITEM.keyT);
  [s.location, s.x, s.y] = [0, ...ABYSS_MOUTH];
  if (level < 1 || level > 8) return;
  s.items |= (1 << USED.bell) | (1 << USED.book) | (1 << USED.candle);
  [s.location, s.outX, s.outY] = [ABYSS, ...ABYSS_MOUTH];
  g.outMonsters = copyNpcs(g.monsters);
  loadDungeon(g);
  const above = level > 1 ? g.dungeon!.levels[level - 2].indexOf(0xb0) : 9;
  [s.z, s.x, s.y, s.facing, s.flying] = [level - 1, above & 7, above >> 3, EAST, 99];
}

/**
 * ?play&start=codex: as start=abyss&level=8, but on the eighth level's altar (A, Use stones, Humility, Black: the
 * Codex's chamber), the Word's three syllables heard.
 */
function codexStart(g: U4Game): void {
  abyssStart(g, 8);
  const altar = g.dungeon!.levels[7].indexOf(0xb0);
  [g.s.x, g.s.y] = [altar & 7, altar >> 3];
  g.journal.syllables = [0, 1, 2];
}

async function u4Files(): Promise<GameFiles> {
  const names = (await (await fetch('/gamedata-u4/index.json')).json()) as string[];
  const got = await Promise.all(
    names.map(async (n) => [n, new Uint8Array(await (await fetch(`/gamedata-u4/${n}`)).arrayBuffer())] as [string, Uint8Array]),
  );
  return new GameFiles(got);
}

async function start(): Promise<void> {
  useStore(new MemoryStore());
  useSaves(ultima4Saves);
  const files = await u4Files();
  // Ultima IV's looks this copy has (periodLooks.ts), before its settings are read: its first in place of any other.
  useLooks(u4LooksOffered(files), u4LookNotes());
  // Ultima IV's music and its Audio lines' words (u4/audio/effects.ts), and its settings' notes, as its entry sets them.
  useU4Sound();
  useU4SettingWords();
  const data = loadU4Data(files);
  const baked = (await (await fetch('/graphics/u4-fonts.json')).json()) as BakedFonts;
  const tiles = u4Tiles(data.files, 1024);
  const canvas = document.getElementById('screen') as HTMLCanvasElement;
  let g: U4Game | null = null;
  const looks = new U4Looks(tiles, data.files, loadLettering(loadStandardFont()), (r) => {
    if (g) g.remastered = r;
  });
  const screen = new Screen(canvas, tiles, u4Fonts(data.files, baked), looks.effects);
  screen.makeTiles = (kind) => looks.make(kind);
  screen.makeSkin = looks.makeSkin;
  // Ultima IV's words (u4Lexicon.ts), before the game's Vocabulary is made with its starting words.
  useLexicon(u4Lexicon(data));
  g = new U4Game(data, screen);
  g.options = loadOptions();
  const params = new URLSearchParams(location.search);
  if (params.get('ux') !== 'standard') g.options.tileSet = 'original';
  // ?tiles= any look offered in the interface (pc-ega, pc-cga, pc-vga; Remastered in Enhanced alone).
  const asked = params.get('tiles') as Tiles | null;
  if (asked && looksOffered(g.options.tileSet).includes(asked)) g.options.tiles = asked;
  const game = g;
  screen.smoothMotion = () => game.options.smoothMotion;
  screen.toneOf = () => u4ChromeTone(game);
  screen.onTilesReady = () => game.play.settingChanged?.();
  screen.setTileArt(g.options.tileSet, g.options.tiles);
  (window as unknown as { u4: unknown }).u4 = { g, screen };
  canvas.focus();

  // ?play skips the title: a new Avatar of ?virtue= (0-7, Honesty first; Honor by default), ?at=x,y if given.
  if (params.has('play')) {
    const t = readTitleExe(data.files.get('TITLE.EXE'));
    const virtue = Number(params.get('virtue') ?? 5) & 7;
    g.s = newParty(
      data.files.get('PARTY.NEW'),
      t,
      'Avatar',
      0x0b,
      readingFor(t, virtue, (n) => g.random(0, n - 1)),
    );
    const at = params.get('at')?.split(',').map(Number);
    if (at?.length === 2) [g.s.x, g.s.y] = [at[0] & 0xff, at[1] & 0xff];
    if (params.get('start') === 'abyss') abyssStart(g, Number(params.get('level') ?? 0));
    if (params.get('start') === 'codex') codexStart(g);
  } else await new TitleMenu(g, new U4Title(g).content()).run();

  // Journeyed onward: play in Britannia.
  await new U4Play(g).run();
}

void start();
