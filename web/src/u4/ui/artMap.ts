/**
 * artMap.ts
 *
 * The Ultima IV-to-art map (docs/u4-remastered-audit.md section 2): where each of Ultima IV's 256 tiles takes its
 * Remastered art from, a line a tile, in SHAPES.EGA's order. The table below is the one place to change it; a change
 * of mind about a tile is that line and a re-bake (tools/art/u4bake.ts says how, and how to check it on the dev
 * page, u4tiles.html).
 *
 * A line: the tile's number (hex), its name (the port's own words), its source, and a note on why - two or more
 * spaces between them. The sources:
 *
 *   u5 <tile>         Ultima V's tile of that number (hex), baked from TILES.16 and drawn as Remastered draws Ultima
 *                     V's originals - lifted off its ground and toned (ui/originals.ts) - or as the sheet draws it
 *   u5 dc /<rows>     Ultima V's moongate, its top rows risen out of the ground (StandardArt.rising)
 *   u5 <tile> original  Ultima V's tile drawn from its original bytes, toned, in a cell of its own - where Remastered
 *                     keeps the sheet's own version of that tile (ASHORE's white stone, below)
 *   sheet <tile>      the port's own drawing of that Ultima V tile in standard-tiles.png
 *   u5 <tile> evil    Ultima V's figure frame dressed by the creator as evil's (remastered.ts EVIL_LOOK), its magic's
 *                     glow red, in a cell of its own
 *   own               the player's own Ultima IV tile, lifted and toned as an Ultima V original is (decision 1(a)):
 *                     nothing shipped, read from their SHAPES.EGA as the game runs
 *   new               new art (the owner, 2026-11-19: "new art for anything missing"), a sixteen by sixteen EGA tile
 *                     drawn in code (tools/art/u4newTiles.ts, written to u4-new-tiles.png by `npm run u4art`) and
 *                     drawn by Remastered as a stand-in is; where the sheet has none, as own (standIns below)
 *   new at <tile>     new art drawn in Ultima V's tile's place (hex), not a cell of its own: the art takes it for that
 *                     tile, so Ultima V's animator rolls it and the map's painters (the shores, the sea's depths) paint
 *                     it as they paint Ultima V's; where the sheet has none, Ultima V's tile itself
 *   figure <name> <n>  frame n (1 to 4) of one of Ultima IV's own mirror figures (figures.ts), in its cells
 *   plate <glyph>     a sign's letter on its plate, 1985's own letter (the player's SHAPES.EGA) in bone; `-` the
 *                     plain plate, `[` `]` `[]` its left, right or both ends closed
 *
 * A note beginning "check:" marks a row still to be judged by eye on the dev page.
 *
 * Frames: Ultima IV keeps a figure's frame in its tile number (u4/game/view.ts animateCreatures), so the map is a
 * line a frame. Where Ultima V has four and Ultima IV two, the two are the pair of Ultima V's four that differ most.
 */

const MAP = `
# Britannia's land and places
00  deep water  u5 01  Ultima V's deep water; its shore is painted from the map
01  water  u5 02  Ultima V's water
02  shallows  new at 03  lighter water of the port's own in Ultima V's shallows' place (the owner, 2026-11-22: no ship sails them, move.ts sailable; Ultima V's 03 is its water's blue waves on black but for a few light cyan specks), so the sea's flow and its shores take it as theirs
03  swamp  u5 04  Ultima V's swamp
04  grass  u5 05  Ultima V's grass
05  brush  u5 08  Ultima V's brush (its scrub, 06, the other choice)
06  forest  u5 0a  Ultima V's forest
07  hills  u5 0b  Ultima V's hills
08  mountains  u5 0c  Ultima V's mountains
09  dungeon entrance  u5 18  Ultima V's dungeon mouth
0A  towne  u5 14  Ultima V's towne
0B  castle  u5 15  Ultima V's castle
0C  village  u5 13  Ultima V's village
0D  Lord British's castle west  new  Ultima V's castle is three by two (its lower row's towers cut): a one-row castle drawn whole, its west tower
0E  Lord British's castle gate  new  its gatehouse, the banner over the gate
0F  Lord British's castle east  new  its east tower, as 0D's mirrored

# Transport and the world's furniture
10  ship west  u5 123  Ultima V's frigate facing west (its order is n e s w)
11  ship north  u5 120  Ultima V's frigate facing north
12  ship east  u5 121  Ultima V's frigate facing east
13  ship south  u5 122  Ultima V's frigate facing south
14  horse west  u5 113  Ultima V's rider facing west, as the party mounted (its turnParty's Ride West; the riderless 111 the other choice)
15  horse east  u5 112  Ultima V's rider facing east (its Ride East)
16  tiled floor  sheet 45  the port's own hexagonal floor
17  bridge  u5 1d  Ultima V's world bridge: Britannia's are crossed east and west, water north and south (WORLD.MAP)
18  balloon  new  Ultima V has no balloon: an envelope striped, its ropes, the basket
19  bridge north rail  new  a two-square deck's north rail (BRIDGE.CON, BRITAIN.ULT): Ultima V's bridges are one square
1A  bridge south rail  new  the deck's south rail, as 19 turned
1B  ladder up  u5 c8  Ultima V's ladder up
1C  ladder down  u5 c9  Ultima V's ladder down
1D  ruins  u5 1a  Ultima V's ruins
1E  shrine  u5 19  Ultima V's shrine
1F  avatar  u5 11c  Ultima V's Avatar standing (the player's own look, avatarRegions.ts)

# The eight classes (decision 2(a): the trade's Ultima V figure, by DATA.OVL 0x1ADE; dressed by person in 8d)
20  mage 1  u5 140  Ultima V's mage, its frame 1 of 4
21  mage 2  u5 141  its frame 2: the pair that differ most
22  bard 1  u5 144  Ultima V's bard, frame 1
23  bard 2  u5 145  frame 2
24  fighter 1  u5 14a  Ultima V's fighter, frame 3
25  fighter 2  u5 14b  frame 4
26  druid 1  figure druid 1  its own figure, the bard's made a druid (figures.ts; the owner's, 2026-12-07): the bard's 144/145
27  druid 2  figure druid 2  frame 2
28  tinker 1  figure tinker 2  its own figure, the townsman's with a hammer (figures.ts): frames 2 and 3, as the shepherd's 151/152
29  tinker 2  figure tinker 3  frame 3
2A  paladin 1  figure paladin 3  Ultima V's paladin, the Avatar's serpent shield, copied (the owner's, 2026-12-07; figures.ts COPIED_FIGURES): frames 3 and 4, as the fighter's 14a/14b
2B  paladin 2  figure paladin 4  frame 4
2C  ranger 1  figure ranger 3  its own figure, the fighter's with a bow (figures.ts): frames 3 and 4, as the fighter's
2D  ranger 2  figure ranger 4  frame 4
2E  shepherd 1  u5 151  Ultima V's own shepherd (its townsman, appearance.ts), frame 2
2F  shepherd 2  u5 152  frame 3

# Towns, ships and things
30  pillar  u5 46  Ultima V's pillar
31  hull end 1  new  Ultima V has no hull's end: the planks round the deck's corner, the sea beyond lifted off so the sea rolls under it (viewArt.ts groundNear; SHIP*.CON)
32  hull end 2  new  as 31, the next corner
33  hull end 3  new  as 31
34  hull end 4  new  as 31
35  mast  u5 42  Ultima V's mast
36  ship's wheel  new  Ultima V has no ship's wheel: spokes round a hub on its post
37  boulders  u5 4c  Ultima V's pile of rocks
38  sleeper  u5 11a  Ultima V's sleeper in its bed, for the beds of the towns and inns: a member asleep (a fight, the camp) is drawn as Ultima V's body asleep, and the remains on a dungeon room's floor as that body rotted (remastered.ts ASLEEP_ART shipped by number, rottedFrame)
39  stone wall  u5 4d  Ultima V's stone wall
3A  locked door  u5 b9  Ultima V's locked door
3B  door  u5 b8  Ultima V's door
3C  chest  u5 101  Ultima V's chest
3D  ankh  new  Ultima V has no ankh to stand: a stone ankh on a plinth
3E  brick floor  sheet 44  the port's own cobbles
3F  wooden floor  u5 40  Ultima V's wood floor

# Gates, fields, walls and flashes
40  moongate rising 1  u5 dc /4  Ultima V's moongate, four rows risen (Ultima IV's three of twelve)
41  moongate rising 2  u5 dc /8  eight rows risen
42  moongate rising 3  u5 dc /12  twelve rows risen
43  moongate  u5 dc /16  risen whole
44  poison field  u5 1e8  Ultima V's poison field
45  energy field  u5 1eb  Ultima V's energy field
46  fire field  u5 1ea  Ultima V's fire field
47  sleep field  u5 1e9  Ultima V's sleep field
48  hull side  new  Ultima V's rail runs north and south only: the hull's planks whole, as it runs either way round the deck (SHIP*.CON)
49  secret door  u5 4e  Ultima V's hidden door
4A  altar  new  Ultima V has no altar: a stone table under a cloth
4B  campfire  u5 b3  Ultima V's meat on a spit
4C  lava  u5 8f  Ultima V's lava
4D  missile  new  Ultima V's small ball, centred (its own, 1D7, sits low and right)
4E  magic flash  u5 1d4  Ultima V's magic bolt, a blue star as this is (its magic ball, 1D6, a plain ball)
4F  hit flash  u5 00  Ultima V's burst, its own hit (its fire ball, 1D5, is a blue ball)

# Townsfolk
50  guard 1  u5 170  Ultima V's guard, frame 1
51  guard 2  u5 171  frame 2
52  townsman 1  u5 154  Ultima V's merchant (its townsman is the shepherd's), frame 1
53  townsman 2  u5 157  frame 4
54  bard 1  u5 15e  Ultima V's minstrel, frame 3
55  bard 2  u5 15f  frame 4
56  jester 1  u5 158  Ultima V's jester, frame 1
57  jester 2  u5 159  frame 2
58  beggar 1  u5 16c  Ultima V's beggar, frame 1
59  beggar 2  u5 16f  frame 4
5A  child 1  u5 168  Ultima V's child, frame 1
5B  child 2  u5 169  frame 2
5C  bull 1  new  Ultima V has no bull: head on, charging, its horns wide (not 1985's side-on bull)
5D  bull 2  new  as 5C, a forefoot pawing
5E  Lord British 1  u5 17c  Ultima V's Lord British, frame 1
5F  Lord British 2  u5 17d  frame 2

# The signs' letters on the board, and the board (nothing of Ultima IV's lettering shipped)
60  sign A  plate A  1985's letter on the board, in bone
61  sign B  plate B  as 60
62  sign C  plate C  as 60
63  sign D  plate D  as 60
64  sign E  plate E  as 60
65  sign F  plate F  as 60
66  sign G  plate G  as 60
67  sign H  plate H  as 60
68  sign I  plate I  as 60
69  sign J  plate J  as 60
6A  sign K  plate K  as 60
6B  sign L  plate L  as 60
6C  sign M  plate M  as 60
6D  sign N  plate N  as 60
6E  sign O  plate O  as 60
6F  sign P  plate P  as 60
70  sign Q  plate Q  as 60
71  sign R  plate R  as 60
72  sign S  plate S  as 60
73  sign T  plate T  as 60
74  sign U  plate U  as 60
75  sign V  plate V  as 60
76  sign W  plate W  as 60
77  sign X  plate X  as 60
78  sign Y  plate Y  as 60
79  sign Z  plate Z  as 60
7A  board  new  a wooden board, one art for 1985's every use of the tile: a sign's blank square, a table, Lord British's throne (8d review's ruling); the letters (60-79) are lettered on it
7B  board's right end  new  the board closed on the right
7C  board's left end  new  the board closed on the left
7D  board alone  new  the board closed both sides: a table of one square, the throne's arms
7E  black  u5 ff  Ultima V's dark: what the party cannot see
7F  brick wall  u5 4f  Ultima V's wall

# The sea
80  pirate ship west  u5 12f  Ultima V's pirate ship facing west
81  pirate ship north  u5 12c  facing north
82  pirate ship east  u5 12d  facing east
83  pirate ship south  u5 12e  facing south
84  nixie 1  new  Ultima V has no nixie: a sea-maid with a trident in the waves, her skin 1985's teal
85  nixie 2  new  as 84, the trident raised
86  squid 1  u5 184  Ultima V's squid, frame 1
87  squid 2  u5 186  frame 3
88  sea serpent 1  u5 18a  Ultima V's sea serpent, frame 3
89  sea serpent 2  u5 18b  frame 4
8A  seahorse 1  u5 180  Ultima V's sea horse, frame 1
8B  seahorse 2  u5 183  frame 4
8C  whirlpool 1  u5 1ed  Ultima V's whirlpool, frame 2
8D  whirlpool 2  u5 1ef  frame 4
8E  twister 1  new  Ultima V has no twister: a funnel of wind and dust
8F  twister 2  new  as 8E, turned

# The creatures, four frames each
90  rat 1  u5 190  Ultima V's giant rat
91  rat 2  u5 191  frame 2
92  rat 3  u5 192  frame 3
93  rat 4  u5 193  frame 4
94  bat 1  u5 194  Ultima V's bat
95  bat 2  u5 195  frame 2
96  bat 3  u5 196  frame 3
97  bat 4  u5 197  frame 4
98  spider 1  u5 198  Ultima V's spider
99  spider 2  u5 199  frame 2
9A  spider 3  u5 19a  frame 3
9B  spider 4  u5 19b  frame 4
9C  ghost 1  u5 19c  Ultima V's ghost
9D  ghost 2  u5 19d  frame 2
9E  ghost 3  u5 19e  frame 3
9F  ghost 4  u5 19f  frame 4
A0  slime 1  u5 1a0  Ultima V's slime
A1  slime 2  u5 1a1  frame 2
A2  slime 3  u5 1a2  frame 3
A3  slime 4  u5 1a3  frame 4
A4  troll 1  u5 1e4  Ultima V's troll
A5  troll 2  u5 1e5  frame 2
A6  troll 3  u5 1e6  frame 3
A7  troll 4  u5 1e7  frame 4
A8  gremlin 1  u5 1a4  Ultima V's gremlin
A9  gremlin 2  u5 1a5  frame 2
AA  gremlin 3  u5 1a6  frame 3
AB  gremlin 4  u5 1a7  frame 4
AC  mimic 1  u5 1a8  Ultima V's mimic
AD  mimic 2  u5 1a9  frame 2
AE  mimic 3  u5 1aa  frame 3
AF  mimic 4  u5 1ab  frame 4
B0  reaper 1  u5 1ac  Ultima V's reaper
B1  reaper 2  u5 1ad  frame 2
B2  reaper 3  u5 1ae  frame 3
B3  reaper 4  u5 1af  frame 4
B4  insects 1  u5 1bc  Ultima V's insects
B5  insects 2  u5 1bd  frame 2
B6  insects 3  u5 1be  frame 3
B7  insects 4  u5 1bf  frame 4
B8  gazer 1  u5 1b0  Ultima V's gazer
B9  gazer 2  u5 1b1  frame 2
BA  gazer 3  u5 1b2  frame 3
BB  gazer 4  u5 1b3  frame 4
BC  phantom 1  new  Ultima V has no phantom (its other ghost, 174, is the trapped souls'): a hooded shade, its hands out
BD  phantom 2  new  the hands raised
BE  phantom 3  new  as frame 1, its eyes lit
BF  phantom 4  new  as frame 2
C0  orc 1  u5 1c0  Ultima V's orc
C1  orc 2  u5 1c1  frame 2
C2  orc 3  u5 1c2  frame 3
C3  orc 4  u5 1c3  frame 4
C4  skeleton 1  u5 1c4  Ultima V's skeleton
C5  skeleton 2  u5 1c5  frame 2
C6  skeleton 3  u5 1c6  frame 3
C7  skeleton 4  u5 1c7  frame 4
C8  rogue 1  new  Ultima V has no rogue: hooded, a dagger drawn
C9  rogue 2  new  a step
CA  rogue 3  new  as frame 1, the dagger turned
CB  rogue 4  new  as frame 2
CC  python 1  u5 1c8  Ultima V's python
CD  python 2  u5 1c9  frame 2
CE  python 3  u5 1ca  frame 3
CF  python 4  u5 1cb  frame 4
D0  ettin 1  u5 1cc  Ultima V's ettin
D1  ettin 2  u5 1cd  frame 2
D2  ettin 3  u5 1ce  frame 3
D3  ettin 4  u5 1cf  frame 4
D4  headless 1  u5 1d0  Ultima V's headless
D5  headless 2  u5 1d1  frame 2
D6  headless 3  u5 1d2  frame 3
D7  headless 4  u5 1d3  frame 4
D8  cyclops 1  new  Ultima V has no cyclops: a narrow head, one eye looking down, a club
D9  cyclops 2  new  the club raised
DA  cyclops 3  new  as frame 1, looking up
DB  cyclops 4  new  as frame 2
DC  wisp 1  new  Ultima V has no wisp: a ball of light, its trails
DD  wisp 2  new  its light swelling
DE  wisp 3  new  its trails turned
DF  wisp 4  new  as frame 2
E0  mage 1  u5 140 evil  Ultima V's mage dressed by the creator as evil's: a black robe, white hair and beard, red trim, its staff's glow red (the owner's, 2026-12-07)
E1  mage 2  u5 141 evil  frame 2
E2  mage 3  u5 142 evil  frame 3
E3  mage 4  u5 143 evil  frame 4
E4  liche 1  new  Ultima V has no liche: a crowned skull, robed, a staff
E5  liche 2  new  the staff raised
E6  liche 3  new  as frame 1, its staff's red glow flaring
E7  liche 4  new  as frame 2
E8  lava lizard 1  new  Ultima V has no lava lizard: red-hot scales, its tail
E9  lava lizard 2  new  a step
EA  lava lizard 3  new  as frame 1, its tongue out
EB  lava lizard 4  new  as frame 2
EC  zorn 1  new  Ultima V has no zorn: a stone blob of eyes and maws
ED  zorn 2  new  swelling
EE  zorn 3  new  as frame 1, its eyes shut
EF  zorn 4  new  as frame 2
F0  daemon 1  u5 1d8  Ultima V's daemon
F1  daemon 2  u5 1d9  frame 2
F2  daemon 3  u5 1da  frame 3
F3  daemon 4  u5 1db  frame 4
F4  hydra 1  new  Ultima V has no hydra: three heads on necks
F5  hydra 2  new  the heads up
F6  hydra 3  new  as frame 1, a head turned
F7  hydra 4  new  as frame 2
F8  dragon 1  u5 1dc  Ultima V's dragon
F9  dragon 2  u5 1dd  frame 2
FA  dragon 3  u5 1de  frame 3
FB  dragon 4  u5 1df  frame 4
FC  balron 1  new  Ultima V has no balron: winged, horned, a whip
FD  balron 2  new  the wings up
FE  balron 3  new  as frame 1, its flames flaring
FF  balron 4  new  as frame 2
`;

/** Where a tile's Remastered art comes from (the table's sources, above). */
export type ArtSource =
  | { kind: 'u5'; tile: number; rows?: number; original?: boolean; evil?: boolean }
  | { kind: 'sheet'; tile: number }
  | { kind: 'own' }
  | { kind: 'new'; at?: number }
  | { kind: 'figure'; name: string; frame: number }
  | { kind: 'plate'; glyph: string; left: boolean; right: boolean };

/** A line of the table. */
export interface ArtRow {
  u4: number;
  name: string;
  source: ArtSource;
  note: string;
  /** Still to be judged on the dev page: the note begins "check:". */
  check: boolean;
}

const LINE =
  /^([0-9A-F]{2}) {2,}(\S(?:.*?\S)?) {2,}(u5 [0-9a-f]{1,3}(?: \/\d+| original| evil)?|sheet [0-9a-f]{1,3}|own|new(?: at [0-9a-f]{1,3})?|figure [a-z]+ [1-4]|plate \S+) {2,}(\S.*)$/;

function source(text: string): ArtSource | null {
  const [kind, arg, rows] = text.split(' ');
  if (kind === 'new' && arg === 'at') return { kind, at: parseInt(rows, 16) };
  if (kind === 'own' || kind === 'new') return { kind };
  if (kind === 'figure') return { kind, name: arg, frame: Number(rows) };
  if (kind === 'sheet') return { kind, tile: parseInt(arg, 16) };
  if (kind === 'u5') {
    const tile = parseInt(arg, 16);
    if (rows === 'original') return { kind, tile, original: true };
    if (rows === 'evil') return { kind, tile, evil: true };
    return rows ? { kind, tile, rows: Number(rows.slice(1)) } : { kind, tile };
  }
  if (arg === '-') return { kind: 'plate', glyph: '', left: false, right: false };
  if (arg === '[' || arg === ']' || arg === '[]') return { kind: 'plate', glyph: '', left: arg.startsWith('['), right: arg.endsWith(']') };
  return /^[A-Z]$/.test(arg) ? { kind: 'plate', glyph: arg, left: false, right: false } : null;
}

/** A table's rows as they stand; `next` checks each row's tile against those before it (the whole map's: in order). */
function readRows(text: string, next: (u4: number, rows: readonly ArtRow[]) => boolean): ArtRow[] {
  const rows: ArtRow[] = [];
  text.split('\n').forEach((raw, i) => {
    const line = raw.trimEnd();
    if (line === '' || line.startsWith('#')) return;
    const m = LINE.exec(line);
    const from = m && source(m[3]);
    const u4 = m ? parseInt(m[1], 16) : -1;
    if (!m || !from || !next(u4, rows)) throw new Error(`artMap: line ${i + 1} cannot be read: ${line}`);
    rows.push({ u4, name: m[2], source: from, note: m[4], check: m[4].startsWith('check:') });
  });
  return rows;
}

/** The table's rows, in order from 00; a line it cannot read is an error naming the line. */
export function parseArtMap(text: string): ArtRow[] {
  return readRows(text, (u4, rows) => u4 === rows.length);
}

/** The rows of a table of a few tiles (ASHORE's), in any order; a line it cannot read is an error naming the line. */
export function parseArtRows(text: string): ArtRow[] {
  return readRows(text, () => true);
}

export const ART_MAP: readonly ArtRow[] = parseArtMap(MAP);

/**
 * The hull's pieces away from a ship (2026-11-23). 1985 draws Lord British's ankh's dais (LCB_1.ULT), a pool's corners
 * in Jhelom (JHELOM.ULT) and the stone edging of the Abyss's rooms (ABYSS.DNG rooms 8-15, and room 38's island) with
 * the tiles of the ship fights' hull (SHIPSEA, SHIPSHIP, SHIPSHOR, SHORSHIP.CON), white in its EGA. Ashore they are
 * Ultima V's own pieces of the same shapes: its white stone round its water (0xE4-0xE7, laid round water by its white
 * stone in its townes, TOWNE.DAT) and that white stone (0xFE, from its own tile: Remastered's own version is bricks).
 * The view takes these rows everywhere but on a ship's field (viewArt.ts sceneTiles); the map above is the ship's.
 */
const ASHORE_TEXT = `
31  hull end 1  u5 e7  Ultima V's stone round its water: the stone at the bottom left, the water at the top right, as 1985's corner
32  hull end 2  u5 e6  the stone at the bottom right, the water at the top left
33  hull end 3  u5 e4  the stone at the top left, the water at the bottom right (the dais's corners; Jhelom's pool)
34  hull end 4  u5 e5  the stone at the top right, the water at the bottom left
48  hull side  u5 fe original  Ultima V's white stone as its own tile draws it, the corners' white (Remastered's own is bricks): the dais's sides, the rooms' edging
`;

export const ASHORE: readonly ArtRow[] = parseArtRows(ASHORE_TEXT);

/**
 * The map with every `new` row as its stand-in, the one the new art replaced (the dev pages' comparison, the fallback):
 * `own`, or for new art in an Ultima V tile's place (`new at`), that tile.
 */
export function standIns(map: readonly ArtRow[] = ART_MAP): ArtRow[] {
  return map.map((r) => {
    if (r.source.kind !== 'new') return r;
    return { ...r, source: r.source.at === undefined ? { kind: 'own' } : { kind: 'u5', tile: r.source.at } };
  });
}
