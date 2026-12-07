/**
 * u4newTiles.ts
 *
 * The new tiles for Ultima IV's Remastered look (plan 8f; the owner, 2026-11-19: "new art for anything missing"):
 * every tile Ultima V has no art for, drawn as Ultima V's own TILES.16 tiles are - sixteen by sixteen in the EGA's
 * sixteen colours, thin lines on black, a figure in a colour and its lighter or darker partner - so that Remastered
 * derives each exactly as it derives Ultima V's (lifted off its black, toned, outlined: ui/originals.ts original())
 * and it sits beside them in their grain. Drawn from code alone: the grids below and a few shapes; never from
 * Ultima IV's SHAPES.EGA (tests/u4/newArt.test.ts checks no tile is 1985's).
 *
 * A grid is sixteen rows of sixteen characters, one an EGA colour (EGA below): `.` black, the ground the tile is lifted
 * off where it reaches the edge, kept where it is enclosed (an eye, a hood's dark). A figure's further frames are made
 * by code from its two drawn poses (`blink`, `flare`, `recolour`, `bob`), as the map's rows say.
 *
 * To change one: edit its grid or shape here, run `npm run u4art` (from web/),
 * and look at it on the preview page (`npm run dev`, then /u4newart.html).
 */

/** The EGA's sixteen colours by character: black, blue, green, cyan, red, magenta, brown, light grey, dark grey (p),
 * light blue, light green, light cyan, light red, light magenta, yellow, white. */
export const EGA = '.bgcrmnlpBGCRMyw';

/** A tile: 256 EGA indices, row by row. */
export type Tile = Uint8Array;

/** A tile from its grid. */
export function grid(rows: readonly string[]): Tile {
  if (rows.length !== 16 || rows.some((r) => r.length !== 16)) throw new Error(`a tile is sixteen by sixteen:\n${rows.join('\n')}`);
  const out = new Uint8Array(256);
  rows.forEach((row, y) => {
    for (let x = 0; x < 16; x++) {
      const v = EGA.indexOf(row[x]);
      if (v < 0) throw new Error(`no EGA colour '${row[x]}' in:\n${rows.join('\n')}`);
      out[y * 16 + x] = v;
    }
  });
  return out;
}

/** `t` mirrored left to right. */
export function mirror(t: Tile): Tile {
  const out = new Uint8Array(256);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) out[y * 16 + x] = t[y * 16 + 15 - x];
  return out;
}

/** `t` with colours changed (`from` characters to `to`'s, place by place). */
export function recolour(t: Tile, from: string, to: string): Tile {
  const map = new Map([...from].map((c, i) => [EGA.indexOf(c), EGA.indexOf(to[i])]));
  return t.map((v) => map.get(v) ?? v);
}

/** `t` moved `dy` rows down (up where negative), black coming in. */
export function bob(t: Tile, dy: number): Tile {
  const out = new Uint8Array(256);
  for (let y = 0; y < 16; y++) {
    const from = y - dy;
    if (from >= 0 && from < 16) out.set(t.subarray(from * 16, from * 16 + 16), y * 16);
  }
  return out;
}

/** `t` with the rows of `over` laid on it from row `y`, its spaces leaving `t` as it is. */
export function patch(t: Tile, y: number, over: readonly string[]): Tile {
  const out = t.slice();
  over.forEach((row, k) => {
    for (let x = 0; x < row.length; x++) if (row[x] !== ' ') out[(y + k) * 16 + x] = EGA.indexOf(row[x]);
  });
  return out;
}

import { ART_MAP, type ArtRow } from '../../src/u4/ui/artMap.ts';
import { FIGURE_TILES, NEW_FIGURES, SHOTS, SHOT_TILES } from '../../src/u4/ui/newArt.ts';

/** A blank tile, all black. */
const blank = (): Tile => new Uint8Array(256);

// --- The sea's and the land's creatures ---------------------------------------------------------------

/** Ultima V's small ball (its 1D7), centred: its own sits low and right in its square (the owner's, 2026-12-07). */
const MISSILE = grid([
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '.......bb.......',
  '......bBBb......',
  '......bBBb......',
  '.......bb.......',
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
]);

// --- The party's shots (the owner's, 2026-12-07): drawn in Enhanced in place of 4D, by the weapon (newArt.ts SHOTS) --

/** `t` turned a quarter clockwise (a shot's next way, a thrown blade's spin). */
export function turn(t: Tile): Tile {
  const out = new Uint8Array(256);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) out[x * 16 + (15 - y)] = t[y * 16 + x];
  return out;
}

/** The sling's stone; the arrow pointing north and north-east (its other six ways turned from them); the thrown dagger
 * and magic axe, each spun a quarter a frame; flaming oil's fire, two flickers. */
const STONE = grid([
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '.......ll.......',
  '......lwll......',
  '......llpp......',
  '.......pp.......',
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
]);

const ARROW_N = grid([
  '................',
  '................',
  '................',
  '.......w........',
  '......lwl.......',
  '.....l.n.l......',
  '.......n........',
  '.......n........',
  '.......n........',
  '.......n........',
  '.......n........',
  '......RnR.......',
  '.....RRnRR......',
  '................',
  '................',
  '................',
]);

const ARROW_NE = grid([
  '................',
  '................',
  '................',
  '..........llw...',
  '...........wl...',
  '..........n.l...',
  '.........n......',
  '........n.......',
  '.......n........',
  '......n.........',
  '...RRn..........',
  '...RnR..........',
  '....RR..........',
  '................',
  '................',
  '................',
]);

const DAGGER = grid([
  '................',
  '................',
  '................',
  '................',
  '...........w....',
  '..........w.....',
  '.........l......',
  '......y.l.......',
  '.......y........',
  '......n.y.......',
  '.....n..........',
  '....y...........',
  '................',
  '................',
  '................',
  '................',
]);

const AXE = grid([
  '................',
  '................',
  '.......y........',
  '.......nllC.....',
  '.......nlllC....',
  '.......nlllC....',
  '.......nlllC....',
  '.......nllC.....',
  '.......n........',
  '.......n........',
  '.......n........',
  '.......n........',
  '.......n........',
  '.......n........',
  '................',
  '................',
]);

const FIRE0 = grid([
  '................',
  '................',
  '................',
  '........y.......',
  '.....R..........',
  '.......R..R.....',
  '......RyR.......',
  '....r.RyyR......',
  '......RyyR.r....',
  '.......RR.......',
  '.....r....R.....',
  '........r.......',
  '................',
  '................',
  '................',
  '................',
]);

const FIRE1 = grid([
  '................',
  '................',
  '................',
  '......y.........',
  '..........R.....',
  '....R..R........',
  '.......RyR......',
  '......RyyR.r....',
  '...r..RyyR......',
  '.......RR.......',
  '..........r.....',
  '.....R..........',
  '.........r......',
  '................',
  '................',
  '................',
]);

/** Four quarter turns of `t`, from `t` itself. */
const spin = (t: Tile): Tile[] => [t, turn(t), turn(turn(t)), turn(turn(turn(t)))];
/** The arrow's eight ways, north first, then clockwise. */
const arrows = (): Tile[] => spin(ARROW_N).flatMap((n, k) => [n, spin(ARROW_NE)[k]]);

// --- Ultima IV's own mirror figures (the owner's, 2026-12-07): newArt.ts NEW_FIGURES, figures.ts --------------------

/** Each figure's two poses, standing and striding, as Ultima V draws its people: skin brown (6), its regions by colour
 * (figures.ts FIGURE_REGIONS) - what it carries in colours of its own or out of their boxes. */
const DRUID = [
  grid([
    '............G...',
    '......gGG..GgG..',
    '.....gGGGG..n...',
    '.....g.n.G..n...',
    '.....gnnnG..n...',
    '....gGlwlgGnn...',
    '...ggGllwggGn...',
    '...ggGGlggG.n...',
    '...gyyyyyyy.n...',
    '...ggggGGGG.n...',
    '...ggggGGGG.n...',
    '..gggggGGGGG.n..',
    '..gggggGGGGG.n..',
    '..yyyyyyyyyy.n..',
    '....nn..nn......',
    '....nn..nn......',
  ]),
  grid([
    '............G...',
    '......gGG..GgG..',
    '.....gGGGG..n...',
    '.....g.n.G..n...',
    '.....gnnnG..n...',
    '....gGlwlgGnn...',
    '...ggGllwggGn...',
    '...ggGGlggG.n...',
    '...gyyyyyyy.n...',
    '...ggggGGGG.n...',
    '...gggggGGGG.n..',
    '..ggggggGGGGG.n.',
    '..ggggggGGGGG.n.',
    '..yyyyyyyyyyy...',
    '...nn.....nn....',
    '..nn.......nn...',
  ]),
];

const TINKER = [
  grid([
    '......rrRr......',
    '.....rRRRRr.....',
    '.....r.n.Rr.....',
    '.....rnnnr......',
    '......nnn.......',
    '....cCCCCCCc....',
    '...cCpppllCCc...',
    '...nCpppllCCn...',
    '...n.pppll..n...',
    '...n.pppll..n...',
    '.....pppll.lll..',
    '.....cCCCCcppp..',
    '.....cC..Cc.....',
    '.....cC..Cc.....',
    '.....pp..pp.....',
    '....ppp..ppp....',
  ]),
  grid([
    '......rrRr......',
    '.....rRRRRr.....',
    '.....r.n.Rr.....',
    '.....rnnnr......',
    '......nnn.......',
    '....cCCCCCCc....',
    '...cCpppllCCcll.',
    '...nCpppllCCnll.',
    '...n.pppll..n...',
    '...n.pppll..n...',
    '.....pppll......',
    '.....cCCCCc.....',
    '....cC...Cc.....',
    '...cC.....Cc....',
    '...pp.....pp....',
    '..ppp.....ppp...',
  ]),
];

const PALADIN = [
  grid([
    '......lwwl......',
    '.....lwwwwl..w..',
    '.....l.n.wl..w..',
    '.....lnnnwl..w..',
    '...yyy.nn..lpwp.',
    '..yyRyylbBBln.n.',
    '..yRRRylbBBBl...',
    '..yyRyylbyBBl...',
    '..yyRyylbBBBl...',
    '...yyy.lbBBBl...',
    '.......bbBBB....',
    '.......lp.lp....',
    '.......lp.lp....',
    '.......lp.lp....',
    '.......pp.pp....',
    '......ppp.ppp...',
  ]),
  grid([
    '......lwwl......',
    '.....lwwwwl..w..',
    '.....l.n.wl..w..',
    '.....lnnnwl..w..',
    '...yyy.nn..lpwp.',
    '..yyRyylbBBln.n.',
    '..yRRRylbBBBl...',
    '..yyRyylbyBBl...',
    '..yyRyylbBBBl...',
    '...yyy.lbBBBl...',
    '.......bbBBB....',
    '......lp...lp...',
    '.....lp.....lp..',
    '.....lp.....lp..',
    '.....pp.....pp..',
    '....ppp.....ppp.',
  ]),
];

const RANGER = [
  grid([
    '......pll.......',
    '.....pllll......',
    '.....p.n.l...n..',
    '.....pnnnl..n.l.',
    '....ppllllll...l',
    '...ppgggGGGll..l',
    '...plgggGGGpl..l',
    '...pl.rrrr.pln.l',
    '...pl.ggGG.pl..l',
    '...pl.ggGG.pln.l',
    '...pl.ggGG.pl.l.',
    '...pl.p..p.pln..',
    '......p..p......',
    '......p..p......',
    '......rr.rr.....',
    '.....rrr.rrr....',
  ]),
  grid([
    '......pll.......',
    '.....pllll......',
    '.....p.n.l...n..',
    '.....pnnnl..n.l.',
    '....ppllllll...l',
    '...ppgggGGGll..l',
    '...plgggGGGpl..l',
    '...pl.rrrr.pln.l',
    '...pl.ggGG.pl..l',
    '...pl.ggGG.pln.l',
    '..pl..ggGG..pl.l',
    '..pl.p....p.pln.',
    '.....p....p.....',
    '....p......p....',
    '....rr.....rr...',
    '...rrr.....rrr..',
  ]),
];

const GOWN = [
  grid([
    '......yyyy......',
    '.....yyyyyy.....',
    '.....y.n.yy.....',
    '.....ynnnyy.....',
    '.....yynnyyy....',
    '....ymmmMMMy....',
    '....nmMyymmMn...',
    '....nmmmmMMMn...',
    '.....mmmmMMM....',
    '.....mmmmMMM....',
    '....mmmmmMMMM...',
    '....mmmmmMMMM...',
    '...mmmmmmMMMMM..',
    '...mmmmmmMMMMM..',
    '...yyyyyyyyyyy..',
    '.....nn...nn....',
  ]),
  grid([
    '......yyyy......',
    '.....yyyyyy.....',
    '.....y.n.yy.....',
    '.....ynnnyy.....',
    '.....yynnyyy....',
    '....ymmmMMMy....',
    '....nmMyymmMn...',
    '....nmmmmMMMn...',
    '.....mmmmMMM....',
    '.....mmmmMMM....',
    '....mmmmmMMMM...',
    '....mmmmmMMMMM..',
    '...mmmmmmMMMMM..',
    '..mmmmmmmMMMMMM.',
    '..yyyyyyyyyyyyy.',
    '....nn.....nn...',
  ]),
];

const DRESS = [
  grid([
    '......pppp......',
    '.....pppppp.....',
    '.....p.n.pp.....',
    '.....pnnnpp.....',
    '......nnn.p.....',
    '.....bBBBBb.....',
    '....nbwwwwbn....',
    '....nbwwwwbn....',
    '.....bwwwwb.....',
    '.....bwwwwb.....',
    '....bBwwwwbB....',
    '....bBwwwwbB....',
    '....bbbbBBBB....',
    '....bbbbBBBB....',
    '.....nn..nn.....',
    '.....pp..pp.....',
  ]),
  grid([
    '......pppp......',
    '.....pppppp.....',
    '.....p.n.pp.....',
    '.....pnnnpp.....',
    '......nnn.p.....',
    '.....bBBBBb.....',
    '....nbwwwwbn....',
    '....nbwwwwbn....',
    '.....bwwwwb.....',
    '.....bwwwwb.....',
    '....bBwwwwbB....',
    '...bbBwwwwbbB...',
    '...bbbbbBBBBB...',
    '..bbbbbbBBBBBB..',
    '....nn....nn....',
    '....pp....pp....',
  ]),
];

/** `t` with its feet (the last two rows) mirrored: the other foot forward. */
const otherFoot = (t: Tile): Tile => {
  const out = t.slice();
  out.set(mirror(t).subarray(14 * 16), 14 * 16);
  return out;
};
/** A figure's four walking frames from its two poses: standing, striding, standing, striding on the other foot. */
const walk = ([a, b]: readonly Tile[]): Tile[] => [a, b, a, otherFoot(b)];

const NIXIE = [
  grid([
    '....yy..........',
    '...yyyy.....w...',
    '...yccy....www..',
    '..yyccyy....w...',
    '..yy.cyy....l...',
    '...yGGG.c...l...',
    '....GgGccc..l...',
    '...ccGGG..ccl...',
    '..c..GgG....l...',
    '.....GGGg...l...',
    '......GgGG..l...',
    '.......GGgG.....',
    '..BB....gGGg.BB.',
    '.BCCB.BB.gGBBCCB',
    'BB..BBCCBB.BB..B',
    '........BB......',
  ]),
  grid([
    '....yy......w...',
    '...yyyy....www..',
    '...yccy.....w...',
    '..yyccyy....l...',
    '..yy.cyy...cl...',
    '...yGGG...c.l...',
    '....GgGccc..l...',
    '...ccGGG........',
    '..c..GgG........',
    '.....GGGg.......',
    '......GgGG......',
    '......GGgG......',
    'BB....GgGg...BB.',
    '.BCB.BBGgBB.BCCB',
    'B..BBCCBB.BBB..B',
    '........BB......',
  ]),
];

const TWISTER = [
  grid([
    '..ppllllllllpp..',
    '.pl..........lp.',
    '..ppllllllllpp..',
    '...pl......lp...',
    '....ppllllpp....',
    '.....pl..lp.....',
    '......plllp.....',
    '......pl.lp.....',
    '.......pllp.....',
    '.......pl.p.....',
    '........plp.....',
    '........pl......',
    '.......plp......',
    '......nnppnn....',
    '....nn.n..n.nn..',
    '..n...n....n..n.',
  ]),
  grid([
    '..ppllllllllpp..',
    '.pl..........lp.',
    '..ppllllllllpp..',
    '...pl......lp...',
    '....ppllllpp....',
    '.....pl..lp.....',
    '.....plllp......',
    '.....pl.lp......',
    '.....pllp.......',
    '.....p.lp.......',
    '.....plp........',
    '......lp........',
    '......plp.......',
    '....nnppnn......',
    '..nn.n..n.nn....',
    '.n..n....n..n...',
  ]),
];

/** The bull head on, charging: its horns wide, its head low, its shoulders' hump behind; the second a forefoot pawing. */
const BULL = [
  grid([
    '................',
    'w..............w',
    'ww............ww',
    '.ww..nnnnnn..ww.',
    '..wwnnnnnnnnww..',
    '.nnnnnnnnnnnnnn.',
    'nnnnnRnnnnRnnnnn',
    'nnnn.nnnnnn.nnnn',
    'nnnnnnppppnnnnnn',
    '.nnn.pp..pp.nnn.',
    '.nnn..pppp..nnn.',
    '..nn...yy...nn..',
    '..nn........nn..',
    '..nn........nn..',
    '..nn........nn..',
    '..pp........pp..',
  ]),
  grid([
    '................',
    'w..............w',
    'ww............ww',
    '.ww..nnnnnn..ww.',
    '..wwnnnnnnnnww..',
    '.nnnnnnnnnnnnnn.',
    'nnnnnRnnnnRnnnnn',
    'nnnn.nnnnnn.nnnn',
    'nnnnnnppppnnnnnn',
    '.nnn.pp..pp.nnn.',
    '.nnn..pppp..nnn.',
    '..nn..lyyl..nn..',
    '..nn........nn..',
    '...nn.......nn..',
    '....pp......nn..',
    '............pp..',
  ]),
];

// --- The creatures, two poses each --------------------------------------------------------------------

const PHANTOM = [
  grid([
    '................',
    '......pppp......',
    '.....pllllp.....',
    '....pl....lp....',
    '....p.R..R.p....',
    '....pl....lp....',
    '.....pllllp.....',
    '...lppplppppl...',
    '..ll.pplpppp.ll.',
    '.ll..ppplppp..ll',
    '.....pplpppp....',
    '....ppplppppp...',
    '....pplpppppp...',
    '...ppplppppppp..',
    '...p.p.pp.p.p...',
    '..p...p..p....p.',
  ]),
  grid([
    '..l..........l..',
    '..ll..pppp..ll..',
    '...lppllllppl...',
    '....pl....lp....',
    '....p.R..R.p....',
    '....pl....lp....',
    '.....pllllp.....',
    '.....pplpppp....',
    '.....ppplppp....',
    '.....pplpppp....',
    '....ppplpppp....',
    '....pplppppp....',
    '...ppplppppppp..',
    '...ppplppppppp..',
    '..p.p.pp.p.p.p..',
    '.p...p..p...p...',
  ]),
];

const ROGUE = [
  grid([
    '......gggg......',
    '.....gGGGGg.....',
    '.....g.nn.g.....',
    '.....g.n.ng.....',
    '......gnng......',
    '....gggGGggg....',
    '...ggGgGGgGgg.w.',
    '..nn.gGggGg.gwl.',
    '..n..gGggGg..n..',
    '.....gGggGg.....',
    '.....nnyynn.....',
    '.....gGg.gGg....',
    '.....gG...gG....',
    '.....gG...gG....',
    '.....nn...nn....',
    '....nnn...nnn...',
  ]),
  grid([
    '......gggg......',
    '.....gGGGGg.....',
    '.....g.nn.g.....',
    '.....g.n.ng..w..',
    '......gnng..wl..',
    '....gggGGggg.n..',
    '...ggGgGGgGgnn..',
    '..nn.gGggGg.....',
    '..n..gGggGg.....',
    '.....gGggGg.....',
    '.....nnyynn.....',
    '....gGg..gGg....',
    '....gG....gG....',
    '...gG......gG...',
    '...nn......nn...',
    '..nnn......nnn..',
  ]),
];

const CYCLOPS = [
  grid([
    '................',
    '......nnnn......',
    '.....nnnnnn.....',
    '.....nnwwnn.....',
    '.....nnbbnn.....',
    '......nnnn......',
    '.......nn.......',
    '...nnnnnnnnnn...',
    '..nn.nnnnnnn.nn.',
    '..n..nnnnnnn..ny',
    '..n..nnnnnnn..yy',
    '..nn.ppppppp.yy.',
    '.....nnn.nnn.y..',
    '.....nn...nn....',
    '.....nn...nn....',
    '....nnn...nnn...',
  ]),
  grid([
    '.............yy.',
    '......nnnn..yyy.',
    '.....nnnnnn.yy..',
    '.....nnwwnn..n..',
    '.....nnbbnn..n..',
    '......nnnn...n..',
    '.......nn...nn..',
    '...nnnnnnnnnn...',
    '..nn.nnnnnnn....',
    '..n..nnnnnnn....',
    '..n..nnnnnnn....',
    '..nn.ppppppp....',
    '.....nnn.nnn....',
    '....nn.....nn...',
    '....nn.....nn...',
    '...nnn.....nnn..',
  ]),
];

/** The cyclops's one eye looking up (the owner's, 2026-12-07: 1985's eye looks up and down): its pupil over the white. */
export function lookUp(t: Tile): Tile {
  const out = t.slice();
  for (let i = 0; i < 15 * 16; i++) if (t[i] === 15 && t[i + 16] === 1) [out[i], out[i + 16]] = [1, 15];
  return out;
}

const WISP = [
  grid([
    '................',
    '.......C........',
    '...C...C...C....',
    '....C..C..C.....',
    '.....CCwCC......',
    '...CCwwwwwCC....',
    '.CCCwwwwwwwCCC..',
    '...CCwwwwwCC....',
    '.....CCwCC......',
    '....C..C..C.....',
    '...C...C...C....',
    '.......C........',
    '................',
    '.......B........',
    '................',
    '.....B....B.....',
  ]),
  grid([
    '................',
    '................',
    '.....C...C......',
    '......C.C.......',
    '.....CCwCC......',
    '....CwwwwwC.....',
    '..CCwwwwwwwCC...',
    '....CwwwwwC.....',
    '.....CCwCC......',
    '......C.C.......',
    '.....C...C......',
    '................',
    '.......B........',
    '................',
    '....B.....B.....',
    '................',
  ]),
];

/*
 * The liche, the hydra and the balron (redrawn 2026-11-25: they read pale beside Ultima V's in Remastered) are drawn
 * as Ultima V's dragon and daemon are: the body in the darker of its two colours, the lighter only where it catches
 * the light (a ridge, a fold, a shoulder), black lines inside it, and small bright points (eyes, a crown, fire).
 * tests/u4/newArt.test.ts holds each frame no paler than its Ultima V kin. Their further frames change only those
 * points, never swapping the body's two colours.
 */
const LICHE = [
  grid([
    '..r.............',
    '.rwr..y.y.y.....',
    '..r..myyyyym....',
    '..n.mmlwwwlmm...',
    '..n.mMlRlRlMm...',
    '..n.mM.lll.Mm...',
    '..nmmMm.l.mMmm..',
    '.ll.mMmmmmmMm.m.',
    '..nm.Mm.m.mM.mm.',
    '..n..Mm.m.mMm...',
    '..n..Mm.m.mm.l..',
    '..n.mMm.m.mMm...',
    '..n.mMm.m.mmMm..',
    '..nmMm..m..mMm..',
    '..mMm.m.m.m.mMm.',
    '................',
  ]),
  grid([
    '..r.............',
    '.rwr..y.y.y.....',
    '..r..myyyyym....',
    '..n.mmlwwwlmm...',
    '..n.mMlRlRlMm...',
    '..n.mM.lll.Mm...',
    '..nmmMm.l.mMmm..',
    '.ll.mMmmmmmMmm..',
    '..nm.Mm.m.mM.mm.',
    '..n..Mm.m.mMm.l.',
    '..n..Mm.m.mm....',
    '..n.mMm.m.mMm...',
    '..n.mMm.m.mmMm..',
    '..n.mMm.m..mMm..',
    '..nmMm.m.m.m.Mm.',
    '................',
  ]),
];

const LAVA_LIZARD = [
  grid([
    '................',
    '................',
    '..rrR...........',
    '.rRRRr..........',
    '.ryRRRr.........',
    '..rrRRRr........',
    '.....rRRRrrrr...',
    '.....rRRRRRRRr..',
    '......rRyRRyRRr.',
    '......rRRRRRRRrr',
    '.......rr.rr...r',
    '.......r..r.....',
    '......rr.rr.....',
    '................',
    '................',
    '................',
  ]),
  grid([
    '................',
    '................',
    '................',
    '..rrR...........',
    '.rRRRr..........',
    '.ryRRRr.........',
    '..rrRRRrrrrr....',
    '.....rRRRRRRrr..',
    '......rRyRRyRRr.',
    '......rRRRRRRRrr',
    '......r..rr...rr',
    '.....rr...r....r',
    '..........rr....',
    '................',
    '................',
    '................',
  ]),
];

const ZORN = [
  grid([
    '................',
    '................',
    '.....pppppp.....',
    '...ppllllllpp...',
    '..plly..y..llp..',
    '..pl.yy..yy.lp..',
    '.pll........llp.',
    '.pl..lppppl..lp.',
    '.pl.lR.RR.Rl.lp.',
    '.pl..lppppl..lp.',
    '.pll........llp.',
    '..pll.y..y.llp..',
    '..pplllllllllp..',
    '...pp.pp.pp.pp..',
    '................',
    '................',
  ]),
  grid([
    '................',
    '......pppp......',
    '....ppllllpp....',
    '...plly..yllp...',
    '..pl.yy..yy.lp..',
    '.pll........llp.',
    '.pl..lppppl..lp.',
    '.pl.lR.RR.Rl.lp.',
    '.pl.lR.RR.Rl.lp.',
    '.pl..lppppl..lp.',
    '.pll........llp.',
    '..pll.y..y.llp..',
    '..pplllllllllp..',
    '..pp.pp..pp.pp..',
    '................',
    '................',
  ]),
];

const HYDRA = [
  grid([
    '................',
    '.gGG....gGG.....',
    'gGyGg..gGyGg....',
    'RgggGg.RgggGg...',
    '.....Gg....Gg...',
    '.gGG..Gg...Gg...',
    'gGyGg.Gg..Gg....',
    'RgggGg.Gg.Gg....',
    '....Gg.Gg.Gg....',
    '...gGGgGGgGGg...',
    '..gGggggggggg.gG',
    '..gGg.gGgg.gGGg.',
    '...ggggggggggg..',
    '...gG.gG..gG.gG.',
    '..lg.lg..lg.lg..',
    '................',
  ]),
  grid([
    '........gGG.....',
    '.gGG...gGyGg....',
    'gGyGg..RgggGg...',
    '.gggGg.....Gg...',
    '.....Gg....Gg...',
    '.gGG..Gg...Gg...',
    'gGyGg.Gg..Gg....',
    'RgggGg.Gg.Gg....',
    '....Gg.Gg.Gg....',
    '...gGGgGGgGGg...',
    '..gGggggggggg...',
    '..gGg.gGgg.gGg.G',
    '...ggggggggggGg.',
    '...gG.gG..gG.gG.',
    '..lg.lg..lg.lg..',
    '................',
  ]),
];

const BALRON = [
  grid([
    '.p............p.',
    'pp...l....l...pp',
    'p.pp..l..l..pp.p',
    'p..pp.rRRr.pp..p',
    'p...prryyrrp...p',
    'p..p.r.RR.r.p..p',
    'p..prRRrrRRrp..p',
    '.p.rR.rRRr.Rr.p.',
    '.p.rR.rRRr.Rr.p.',
    '..yr..r..r..rR..',
    '.yRy..rRrr...r..',
    '..y..rR..Rr.....',
    '.y...rR..Rr.....',
    '..y..rR..Rr.....',
    '....rR....Rr....',
    '...rr......rr...',
  ]),
  grid([
    '................',
    '.pp..l....l..pp.',
    'pp.pp.l..l.pp.pp',
    'p.p..prRRrp..p.p',
    'p..p.rryyrr.p..p',
    '...p.r.RR.r.p...',
    '..p.rRRrrRRr.p..',
    '..p.rR.rRRr.Rr..',
    '...rR.rRRr..Rr..',
    '..yr..r..r...rR.',
    '.yRy..r..r....r.',
    '..y..rR..Rr.....',
    '.y..rR....Rr....',
    '..yrR......Rr...',
    '...r........rr..',
    '................',
  ]),
];

// --- Things ---------------------------------------------------------------------------------------------

const BALLOON = grid([
  '.....rryyrr.....',
  '...rryyrryyrr...',
  '..rryyrrrryyrr..',
  '.rRyyRrrrRyyRrr.',
  '.rRyyRrrrRyyRrr.',
  '.rRyyRrrrRyyRrr.',
  '..rRyRrrrRyRrr..',
  '..rRyyRrrRyyrr..',
  '...rRyRrRyRr....',
  '....rRyRyRr.....',
  '.....rRyRr......',
  '.....l.yy.l.....',
  '......lRRl......',
  '.....nnnnnn.....',
  '.....nynnyn.....',
  '.....nnnnnn.....',
]);

const WHEEL = grid([
  '......nnnn......',
  '....nn.y..nn....',
  '...n...y...n....',
  '..n.y..y..y.n...',
  '..n..y.y.y..n...',
  '.n....yyy....n..',
  '.nyyyyynyyyyyn..',
  '.n....yyy....n..',
  '..n..y.y.y..n...',
  '..n.y..y..y.n...',
  '...n...y...n....',
  '....nn.y..nn....',
  '......nnnn......',
  '.......nn.......',
  '......nnnn......',
  '.....nnnnnn.....',
]);

const ANKH = grid([
  '......llll......',
  '.....lw..wl.....',
  '.....l....l.....',
  '.....l....l.....',
  '......l..l......',
  '..lllllwwlllll..',
  '..lwwwwwwwwwwl..',
  '..llllllwlllll..',
  '.......lwl......',
  '.......lwl......',
  '.......lwl......',
  '.......lwl......',
  '.......lwl......',
  '....pppppppp....',
  '...pllllllllp...',
  '...pppppppppp...',
]);

const ALTAR = grid([
  '................',
  '................',
  '......y..y......',
  '......R..R......',
  '..wwwwwwwwwwww..',
  '.wllllllllllllw.',
  '.wlllbbbbbblllw.',
  '.pppbbyybbybppp.',
  '..pllbbbbbbllp..',
  '..plllbbbbllp...',
  '..pllllbbllllp..',
  '..plllllllllpp..',
  '..pllllllllllp..',
  '..plpllllllplp..',
  '.pppppppppppppp.',
  '................',
]);

// --- The ship's hull, the bridge's rails, the board, the castle (shapes) -------------------------------

/** The hull's planks: brown, laid slantwise between dark seams, a nail grey here and there - every pixel coloured. */
function hullAt(x: number, y: number): number {
  if ((x + y) % 5 === 0) return 8;
  return (x * 3 + y) % 11 === 4 && (x + y) % 5 === 2 ? 7 : 6;
}

/**
 * A hull piece: the hull's planks where `inside(x, y)`, a white rail along its edge, and beyond it black - lifted off,
 * so the sea round the ship rolls on under the end (u4/game/viewArt.ts groundNear gives a hull's end the water).
 */
function hull(inside: (x: number, y: number) => boolean): Tile {
  const out = blank();
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      if (!inside(x, y)) continue;
      const edge = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ].some(([dx, dy]) => {
        const [nx, ny] = [x + dx, y + dy];
        return nx >= 0 && ny >= 0 && nx < 16 && ny < 16 && !inside(nx, ny);
      });
      out[y * 16 + x] = edge ? 15 : hullAt(x, y);
    }
  return out;
}

/** The hull's side: the planks whole (it runs either way round the deck). */
const HULL_SIDE = hull(() => true);
/** The hull's ends by 1985's corners: the sea at the top right, top left, bottom right, bottom left. */
const HULL_ENDS = [hull((x, y) => x <= y), hull((x, y) => x + y >= 15), hull((x, y) => x + y <= 15), hull((x, y) => x >= y)];

/** The bridge's rail: posts and a rail along the deck's edge (`north` at the top, else the bottom), its deck in planks. */
function rail(north: boolean): Tile {
  const rows = [
    '................',
    '.nn....nn....nn.',
    'yyyyyyyyyyyyyyyy',
    'nnnnnnnnnnnnnnnn',
    '.nn....nn....nn.',
    '.pp....pp....pp.',
    'nnnnnnnnnnnnnnnn',
    'nnlnnnnnnnnnlnnn',
    'nnnnnnnnnnnnnnnn',
    'pppppppppppppppp',
    'nnnnnnnnnnnnnnnn',
    'nnnnnnlnnnnnnnnn',
    'nnnnnnnnnnnnnnnn',
    'pppppppppppppppp',
    'nnnnnnnnnnnnnnnn',
    'nnnnnnnnnnnlnnnn',
  ];
  const t = grid(rows);
  if (north) return t;
  const out = blank();
  for (let y = 0; y < 16; y++) out.set(t.subarray((15 - y) * 16, (15 - y) * 16 + 16), y * 16);
  return out;
}

/**
 * The board: a dark wooden board seen from above, a light grey edge along its top (not gold: the owner's, 2026-12-07)
 * and a dark one along its foot, the
 * grain running across so a row of boards is one; `left` and `right` its ends closed, rounded.
 */
function board(left: boolean, right: boolean): Tile {
  const out = blank();
  for (let y = 1; y < 15; y++)
    for (let x = 0; x < 16; x++) {
      const cornered = (left && x === 0 && (y === 1 || y === 7)) || (right && x === 15 && (y === 1 || y === 7));
      if (cornered) continue;
      let c = 6;
      if (y === 1) c = 7;
      else if (y === 7 || y === 13) c = 8;
      else if (y === 5 || y === 9) c = 8;
      if ((left && x === 0) || (right && x === 15)) c = y === 1 ? 7 : 8;
      else if ((left && x === 1) || (right && x === 7)) c = y === 1 ? 7 : y >= 13 ? 8 : 7;
      out[y * 16 + x] = c;
    }
  return out;
}

/**
 * Lord British's castle in one row, 48 by 16 (three tiles): two towers whole at its ends, the curtain wall between, the
 * gatehouse in the middle with its gate and a banner over it - grey stone in courses, lit from the left.
 */
function castle(): Tile[] {
  const W = 48;
  const px = new Uint8Array(W * 16);
  const set = (x: number, y: number, c: number): void => {
    if (x >= 0 && x < W && y >= 0 && y < 16) px[y * W + x] = c;
  };
  const stone = (x: number, y: number, x0: number, x1: number, top: number): number => {
    if (x === x0) return 15;
    if (x === x1) return 8;
    if (y === top) return 15;
    if ((y - top) % 3 === 0) return 8;
    const course = Math.floor((y - top) / 3);
    return (x + (course & 1 ? 2 : 0)) % 4 === 0 ? 8 : 7;
  };
  // A block from x0 to x1 standing from `top` to the foot, its merlons on the two rows above.
  const block = (x0: number, x1: number, top: number): void => {
    for (let y = top; y < 16; y++) for (let x = x0; x <= x1; x++) set(x, y, stone(x, y, x0, x1, top));
    for (let x = x0; x <= x1; x++) if ((x - x0) % 3 !== 2) for (let y = top - 2; y < top; y++) set(x, y, x === x0 ? 15 : x === x1 ? 8 : 7);
  };
  block(13, 34, 7); // the curtain wall
  block(1, 12, 3); // the west tower
  block(35, 46, 3); // the east tower
  block(18, 29, 4); // the gatehouse
  // The towers' slits, dark.
  for (const x of [6, 40]) for (let y = 7; y <= 9; y++) set(x, y, 0);
  for (const x of [5, 7, 39, 41]) set(x, 8, 0);
  // The gate: an arch of oak, its studs, under a lintel.
  for (let y = 9; y < 16; y++)
    for (let x = 20; x <= 27; x++) {
      const arch = y === 9 ? x >= 22 && x <= 25 : y === 10 ? x >= 21 && x <= 26 : true;
      if (arch) set(x, y, x === 23 || x === 24 ? 8 : (x + y) % 3 === 0 ? 14 : 6);
    }
  // The banner over the gate: a pole, and the flag blue with a gold cross.
  for (let y = 0; y < 4; y++) set(23, y, 7);
  for (let y = 0; y < 3; y++) for (let x = 24; x <= 27; x++) set(x, y, x === 25 || y === 1 ? 14 : 1);
  return [0, 1, 2].map((k) => {
    const t = blank();
    for (let y = 0; y < 16; y++) t.set(px.subarray(y * W + k * 16, y * W + k * 16 + 16), y * 16);
    return t;
  });
}

// --- The shallows -------------------------------------------------------------------------------------

/**
 * The shallows (the owner, 2026-11-22: no ship sails them, so they must not look like the water it sails): the sea's
 * own colours lighter - its waves' light blue for the water, the blue its shadow under each ripple, the light cyan
 * the sun on its crest. Drawn in Ultima V's shallows' place (artMap.ts `new at 03`), so it rolls down a row a tick
 * as the water does and wraps at every edge: each ripple laid round the tile's edges, top to bottom, side to side.
 */
function shallows(): Tile {
  const out = new Uint8Array(256).fill(9);
  const set = (x: number, y: number, c: number): void => void (out[((y + 16) % 16) * 16 + ((x + 16) % 16)] = c);
  // A ripple's crest at (x, y): its light along the top, its shadow under it, drooping at its ends.
  const ripples = [
    [1, 1],
    [9, 3],
    [5, 6],
    [13, 8],
    [2, 11],
    [10, 13],
  ];
  for (const [x, y] of ripples) {
    for (let k = 1; k <= 3; k++) set(x + k, y, 11);
    for (let k = 1; k <= 3; k++) set(x + k, y + 1, 1);
    set(x, y + 1, 1);
    set(x + 4, y + 1, 1);
    set(x - 1, y + 2, 1);
    set(x + 5, y + 2, 1);
  }
  return out;
}

const SHALLOWS = shallows();

// --- Frames -------------------------------------------------------------------------------------------

/** A colour put out in a tile (its eyes shut): `from` made black. */
const blink = (t: Tile, from: string): Tile => recolour(t, from, '.'.repeat(from.length));
/** Two colours swapped (a flame flaring, a light turning). */
const flare = (t: Tile, a: string, b: string): Tile => recolour(t, a + b, b + a);

/** A four-frame creature from its two poses: the poses, then each again a little changed. */
function four(a: Tile, b: Tile, third: (t: Tile) => Tile, fourth: (t: Tile) => Tile = third): Tile[] {
  return [a, b, third(a), fourth(b)];
}

/**
 * The new tiles the map (`map`, artMap.ts) calls for: each `new` row's drawing, by Ultima IV's number - 256 EGA indices,
 * row by row, black what it is lifted off - and past them the party's shots and the six figures (newArt.ts SHOTS,
 * NEW_FIGURES). The drawings are a library (DRAWINGS): a row moved to another source is
 * left out of the sheet, a row moved back drawn again, by one edit of the map and one run of the tool.
 */
export function drawNewTiles(map: readonly ArtRow[] = ART_MAP): Map<number, Tile> {
  const all = DRAWINGS();
  const out = new Map<number, Tile>();
  for (const r of map) if (r.source.kind === 'new' && all.has(r.u4)) out.set(r.u4, all.get(r.u4)!);
  for (const t of [...SHOT_TILES, ...FIGURE_TILES]) out.set(t, all.get(t)!);
  return out;
}

/** Every drawing, by Ultima IV's number, whether or not the map calls for it now. */
export function DRAWINGS(): Map<number, Tile> {
  const out = new Map<number, Tile>();
  const put = (from: number, tiles: readonly Tile[]): void => tiles.forEach((t, i) => out.set(from + i, t));
  put(0x02, [SHALLOWS]);
  put(0x0d, castle());
  put(0x18, [BALLOON]);
  put(0x19, [rail(true), rail(false)]);
  put(0x31, HULL_ENDS);
  put(0x36, [WHEEL]);
  put(0x3d, [ANKH]);
  put(0x48, [HULL_SIDE]);
  put(0x4a, [ALTAR]);
  put(0x4d, [MISSILE]);
  put(SHOTS.stone[0], [STONE]);
  put(SHOTS.arrow[0], arrows());
  put(SHOTS.dagger[0], spin(DAGGER));
  put(SHOTS.axe[0], spin(AXE));
  put(SHOTS.fire[0], [FIRE0, FIRE1]);
  [DRUID, TINKER, PALADIN, RANGER, GOWN, DRESS].forEach((poses, k) => put(NEW_FIGURES[k].at, walk(poses)));
  put(0x5c, BULL);
  put(0x7a, [board(false, false), board(false, true), board(true, false), board(true, true)]);
  put(0x84, NIXIE);
  put(0x8e, TWISTER);
  put(
    0xbc,
    four(PHANTOM[0], PHANTOM[1], (t) => flare(t, 'R', 'y')),
  );
  put(
    0xc8,
    four(ROGUE[0], ROGUE[1], (t) => mirror(t)),
  );
  put(0xd8, four(CYCLOPS[0], CYCLOPS[1], lookUp));
  put(
    0xdc,
    four(
      WISP[0],
      WISP[1],
      (t) => flare(t, 'C', 'B'),
      (t) => flare(t, 'w', 'C'),
    ),
  );
  put(
    0xe4,
    four(
      LICHE[0],
      LICHE[1],
      (t) => flare(t, 'r', 'R'),
      (t) => recolour(t, 'R', 'y'),
    ),
  );
  put(
    0xe8,
    four(
      LAVA_LIZARD[0],
      LAVA_LIZARD[1],
      (t) => flare(t, 'r', 'y'),
      (t) => flare(t, 'R', 'y'),
    ),
  );
  put(
    0xec,
    four(
      ZORN[0],
      ZORN[1],
      (t) => blink(t, 'y'),
      (t) => flare(t, 'R', 'y'),
    ),
  );
  put(
    0xf4,
    four(HYDRA[0], HYDRA[1], (t) => recolour(t, 'yR', 'g.')),
  );
  put(
    0xfc,
    four(BALRON[0], BALRON[1], (t) => flare(t, 'y', 'w')),
  );
  return out;
}
