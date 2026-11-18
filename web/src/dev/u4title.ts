/**
 * u4title.ts
 *
 * Development only (u4title.html): Ultima IV's title (u4/game/title.ts) on the engine's own title menu, its new game
 * (u4/game/newGame.ts) and its saves (u4/game/saves.ts), in the PC EGA look, while the app still starts Ultima V.
 * Journeying onward shows the world around the party (as u4world.html draws it), until Ultima IV's play is here.
 *
 * The page keeps its characters, saves and settings in memory, gone with the page: this origin's own are Ultima V's
 * (the brand is still ultima5's until the switch), and nothing here may read or write them.
 */

import { GameFiles } from '../data/files.ts';
import { K } from '../game/io.ts';
import { useStore } from '../game/keyStore.ts';
import { useSaves } from '../game/saveCodec.ts';
import { loadOptions } from '../game/settings.ts';
import { TitleMenu } from '../game/titleMenu.ts';
import { worldTile } from '../u4/data/maps.ts';
import { loadU4Data } from '../u4/game/data.ts';
import { U4Game } from '../u4/game/game.ts';
import { ultima4Saves } from '../u4/game/saves.ts';
import { U4Title } from '../u4/game/title.ts';
import { U4TileEffects } from '../u4/ui/animate.ts';
import { u4Fonts, type BakedFonts } from '../u4/ui/fonts.ts';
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
  const data = loadU4Data(files);
  const baked = (await (await fetch('/graphics/u4-fonts.json')).json()) as BakedFonts;
  const tiles = u4Tiles(data.files);
  const canvas = document.getElementById('screen') as HTMLCanvasElement;
  const screen = new Screen(canvas, tiles, u4Fonts(data.files, baked), (t) => new U4TileEffects(t));
  screen.setTileArt('original', 'pc-ega');
  const g = new U4Game(data, screen);
  g.options = loadOptions();
  g.options.tileSet = 'original';
  (window as unknown as { u4: unknown }).u4 = { g, screen };
  canvas.focus();

  await new TitleMenu(g, new U4Title(g).content()).run();

  // Journeyed onward: the world around the party, the arrows moving the view.
  let cx = g.s.x;
  let cy = g.s.y;
  const draw = (): void => {
    const d = screen.draw;
    d.pen = 0;
    d.fill(0, 0, 319, 199);
    for (let y = 0; y < 11; y++) for (let x = 0; x < 11; x++) d.tile(worldTile(data.world, cx + x - 5, cy + y - 5), x, y);
    if (cx === g.s.x && cy === g.s.y) d.tile(0x1f, 5, 5); // the Avatar
    screen.text.moveTo(24, 1);
    screen.text.print?.(`${g.s.members[0].name} ${cx},${cy}`);
  };
  draw();
  setInterval(() => {
    screen.animateTiles();
    draw();
  }, 250);
  for (;;) {
    const k = await screen.waitKey(() => {});
    if (k === K.Left) cx = (cx + 255) & 0xff;
    if (k === K.Right) cx = (cx + 1) & 0xff;
    if (k === K.Up) cy = (cy + 255) & 0xff;
    if (k === K.Down) cy = (cy + 1) & 0xff;
    draw();
  }
}

void start();
