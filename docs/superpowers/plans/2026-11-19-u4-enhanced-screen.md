# Ultima IV Enhanced Screen Implementation Plan (plan 8a: the Enhanced screen, in PC EGA)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (inline, as plans 1-7b) to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The first part of the spec's step 8, as `docs/u4-remastered-audit.md` section 6 item 1 scopes it: the
Interface setting honoured (no more Retro forced), Look offering PC EGA alone for Ultima IV (Ultima V's list unchanged),
and Ultima IV's own Enhanced screen - the frame in lines as Ultima V's Enhanced draws it (the chrome over it), the party
panel for eight, food and gold, the band naming the spell at work, the two moons' phases and the wind in the borders
(Ultima V's glyph and arrow forms), the dungeon's level and facing; below ground the PC line view with the Standard
dungeon map's modes (the small map over the log, the whole level with the view small beside it, Change View). Enhanced
PC EGA becomes a fresh Ultima IV player's default, as Enhanced is Ultima V's.

**Architecture:** Upstream first (ultima5, branch `u4-enhanced-seams`, stacked on PR #34's `dungeon-map-core`, whose
`DungeonMapSource` the second seam extends): `game/settings.ts` gains the Looks a game offers (`useLooks`, as
`useSaves`/`useGameSpec`: module state set by the game's entry; Ultima V sets none and keeps its eight), and
`loadOptions` takes the first offered where a saved look is not; `game/menu.ts`'s Look line and `game/devStarts.ts`
cycle `looksOffered(tileSet)`. `game/dungeonMap.ts`'s small map's slot comes from the source (`slotRow`, 9 unset: Ultima
V's place under its six-line panel). Merged into ultima4, then Ultima IV's side, all under `web/src/u4/`: a new
`u4/game/enhanced.ts` draws the Enhanced frame, panel and borders (Ultima V's `frame.ts` is Ultima V's rules and `Game`:
Ultima IV draws its own, in its geometry); `U4Play` lays out and draws by `g.options.tileSet` (Retro exactly as now);
`u4/main.ts` drops `retro()` and makes the PC EGA set for the Enhanced screen (`egaTileArt` over Ultima IV's tiles,
lettered by `loadStandardArt`); `levelMap.ts`'s source gives the Standard modes in Enhanced.

**Tech Stack:** TypeScript 5.6, Vitest 5, Vite 7.

**Spec + audit:** `docs/superpowers/specs/2026-11-17-ultima4-port-design.md` (Interfaces: "Enhanced: Ultima V's,
unchanged in layout ... widen to 8 members ... the two moons' phases, the wind"; Constraints; Merge discipline) and
`docs/u4-remastered-audit.md` - section 1 (Ultima V's interfaces, frame, panel, dungeon map), section 4 (the panel for
eight, its rows; the readouts; the slot), section 6 item 1 (the scope), sections 7-8 (the owner's answers and "My calls":
Enhanced and Remastered the defaults - Enhanced PC EGA from 8a; the moons both phases side by side in Ultima V's glyphs,
no sky; the wind always, in Ultima V's arrow form). Ztats is plan 8b; the art and the bake 8c on.

## Global Constraints

- Files outside `web/src/u4`, `web/tests/u4`, `docs` and `web/tools/sim` are shared with ultima5 and change upstream
  first (Task 1), with no change for Ultima V; Ultima IV merges the branch (Task 2) before building on it.
- Nothing of the game ships: the frame is drawn in lines; the moons' glyphs are RUNES.CH's (already baked in
  `u4-fonts.json`); the spells' names are read from the player's AVATAR.EXE (`exe.spellNames`).
- Retro is the 1985 PC screen, unchanged by this plan: every Retro drawing path stays as it is.
- Controller-first: every new prompt a menu, a pad-only test each (the Interface at the title, A's Change View below).
- Tests: Enhanced is the default interface (as Modern the default rules); a test of 1985's screen sets
  `g.options.tileSet = 'original'`. A constant fake `g.random` can loop: a cycling sequence. No party of size 0.
- Comments in the surrounding prose style, naming the original routine (dspl_Stats, C_3A80, C_353D) or the port's.
- Before each commit, in ultima4's `web/`: `npx vitest run tests/u4/`; at the end `npm run -s lint`, `npm run -s build`,
  `npx prettier --check src tests tools`, `npm test`, `npm run -s test:nodata`, and the fuzzer
  (`node --import ./tools/node-ts.mjs tools/sim/u4fuzz.ts fights=2000`, "0 with faults").
- Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. ultima4: committed locally on
  main, not pushed. ultima5: the branch pushed and a PR opened (not merged); its body ends with
  "🤖 Generated with [Claude Code](https://claude.com/claude-code)".
- `docs/fixing-1985.md`: no section - 8a changes no rule of the game (the screen only). Recorded in Progress.

## Review Focus

1. A player whose saved settings hold a look Ultima IV does not offer (Remastered, the DEFAULTS' `modern-pc`, Apple
   Color from a shared machine's settings) gets PC EGA - never a set `makeTiles` cannot make (a blank screen).
2. The small map leaves the log whole when the party is no longer below, or a fight or camp takes the view: climbed out,
   raised by Lord British, a fight in a room - the log's rows 11-19 drawn again, never left covered.
3. Eight members, each with an eight-letter name and 800/800, poisoned, asleep or dead: every line within its fifteen
   cells (none onto the frame's right edge, column 39), a party of one leaving rows 2-8 empty.
4. Retro's screen as before: the panel, the moons' CHARSET glyphs, "Wind", "L" and "DIR:" where 1985 puts them.
5. Ultima V as before: no `useLooks`, every saved look kept as `loadOptions` gave it; no `slotRow`, the small map at
   row 9 (y 75).

Each has its test in the owning task (1: Task 3; 2: Task 5; 3: Task 4; 4: Task 3; 5: Task 1).

---

### Task 1: Upstream - the Looks a game offers, the small map's slot (ultima5 `u4-enhanced-seams`)

**Files (in the ultima5 worktree `.worktrees/u4-enhanced-seams`, off `origin/dungeon-map-core`):**

- Modify: `web/src/game/settings.ts` (`useLooks`, `looksOffered`, `loadOptions` takes an offered look)
- Modify: `web/src/game/menu.ts:1183-1189` (the Look line), `web/src/game/devStarts.ts:121` (the dev `?tiles=`)
- Modify: `web/src/game/dungeonMap.ts:37-48` and its users of `SLOT`/`LOG_COVER` (`smallViewOf`, `mapCell`, `drawMap`)
- Test: `web/tests/looksOffered.test.ts` (new), `web/tests/dungeonMapSource.test.ts`
- Notes: ultima4's `docs/upstream-u4-enhanced-seams-notes.md` (as `docs/upstream-dungeon-map-core-notes.md`)

**Interfaces (produced):**

```ts
// settings.ts
export function useLooks(looks: readonly Tiles[] | null): void; // null: Ultima V's (TILES)
export function looksOffered(tileSet: TileSet): readonly Tiles[]; // Retro: the list without 'modern-pc'
// dungeonMap.ts, DungeonMapSource:
/** The log's first row the Standard look's small map (or small view) lies over, nine rows: 9 unset. */
readonly slotRow?: number;
```

`loadOptions()`: after normalising, `tiles` not in `looksOffered(tileSet)` becomes its first. The slot: `LOG_COVER` rows
`slotRow..slotRow + 8`, `SLOT.y = slotRow * 8 + 3` (9: 75, as now).

- [ ] **Step 1: Failing tests.** `looksOffered.test.ts`: no `useLooks` - `looksOffered('standard')` is `TILES`,
      `('original')` is `PC_TILES`; every saved combination (`tileSet` × each of `TILES`) loads as before (the seam changes
      nothing: compare with `{...DEFAULTS, ...normaliseOptions(saved)}`); `useLooks(['pc-ega'])` - nothing saved loads
      Enhanced `pc-ega`, a saved `modern-pc` or `apple2` loads `pc-ega`, Retro too; `appearanceLines(g)`'s Look line acted
      on twice stays `pc-ega`; `useLooks(null)` restores. `dungeonMapSource.test.ts`: the fake source in the Standard
      look's 'mini' with `slotRow: 11` covers the log's rows 11-19 (the black fill `0xc0, 88 .. 0x13f, 159`) and draws the
      small grid inside y 91-154; without `slotRow`, rows 9-17 and y 75 (Ultima V's).
- [ ] **Step 2: Run them, they fail** (`npx vitest run tests/looksOffered.test.ts tests/dungeonMapSource.test.ts`).
- [ ] **Step 3: Implement** as the Interfaces say; menu.ts and devStarts.ts call `looksOffered(o.tileSet)` in place of
      their `TILES : PC_TILES` choice.
- [ ] **Step 4: Every check in the worktree**: `npx vitest run`, `npm run test:nodata`, `npx tsc --noEmit`,
      `npm run -s lint`, `npm run -s build`, `npx prettier --check src tests tools`.
- [ ] **Step 5: Commit, push, PR** (base `dungeon-map-core`, the body as #34's: Why, The change, Tests, Verified,
      Notes); write ultima4's notes.

### Task 2: Merge `ultima5/u4-enhanced-seams` into ultima4

- [ ] **Step 1:** `git fetch ultima5 && git merge ultima5/u4-enhanced-seams` on ultima4 main; conflicts resolved
      (U5-only files stay deleted); the merge commit adds the notes.
- [ ] **Step 2:** `npx vitest run tests/u4/` and `npm test` pass before Task 3. Badly conflicting: stop and report.

### Task 3: The Interface honoured, PC EGA the one look

**Files:** Create `web/src/u4/game/enhanced.ts` (its first part: `U4_LOOKS`, `enhanced`); modify `web/src/u4/main.ts`
(no `retro()`; `useLooks(U4_LOOKS)` before `loadOptions`; `screen.makeTiles` gives `egaTileArt(tiles, standardArt)` for
`'pc-ega'` with `loadStandardArt(font)` loaded at start, null else; `screen.setTileArt` from the options, not forced),
`web/src/u4/game/play.ts` (`layout()` and `panel()` branch on `enhanced(g)`: the Retro paths untouched). Retro tests of
1985's screen set Retro. Test: `web/tests/u4/enhanced.test.ts` (new), `title.test.ts`.

**Interfaces (produced):**

```ts
export const U4_LOOKS: readonly Tiles[]; // ['pc-ega']: the rest with their plans (8d Remastered, 10 the machines)
export const enhanced = (g: GameCore): boolean =>
  g.options.tileSet === "standard";
```

- [ ] **Step 1: Failing tests:** with `useLooks(U4_LOOKS)` and an empty store, `loadOptions()` is Enhanced and
      `pc-ega`; a store holding `{tiles: 'modern-pc'}` gives `pc-ega`; pad-only at the title: Settings → Gameplay →
      `Interface: Enhanced` pressed is `Interface: Retro`, saved (`loadOptions()` again reads Retro) and pressed again back;
      Appearance's Look line reads `Look: PC EGA` and stays so pressed; Retro's screen (`tileSet` 'original') draws
      START.EGA (`fx.image` called) and the 1985 panel as before (play.test's dspl_Stats test, set Retro).
- [ ] **Step 2: Run, fail. Step 3: Implement. Step 4: Run `npx vitest run tests/u4/`, pass (tests of 1985's screen
      set `tileSet = 'original'` where they read its rows). Step 5: Commit.**

### Task 4: Ultima IV's Enhanced frame, panel and borders

**Files:** Modify `web/src/u4/game/enhanced.ts`; `play.ts` (`layout`, `panel`, `tick` call it in Enhanced). Test:
`enhanced.test.ts`.

**Interfaces (produced):**

```ts
/** The text windows in Enhanced: the panel (0x18,1)-(0x27,9), the log (0x18,11)-(0x27,0x17). */
export const ENHANCED_LOG_ROW = 11;
export function drawEnhancedFrame(g: U4Game): void; // chrome on, the frame in blue fills and white lines, windows set
export function enhancedPanel(
  g: U4Game,
  weigh?: (member: number) => Mark | null,
): void; // rows 1-9, the band (row 10)
export function enhancedBorders(
  g: U4Game,
  sky: { trammel: number; felucca: number; wind: number } | null,
): void;
```

**The geometry (Ultima V's `drawFrame`/`drawColumn`, its box nine rows tall):** black screen; blue: (0,0)-(319,6),
(0,185)-(191,191), (0,0)-(6,191), (185,0)-(191,191), the right edge (313,0)-(319,87), the band (192,80)-(312,87); the
corners 0x7B, 0x7C, 0x7D at cells (0,0), (39,0), (0,23) in blue; white: the map's box (7,7)-(184,184), the party's
box (191,7)-(312,80), the band's foot (191,87)-(319,87), the log's left (191,87)-(191,191). Rows 1-8 a member each
(fifteen cells from column 24): the name (eight letters) in its state's colour (P bright green, S lavender, D light
grey), the gap, hit points now/max (now bright yellow under a quarter, bright red under a tenth; max light grey; dead,
all grey); a weighed mark (shops', magic's) right-aligned in its colour in place of the numbers; the member whose turn
it is in a fight (`g.battle.turn`) one inverse bar in that colour; on the frame (`Draw.mark`) the solo member's arrow
(0x1A) left and, with Status letters, the state's letter (not G) right. Row 9: `F:` food, `G:` gold, or `SHP:` hull
aboard ship (as 1985's row 10). Row 10, the band: the spell at work (`exe.spellNames` by its letter; the horn "Horn") and
its turns, capped as Ultima V's band. The map's top border, cells 5-18 (painted over first): the moons capped at
column 10, RUNES.CH's 0x30 + Trammel's then Felucca's phase in light grey (0x30 new, 0x34 full; CHARSET's are
the same shapes turned by one, 0x1B new and 0x17 full, which Retro draws as ((phase - 1) & 7) + 0x14); below ground `L` and the level. The bottom
border (8,185)-(183,191) painted, then centred and capped: `Wind:` and the arrow it blows toward (W 0x1A, N 0x19, E
0x1B, S 0x18); below ground the facing's name (`exe.dungeon.dirNames`). In a fight, as where it was fought.

- [ ] **Step 1: Failing tests** (FakePlatform; `tileSet` Enhanced): eight members `ABCDEFGH` with 800/800 - rows 1-8
      read `ABCDEFGH800/800` in columns 24-38, column 39 blank; a party of one leaves rows 2-8 blank; a member at 7/100 is
      drawn red (the fg at the digits), at 20/100 yellow, a poisoned name green, a dead line grey; row 9 `F:0123` and `G:0042`,
      aboard ship `SHP:07`; the band names Protection and its turns from `exe.spellNames[15]`; row 0 has the moons' codes
      `0x30 + phase` in font 1 at columns 11-12 with caps at 10 and 13; row 23 reads `Wind:` and the arrow 0x19 for a north
      wind; below ground row 0 `L3` and row 23 the facing's name; the frame's fills and lines include the party box's
      (191,7)-(312,80) and the band (192,80)-(312,87); a weighed mark shows in place of the numbers; in a fight the turn's
      member's line is inverse; `Draw.mark` gets the status letter with Status letters on.
- [ ] **Step 2: Run, fail. Step 3: Implement. Step 4: `npx vitest run tests/u4/`, pass. Step 5: Commit.**

### Task 5: The dungeon in Enhanced: the Standard map's modes

**Files:** Modify `web/src/u4/game/levelMap.ts` (`u4DungeonMap`: `standard()` Enhanced, `compact()` Enhanced,
`leader()` the first member's tile (`memberTile`), `slotRow` 11, `level()` null in a fight, `look()` PC EGA's tiles),
`play.ts` (the view copied to page 1 before the map, for the whole-level map's small view; the map lifted where the
party is not below or a fight or still view has the view), `dungeonPlay.ts` (Enhanced: A's `Change View` in place of
the Retro `Map:` line). Test: `levelMap.test.ts`, `dungeonPlay.test.ts`.

**look() in PC EGA (the Standard look's tiles, Ultima IV's numbers):** rock and an unfound secret door 0x7F (brick
wall); floor and an unfound trap 0x16 (tiled floor, DNG\*.CON's rooms'); up 0x1B, down 0x1C, updown [0x1C, 0x1B]; chest
[0x16, 0x3C]; fountain [0x16, 0x02]; orb [0x16, 0x4E]; altar [0x16, 0x4A]; field [0x16, 0x44 + its kind]; door and
roomDoor [0x16, 0x3B]; pit [0x16] and a black box; a found trap [0x16] and a red box.

**Change View (Ultima V's `offers.ts switchDungeonView`):** `dungeonView` 'mini' ↔ 'full', saved, no turn; walking by
the compass with 'full' as `byCompass` already reads.

- [ ] **Step 1: Failing tests:** Enhanced, below: `standard()`, `compact()` true, `slotRow` 11, `leader()` the class
      tile; after a refresh in 'mini' `g.mapOverLog` and the fill of rows 11-19; in 'full' the whole map's black fill
      (8,8)-(183,183) and `fx.transfer(0, 1, 8, 8, 0xb7, 0xb7)` before it; climbing out (Klimb on level 1) lifts the map
      (`mapOverLog` false, the log's rows uncovered); a fight below draws no map and lifts it; pad-only: A → `Change View`
      turns 'mini' to 'full' (saved, no turn passed) and back; with 'full' the d-pad walks by the compass; Retro keeps A's
      `Map:` line and the 7b maps (tests set Retro); `look('field', 2)` is `[0x16, 0x46]`.
- [ ] **Step 2: Run, fail. Step 3: Implement. Step 4: `npx vitest run tests/u4/`, pass. Step 5: Commit.**

### Task 6: The record, the checks

- [ ] This plan's Progress (`docs/fixing-1985.md` unchanged: no rule changed); the fuzzer (2000 fights, "0 with
      faults"), and every check in Global Constraints. Optionally the browser (launch config `ultima4-web-5176`, the game
      files dropped in): a fresh game in Enhanced PC EGA, Britannia, a town, a fight, a dungeon with the small and whole
      maps. Commit.

## Progress

## Progress (2026-11-19)

Tasks 1-6 done. Upstream: ultima5 PR #35 (`u4-enhanced-seams`, `4750802`, base `dungeon-map-core` - stacked on #34;
open, not merged), merged into ultima4 main (`3de017b`, cleanly). On ultima4 main, committed locally: the Interface
honoured and PC EGA the one look (task 3), the Enhanced frame, panel and borders (task 4), the dungeon map's Standard
modes and Change View (task 5). `docs/fixing-1985.md` unchanged: 8a changes no rule of the game. The rulings are in
the executor's ledger and report.

- Checks: `npm test` 370 files, 3001 passed; `test:nodata` 547; lint, build, prettier clean; the fuzzer 2000 fights,
  0 with faults.
- Browser (headless Playwright against the dev server, the GOG zip given to the installer): the title in Enhanced, a
  new game in Enhanced PC EGA (the panel, the moons, "Wind:" and its arrow), Deceit's first level with the small map
  over the log and, by Change View's option, the whole level with the view small beside it and a compass step; no
  console errors.
- Not done (their plans): Ztats (8b); Remastered and the bake (8c-8e); a mid-game change of interface (no in-play
  Settings yet); the party box's title (Mana, XP) with Ztats.

Review fixes (2026-11-19): the spell's card fifteen columns wide in Enhanced (its sixteenth was the frame's edge, never
drawn again); the fight's turn bar on no one between the members' turns (the foes' half, the round's end; `Battle.turn`
-1 there); the casters' magic a number alone in the Enhanced line, the state by colour; the dev title page registers
Ultima IV's looks; tests for the rows a smaller party leaves, the small view's slot (y 91), each wind's arrow and each
moon's shape against 1985's. The shared Settings notes that read Ultima V's: `docs/upstream-u4-enhanced-seams-notes.md`.
Checks: `npm test` 370 files, 3006 passed; `test:nodata` 547; lint, build, prettier clean; the fuzzer 2000 fights, 0
with faults.
