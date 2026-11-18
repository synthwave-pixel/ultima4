/**
 * u4world.ts
 *
 * Development only (u4world.html): Ultima IV's world drawn by the engine's own screen in the PC EGA look - its tiles,
 * lettering and flowing water (u4/ui) - an 11x11 view of WORLD.MAP the arrows move, in the Retro interface or, with
 * ?ux=standard, the Enhanced one. The files come from the dev server's /gamedata-u4/ (tools/dev/u4data.ts).
 */

import { GameFiles } from '../data/files.ts';
import { K } from '../game/io.ts';
import { loadU4Data } from '../u4/game/data.ts';
import { worldTile } from '../u4/data/maps.ts';
import { U4TileEffects } from '../u4/ui/animate.ts';
import { u4Fonts, type BakedFonts } from '../u4/ui/fonts.ts';
import { u4Tiles } from '../u4/ui/tiles.ts';
import { egaTileArt } from '../ui/egaTiles.ts';
import { loadStandardArt } from '../ui/loadArt.ts';
import { Screen } from '../ui/screen.ts';

async function u4Files(): Promise<GameFiles> {
  const names = (await (await fetch('/gamedata-u4/index.json')).json()) as string[];
  const got = await Promise.all(
    names.map(async (n) => [n, new Uint8Array(await (await fetch(`/gamedata-u4/${n}`)).arrayBuffer())] as [string, Uint8Array]),
  );
  return new GameFiles(got);
}

async function start(): Promise<void> {
  const params = new URLSearchParams(location.search);
  const files = await u4Files();
  const data = loadU4Data(files);
  const baked = (await (await fetch('/graphics/u4-fonts.json')).json()) as BakedFonts;
  const tiles = u4Tiles(data.files);
  const canvas = document.getElementById('screen') as HTMLCanvasElement;
  const screen = new Screen(canvas, tiles, u4Fonts(data.files, baked), (t) => new U4TileEffects(t));
  const look = params.get('ux') === 'standard' ? 'standard' : 'original';
  if (look === 'standard') {
    const lettering = await loadStandardArt();
    screen.makeTiles = (kind) => Promise.resolve(kind === 'pc-ega' ? egaTileArt(tiles, lettering) : null);
  }
  screen.setTileArt(look, 'pc-ega');

  let cx = Number(params.get('x') ?? data.exe.places[0][0]);
  let cy = Number(params.get('y') ?? data.exe.places[0][1]);
  const draw = (): void => {
    const d = screen.draw;
    d.pen = 0;
    d.fill(0, 0, 319, 199);
    for (let y = 0; y < 11; y++) for (let x = 0; x < 11; x++) d.tile(worldTile(data.world, cx + x - 5, cy + y - 5), x, y);
    screen.text.moveTo(24, 1);
    screen.text.print?.(`${cx},${cy}`);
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
