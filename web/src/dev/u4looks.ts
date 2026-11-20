/**
 * u4looks.ts
 *
 * Development only (u4looks.html): Ultima IV's period looks side by side (plan 10a; `docs/u4-looks-audit.md`) - a
 * column each, every look this copy offers in periodLooks.ts's LOOK_ORDER (10b's Apple II and 10c's C64 appear as their
 * rows are added): its 256 tiles, its Retro frame (1985's START in its two colours) and its Enhanced frame, and every
 * kind of dungeon cell at each depth in its line view, drawn by the engine's own screen through the look's colours.
 * The files come from the dev server's /gamedata-u4/ (tools/dev/u4data.ts); ?scale= the views' size (1 or 2).
 */

import { GameFiles } from '../data/files.ts';
import { useStore } from '../game/keyStore.ts';
import { useSaves } from '../game/saveCodec.ts';
import { TILES_NAMES, type Tiles } from '../game/settings.ts';
import { readPicture } from '../u4/data/pictures.ts';
import { loadU4Data } from '../u4/game/data.ts';
import { drawDungeon } from '../u4/game/dungeonView.ts';
import { drawEnhancedFrame } from '../u4/game/enhanced.ts';
import { U4Game } from '../u4/game/game.ts';
import { ultima4Saves } from '../u4/game/saves.ts';
import { enter } from '../u4/game/town.ts';
import { u4Fonts, type BakedFonts } from '../u4/ui/fonts.ts';
import { loadLettering, U4Looks } from '../u4/ui/looks.ts';
import { LOOK_ORDER, PERIOD_LOOKS, u4LooksOffered } from '../u4/ui/periodLooks.ts';
import { recolouredIn, retroFrame } from '../u4/ui/retroFrame.ts';
import { asResource } from '../u4/ui/titlePicture.ts';
import { u4Tiles } from '../u4/ui/tiles.ts';
import { HI, HI_HEIGHT, HI_WIDTH } from '../ui/framebuffer.ts';
import { loadStandardFont } from '../ui/loadArt.ts';
import { Screen } from '../ui/screen.ts';
import { CELL, type StandardArt } from '../ui/standardArt.ts';

/** Every kind of cell the line view draws, by its byte (as tests/u4/lineLooks.test.ts). */
const CELL_KINDS: readonly [string, number][] = [
  ['Corridor', 0x00],
  ['Ladder up', 0x10],
  ['Ladder down', 0x20],
  ['Ladders up and down', 0x30],
  ['Chest', 0x40],
  ['Hole above', 0x50],
  ['Hole below', 0x60],
  ['Orb', 0x70],
  ['Fountain', 0x90],
  ['Poison field', 0xa0],
  ['Energy field', 0xa1],
  ['Fire field', 0xa2],
  ['Sleep field', 0xa3],
  ['Altar', 0xb0],
  ['Door', 0xc0],
  ['Room', 0xd0],
  ['Secret door', 0xe0],
  ['Wall', 0xf0],
  ['A creature (mark 5)', 0x05],
];

const DECEIT = 0x11;

async function u4Files(): Promise<GameFiles> {
  const names = (await (await fetch('/gamedata-u4/index.json')).json()) as string[];
  const got = await Promise.all(
    names.map(async (n) => [n, new Uint8Array(await (await fetch(`/gamedata-u4/${n}`)).arrayBuffer())] as [string, Uint8Array]),
  );
  return new GameFiles(got);
}

/** A canvas `w` by `h`, shown `scale` times. */
function canvasOf(w: number, h: number, scale: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  [c.width, c.height] = [w, h];
  c.style.width = `${w * scale}px`;
  c.style.height = `${h * scale}px`;
  return c;
}

/** The screen as shown (HI_WIDTH by HI_HEIGHT), its box (x, y, w, h in EGA pixels) at one pixel each. */
function cut(screen: Screen, [x0, y0, w, h]: readonly number[], scale: number): HTMLCanvasElement {
  const img = new ImageData(HI_WIDTH, HI_HEIGHT);
  screen.fb.present(img);
  const px = new Uint32Array(img.data.buffer);
  const c = canvasOf(w, h, scale);
  const out = new ImageData(w, h);
  const o = new Uint32Array(out.data.buffer);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) o[y * w + x] = px[(y0 + y) * HI * HI_WIDTH + (x0 + x) * HI];
  c.getContext('2d')!.putImageData(out, 0, 0);
  return c;
}

async function start(): Promise<void> {
  // Nothing of the player's kept: a store of the page's own.
  const kept = new Map<string, string>();
  useStore({
    get length() {
      return kept.size;
    },
    key: (i) => [...kept.keys()][i] ?? null,
    getItem: (k) => kept.get(k) ?? null,
    setItem: (k, v) => void kept.set(k, String(v)),
    removeItem: (k) => void kept.delete(k),
    clear: () => kept.clear(),
  });
  useSaves(ultima4Saves);
  const params = new URLSearchParams(location.search);
  const scale = Number(params.get('scale') ?? 1) || 1;
  const files = await u4Files();
  const data = loadU4Data(files);
  const baked = (await (await fetch('/graphics/u4-fonts.json')).json()) as BakedFonts;
  const tiles = u4Tiles(data.files, 1024);
  const canvas = canvasOf(HI_WIDTH, HI_HEIGHT, 1);
  const looks = new U4Looks(tiles, data.files, loadLettering(loadStandardFont()), () => {});
  const screen = new Screen(canvas, tiles, u4Fonts(data.files, baked), looks.effects);
  const g = new U4Game(data, screen);
  const shown = u4LooksOffered(data.files).filter((t) => t !== 'modern-pc' && PERIOD_LOOKS[t]);
  const start = readPicture(data.files, 'START', 'ega');
  const arts = new Map<Tiles, StandardArt>();
  for (const t of shown) {
    const art = await looks.make(t);
    if (art) {
      screen.addTiles(t, art);
      arts.set(t, art);
    }
    screen.addSkin(t, await looks.makeSkin(t));
  }

  const main = document.getElementById('main')!;
  const missing = LOOK_ORDER.filter((t) => t !== 'modern-pc' && !shown.includes(t)).map((t) => TILES_NAMES[t]);
  document.getElementById('legend')!.textContent =
    `Columns: ${shown.map((t) => TILES_NAMES[t]).join(', ')}.` +
    (missing.length ? ` Not offered by this copy (yet): ${missing.join(', ')}.` : '');

  /** A row: its name, and a cell per look. */
  const row = (name: string, cell: (t: Tiles) => HTMLElement[]): void => {
    const tr = document.createElement('tr');
    const th = document.createElement('th');
    th.textContent = name;
    tr.appendChild(th);
    for (const t of shown) {
      const td = document.createElement('td');
      td.append(...cell(t));
      tr.appendChild(td);
    }
    main.appendChild(tr);
  };
  row('', (t) => [Object.assign(document.createElement('b'), { textContent: TILES_NAMES[t] })]);

  // The 256 tiles, 16 to a row, each at its own 16 pixels.
  row('Tiles', (t) => {
    const art = arts.get(t);
    const c = canvasOf(256, 256, scale);
    const out = new ImageData(256, 256);
    const o = new Uint32Array(out.data.buffer);
    for (let n = 0; n < 256; n++) {
      const sq = art?.square(n);
      if (!sq) continue;
      for (let y = 0; y < 16; y++)
        for (let x = 0; x < 16; x++) o[((n >> 4) * 16 + y) * 256 + (n & 15) * 16 + x] = sq[y * HI * CELL + x * HI];
    }
    c.getContext('2d')!.putImageData(out, 0, 0);
    return [c];
  });

  // The frames: Retro's 1985 START in the look's two colours, and the Enhanced frame flat in them.
  row('Frames', (t) => {
    Object.assign(g.options, { tileSet: 'original', tiles: t });
    screen.setTileArt('original', t);
    g.draw.chrome?.(true); // the game's screen up, as play's layout has it: a look's frame shown flat
    g.p.fx.page(0);
    g.p.fx.image(asResource([retroFrame(start, recolouredIn(t, data.files))]), 0, 0, 0);
    const retro = cut(screen, [0, 0, 320, 200], scale);
    Object.assign(g.options, { tileSet: 'standard', tiles: t });
    screen.setTileArt('standard', t);
    drawEnhancedFrame(g);
    const enhanced = cut(screen, [0, 0, 320, 200], scale);
    g.draw.chrome?.(false);
    return [retro, document.createElement('br'), enhanced];
  });

  // Every kind of cell at each depth, straight ahead down an open corridor, lit; facing north.
  [g.s.x, g.s.y] = data.exe.places[DECEIT - 1];
  enter(g, () => {});
  for (const [name, kind] of CELL_KINDS)
    row(name, (t) => {
      Object.assign(g.options, { tileSet: 'original', tiles: t });
      screen.setTileArt('original', t);
      const out: HTMLElement[] = [];
      for (let depth = 0; depth <= 3; depth++) {
        const s = g.s;
        [s.x, s.y, s.z, s.facing, s.flying] = [3, 4, 0, 1, 50];
        const level = g.dungeon!.levels[0];
        level.fill(0xf0);
        for (let y = 1; y <= 4; y++) level[y * 8 + 3] = 0;
        level[(4 - depth) * 8 + 3] = kind;
        drawDungeon(g, 0, () => 1);
        out.push(cut(screen, [8, 8, 176, 176], scale / 2));
      }
      return out;
    });
  (window as unknown as { u4looks: unknown }).u4looks = {
    g,
    screen,
    shown,
    start,
    asResource,
    retroFrame,
    recolouredIn,
    drawEnhancedFrame,
    files: data.files,
  };
}

void start();
