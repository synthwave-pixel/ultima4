# Ultima IV Remastered Above Ground Implementation Plan (plan 8d: Remastered in Britannia, the towns and the fights)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (inline, as plans 1-8c) to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The fourth part of the spec's step 8, as `docs/u4-remastered-audit.md` section 6 item 4 scopes it: the Look
Remastered offered in Enhanced and played above ground - Britannia, the towns and castles, the shrines' surroundings,
the camp and the fights - from 8c's bake and map; Ultima V's tile animator on the baked buffer beside Ultima IV's own
effects; the views keeping the ground under a figure and giving the place (the shores); the party on foot as Ultima
V's Enhanced draws it, dressed as Ultima V dresses a companion (decision 2(a)); smooth motion; the frame's tone by
Ultima IV's places. Enhanced + Remastered becomes a fresh player's default. Below ground the PC line view stays (the
corridor is plan 8e), its things and the dungeon map's cells drawn in Remastered's art.

**Architecture:** Upstream first (ultima5 branch `u4-remastered-seams`, off `origin/main`): the companions' colours
(`PRESETS`, `preset`) moved out of the Ultima V-typed `game/companions.ts` into `game/companionLooks.ts` (re-exported,
unchanged for Ultima V); `StandardArt.furniture`, cells past the actors' that are things, never outlined (empty for
Ultima V); `chromeTone.ts`'s tones exported (`OVERWORLD`, `SHRINE`, `dungeonTone`); `loadArt.ts`'s `loadCaps`
exported. Merged into ultima4, then Ultima IV's side, all under `web/src/u4/`: `u4/ui/looks.ts` (`U4Looks`) makes
the screen's sets - PC EGA as 8a, Remastered by `loadRemastered` (one decode of the sheet: the lettering is loaded
without `loadStandardArt`) - and its animator (`U4Animator`: `U4TileEffects` on the screen's buffer, Ultima V's
`TileAnimator` on Remastered's); `u4/game/viewArt.ts` draws the 11x11 view in any look (Retro and PC EGA as now; in
Remastered each square in the art's numbers over its ground, its place, the party's figures, a moongate risen) and
says what moves for smooth motion; `u4/game/dressing.ts` dresses the party by class; `u4/game/tone.ts` gives the
frame's tone. `play.ts` keeps the ground layer, the trail and the fight's movers and hands them to `viewArt.ts`.

**Tech Stack:** TypeScript 5.6, Vitest 5, Vite 7.

**Spec + audit:** `docs/superpowers/specs/2026-11-17-ultima4-port-design.md` ("Tiles and art", "Looks", Anti-goals:
"Shipping Ultima IV's text or data") and `docs/u4-remastered-audit.md` - section 1 (Ultima V's looks, `useOriginals`,
the frame's tone, the party panel), section 2.11 (where the map is applied: Ultima IV's drawing points, the ground
under a figure, the place), section 4, section 6 item 4 (this plan's scope), section 7 decision 2 and section 8 (the
owner's answers: 1(a) stand-ins, 2(a) the party dressed as Ultima V dresses a companion, by person (so by class);
"My calls": Enhanced and Remastered the defaults, the party on foot as Ultima V's Enhanced draws it, the frame's tone
by Ultima IV's places, smooth motion with the movers). 8c's plan (`2026-11-19-u4-art-map.md`) Progress notes for 8d.

## Global Constraints

- Files outside `web/src/u4`, `web/tests/u4`, `docs` and `web/tools/sim` are shared with ultima5 and change upstream
  first (Task 1), with no change for Ultima V; Ultima IV merges the branch (Task 2) before building on it.
- Nothing of Ultima IV ships: stand-ins come from the player's SHAPES.EGA at run time (8c); no new art in this plan.
- Retro is the 1985 PC screen, unchanged; Enhanced PC EGA as 8a drew it but where this plan says Ultima V's Enhanced
  does otherwise in every look (the party's line in a town, smooth motion).
- Remastered is drawn only where its art is made: `remastered(g)` is the art when Enhanced, Look Remastered and
  `g.remastered` set - otherwise every drawing point gives Ultima IV's own numbers, as before.
- The art's numbers are used only at Ultima IV's drawing points (`viewArt.ts`, `dungeonView.ts`, `levelMap.ts`): the
  game's state and rules keep Ultima IV's tiles.
- Controller-first: no new prompt; the Look line is the shared menu's, pad-only tested.
- Tests: Modern the default rules; tests of 1985's screen set `tileSet 'original'`; Remastered tests set
  `g.remastered` from the committed sheets and the player's files (no Ultima V file read).
- Comments in the surrounding prose style, naming the routine leaned on (Ultima V's `drawView`, `partyOnFoot`,
  `groundAround`, `chromeTone`; 1985's C_3960, C_0ACF).
- Before each commit, in ultima4's `web/`: `npx vitest run tests/u4/`; at the end `npm run -s lint`,
  `npm run -s build`, `npx prettier --check src tests tools`, `npm test`, `npm run -s test:nodata`, the fuzzer
  (`node --import ./tools/node-ts.mjs tools/sim/u4fuzz.ts fights=2000`, "0 with faults").
- Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. ultima4: committed locally on
  main, not pushed. ultima5: the branch pushed and a PR opened (not merged); its body ends with
  "🤖 Generated with [Claude Code](https://claude.com/claude-code)".

## Review Focus

1. Remastered chosen but its art not to be had (offline, the sheet a 404, still loading): every drawing point gives
   Ultima IV's numbers to whatever art the screen holds - never Ultima V's numbers over Ultima IV's tiles.
2. A figure where the ground is not grass: a ship on deep water, a creature on lava or in a forest, a townsman on a
   bridge - the ground is the map's own square, and only a ground that is itself a thing (the forest) gets a floor
   from round it; an unseen square black with nothing on it.
3. The party's leader not member 0 (the Avatar asleep or dead): the first living member walks in front; none living,
   the party's own tile.
4. A saved look: a fresh player Enhanced + Remastered, a saved PC EGA kept, Retro with Remastered saved PC EGA.
5. The view at a map's edge: Britannia's place round (0, 0) wrapped, a town's beyond its 32 squares grass, a fight's
   field clamped - never a read off the map.

Each has its test in the owning task (1: Task 3; 2: Task 4; 3: Task 5; 4: Task 3; 5: Task 4).

---

### Task 1: Upstream - the companions' colours apart, the furniture, the tones, the caps (ultima5 `u4-remastered-seams`)

**Files (in the ultima5 worktree `.worktrees/u4-remastered-seams`, off `origin/main`):**

- Create: `web/src/game/companionLooks.ts`; modify `web/src/game/companions.ts` (imports and re-exports them)
- Modify: `web/src/ui/standardArt.ts` (`furniture`, `isOutlined`), `web/src/game/chromeTone.ts` (exports),
  `web/src/ui/loadArt.ts` (`export` on `loadCaps`)
- Test: `web/tests/companionLooks.test.ts` (new), `web/tests/chromeTone.test.ts`, `web/tests/outlines.test.ts` (new)
- Notes: ultima4's `docs/upstream-u4-remastered-seams-notes.md`

**Interfaces (produced):**

```ts
// companionLooks.ts (no import of game.ts, zstats.ts or DATA.OVL)
export type Preset = [Hue, Hue, string];
export const PRESETS: Readonly<Record<string, Preset>>; // as companions.ts's, the same fifteen
export function presetLook(name: string, mage: boolean): Appearance; // preset's body, `cls === MAGE` as `mage`
export function preset(name: string, cls: number): Appearance; // presetLook(name, cls === 'M'.charCodeAt(0))
// standardArt.ts
/** Cells past the actors' that are things that stand, not figures: never outlined (another game's own tiles). */
readonly furniture: Set<number>; // empty: Ultima V's outlines as before
// chromeTone.ts
export const OVERWORLD: ChromeTone; export const SHRINE: ChromeTone;
export function dungeonTone(level: number): ChromeTone; // chromeTone's grey for dungeon level 0-7, clamped
// loadArt.ts
export async function loadCaps(): Promise<Uint32Array | null>;
```

- [ ] **Step 1: Failing tests.** `companionLooks.test.ts`: `PRESETS` from both modules the same object; for every
      name and for mage and not, `preset(name, cls)` (companionLooks) equals companions.ts's as recorded before the move
      (the test pins the fifteen looks as literals taken from the current module); `presetLook('Mariah', true).hair` is
      `black`'s index; an unknown name the people's skin and 0s. `outlines.test.ts`: a StandardArt over a sheet with
      a figure-shaped cell at 0x150 and the same at cell 640 (sheet grown): `figure(0x150)` and `figure(640)` have
      `OUTLINE_COLOUR` round the figure; with `furniture.add(640)` cell 640 has none, 0x150 still has. `chromeTone.test.ts`:
      `dungeonTone(l)` for 0..7 equals `chromeTone` of a party on dungeon level l; `dungeonTone(9)` that of 7.
- [ ] **Step 2: Run them, they fail.**
- [ ] **Step 3: Implement**: the move (companions.ts imports `PRESETS`, `preset` and re-exports them, its own users
      unchanged); `isOutlined` also `!this.furniture.has(tile)`; `chromeTone`'s dungeon branch through `dungeonTone`.
- [ ] **Step 4: Every check in the worktree**: `npx vitest run`, `npm run test:nodata`, `npx tsc --noEmit`,
      `npm run -s lint`, `npm run -s build`, `npx prettier --check src tests tools`.
- [ ] **Step 5: Commit, push, PR** (base `main`; the body as #35's: Why, The change, Tests, Verified, Notes); write
      ultima4's notes.

### Task 2: Merge `ultima5/u4-remastered-seams` into ultima4

- [ ] **Step 1:** `git fetch ultima5 && git merge ultima5/u4-remastered-seams` on ultima4 main; conflicts resolved
      (Ultima V-only files stay deleted); the merge commit adds the notes.
- [ ] **Step 2:** `npx vitest run tests/u4/` and `npm test` pass before Task 3. Badly conflicting: stop and report.

### Task 3: Remastered offered and made

**Files:** Create `web/src/u4/ui/looks.ts`; modify `web/src/u4/ui/animate.ts` (`U4Animator`),
`web/src/u4/ui/remastered.ts` (`furnitureCells`), `web/src/u4/ui/tiles.ts` (`u4Tiles(files, count)`),
`web/src/u4/game/enhanced.ts` (`U4_LOOKS`, `remastered`), `web/src/u4/game/game.ts` (`remastered` field),
`web/src/u4/main.ts`, `web/src/dev/u4title.ts` (Enhanced when `?ux=standard`). Test: `web/tests/u4/looks.test.ts`
(new), `web/tests/u4/remasteredHelpers.ts` (new: `testArt()`, the art from the committed sheets and the player's
files as `remastered.test.ts` makes it, made once; used by Tasks 3-9), `enhanced.test.ts` (the looks offered),
`remastered.test.ts` (furniture).

**Interfaces (produced):**

```ts
// enhanced.ts
export const U4_LOOKS: readonly Tiles[]; // ['modern-pc', 'pc-ega']: Remastered first, a fresh player's
/** The Remastered art, where the screen draws in it: Enhanced, Look Remastered, and the art made. */
export function remastered(g: U4Game): U4Remastered | null;
// game.ts (U4Game)
remastered: U4Remastered | null = null; // set by U4Looks when made
// remastered.ts
/** The cells of the map's own and plate rows that are things, not figures (1985's figures: 0x10-0x18, 0x1F, 0x20-0x2F, 0x38, 0x50-0x5F, 0x80-0xFF). */
export function furnitureCells(map?: readonly ArtRow[]): number[]; // used on art.furniture in remasteredArt
// animate.ts
export class U4Animator implements TileEffects {
  constructor(own: TileEffects);
  /** Remastered's tiles moving too: Ultima V's own effects on the buffer its originals are derived from. */
  animate(baked: Uint8Array): void;
  tick(): void; setClock(hour: number, minute: number): void;
}
// looks.ts
export type Lettering = remastered.ts Lettering;
export async function loadLettering(font: Promise<Uint8Array | null>): Promise<Lettering | null>;
export class U4Looks {
  constructor(screenTiles: Uint8Array, shapes: Uint8Array, lettering: Promise<Lettering | null>,
    made: (r: U4Remastered) => void, load?: typeof loadRemastered);
  readonly effects: (tiles: Uint8Array) => TileEffects; // for Screen's constructor
  make(kind: Tiles): Promise<StandardArt | null>; // screen.makeTiles
}
```

`u4Tiles(files, count = 512)`: the buffer `count` tiles long (Ultima IV's 256 twice, the rest nought); main passes
1024. `U4Looks.make('pc-ega')`: `egaTileArt(screenTiles, null)` lettered from `lettering`. `make('modern-pc')`:
`load(shapes, lettering)`; null on null; else the own cells' bytes copied into the screen's buffer at their numbers
(so the EGA page under a stand-in is its own tile, and no read runs past the buffer), `U4Animator.animate(r.tiles)`,
`made(r)`, `r.art`. Anything else null. main.ts: no `loadStandardArt` (the lettering by `loadLettering`: the font,
`standard-runes.png`, `loadCaps`), `screen.makeTiles = (k) => looks.make(k)`, `g.remastered` set by `made`.

- [ ] **Step 1: Failing tests:** `enhanced.test.ts`: with `useLooks(U4_LOOKS)` and an empty store `loadOptions()` is
      Enhanced, `modern-pc`; a saved `pc-ega` stays `pc-ega`; a saved Retro + `modern-pc` is `pc-ega`; pad-only at the
      title Appearance's Look reads `Look: Remastered`, pressed `Look: PC EGA`, pressed again `Look: Remastered`
      (saved); in Retro the Look line reads PC EGA and stays. `looks.test.ts`: `remastered(g)` is null with Retro, with
      PC EGA, with Remastered and no art, and the art with all three; `make('modern-pc')` with a loader giving null is
      null and `made` not called; with `testArt()` the art, `made` called once, the screen
      buffer's bytes at each own cell the player's tile, `U4Animator.tick` changes the baked water 0x02 (Ultima V's
      flow) and Ultima IV's own 0x00 in the screen's buffer; `make('apple2')` null. `remastered.test.ts`: the hull
      side (0x48), the wheel (0x36), a plate (0x60) draw with no `OUTLINE_COLOUR` round them, the phantom (0xBC) and
      the bull (0x5C) with it.
- [ ] **Step 2: Run, fail. Step 3: Implement. Step 4: `npx vitest run tests/u4/`, pass. Step 5: Commit.**

### Task 4: The view in Remastered: the ground under a figure, the place

**Files:** Create `web/src/u4/game/viewArt.ts`; modify `web/src/u4/game/play.ts` (`refresh` keeps the ground layer
and the view's place; `battleView`; `drawView` through `drawSquares`). Test: `web/tests/u4/viewArt.test.ts` (new).

**Interfaces (produced):**

```ts
/** What a view shows (play.ts): 1985's squares, and what lies under them. */
export interface ViewScene {
  /** The squares as 1985 draws them: the map's, the creatures, things and party laid on them, what is unseen UNSEEN. */
  shown: Uint8Array; // 121
  /** The map's own squares under them (before C_3960 laid anything); null where the view has none apart (a camp, a shrine). */
  ground: Uint8Array | null;
  /** The map's square at (x, y) of the view, beyond the view too (a place's five by five): null where none. */
  terrain: ((x: number, y: number) => number) | null;
  /** Place.map: 0 Britannia, 2 a fight's or still field, 0x100 + location * 4 + floor a town's. */
  map: number;
  /** The view's top left on the map, Britannia's wrap; null on a field. */
  origin: { x: number; y: number } | null;
  wrap: number;
  scene: string;
  /** Who stands where (Tasks 5, 6). */
  movers: Map<number, string>;
  party: PartyShown | null;
}
export const U4_GROUNDS: ReadonlySet<number>; // 0x03 swamp, 0x04 grass, 0x05 brush, 0x16 tiled, 0x3E brick, 0x3F wood
/** Ultima V's groundAround in Ultima IV's tiles: a dungeon's mouth on the mountains, else the most of the ground round (beside twice the corners), brush as its grass, else `otherwise`. */
export function groundNear(t: number, at: (dx: number, dy: number) => number | undefined, otherwise: number): number;
/** The art's number for Ultima IV's tile `t`: Remastered's (U4Remastered.tileOf), else `t`. */
export function artTile(g: U4Game, t: number): number;
/** The view's squares drawn (those under g.covers left), as the look draws them. */
export function drawSquares(g: U4Game, v: ViewScene): void;
```

In Remastered, square i (x, y): unseen, the art's black alone; a figure laid on the map (`ground` given and
`shown[i] !== ground[i]`) drawn as `d.tile(art(shown), x, y, art(ground), place, 0, floor)`, `floor` = `groundNear`
of the ground where it is not in `U4_GROUNDS`; a square as it is, `d.tile(art(shown), x, y, ground?, place)`,
`ground` = `groundNear` where `shown` is not a ground; the moongate 0x40-0x42 `d.moongate(rows, 'grass', x, y)`
(`r.rows`), 0x43 the gate over its ground. `otherwise`: grass in Britannia and a field, the brick floor in a town.
`place` = `{ map, x, y, around }`, around the terrain's five by five mapped through the art (Britannia wrapped, a town
grass beyond its 32, a field clamped); `terrain` null, no place. Elsewhere `d.tile(shown, x, y)` as now.

- [ ] **Step 1: Failing tests** (FakePlatform recording `tile` and `moongate` calls; `g.remastered` the test art): in
      Britannia, an orc (0xC0) laid on a forest (0x06) - `tile` is `tileOf[0xC0]`, ground `tileOf[0x06]`, floor
      `tileOf[0x04]` with grass round; a pirate ship on deep water - ground `tileOf[0x00]`, no floor; the place's around
      holds the art's numbers of the map's squares, its middle the square's own; the party at (0, 0): the place of
      the view's top left square is (251, 251) with around from (249..253); an unseen square `tileOf[0x7E]` with
      nothing under it; a chest (0x3C) in a town on brick floor - ground `tileOf[0x3E]`; a town square beyond the map
      is grass; the gate 0x41 is `moongate(8, 'grass', x, y)`, 0x43 `tileOf[0x43]` over grass; a fight's foe and member
      over the field's tile, the place map 2; the camp's sleeper (no ground layer) over `groundNear`'s grass; with PC
      EGA Enhanced and in Retro the calls are Ultima IV's numbers with no ground, as before; with Remastered chosen and
      `g.remastered` null, the same.
- [ ] **Step 2: Run, fail. Step 3: Implement. Step 4: `npx vitest run tests/u4/`, pass. Step 5: Commit.**

### Task 5: The party on foot, and dressed (decision 2(a))

**Files:** Create `web/src/u4/game/dressing.ts`; modify `viewArt.ts` (the party), `play.ts` (the trail, the walk).
Test: `viewArt.test.ts`, `web/tests/u4/dressing.test.ts` (new).

**Interfaces (produced):**

```ts
// dressing.ts
/** Each class's companion, whose colours (companionLooks.ts PRESETS) its members wear: Ultima IV's eight. */
export const CLASS_COMPANION: readonly string[]; // Mariah Iolo Geoffrey Jaana Julia Dupre Shamino Katrina
/** How member `m` is drawn in Remastered: their class's companion's colours, a woman (0x0C) without a mage's beard; none for the Avatar (member 0), drawn as the figure is. */
export function memberDressing(g: U4Game, m: number): Dressing | null;
// viewArt.ts
export interface PartyShown { style: 'one' | 'line'; figures: Figure[]; trail: readonly { x: number; y: number }[] }
/** Ultima V's partyOnFoot for Ultima IV: Enhanced on foot - Britannia 'one' in Remastered (else null), a town 'line'. */
export function partyOnFoot(g: U4Game): 'one' | 'line' | null;
/** The living members in order, each their class's figure in the frame of their walk, tinted by state, dressed. */
export function partyFigures(g: U4Game, walk: PartyWalk): Figure[];
export class PartyWalk { step(): void; frame(i: number): 0 | 1 }
```

A member's figure: Ultima IV's class tile `0x20 + cls * 2 + frame` (the art's in Remastered); tints Ultima V's
(poisoned 0x40FF40, asleep 0xB8A0FF); the dead left out. 'one': the first figure on the party's square over its
ground; 'line': the leader there and each follower on the trail's squares in view - seen, not the party's, nobody
there - over that square's own (Ultima V's drawView). The trail (play.ts): a step of one square in the same town and
floor puts the square left at its head (seven kept, eight members); anything else empties it. A figure drawn dressed
(`d.dressAs` round it) where `dress` is given. In a fight each member's figure (memberTile, the sleeper 0x38 as it is)
dressed the same. `PartyWalk`: each member's frame turned about every other tick by a generator of its own (Ultima
V's animateParty), stepped with the idle's animation.

- [ ] **Step 1: Failing tests:** `dressing.test.ts`: member 0 none; a member of class 3 (druid) in Jaana's preset; a
      woman mage (0x0C) `lady` true and Mariah's look (her hair black); a bard Iolo's whatever their name.
      `viewArt.test.ts`: Remastered in Britannia on foot - the party's square drawn as `tileOf[0x20 + cls * 2]` (frame 0)
      of member 0's class over its ground, not 0x1F, `dressAs` not called for member 0; member 0 asleep and member 1 a
      bard - the bard's figure, dressed as Iolo (`dressAs` round it, then null); everyone dead - `tileOf[0x1F]`;
      aboard ship - the ship's tile; PC EGA in Britannia - 0x1F as before; in a town (Enhanced, PC EGA and Remastered)
      after three steps east, members 2 and 3 drawn on the two squares behind, the fourth's square (out of the trail)
      not; a townsman on a trail square - that follower not drawn; a step into a new town empties the trail; the walk's
      frames over 32 steps show both frames for each member; a fight's member drawn dressed.
- [ ] **Step 2: Run, fail. Step 3: Implement. Step 4: `npx vitest run tests/u4/`, pass. Step 5: Commit.**

### Task 6: Smooth motion: who moves

**Files:** Modify `viewArt.ts` (`viewBegin`, `viewMarks`, `viewDrawn`), `play.ts` (the movers: the creatures'
slots, a fight's foes and members). Test: `viewArt.test.ts`.

**Interfaces:** `drawSquares` calls `d.viewBegin?.()` first, `d.viewMarks?.()` after the squares and
`d.viewDrawn?.({ scene, origin, wrap, cells, covered })` last, in Enhanced (any look); Retro none (null: `viewDrawn`
not called). Cells: a creature's square in view whose shown tile is its own (`npcs.tile[i]`) `{ mover: 'a' + i,
bare }`; the party's square `{ party: true, bare }` (Britannia and towns); a follower `{ follower: 'f' + k, bare }`;
in a fight `'foe' + i` and `'m' + i`, origin null, the scene new each fight (`fight:` + a count). `bare` the square
without them as `drawSquares` would draw it (its ground, floor and place). Scenes: `world`, `town:<location>:<floor>`.

- [ ] **Step 1: Failing tests:** Enhanced in Britannia with a creature two squares north - `viewDrawn` given scene
      `world`, origin (x - 5, y - 5), wrap 256, the creature's cell `mover 'a<slot>'` with its bare the map's square,
      the middle `party: true`; a creature hidden behind mountains no cell; in a town wrap 0 and scene `town:5:1`; a
      fight - origin null, foes and members as movers, two fights two scenes; a box over the view - `covered` true;
      Retro - `viewDrawn` not called.
- [ ] **Step 2: Run, fail. Step 3: Implement. Step 4: `npx vitest run tests/u4/`, pass. Step 5: Commit.**

### Task 7: The frame's tone by Ultima IV's places

**Files:** Create `web/src/u4/game/tone.ts`; modify `play.ts` (the shrine shown), `game.ts` (`atShrine`),
`main.ts` (`screen.toneOf`). Test: `web/tests/u4/tone.test.ts` (new).

**Interfaces:** `export function u4ChromeTone(g: U4Game): ChromeTone | null` - Britannia (and a fight or camp there,
and a balloon's flight) `OVERWORLD` (1985 has no hour: the day's blue always); a castle, town or village copper
(null: Ultima IV has no Shadowlords); a shrine while its view is up `SHRINE`; a dungeon, and a fight in its rooms,
`dungeonTone(z)` - the Abyss the same by its level. `U4Game.atShrine: boolean`, set by the shrine view's `show`.

- [ ] **Step 1: Failing tests:** each place: Britannia `OVERWORLD`; Britain (location 5) null; Lord British's castle
      null; Deceit level 3 `dungeonTone(2)`... level by `s.z`; a fight in Britannia `OVERWORLD`, in a dungeon room the
      dungeon's; the shrine shown `SHRINE`, then Britannia's again.
- [ ] **Step 2: Run, fail. Step 3: Implement. Step 4: `npx vitest run tests/u4/`, pass. Step 5: Commit.**

### Task 8: Below ground for now: the line view's things in Remastered's art

**Files:** Modify `web/src/u4/game/dungeonView.ts` (`thing`, `field`), `web/src/u4/game/levelMap.ts` (`look`,
`leader`). Test: `dungeonView.test.ts`, `levelMap.test.ts`.

The corridor is plan 8e; until then Remastered below ground is the PC line view (its lines in PC EGA's inks) with
its things (the chest, the orb, the fountain's water, the altar, a field, a creature) drawn in Remastered's art, over
black (`tileOf[0x7E]`) - the art's tiles at Ultima IV's numbers would be Ultima V's tiles - and the dungeon map's
cells and leader likewise (`artTile` over `pcEgaLook`'s and `memberTile`'s).

- [ ] **Step 1: Failing tests:** Remastered below, a chest ahead - `tilePx` given `tileOf[0x3C]` and black as its
      ground; a field ahead - `tile` given `tileOf[0x44 + kind]`; `look('chest')` tiles `[tileOf[0x16], tileOf[0x3C]]`;
      `leader()` `tileOf[memberTile(g, 0)]`; PC EGA as before.
- [ ] **Step 2: Run, fail. Step 3: Implement. Step 4: `npx vitest run tests/u4/`, pass. Step 5: Commit.**

### Task 9: The places drawn, the record, the checks

**Files:** Create `web/tests/u4/remasteredPlaces.test.ts`; modify `web/tests/u4/remasteredHelpers.ts` (a Draw over a
real `Framebuffer` whose art is `testArt().art`); this plan's Progress. Test: the places.

The house way for the picture is the colour page sampled (`skinBaseline.test.ts`, `shore.test.ts`): each place kind
drawn through `U4Play`'s view with `g.remastered` set, a Draw over a `Framebuffer` whose art is `r.art`, the page
sampled.

- [ ] **Step 1: Tests** (each its own place): Britannia's land - a square of grass by the sea drawn differently from
      grass inland (the shore painted from the place); the sea with the party's ship - the ship's square has the
      water's pixel at its corner and the ship's own in its middle; a moongate rising - its square's bottom rows the
      gate's, its top the grass's; a town (Britain) - a townsman's square has the floor's pixel at its corner; Lord
      British's castle - Lord British drawn over the floor; a fight on grass - a foe's square the grass at its corner;
      a party of four in a fight - each member's square differs from the others' (dressed by class) and no member's
      is the Avatar's 0x1F.
- [ ] **Step 2: Run, pass.**
- [ ] **Step 3: Browser** (launch config `ultima4-web-5176`, the dev title page's `?play&ux=standard`, or the app
      with the game files): Britannia land, the sea with a ship, a moongate, a town, Lord British's castle, a fight, a
      party of several in a fight - each to `scratchpad/8d-shot-*.png`; no console error.
- [ ] **Step 4: The checks** (Global Constraints), this plan's Progress, `docs/fixing-1985.md` unchanged (no rule
      changed). Commit.

## Progress (2026-11-19)

Tasks 1-9 done; the ledger is `.superpowers/sdd/2026-11-19-u4-remastered-above/progress.md`. Upstream: ultima5 PR #36
(`u4-remastered-seams`, `85aad40`, base `main`; open, not merged), merged into ultima4 main (`d8759ac`, cleanly).
`docs/fixing-1985.md` unchanged: 8d changes no rule of the game (the screen only).

- Checks: `npm test` 382 files, 3143 passed; `test:nodata` 67 files, 552; lint, build, prettier clean; the fuzzer 2000
  fights, 0 with faults.
- Browser (headless Playwright against the dev server, the dev title page `u4title.html?play&ux=standard`, the game
  driven through `window.u4`): Britannia's land and shore, the sea with the party's ship and a pirate, a moongate,
  Britain with the party's line behind its leader, Lord British's throne room, a fight of four against orcs - each in
  Remastered, the frame blue in Britannia and copper in the towns; no console error.
- Below ground in Remastered: the PC line view (plan 8e's corridor to come), its things and the dungeon map's cells
  in Remastered's art.
- Seen on the page, for 8f's eye: Lord British's throne (LCB_2's 0x7A-0x7D, 1985's counter pieces) draws as the
  plates of 8c's map, a purple-edged box; the Avatar's figure (the paladin's, the druid's, the tinker's, the
  ranger's: Ultima V's 0x14C) in the Avatar's default look is near Jaana's green (decision 2(a)'s cost, as the audit
  says: "a druid walks as the Avatar does").

Review fixes (2026-11-19): the dungeon map's creature in Remastered's art; the Avatar drawn as Ultima V draws the
Avatar (its walking figure in the player's look, `AVATAR_FRAMES`) on foot, in a fight and as the dungeon map's
leader, the companions still dressed by class; Remastered tried again when chosen again after its sheets were not to
be had (`U4Looks.make` fails rather than gives none); PC EGA's town line tinted by state; the shrine's gold by
`GameCore.chromePlace`; tests that can fail for the walk and a town's ground. Lord British's throne stays as plates
(1985's 0x7A-0x7D are the same magenta-edged boxes as the signs' spaces and the towns' tables): on 8f's list. Checks:
`npm test` 382 files, 3147 passed; `test:nodata` 552; lint, build, prettier clean; the fuzzer 2000 fights, 0 with
faults.
