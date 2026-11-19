# Ultima IV Dungeon Map Implementation Plan (plan 7b: the map and the eased rules)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (inline, as plans 1-7a) to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The second part of the spec's step 7, as `docs/u4-dungeon-audit.md` section 5 item 2 scopes it: Ultima V's
dungeon map over Ultima IV's line view in every mode ('small' a corner, 'full' the whole view, or off), showing the
cells the view has shown, a trap only once sprung or seen by Peer or View, a secret door only once walked through or
seen by Peer or View, Peer and View marking their whole flood (decision 7); the record kept per dungeon and level
beside the save; walking by the compass with the whole map up; and the two eased rows - rooms left cleared stay empty
till the party leaves the dungeon under Story and Modern (decision 5), and Modern's valor for a room of evil foes left
all dead (decision 6).

**Architecture:** Upstream first (ultima5, branch `dungeon-map-core`): `web/src/game/dungeonMap.ts` takes a `GameCore`
and reads the dungeon through a `DungeonMapSource` the game sets (`useDungeonMap(g, source)`, a WeakMap by game, as
`useSpeaker`): the view's box, whether the Standard look is drawn, whether the party panel is compact, the leader's
figure, and the party's level (`MapLevel`: its scene, the party's cell and compass facing, each cell's `Kind` and
detail, where the passages join, the cells known, the dark, the creatures seen, the look's tiles). Ultima V's source,
`kindOf`, `cellLook` and `DUNGEON_CREATURES` move to `web/src/game/ultima5DungeonMap.ts` unchanged; `Game` sets it.
Ultima V's `Fog` stays Ultima V's (its worlds, settlements and gates); the map reads a level's record through the source
(the per-game seam for the fog's store). Then merged into ultima4, and Ultima IV's side built on it: a new
`web/src/u4/game/levelMap.ts` (the record, its save form, Ultima IV's `MapLevel`, `byCompass`), the view's shown cells
wired to `seen`, the map drawn after the line view, the compass step in `dungeonPlay.ts`, decisions 5 and 6 in the
`roomFoes`/`roomLeft` hooks.

**Tech Stack:** TypeScript 5.6, Vitest 5, Vite 7.

**Spec + audit:** `docs/superpowers/specs/2026-11-17-ultima4-port-design.md` (Merge discipline; Rules: what the modes
mean; Quality-of-life mapping; Testing) and `docs/u4-dungeon-audit.md` - section 4 (Ultima V's dungeon map, fog,
settings, compass walking), section 5 item 2 the scope, section 6 decisions 5, 6, 7 and section 7 (binding). Built on
plan 7a (`docs/superpowers/plans/2026-11-18-u4-dungeons.md`, its hooks `roomFoes`, `roomLeft`, `seen`, `lineLook`).

## Global Constraints

- Files outside `web/src/u4`, `web/tests/u4`, `docs` and `web/tools/sim` are shared with ultima5 and change upstream
  first (Task 1), as a refactor with no change for Ultima V; Ultima IV merges the branch (Task 2) before building on it.
- Nothing of the game ships: the map draws shapes, no text or art of the game's; the record is the port's own.
- Classic is the Apple II's design with bugs fixed; Story and Modern ease it (`g.options.rules`). Decision 7 (the map)
  is every mode; decision 5 is Story and Modern (Classic refills every time); decision 6 is Modern alone.
- Controller-first: every prompt a menu, a pad-only test each (A's Map line, the compass walk).
- Each routine's comment names its source (`C_B4DF`, `C_9209`, `C_837A`, `C_C23B`) or says it is the port's.
- The record is never inside PARTY.SAV: saved beside it in the port's save, as the journal is (`saves.ts`).
- Before each commit, in ultima4's `web/`: `npx vitest run tests/u4/`; at the end `npm run -s lint`, `npm run -s build`,
  `npm test`, `npm run -s test:nodata`, `npx prettier --check src tests tools`, and the fuzzer
  (`node --import ./tools/node-ts.mjs tools/sim/u4fuzz.ts fights=2000`, "0 with faults").
- Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. ultima4: committed locally on
  main, not pushed. ultima5: the branch pushed and a PR opened (not merged); its body ends with
  "🤖 Generated with [Claude Code](https://claude.com/claude-code)".

## Review Focus

1. A save made below with cells mapped restores them; a save made before 7b (no record) restores with an empty map, and
   a damaged record (wrong length, bad digits) is dropped, never a crash.
2. The map never draws over a menu's or the speech box (the line view's own rule, `g.covers`), and nothing at all with
   the map Off.
3. Turning at a wall by the compass never spends a turn nor springs the cell again (B3 kept): a compass press that only
   turns is 'held'.
4. A room re-entered empty (decision 5) is still a room: the party walks out by a side, "Leave Room!", the triggers
   work, and no valor is paid a second time.
5. Classic: a room left all dead fills again on the next entry, and pays no valor.

Each has its test in the owning task (1: Task 3; 2: Task 5; 3: Task 6; 4 and 5: Tasks 7 and 8).

---

### Task 1: Upstream - the dungeon map takes any game (ultima5 `dungeon-map-core`)

**Files (in the ultima5 worktree `.worktrees/dungeon-map-core`, off `origin/main`):**
- Modify: `web/src/game/dungeonMap.ts` (GameCore; the source; `Kind` gains `'orb' | 'altar' | 'trap'`, never Ultima V's)
- Create: `web/src/game/ultima5DungeonMap.ts` (`kindOf`, `cellLook`, `DUNGEON_CREATURES` moved unchanged; `ultima5DungeonMap(g)`)
- Modify: `web/src/game/game.ts` (sets it beside `useSpeaker`), `web/src/game/fog.ts` (`feltCells` moved to dungeonMap.ts),
  importers' paths: `dungeon.ts`, `ui/interiorMap.ts`, `dev/dungeon.ts`, `dev/mapcells.ts`, `tests/dungeonmap.test.ts`,
  `tests/interiormark.test.ts`
- Test: `web/tests/dungeonMapSource.test.ts` (new), `web/tests/gameCore.test.ts` (a fence)
- Notes: ultima4's `docs/upstream-dungeon-map-core-notes.md` (as `docs/upstream-words-core-notes.md`)

**Interfaces (produced):**
```ts
export interface CellLook { tiles: { tile: number; tint?: number }[]; box?: number }
export interface MapLevel {
  readonly scene: string;              // the glide's scene: a level's own name
  readonly x: number; readonly y: number;
  readonly facing: number;             // 0 north, 1 east, 2 south, 3 west (the pointer's)
  kind(x: number, y: number): Kind;    // what the party knows of the cell
  detail(x: number, y: number): number; // a field's colour (0 magenta, 1 green, 2 red, 3 blue)
  joins(x: number, y: number): boolean; // the passages join through it (unrolled)
  known(): Uint8Array | undefined;     // 64 cells, non-zero seen; undefined never here
  readonly dark: boolean;              // the eight round felt, not kept
  creatures(): { x: number; y: number; tile: number; mover: string }[]; // seen
  look(kind: Kind, detail: number): CellLook; // the Standard look's tiles
}
export interface DungeonMapSource {
  readonly view: { x1: number; y1: number; x2: number; y2: number };
  standard(): boolean;  // the Standard look drawn (Ultima V: tileSet 'standard')
  compact(): boolean;   // frame.ts compactPanel
  leader(): number | null; // the leader's figure tile (world.ts partyFigures)
  level(): MapLevel | null; // null outside a dungeon
}
export function useDungeonMap(g: GameCore, s: DungeonMapSource | null): void;
export function dungeonMapSource(g: GameCore): DungeonMapSource | null;
export function feltCells(level: MapLevel, seen: Uint8Array): void;
```
`drawDungeonMap(g)`, `liftDungeonMap(g)`, `redrawSideMap(g)`, `smallView(g)`, `mapCell(g, x, y)`, `unrolled(g)`,
`levelCells(g, seen, r)` keep their names and take a `GameCore`; `byCompass(g)` stays as it is (Ultima V's rule).

- [ ] **Step 1: Write the failing tests.** `dungeonMapSource.test.ts`: (a) a GameCore with a fake source of a 3x1
  passage (floor, orb, trap; the rest rock), the map 'full' in the EGA look - `drawDungeonMap` fills the source's view
  box black and draws a cell at each known cell's place `view`-relative (the fake draw's fills); an unknown cell
  nothing; (b) a fake source with `level()` null draws nothing; (c) `new Game(...)` (tests/helpers `newGame`) has a
  source whose `level()` reads its cell (`kind` of 0x10 is 'up'), whose `view` is `{x1:0x10,y1:0x0e,x2:0xaf,y2:0xb2}`.
  `gameCore.test.ts`: a fence - `dungeonMap.ts` imports none of `game.ts`, `frame.ts`, `world.ts`, `fog.ts`,
  `tiles.ts`, `ultima5DungeonMap.ts`.
- [ ] **Step 2: Run them, they fail** (`npx vitest run tests/dungeonMapSource.test.ts tests/gameCore.test.ts`).
- [ ] **Step 3: The seam.** Every read of `g.s`, `kindOf`, `cellLook`, `creatureSeen`, `inTheDark`, `feltCells`,
  `partyFigures`, `creatureFrame`, `compactPanel`, `g.fog`, `g.inDungeon`, `VIEW` and `g.options.tileSet ===
  'standard'` (but `byCompass`) in dungeonMap.ts goes through the source; `Win.messages` becomes a local `LOG = 2` (as
  speech.ts). `tiled()` draws no tiles for an empty look (`tiles.length === 0`: the vector shapes). The creature drawn
  for each of `creatures()`. The three new kinds drawn in `cell()`: an orb a bright magenta box, an altar a white bar,
  a trap a red cross. Ultima V's source returns exactly what the old reads gave (`facing` as Save.facing, `detail` the
  cell byte, `joins` the old `joins`, `creatures` the one actor where `creatureSeen`).
- [ ] **Step 4: Run every check in the worktree**: `npx vitest run` (main's count + the new), `npm run test:nodata`,
  `npx tsc --noEmit`, `npm run -s lint`, `npm run -s build`, `npx prettier --check src tests tools` (`npm ci` in its
  `desktop/` if the updater tests fail for want of packages). Browser: the dev server, a dungeon in the EGA look with the
  map Corner and Whole view, and the Standard look's small and whole maps (if the worktree's game files serve).
- [ ] **Step 5: Commit, push, PR.** One commit; push with `git -c credential.helper= -c
  'credential.helper=!gh auth git-credential' push origin dungeon-map-core`; `gh pr create` with the body as #32's
  (Why, The change table, Tests, Verified, Notes for the reviewer). Write ultima4's notes.

### Task 2: Merge `ultima5/dungeon-map-core` into ultima4

- [ ] **Step 1:** `git fetch ultima5 && git merge ultima5/dungeon-map-core` on ultima4 main (as 416c034), conflicts
  resolved (ultima4 deletes U5-only files: keep them deleted). The merge commit says what was hand-ported and adds the
  notes.
- [ ] **Step 2:** ultima4's full checks (lint, build, `npm test`, `test:nodata`, prettier) pass before Task 3. If the
  merge brings in ultima5 changes that conflict badly or break ultima4: stop and report.

### Task 3: The record - seen and found, per dungeon and level, beside the save

**Files:** Create `web/src/u4/game/levelMap.ts`; modify `dungeon.ts` (`seen` filled; `found` on a trap sprung and a
secret door walked into), `peer.ts` (the flood's walls too, all found), `game.ts` (`mapped`), `saves.ts`. Test:
`web/tests/u4/levelMap.test.ts`.

**Interfaces (produced):**
```ts
/** Per "<location>.<z>": 64 cells, bit 1 seen, bit 2 found (a trap or secret door shown). */
export type MappedState = Record<string, Uint8Array>;
export const SEEN = 1, FOUND = 2;
export function levelRecord(g: U4Game, z?: number): Uint8Array;          // made the first time
export function markCells(g: U4Game, cells: [number, number, number][], bits: number): void;
export function encodeMapped(m: MappedState): Record<string, string>;     // 64 digits '0'-'3' a level
export function validMapped(d: unknown): MappedState;                     // drops what is not sound
```
`dungeon.ts`: `seen(g, cells, found = false)` marks SEEN (and FOUND when `found`).

- [ ] **Step 1: Failing tests:** cells marked on the party's dungeon and level only (another level's record apart);
  Peer's flood (`dungeonVision`) marks SEEN|FOUND on every cell it draws, walls too; `cellEffect` on 0x80/0x81/0x88
  marks the party's cell FOUND; `advance` into 0xE0 marks it FOUND, into 0x00 not; a save round-trips the record
  (`serializeU4` → `parseU4` → `restoreU4`); an older save (no `mapped`) restores empty; `validMapped` drops a key whose
  value is not 64 digits 0-3 or whose key is not `<n>.<0-7>`.
- [ ] **Step 2: Run, fail. Step 3: Implement. Step 4: Run `npx vitest run tests/u4/`, pass. Step 5: Commit.**

### Task 4: The view's shown cells, wired

**Files:** Modify `web/src/u4/game/dungeonView.ts` (the Painter keeps the cells it draws and the creature it draws;
`drawDungeon` calls `seen`). Test: `web/tests/u4/dungeonView.test.ts`.

**Interfaces (produced):** `drawDungeon(g, frame, roll): void` unchanged; `shownCells(g): [number, number][]` (C_B4DF's
walk: each depth's cell reached, its two sides where `sides` reads them, the wall beyond where drawn); `sightedCreature(g):
{ x: number; y: number; tile: number } | null` (C_ADEF's first creature down the line); none with no light.

- [ ] **Step 1: Failing tests:** facing north down a 3-cell corridor ending in a wall: shown is the party's cell, the
  two cells ahead, their sides, and the wall; after `drawDungeon` the record has them SEEN and nothing else; in the dark
  (`flying` 0) nothing; a trap in the corridor is SEEN, not FOUND; a creature's mark two ahead is `sightedCreature`.
- [ ] **Steps 2-5:** fail, implement, pass, commit.

### Task 5: The map drawn below

**Files:** Modify `web/src/u4/game/levelMap.ts` (`u4DungeonMap(g): DungeonMapSource`), `game.ts` (`useDungeonMap` in the
constructor), `play.ts` (`drawDungeonMap` after `drawDungeon`, under the same `covers` rule), `dungeonPlay.ts` (A's
`Map: Corner|Whole view|Off` line, no turn). Test: `web/tests/u4/levelMap.test.ts`, `dungeonPlay.test.ts`.

**Ultima IV's MapLevel:** view `{x1: 8, y1: 8, x2: 0xb7, y2: 0xb7}`; `standard()` false (Retro PC EGA until the art's
plans); `compact()` false; `leader()` null; `scene` `"<location>.<z>"`; `facing` `(u4Facing + 3) & 3`; `kind` by the
high nibble - 0 floor, 1 up, 2 down, 3 updown, 4 chest, 5 floor, 6 pit, 7 orb, 8 trap if FOUND else floor, 9 fountain,
A field, B altar, C door, D roomDoor, E door if FOUND else rock, F rock; `detail` a field's colour by its kind
`[1, 3, 2, 0][c & 3]` (poison green, energy blue, fire red, sleep magenta); `joins` passable or a secret door; `known`
the record's SEEN bits; `dark` `flying === 0`; `creatures` the sighted creature (`mover` 'c'); `look` `{ tiles: [] }`.

- [ ] **Step 1: Failing tests:** with the map 'full' a seen corridor's cells drawn in the view's box (fills inside
  8..0xb7), an unseen cell not; 'small' in the corner; 'off' nothing; a trap SEEN shows floor, FOUND shows 'trap'; a
  secret door 'rock' till FOUND, then 'door'; a menu's cover up (`g.covers`) - nothing drawn; A's Map line cycles
  Corner → Whole view → Off → Corner by the pad, no turn passing.
- [ ] **Steps 2-5.**

### Task 6: Walking by the compass

**Files:** Modify `levelMap.ts` (`byCompass(g)`: the whole map up - the Standard look's `dungeonView` 'full', else
`dungeonMap` 'full'), `dungeonPlay.ts` (`compassStep`). Test: `dungeonPlay.test.ts`.

**compassStep (the port's, as Ultima V's `dungeon.ts compassStep`):** the d-pad's Up/Right/Down/Left are north, east,
south, west. The way faced: Advance (a turn). Another way: the party turns to it (each quarter "Turn Left"/"Turn Right",
free), then Advances - unless the cell that way is worth a look (`worthALook`: a creature sighted there, or a kind not
floor and not door, rock included), when it only turns ('held', no turn, no cell effect again).

- [ ] **Step 1: Failing pad-only tests:** whole map up, facing north in a crossroads: Right faces east and steps (one
  turn passed); Down faces south and steps; toward a wall turns only (no turn passed, no "Blocked!"); toward a ladder
  turns, a second press steps on it; with the map Corner, Right turns only (1985's keys).
- [ ] **Steps 2-5.**

### Task 7: Decision 5 - a room left cleared stays empty till the party leaves (Story, Modern)

**Files:** Modify `dungeon.ts` (`DungeonState.cleared: Set<number>`, empty at `loadDungeon`), `battle.ts` (`roomFoes`:
none for a cleared room unless Classic; `RoomState.began: number[]` the foes' tiles begun with, `RoomState.fled`),
`foes.ts` (`flees` sets `b.room.fled`), `combat.ts` (`roomLeft`: a room begun with foes, all gone and none fled, is
cleared - not in Classic), `saves.ts` (`rooms?: number[]` below ground). Test: `web/tests/u4/rooms.test.ts`.

- [ ] **Step 1: Failing tests:** Modern - a room's foes all killed, left: entered again, no foes, the party still walks
  out ("Leave Room!"); a foe fled: refilled; Story the same; Classic refills; leaving the dungeon (`loadDungeon` again)
  refills; a save below keeps the cleared rooms, a save outside has none.
- [ ] **Steps 2-5.**

### Task 8: Decision 6 - Modern's valor for a room of evil foes left all dead

**Files:** Modify `virtue.ts` (DEEDS `roomCleared: { classic: [], story: [], modern: [[VALOR, 1]], throttle: ['a room
of evil foes left with all of them dead'] }`), `combat.ts` (`roomLeft` pays it where every foe begun with is evil
(`!notEvil`), all gone, none fled). Test: `rooms.test.ts`, `virtue.test.ts` (the table's row).

- [ ] **Step 1: Failing tests:** Modern - evil foes all killed: valor +1; one not evil among them: nothing; one fled:
  nothing; the room re-entered empty and left: nothing; Story and Classic: nothing.
- [ ] **Steps 2-5.**

### Task 9: The record, the fuzzer, the checks

- [ ] `docs/fixing-1985.md` Dungeons: a "plan 7b" section - the map (decision 7, the port's: what it shows, the felt
  cells in the dark as Ultima V's, the record beside the save), compass walking, decisions 5 and 6's rows, the rulings.
  The 7a plan's hooks list marked done. This plan's Progress.
- [ ] The fuzzer (2000 fights, "0 with faults"), and every check in Global Constraints. Commit.

## Progress

## Progress (2026-11-19)

Tasks 1-9 done. Upstream: ultima5 PR #34 (`dungeon-map-core`, `6f2ec97`; open, not merged), merged into ultima4 main
(`6523062`, cleanly, with ultima5 main's three newer commits). On ultima4 main, committed locally: the record (task 3),
the view's shown cells (4), the map below and A's Map line (5), compass walking (6), decisions 5 and 6 (7-8, one commit:
the same hook). The record of the rows is `docs/fixing-1985.md` "Dungeons (plan 7b)"; the rulings are in the commits and
the executor's report.

- Checks: `npm test` 368 files, 2978 passed; `test:nodata` 547; lint, build, prettier clean; the fuzzer 2000 fights,
  0 with faults.
- Browser (headless Playwright against the dev server; the desktop app's pane was hidden): Ultima V's maps in both looks
  on the branch (the upstream notes); Ultima IV from a save made in Deceit - the corner map over the line view, A's Map
  line to the whole view, a compass step south ("Turn Right", "Advance"); no console errors.
- Not done: the Standard look's map for Ultima IV (its tiles come with the art's plans: `look()` gives none, `standard()`
  is false); the Abyss's rooms are cleared as any dungeon's (plan 9 may differ).

Review follow-ups (2026-11-19): the map's drawing by the play screen tested (a seen cell after refresh); decision 5
clears a room whose foes all fled or died (a room of rats wounded till they flee is not farmed in one trip; Modern's
valor still needs all killed, none fled); decision 6's "once" is once a trip; tests for the door ahead ending the view's
walk, the map's level outside a dungeon, and a compass left turn; the upstream PR's `LOG = 2` noted as a follow-up.

