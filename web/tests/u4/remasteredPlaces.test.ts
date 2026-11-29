import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useStore } from '../../src/game/keyStore.ts';
import type { ViewCell } from '../../src/game/io.ts';
import { useSaves } from '../../src/game/saveCodec.ts';
import { CELL } from '../../src/ui/standardArt.ts';
import { ultima4Saves } from '../../src/u4/game/saves.ts';
import { enter } from '../../src/u4/game/town.ts';
import { readTown } from '../../src/u4/data/maps.ts';
import { AVATAR_FRAMES, drawSquares } from '../../src/u4/game/viewArt.ts';
import type { Framebuffer } from '../../src/ui/framebuffer.ts';
import { field } from './fightHelpers.ts';
import { framed, makeArt, squareOf, testArt } from './remasteredHelpers.ts';
import { drawOnce, seen, type Seen } from './viewHelpers.ts';

/**
 * Each kind of place in Remastered, drawn on a real colour page in the art (the house's way: the page sampled, as
 * skinBaseline.test.ts and shore.test.ts do): Britannia's land and its shore, the sea and a ship, a moongate rising,
 * a town, Lord British's castle, a fight, a party of four in a fight.
 */

beforeEach(() => {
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
  useSaves(ultima4Saves);
});
afterEach(() => useStore());

const r = testArt();
const art = (t: number): number => r.tileOf[t];
const corner = (px: Uint32Array): number => px[0];
const middle = (px: Uint32Array): number => px[(CELL / 2) * CELL + CELL / 2];
const same = (a: Uint32Array, b: Uint32Array): boolean => a.every((v, i) => v === b[i]);
/** The art's square for `bare` alone: what a square shows with nobody on it. */
const bareOf = (c: ViewCell): Uint32Array => {
  const b = c.bare as { tile: number; ground: number | undefined; place: Parameters<typeof r.art.square>[2] };
  return r.art.square(b.tile, b.ground, b.place)!.slice();
};

/** A game in Remastered whose view is drawn on a colour page too. */
function onPage(): { s: Seen; fb: Framebuffer } {
  const s = seen();
  return { s, fb: framed(s.p.draw, r) };
}
const setWorld = (s: Seen, x: number, y: number, t: number): void => void (s.g.world[(y & 0xff) * 256 + (x & 0xff)] = t);
const fill = (s: Seen, x: number, y: number, t: number): void => {
  for (let dy = -7; dy <= 7; dy++) for (let dx = -7; dx <= 7; dx++) setWorld(s, x + dx, y + dy, t);
};
const [X, Y] = [0x30, 0x30];

/** Every figure that walks in the last view (smooth motion's movers): over the square bare of it, its corner the bare square's. */
function figuresOverGround(s: Seen, fb: Framebuffer): number {
  const cells = s.views.at(-1)!.cells;
  let n = 0;
  cells.forEach((c, i) => {
    if (!c?.mover) return;
    const [x, y] = [i % 11, Math.floor(i / 11)];
    const drawn = squareOf(fb, x, y);
    expect(corner(drawn), `${c.mover}'s corner`).toBe(corner(bareOf(c)));
    expect(same(drawn, bareOf(c)), `${c.mover} drawn`).toBe(false);
    n++;
  });
  return n;
}

describe('Remastered’s places, drawn', () => {
  it('Britannia’s land: a shore painted on the grass by the water, not on the grass inland', async () => {
    const { s, fb } = onPage();
    Object.assign(s.g.s, { x: X, y: Y, location: 0, transport: 0x18 });
    fill(s, X, Y, 0x04);
    for (let dy = -7; dy <= 7; dy++) for (let dx = 3; dx <= 7; dx++) setWorld(s, X + dx, Y + dy, 0x01);
    s.g.monsters.tile.fill(0);
    await drawOnce(s);
    const inland = r.art.square(art(0x04))!.slice();
    expect(same(squareOf(fb, 2, 2), inland)).toBe(true);
    expect(same(squareOf(fb, 7, 2), inland)).toBe(false); // beside the water at x = 8
  });

  it('the sea: the party’s ship over the water, its corner the water’s, its middle the ship’s', async () => {
    const { s, fb } = onPage();
    Object.assign(s.g.s, { x: X, y: Y, location: 0, transport: 0x11 });
    s.g.s.size = 1;
    fill(s, X, Y, 0x00);
    s.g.monsters.tile.fill(0);
    await drawOnce(s);
    const ship = squareOf(fb, 5, 5);
    const water = bareOf(s.views.at(-1)!.cells[60]);
    expect(corner(ship)).toBe(corner(water));
    expect(middle(ship)).not.toBe(middle(water));
  });

  it('a moongate rising: its foot the gate’s, its top the grass’s', () => {
    const { s, fb } = onPage();
    const ground = new Uint8Array(121).fill(0x04);
    const shown = ground.slice();
    shown[60] = 0x41;
    drawSquares(s.g, { shown, ground, terrain: null, map: 0, origin: null, wrap: 0, scene: 'gate', movers: new Map(), party: null });
    const gate = squareOf(fb, 5, 5);
    const grass = r.art.square(art(0x04))!.slice();
    expect(gate.subarray(0, CELL)).toEqual(grass.subarray(0, CELL));
    expect(same(gate.subarray(CELL * (CELL - 8)), grass.subarray(CELL * (CELL - 8)))).toBe(false);
  });

  // Ultima V's #83 (366bcf2): Smooth motion finds a walker's pixels by drawing it alone (ViewCell.figure, the art's
  // figureOnly), not by colour - a figure's black outline over black ground was cut away as ground.
  it('a town (Britain): each walker and the party can be drawn alone for Smooth motion, as the view drew them', async () => {
    const s = seen();
    const britain = s.g.data.exe.placeNames.indexOf('Britain') + 1;
    Object.assign(s.g.s, { location: 0, transport: 0x1f });
    [s.g.s.x, s.g.s.y] = s.g.data.exe.places[britain - 1];
    expect(enter(s.g, () => {})).toBe(true);
    await drawOnce(s);
    const cells = s.views.at(-1)!.cells;
    const walkers = cells.flatMap((c, i) => (c && (c.mover || c.party || c.follower) ? [i] : []));
    expect(walkers.length).toBeGreaterThan(1);
    for (const i of walkers) {
      const [x, y] = [i % 11, Math.floor(i / 11)];
      const drawn = s.at(x, y);
      s.p.draw.tile(0, x, y); // drawn over, then drawn alone again: the same figure as the view's
      cells[i]!.figure!();
      expect(s.at(x, y), `${x},${y}`).toEqual(drawn);
    }
  });

  it('a town (Britain): each townsman over the floor he stands on', async () => {
    const { s, fb } = onPage();
    const britain = s.g.data.exe.placeNames.indexOf('Britain') + 1;
    expect(britain).toBeGreaterThan(0);
    Object.assign(s.g.s, { location: 0, transport: 0x1f });
    [s.g.s.x, s.g.s.y] = s.g.data.exe.places[britain - 1];
    expect(enter(s.g, () => {})).toBe(true);
    await drawOnce(s);
    expect(figuresOverGround(s, fb)).toBeGreaterThan(0);
  });

  it('Lord British’s castle: Lord British over his floor', async () => {
    const { s, fb } = onPage();
    Object.assign(s.g.s, { location: 0, transport: 0x1f });
    [s.g.s.x, s.g.s.y] = s.g.data.exe.places[0];
    expect(enter(s.g, () => {})).toBe(true);
    // Up the ladder to his floor (town.ts klimb's floor 2).
    const two = readTown(s.g.data.files.get('LCB_2.ULT'));
    s.g.monsters = two.npcs;
    s.g.town = { ...s.g.town!, map: two.map, floor: 2, door: null };
    const n = s.g.monsters;
    const lb = [...n.baseTile].findIndex((t) => t === 0x5e);
    expect(lb).toBeGreaterThanOrEqual(0);
    [s.g.s.x, s.g.s.y] = [n.x[lb], n.y[lb] + 2];
    await drawOnce(s);
    const cells = s.views.at(-1)!.cells;
    const at = cells.findIndex((c) => c?.mover === `a${lb}`);
    expect(at).toBeGreaterThanOrEqual(0);
    expect([art(0x5e), art(0x5f)]).toContain(s.at(at % 11, Math.floor(at / 11)).tile);
    expect(figuresOverGround(s, fb)).toBeGreaterThan(0);
  });

  it('a ship fight: the bow’s end over the sea, the sea rolling on under it (plan 8f review)', async () => {
    const own = makeArt();
    /** The fight drawn in `own`: water all round, a bow's end (0x32) at (5,5) against the hull's side and the deck. */
    const draw = async (): Promise<{ bow: Uint32Array; sea: Uint32Array }> => {
      const f = field([[9, 1]], 1);
      const s = seen();
      s.g.remastered = own;
      const fb = framed(s.p.draw, own);
      s.g.s = f.g.s;
      s.g.battle = f.b;
      f.b.fieldName = 'SHIPSEA.CON'; // a ship's field: its hull the ship's (viewArt.ts sceneTiles)
      f.b.field.fill(0x02);
      for (const [x, y, t] of [[5, 5, 0x32], [6, 5, 0x48], [5, 6, 0x48], [6, 6, 0x3f]]) f.b.field[y * 11 + x] = t; // prettier-ignore
      await drawOnce(s);
      return { bow: squareOf(fb, 5, 5), sea: squareOf(fb, 2, 2) };
    };
    const end = own.art.figure(own.tileOf[0x32]);
    const seaPart = [...end.keys()].filter((i) => end[i] >>> 24 < 128);
    expect(seaPart.length).toBeGreaterThan(CELL * 10);
    const before = await draw();
    for (const i of seaPart) expect(before.bow[i], `pixel ${i}`).toBe(before.sea[i]);
    // The water rolls (as Ultima V's animator moves its rows): the sea under the bow with it.
    const w = own.tileOf[0x02] * 128;
    own.tiles.copyWithin(w, w + 8, w + 128);
    own.art.tick();
    const after = await draw();
    expect(seaPart.some((i) => after.bow[i] !== before.bow[i])).toBe(true);
    for (const i of seaPart) expect(after.bow[i], `pixel ${i}`).toBe(after.sea[i]);
  });

  it('a fight on the grass: each foe over it', async () => {
    const f = field([[5, 2], [7, 3]], 1); // prettier-ignore
    const { s, fb } = onPage();
    s.g.s = f.g.s;
    s.g.battle = f.b;
    await drawOnce(s);
    expect(figuresOverGround(s, fb)).toBe(3); // two foes, a member
  });

  it('a party of four in a fight: each dressed by class, none the Avatar’s figure', async () => {
    const f = field([[8, 2]], 4);
    f.g.s.members.slice(0, 4).forEach((m, i) => Object.assign(m, { cls: [2, 1, 3, 0][i], sex: '\x0b' }));
    const { s, fb } = onPage();
    s.g.s = f.g.s;
    s.g.battle = f.b;
    await drawOnce(s);
    const members = [5, 6, 7, 8].map((y) => squareOf(fb, 2, y));
    for (let a = 0; a < 4; a++) for (let b = a + 1; b < 4; b++) expect(same(members[a], members[b]), `${a} ${b}`).toBe(false);
    r.art.dressing = null;
    const plainBard = r.art.square(art(0x22), art(0x04))!.slice();
    const avatar = r.art.square(art(0x1f), art(0x04))!.slice();
    expect(same(members[1], plainBard)).toBe(false); // the bard in Iolo's colours
    for (const m of members.slice(1)) expect(same(m, avatar)).toBe(false);
  });

  it('a mage Avatar in a fight: the Avatar’s own figure, not the mage’s; beside a druid, the two told apart', async () => {
    const f = field([[8, 2]], 2);
    f.g.s.members.slice(0, 2).forEach((m, i) => Object.assign(m, { cls: [0, 3][i], sex: '\x0b' }));
    const { s, fb } = onPage();
    s.g.s = f.g.s;
    s.g.battle = f.b;
    await drawOnce(s);
    r.art.dressing = null;
    const [avatar, druid] = [squareOf(fb, 2, 5), squareOf(fb, 2, 6)];
    expect(same(avatar, r.art.square(AVATAR_FRAMES[0], art(0x04))!.slice())).toBe(true);
    expect(same(avatar, r.art.square(art(0x20), art(0x04))!.slice())).toBe(false);
    expect(same(avatar, druid)).toBe(false);
    // A paladin Avatar and a druid walk as the same figure of Ultima V's: the druid in Jaana's colours, the Avatar not.
    const g2 = field([[8, 2]], 2);
    g2.g.s.members.slice(0, 2).forEach((m, i) => Object.assign(m, { cls: [5, 3][i], sex: '\x0b' }));
    const two = onPage();
    two.s.g.s = g2.g.s;
    two.s.g.battle = g2.b;
    await drawOnce(two.s);
    expect(same(squareOf(two.fb, 2, 5), squareOf(two.fb, 2, 6))).toBe(false);
  });
});
