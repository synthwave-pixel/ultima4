/**
 * u4newart.ts
 *
 * Development only (u4newart.html): plan 8f's new art beside what it replaces, for the owner to compare ("new art for
 * anything missing ... on a preview test page ... highlight that new/missing art"). Each new tile (the art map's `new`
 * rows, u4/ui/artMap.ts) as three: Ultima IV's own in PC EGA - the player's pixels, on black, as 1985 drew them - the
 * stand-in it replaces (the player's own lifted and toned, the art as it was before: standIns()), and the new art
 * (tools/art/u4newTiles.ts), the last two on the chosen ground as Remastered draws them; badged NEW. Below, the
 * corridor's new pieces (tools/art/u4newCorridor.ts) at each depth and frame, as the corridor draws them (its lacking
 * files, corridorArt.ts lackingPieces, made from them) and restyled as Remastered restyles Ultima V's creatures, beside
 * 8e's interim - Remastered's tile scaled into the same box.
 *
 * "New art only" off shows every tile of the map, the new ones badged. The files come from the dev server's
 * /gamedata-u4/ (tools/dev/u4data.ts); the sheets from public/graphics. No Ultima V file is read.
 */

import { GameFiles } from '../data/files.ts';
import { picture, type Picture } from '../data/images.ts';
import { EGA_PALETTE } from '../data/tiles.ts';
import { HI_WIDTH } from '../ui/framebuffer.ts';
import { loadStandardFont } from '../ui/loadArt.ts';
import { CELL } from '../ui/standardArt.ts';
import { restyle } from '../ui/standardPictures.ts';
import { ART_MAP, standIns, type ArtRow } from '../u4/ui/artMap.ts';
import { lackingFile, lackingIndex, lackingPieces, loadNewCorridor } from '../u4/ui/corridorArt.ts';
import {
  NEW_CREATURES,
  NEW_CREATURE_OF_MARK,
  NEW_DUNGEON_FILE,
  NEW_THINGS,
  NEW_TILES_FILE,
  type NewCreature,
  type NewThing,
} from '../u4/ui/newArt.ts';
import { loadNewTiles, loadRemastered, type U4Remastered } from '../u4/ui/remastered.ts';

const params = new URLSearchParams(location.search);
const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
const hex = (n: number): string => n.toString(16).toUpperCase().padStart(2, '0');

async function u4Files(): Promise<GameFiles> {
  const names = (await (await fetch('/gamedata-u4/index.json')).json()) as string[];
  const got = await Promise.all(
    names.map(async (n) => [n, new Uint8Array(await (await fetch(`/gamedata-u4/${n}`)).arrayBuffer())] as [string, Uint8Array]),
  );
  return new GameFiles(got);
}

/** The grounds to choose, by Ultima V's numbers as the art draws them; 'found' each tile's own (as u4tiles.ts). */
const GROUNDS: [string, string, number | undefined][] = [
  ['found', 'as found', undefined],
  ['grass', 'grass', 0x05],
  ['cobbles', 'cobbles', 0x44],
  ['wood', 'deck', 0x40],
  ['water', 'water', 0x02],
  ['black', 'black', undefined],
];

/** Where Ultima IV's tile `t` is mostly seen standing (u4tiles.ts's guess, the new tiles' grounds). */
function foundGround(t: number): number | undefined {
  const whole = [0x16, 0x39, 0x3e, 0x3f, 0x44, 0x45, 0x46, 0x47, 0x48, 0x49, 0x4c, 0x7e, 0x7f];
  if (t < 0x0d || whole.includes(t) || (t >= 0x60 && t <= 0x7d)) return undefined;
  if (t <= 0x0f) return 0x05;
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

/** RGBA in memory order onto canvas `c`. */
function put(c: HTMLCanvasElement, px: Uint32Array): void {
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(c.width, c.height);
  new Uint32Array(img.data.buffer).set(px.subarray(0, c.width * c.height));
  ctx.putImageData(img, 0, 0);
}

const abgr = (c: number): number => (0xff000000 | ((c & 0xff) << 16) | (c & 0xff00) | (c >> 16)) >>> 0;

/** Tile `t` of a packed set (two EGA pixels a byte), as the EGA drew it, on black. */
function ega(tiles: Uint8Array, t: number): Uint32Array {
  const out = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    const v = tiles[t * 128 + (i >> 1)];
    out[i] = abgr(EGA_PALETTE[i & 1 ? v & 15 : v >> 4]);
  }
  return out;
}

/** Ultima IV's tile `t` in `r`'s art on `ground`: its square, or the moongate risen over it. */
const PAGE = new Uint32Array(HI_WIDTH * CELL);
function square(r: U4Remastered, t: number, ground: number | undefined): Uint32Array {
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

/** A figure with its caption, the new art's marked. */
function figure(c: HTMLCanvasElement, caption: string, fresh = false): HTMLElement {
  const f = document.createElement('figure');
  if (fresh) f.className = 'fresh';
  const cap = document.createElement('figcaption');
  cap.textContent = caption;
  f.append(c, cap);
  return f;
}

/** The interim's tile for a new kind: the creature's first frame, the orb (magic flash), the altar. */
const INTERIM: Record<NewCreature | NewThing, number> = {
  troll: 0xa4,
  mimic: 0xac,
  insects: 0xb4,
  phantom: 0xbc,
  orc: 0xc0,
  skeleton: 0xc4,
  rogue: 0xc8,
  orb: 0x4e,
  altar: 0x4a,
};

async function start(): Promise<void> {
  const files = await u4Files();
  const shapes = files.get('SHAPES.EGA');
  const lettering = { font: await loadStandardFont(), runes: null, caps: null };
  const [art, before, fresh, sheet] = await Promise.all([
    loadRemastered(shapes, lettering),
    loadRemastered(shapes, lettering, standIns()),
    loadNewCorridor(),
    loadNewTiles(),
  ]);
  if (!art || !before) throw new Error('the Remastered art could not be made: are the sheets in public/graphics?');
  // A sheet that could not be had is said plainly: the art goes on with the stand-ins (the app's own fallback).
  const missing = [
    ...(sheet ? [] : [`${NEW_TILES_FILE}: every new tile below is its stand-in`]),
    ...(fresh ? [] : [`${NEW_DUNGEON_FILE}: the corridor's new pieces are not shown`]),
  ];
  if (missing.length) {
    const banner = $('banner');
    banner.hidden = false;
    banner.textContent = `Could not load ${missing.join('; ')}. Run \`npm run u4art\` and reload.`;
  }
  // The corridor's lacking files as the new art makes them, and 8e's interim as it was before the new art: Remastered's
  // tiles (the stand-ins') scaled into the boxes.
  const made = fresh ? lackingPieces(art, fresh) : null;
  const interim = lackingPieces(before);

  const isNew = (row: ArtRow): boolean => row.source.kind === 'new';
  const tiles = ART_MAP.filter(isNew).length;
  const pieces = NEW_CREATURES.length + NEW_THINGS.length;
  $('count').textContent = `NEW: ${tiles} tiles, ${pieces} corridor pieces (${NEW_CREATURES.length} creatures, the orb, the altar)`;
  $('legend').textContent =
    'Each new tile: Ultima IV in PC EGA (the player’s own file), the stand-in it replaces (the player’s own, lifted and ' +
    'toned), and the new art - drawn by code, tools/art/u4newTiles.ts. Below, the corridor’s new pieces at each depth ' +
    '(tools/art/u4newCorridor.ts) beside 8e’s interim (Remastered’s tile scaled). Redraw: edit the drawing, run ' +
    '`npm run u4art`, reload.';

  const select = (id: string, options: [string, string][], chosen: string | null): HTMLSelectElement => {
    const s = $<HTMLSelectElement>(id);
    for (const [v, label] of options) s.add(new Option(label, v));
    if (chosen && options.some(([v]) => v === chosen)) s.value = chosen;
    return s;
  };
  const only = $<HTMLInputElement>('only');
  only.checked = params.get('only') !== '0';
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
      ['3', 'larger'],
    ],
    params.get('size') ?? '2',
  );
  const animate = $<HTMLInputElement>('animate');
  animate.checked = params.get('animate') !== '0';

  const main = $('main');
  let drawers: ((tick: number) => void)[] = [];
  const build = (): void => {
    const keep = new URLSearchParams({
      only: only.checked ? '1' : '0',
      ground: ground.value,
      size: size.value,
      animate: animate.checked ? '1' : '0',
    });
    history.replaceState(null, '', `?${keep}`);
    main.replaceChildren();
    drawers = [];
    const scale = Number(size.value);
    const chosen = GROUNDS.find(([v]) => v === ground.value)!;
    signCard(scale);
    const heading = document.createElement('h2');
    heading.textContent = only.checked ? `The new tiles (${tiles})` : `Every tile of the map, the new ones (${tiles}) marked`;
    main.append(heading);
    const grid = document.createElement('div');
    grid.className = 'grid';
    grid.style.gridTemplateColumns = `repeat(auto-fill, minmax(${3 * 48 * scale + 70}px, 1fr))`;
    for (const row of ART_MAP.filter((r) => !only.checked || isNew(r))) {
      const card = document.createElement('div');
      card.className = `card${isNew(row) ? ' new' : ''}`;
      if (isNew(row)) {
        const badge = document.createElement('span');
        badge.className = 'badge';
        badge.textContent = 'NEW';
        card.append(badge);
      }
      const title = document.createElement('div');
      title.innerHTML = '<b></b><div class="source"></div><div class="note"></div>';
      title.querySelector('b')!.textContent = `${hex(row.u4)} ${row.name}`;
      title.querySelector('.source')!.textContent = isNew(row) ? 'new art (tools/art/u4newTiles.ts)' : row.source.kind;
      title.querySelector('.note')!.textContent = row.note;
      const shown = 48 * scale;
      const pc = canvas(16, 16, shown / 16);
      const old = canvas(CELL, CELL, shown / CELL);
      const now = canvas(CELL, CELL, shown / CELL);
      const strip = document.createElement('div');
      strip.className = 'row';
      if (isNew(row)) strip.append(figure(pc, 'Ultima IV (PC EGA)'), figure(old, 'stand-in (before)'), figure(now, 'new art', true));
      else strip.append(figure(pc, 'Ultima IV (PC EGA)'), figure(now, 'Remastered'));
      card.append(title, strip);
      grid.append(card);
      const on = chosen[0] === 'found' ? foundGround(row.u4) : chosen[2];
      const frames = framesOf(row.u4);
      drawers.push((tick) => {
        const t = animate.checked && frames > 1 ? (row.u4 & ~(frames - 1)) + (tick % frames) : row.u4;
        put(pc, ega(shapes, t));
        if (isNew(row)) put(old, square(before, t, on));
        put(now, square(art, t, on));
      });
    }
    main.append(grid);
    corridor(scale);
  };

  /** A sign as a town has it: BRITISH on the board, its ends closed (0x7C, the letters, 0x7B), before and now. */
  const signCard = (scale: number): void => {
    const heading = document.createElement('h2');
    heading.textContent = 'A sign: BRITISH on the board (0x7C, the letters 0x60-0x79, 0x7B), as a town shows it';
    const card = document.createElement('div');
    card.className = 'card new sign';
    const badge = document.createElement('span');
    badge.className = 'badge';
    badge.textContent = 'NEW';
    const sign = [0x7c, ...[...'BRITISH'].map((c) => 0x60 + c.charCodeAt(0) - 65), 0x7b];
    const shown = 24 * scale;
    const strip = (r: U4Remastered, caption: string, isFresh: boolean): HTMLElement => {
      const c = canvas(CELL * sign.length, CELL, shown / CELL);
      const px = new Uint32Array(CELL * sign.length * CELL);
      sign.forEach((t, k) => {
        const sq = square(r, t, undefined);
        for (let y = 0; y < CELL; y++) px.set(sq.subarray(y * CELL, y * CELL + CELL), y * CELL * sign.length + k * CELL);
      });
      put(c, px);
      return figure(c, caption, isFresh);
    };
    const pc = canvas(16 * sign.length, 16, shown / 16);
    const px = new Uint32Array(16 * sign.length * 16);
    sign.forEach((t, k) => {
      const sq = ega(shapes, t);
      for (let y = 0; y < 16; y++) px.set(sq.subarray(y * 16, y * 16 + 16), y * 16 * sign.length + k * 16);
    });
    put(pc, px);
    const rows = document.createElement('div');
    rows.className = 'stack';
    rows.append(
      figure(pc, 'Ultima IV (PC EGA)'),
      strip(before, 'stand-in (before)', false),
      strip(art, 'new art: gilt on the board', true),
    );
    card.append(badge, rows);
    main.append(heading, card);
  };

  const corridor = (scale: number): void => {
    if (!made) return;
    const heading = document.createElement('h2');
    heading.textContent = `The corridor's new pieces (${pieces}): each depth whole, restyled, beside 8e's interim (Remastered's tile scaled)`;
    main.append(heading);
    const grid = document.createElement('div');
    grid.className = 'grid';
    grid.style.gridTemplateColumns = `repeat(auto-fill, minmax(${Math.max(320, 200 * scale)}px, 1fr))`;
    const mark = (k: NewCreature): number => Number(Object.entries(NEW_CREATURE_OF_MARK).find(([, v]) => v === k)![0]);
    for (const kind of [...NEW_CREATURES, ...NEW_THINGS]) {
      const creature = (NEW_CREATURES as readonly string[]).includes(kind);
      const card = document.createElement('div');
      card.className = 'card new';
      const badge = document.createElement('span');
      badge.className = 'badge';
      badge.textContent = 'NEW';
      const title = document.createElement('b');
      title.textContent = creature ? `${kind} (mark ${mark(kind as NewCreature)})` : `the ${kind}`;
      card.append(badge, title);
      const depths = creature ? [1, 2, 3] : [0, 1, 2, 3];
      const tile = INTERIM[kind];
      for (const depth of depths) {
        const strip = document.createElement('div');
        strip.className = 'row';
        // Each as the corridor draws it: a picture of its tile's lacking file, restyled as Ultima V's creatures are.
        const at = (from: Map<number, Uint8Array>, t: number): Picture => picture(from.get(lackingFile(t))!, lackingIndex(t, depth))!;
        const first = at(made, tile);
        const lack = at(interim, tile);
        const c = canvas(first.width * 2, first.height * 2, scale / 2);
        const l = canvas(lack.width * 2, lack.height * 2, scale / 2);
        strip.append(figure(c, `new, depth ${depth}`, true), figure(l, 'interim'));
        card.append(strip);
        drawers.push((tick) => {
          const t = creature && animate.checked ? tile + (tick & 3) : tile;
          put(c, restyle(at(made, t), 'creature'));
          put(l, restyle(at(interim, t), 'creature'));
        });
      }
      grid.append(card);
    }
    main.append(grid);
  };

  let tick = 0;
  const draw = (): void => {
    for (const d of drawers) d(tick);
  };
  for (const el of [only, ground, size, animate])
    el.addEventListener('change', () => {
      build();
      draw();
    });
  build();
  draw();
  setInterval(() => {
    if (!animate.checked) return;
    tick++;
    art.art.tick();
    before.art.tick();
    draw();
  }, 500);
}

void start();
