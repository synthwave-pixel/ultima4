/**
 * u4tiles.ts
 *
 * Development only (u4tiles.html): the Ultima IV-to-art map (u4/ui/artMap.ts) to be judged by eye. Each of Ultima
 * IV's 256 tiles in PC EGA - the player's own pixels, on black, as 1985 drew them - beside its Remastered square on
 * its ground, as u4/ui/remastered.ts makes the art from the bake and the player's own tiles, with Ultima V's tile as
 * baked where the row names one, and the row's source and note; the new art and stand-ins and the rows still to check
 * marked. Plan 8f's new art beside what it replaces is on its own page, linked first in the header (u4newart.html).
 * Below, the corridor's pieces as baked (u4/ui/corridorArt.ts) in EGA and restyled as Remastered draws them
 * (standardPictures.ts restyle), in the chosen dungeon's wall set and light, and the pieces Ultima V has not.
 *
 * The files come from the dev server's /gamedata-u4/ (tools/dev/u4data.ts); the baked sheets from public/graphics.
 * No Ultima V file is read.
 */

import { GameFiles } from '../data/files.ts';
import { picture, type Picture } from '../data/images.ts';
import { EGA_PALETTE } from '../data/tiles.ts';
import { TILE_NAMES } from '../data/tileNames.ts';
import { HI_WIDTH } from '../ui/framebuffer.ts';
import { loadStandardFont } from '../ui/loadArt.ts';
import type { PieceFile } from '../ui/skins.ts';
import { CELL } from '../ui/standardArt.ts';
import { restyle, type PictureKind, type WallOf } from '../ui/standardPictures.ts';
import { ART_MAP, type ArtRow } from '../u4/ui/artMap.ts';
import { corridorFiles, corridorPiece } from '../u4/ui/corridorArt.ts';
import { loadRemastered, type U4Remastered } from '../u4/ui/remastered.ts';

const params = new URLSearchParams(location.search);
const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
const hex = (n: number, w = 2): string => n.toString(16).toUpperCase().padStart(w, '0');

async function u4Files(): Promise<GameFiles> {
  const names = (await (await fetch('/gamedata-u4/index.json')).json()) as string[];
  const got = await Promise.all(
    names.map(async (n) => [n, new Uint8Array(await (await fetch(`/gamedata-u4/${n}`)).arrayBuffer())] as [string, Uint8Array]),
  );
  return new GameFiles(got);
}

/** The grounds to choose, by Ultima V's numbers as the art draws them; 'found' the page's guess at each tile's own. */
const GROUNDS: [string, string, number | undefined][] = [
  ['found', 'as found', undefined],
  ['grass', 'grass', 0x05],
  ['cobbles', 'cobbles', 0x44],
  ['wood', 'deck', 0x40],
  ['water', 'water', 0x02],
  ['hex', 'hex floor', 0x45],
  ['black', 'black', undefined],
];

/**
 * Where Ultima IV's tile `t` is mostly seen standing, as the art's ground: none for the land, floors, walls, fields and
 * plates (they are their own ground); water for the ships, the sea and the hull's and bridge's pieces; the deck for
 * the mast and the wheel; the cobbles for the towns' things and folk; grass for the rest.
 */
function foundGround(t: number): number | undefined {
  const whole = [0x16, 0x39, 0x3e, 0x3f, 0x44, 0x45, 0x46, 0x47, 0x48, 0x49, 0x4c, 0x7e, 0x7f];
  if (t < 0x10 || whole.includes(t) || (t >= 0x60 && t <= 0x7d)) return undefined;
  if (t <= 0x13 || [0x17, 0x19, 0x1a].includes(t) || (t >= 0x31 && t <= 0x34) || (t >= 0x80 && t <= 0x8f)) return 0x02;
  if (t === 0x35 || t === 0x36) return 0x40;
  if ((t >= 0x30 && t <= 0x3d) || (t >= 0x50 && t <= 0x5f) || t === 0x4a || t === 0x4b) return 0x44;
  return 0x05;
}

/** How many frames Ultima IV turns tile `t`'s figure through (u4/game/view.ts animateCreatures). */
function framesOf(t: number): number {
  if (t >= 0x90) return 4;
  return (t >= 0x84 && t <= 0x8f) || (t >= 0x20 && t <= 0x2f) || (t >= 0x50 && t <= 0x5f) ? 2 : 1;
}

/** A canvas `w` x `h`, shown `scale` times as large. */
function canvas(w: number, h: number, scale: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  [c.width, c.height] = [w, h];
  c.style.width = `${w * scale}px`;
  c.style.height = `${h * scale}px`;
  return c;
}

/** RGBA in memory order (`px`, `w` wide) onto canvas `c`. */
function put(c: HTMLCanvasElement, px: Uint32Array): void {
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(c.width, c.height);
  new Uint32Array(img.data.buffer).set(px.subarray(0, c.width * c.height));
  ctx.putImageData(img, 0, 0);
}

/** Tile `t` of a packed set (two EGA pixels a byte), as the EGA drew it, on black. */
function ega(tiles: Uint8Array, t: number): Uint32Array {
  const out = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    const v = tiles[t * 128 + (i >> 1)];
    const c = EGA_PALETTE[i & 1 ? v & 15 : v >> 4];
    out[i] = (0xff000000 | ((c & 0xff) << 16) | (c & 0xff00) | (c >> 16)) >>> 0;
  }
  return out;
}

/** Ultima IV's tile `t` in Remastered on `ground`: its art's square, or the moongate risen (StandardArt.rising) over it. */
const PAGE = new Uint32Array(HI_WIDTH * CELL);
function remastered(r: U4Remastered, t: number, ground: number | undefined): Uint32Array {
  const page = PAGE.fill(0);
  const rows = r.rows(t);
  if (rows !== undefined) {
    r.art.draw(page, ground ?? 0xff, 0, 0);
    r.art.rising(page, r.tileOf[t], rows, 0, 0);
  } else r.art.draw(page, r.tileOf[t], 0, 0, ground);
  const out = new Uint32Array(CELL * CELL);
  for (let y = 0; y < CELL; y++) out.set(page.subarray(y * HI_WIDTH, y * HI_WIDTH + CELL), y * CELL);
  return out;
}

/** A row's source as the table has it, with Ultima V's name for its tile. */
function sourceText(row: ArtRow): string {
  const s = row.source;
  if (s.kind === 'u5') return `Ultima V ${hex(s.tile, 3)} (${TILE_NAMES[s.tile]})${s.rows ? `, ${s.rows} rows risen` : ''}`;
  if (s.kind === 'sheet') return `the port's sheet, Ultima V ${hex(s.tile)} (${TILE_NAMES[s.tile]})`;
  if (s.kind === 'own') return "the player's own (stand-in)";
  if (s.kind === 'new') return 'NEW: new art drawn by code (tools/art/u4newTiles.ts; compare on u4newart.html)';
  if (s.kind === 'figure') return `NEW: the ${s.name}'s own mirror figure, frame ${s.frame} (figures.ts)`;
  return `plate ${s.glyph || '-'}${s.left ? ', left end' : ''}${s.right ? ', right end' : ''}`;
}

const SHOW: [string, string, (r: ArtRow) => boolean][] = [
  ['all', 'every tile', () => true],
  ['own', 'new art and stand-ins', (r) => r.source.kind === 'own' || r.source.kind === 'new' || r.source.kind === 'figure'],
  ['check', 'rows to check', (r) => r.check],
  ['u5', "Ultima V's tiles", (r) => r.source.kind === 'u5'],
  ['sheet', "the port's sheet", (r) => r.source.kind === 'sheet'],
  ['plate', 'plates', (r) => r.source.kind === 'plate'],
];

/** Ultima IV's dungeons, each in its Ultima V namesake's wall set and light (section 5): the Abyss in Doom's. */
const DUNGEONS: [string, PieceFile, number][] = [
  ['Deceit', 'DNG3', 1],
  ['Despise', 'DNG1', 2],
  ['Destard', 'DNG1', 3],
  ['Wrong', 'DNG3', 4],
  ['Covetous', 'DNG3', 5],
  ['Shame', 'DNG2', 6],
  ['Hythloth', 'DNG2', 7],
  ['the Abyss', 'DNG1', 8],
];

/** The creatures Ultima V's corridor has none of, and the orb and the altar: their Remastered tiles stand in (8e). */
const LACKING: [string, number][] = [
  ['orb (magic flash)', 0x4e],
  ['altar', 0x4a],
  ['troll', 0xa4],
  ['mimic', 0xac],
  ['insects', 0xb4],
  ['phantom', 0xbc],
  ['orc', 0xc0],
  ['skeleton', 0xc4],
  ['rogue', 0xc8],
];

/** Screen.ts wallOf's rule: a wall with a door in it beside the same wall plain, for restyle to find the door. */
function wallOf(res: Uint8Array, i: number): WallOf | undefined {
  const twin =
    (i >= 4 && i < 8) || (i >= 0xc && i < 0x10) ? i - 4 : i >= 0x14 && i < 0x18 ? i - 0x14 : i >= 0x18 && i < 0x1c ? i - 0x10 : -1;
  const stone = picture(res, 9);
  if (twin < 0 || !stone) return undefined;
  return { plain: picture(res, twin), stone, ahead: (i & 0xf8) === 8 || (i & 0xfc) === 0x18 };
}

/** A picture in its EGA colours, clear where its mask is. */
function egaPicture(v: Picture): Uint32Array {
  const out = new Uint32Array(v.width * v.height);
  for (let y = 0; y < v.height; y++)
    for (let x = 0; x < v.width; x++) {
      if (v.mask && v.mask.bits[y * v.mask.stride + (x >> 3)] & (0x80 >> (x & 7))) continue;
      const b = v.pixels[y * v.stride + (x >> 1)];
      const c = EGA_PALETTE[x & 1 ? b & 15 : b >> 4];
      out[y * v.width + x] = (0xff000000 | ((c & 0xff) << 16) | (c & 0xff00) | (c >> 16)) >>> 0;
    }
  return out;
}

async function start(): Promise<void> {
  const files = await u4Files();
  const shapes = files.get('SHAPES.EGA');
  // The plates' lettering alone (the page draws no frame, so no caps, no runes): not the whole Standard sheet again.
  const r = await loadRemastered(shapes, { font: await loadStandardFont(), runes: null, caps: null });
  if (!r) throw new Error('the Remastered art could not be made: are the baked sheets in public/graphics?');
  const sheet = await fetch('/graphics/u4-u5-dungeon.png').then((res) => res.blob());
  const bitmap = await createImageBitmap(sheet, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const off = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d')!;
  off.drawImage(bitmap, 0, 0);
  const rgba = off.getImageData(0, 0, bitmap.width, bitmap.height).data;
  const corridor = corridorFiles(new Uint8Array(rgba.buffer, rgba.byteOffset, rgba.length), bitmap.width);

  const select = (id: string, options: [string, string][], chosen: string | null): HTMLSelectElement => {
    const s = $<HTMLSelectElement>(id);
    for (const [v, label] of options) s.add(new Option(label, v));
    if (chosen && options.some(([v]) => v === chosen)) s.value = chosen;
    return s;
  };
  const show = select(
    'show',
    SHOW.map(([v, l]) => [v, l]),
    params.get('show'),
  );
  const ground = select(
    'ground',
    GROUNDS.map(([v, l]) => [v, l]),
    params.get('ground'),
  );
  const size = select(
    'size',
    [
      ['1', 'small'],
      ['2', 'large'],
    ],
    params.get('size'),
  );
  const animate = $<HTMLInputElement>('animate');
  animate.checked = params.get('animate') === '1';
  const dungeon = select(
    'dungeon',
    DUNGEONS.map(([name], i) => [String(i), name]),
    params.get('dungeon'),
  );
  const own = ART_MAP.filter((row) => row.source.kind === 'own' || row.source.kind === 'new' || row.source.kind === 'figure').length;
  $('legend').textContent =
    `${own} new art or stand-ins (blue) - new art drawn by code (u4newart.html sets each beside 1985's and its stand-in), ` +
    `else the player's own tile, lifted and toned; ${ART_MAP.filter((row) => row.check).length} rows to ` +
    `check (gold). Each card: Ultima IV's tile in PC EGA, its Remastered square on the ground, Ultima V's tile as baked.`;

  const main = $('main');
  let drawers: ((tick: number) => void)[] = [];
  const build = (): void => {
    const keep = new URLSearchParams({
      show: show.value,
      ground: ground.value,
      size: size.value,
      animate: animate.checked ? '1' : '0',
      dungeon: dungeon.value,
    });
    history.replaceState(null, '', `?${keep}`);
    main.replaceChildren();
    drawers = [];
    const scale = Number(size.value);
    const which = SHOW.find(([v]) => v === show.value)![2];
    const chosen = GROUNDS.find(([v]) => v === ground.value)!;
    const grid = document.createElement('div');
    grid.className = 'grid';
    grid.style.gridTemplateColumns = `repeat(auto-fill, minmax(${300 + 240 * (scale - 1)}px, 1fr))`;
    for (const row of ART_MAP.filter(which)) {
      const card = document.createElement('div');
      card.className = `card${row.source.kind === 'own' || row.source.kind === 'new' || row.source.kind === 'figure' ? ' own' : ''}${row.check ? ' check' : ''}`;
      const pc = canvas(16, 16, 4 * scale);
      const rm = canvas(CELL, CELL, scale);
      const u5 = row.source.kind === 'u5' ? canvas(16, 16, 2 * scale) : null;
      const text = document.createElement('div');
      text.className = 'text';
      text.innerHTML = `<b>${hex(row.u4)} ${row.name}</b><div class="source"></div><div class="note"></div>`;
      text.querySelector('.source')!.textContent = sourceText(row);
      text.querySelector('.note')!.textContent = row.note;
      card.append(pc, rm, ...(u5 ? [u5] : []), text);
      grid.append(card);
      const on = chosen[0] === 'found' ? foundGround(row.u4) : chosen[2];
      const frames = framesOf(row.u4);
      drawers.push((tick) => {
        const t = animate.checked && frames > 1 ? (row.u4 & ~(frames - 1)) + (tick % frames) : row.u4;
        put(pc, ega(shapes, t));
        put(rm, remastered(r, t, on));
        const s = ART_MAP[t].source;
        if (u5 && s.kind === 'u5') put(u5, ega(r.tiles, s.tile));
      });
    }
    main.append(grid);
    corridorSection(scale);
  };

  const corridorSection = (scale: number): void => {
    const [name, set, tint] = DUNGEONS[Number(dungeon.value)];
    const heading = document.createElement('h2');
    heading.textContent = `The corridor: ${name}, in ${set} and its light - EGA as baked, then restyled`;
    main.append(heading);
    const files: [PieceFile, PictureKind, number][] = [
      [set, 'dungeon', 28],
      ['ITEMS', 'thing', 20],
      ...[0, 1, 2, 3, 4, 5, 6, 7].map((n): [PieceFile, PictureKind, number] => [`MON${n}` as PieceFile, 'creature', 6]),
    ];
    for (const [file, kind, count] of files) {
      const row = document.createElement('div');
      row.className = 'pieces';
      for (let i = 0; i < count; i++) {
        const piece = document.createElement('div');
        piece.className = 'piece';
        const label = document.createElement('span');
        label.textContent = `${file} ${i}`;
        if (!corridorPiece(file, i)) {
          label.textContent += ': not shipped';
          label.className = 'missing';
          piece.append(label);
          row.append(piece);
          continue;
        }
        const res = corridor[file];
        const v = picture(res, i)!;
        const pair = document.createElement('div');
        pair.className = 'pair';
        const flat = canvas(v.width, v.height, 2 * scale);
        put(flat, egaPicture(v));
        const styled = canvas(v.width * 2, v.height * 2, scale);
        put(styled, restyle(v, kind, kind === 'dungeon' ? tint : 0, kind === 'dungeon' ? wallOf(res, i) : undefined));
        pair.append(flat, styled);
        piece.append(pair, label);
        row.append(piece);
      }
      main.append(row);
    }
    const lacking = document.createElement('h2');
    lacking.textContent = "What Ultima V's corridor has not: the orb, the altar and seven creatures, as their Remastered tiles";
    main.append(lacking);
    const row = document.createElement('div');
    row.className = 'pieces';
    for (const [what, t] of LACKING) {
      const piece = document.createElement('div');
      piece.className = 'piece';
      const c = canvas(CELL, CELL, scale);
      const label = document.createElement('span');
      label.textContent = `${what} (${hex(t)})`;
      piece.append(c, label);
      row.append(piece);
      drawers.push(() => put(c, remastered(r, t, undefined)));
    }
    main.append(row);
  };

  let tick = 0;
  const draw = (): void => {
    for (const d of drawers) d(tick);
  };
  for (const el of [show, ground, size, animate, dungeon])
    el.addEventListener('change', () => {
      build();
      draw();
    });
  build();
  draw();
  // The frames in turn, when asked for: each figure's card through Ultima IV's own frames, Ultima V's art ticking with it.
  setInterval(() => {
    if (!animate.checked) return;
    tick++;
    r.art.tick();
    draw();
  }, 400);
}

void start();
