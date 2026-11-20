# Ultima IV Title and View Implementation Plan (plan 9a: the opening and the view of Britannia)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (inline, as plans 1-8g) to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The first part of the spec's step 9, as `docs/u4-endgame-audit.md` section 6 item 1 scopes it: TITLE.EXE's
opening (`C_068C`) - Lord British's signature written, "and", the line, "Origin Systems Inc." rising, "present",
"Ultima IV" dissolving in, "Quest of the Avatar" opening from its middle, the box unrolled with the view in it, the
daemon and the dragon coming into the corners - and the scripted view of Britannia (`C_05A4`, `C_041A`'s script,
`C_034D`'s frames and flow) in the title's box until a press; "Return to the view" as the title's R line; left idle,
the title goes to the view. Both interfaces, 1985's pixels.

**Architecture:** All Ultima IV's own (no upstream). `u4/data/titleExe.ts` reads the view's script (D_36E2), its
actors' base tiles (D_00C8) and `Gra_B`'s dissolve (D_32D0's masks, D_03CC/D_03CD's seed). `u4/game/titleView.ts`
(new) is the view's model: `C_034D` (the actors' frames, the flow) and `C_041A` (the script) a tick at a time, the 19
by 5 squares as shown (D_3A24). `u4/ui/titlePicture.ts` draws the squares in SHAPES.EGA's tiles (`viewPicture`, the
flowing tiles run down). `u4/ui/opening.ts` (new) is `C_068C` as a generator of steps over a 320 by 200 screen, each
step the piece drawn and the time to wait, told back whether a key came. `u4/game/title.ts` plays the opening (its
`TitleContent.opening`), the view (`attract`, the R line, `idleKey`), in Enhanced in the box's copper with the view's
hole cut.

**Tech Stack:** TypeScript 5.6, Vitest 5, Vite 7.

**Spec + audit:** `docs/superpowers/specs/2026-11-17-ultima4-port-design.md` (order of work step 9; "Anti-goals":
"Shipping Ultima IV's text or data"; "Constraints") and `docs/u4-endgame-audit.md` - section 1 "The title", section 3's
Title row, section 4's Title row, section 5's `title.ts`/`titlePicture.ts`/`titleExe.ts` rows, section 6 item 1,
section 7 "My calls" ("Return to the view as the title's R line; left idle, the title goes to the view ... The view
drawn in SHAPES.EGA's tiles in both looks"), section 8 answer 5(a) (1985's pictures in both looks, no new art).
Decompile: `SRC-TITLE/TITLE_0.C` (`C_034D`, `C_041A`, `C_05A4`, `C_068C`, `main`), `GRAPH.ASM` (`GR_B_EGA`, `GR_C_EGA`).

## Global Constraints

- Nothing of Ultima IV ships: the script, tiles, masks and pictures read from the player's TITLE.EXE, SHAPES.EGA,
  TITLE.EGA and ANIMATE.EGA at run time.
- Both interfaces draw 1985's pixels: the view in SHAPES.EGA's tiles drawn as a picture (`fx.image` of `asResource`),
  never the screen's tiles (Remastered's art in Remastered). Enhanced adds only the box's copper (`draw.chrome`), the
  view's hole cut in it (`draw.chromeHole`), as Ultima V's view.
- Controller-first: the view's R line is a title menu line, chosen by pad in a pad-only test; any press ends the view.
- Tests: Modern the default rules; tests of 1985's screen set `tileSet 'original'`; no constant fake `g.random` (the
  view's frames draw bytes from it; a seeded one).
- Comments in the surrounding prose style, naming the routine leaned on (`C_068C`, `C_05A4`, `C_041A`, `C_034D`, `Gra_B`).
- Before each commit, in the worktree's `web/`: `npx vitest run tests/u4/` and `npx tsc --noEmit -p .`.
- Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; committed on the worktree's
  branch only, not pushed.

## Review Focus

1. A key during the opening: every piece left drawn whole at once, the key spent, no view after (1985's kbhit cut
   each piece and C_05A4 then read the key) - the menu comes straight up.
2. The view left and come back to (R, or idle again): the script goes on where it was (D_00C4 is TITLE.EXE's global),
   the title whole again under the menu after each (the tagline, the box's border, the copyright).
3. Enhanced (copper chrome) and Remastered: the view's squares are SHAPES.EGA's, not Remastered's art; the chrome's
   hole is let go after the view, so the menu's copper is whole.
4. The idle key while a box of the port's is up (an update's, a note's): the title menu handles those first; the view
   comes only from the menu's own idle (titleMenu.ts) - untouched here.
5. A long wait in the view: the script comes round (701 ticks) and the water keeps flowing; nothing grows.

Tests: 1 Task 3; 2 Task 2; 3 Task 2; 5 Task 1. (4 is the shared title menu's, unchanged.)

---

### Task 1: The view's script (D_36E2, C_041A, C_034D)

**Files:** Modify `web/src/u4/data/titleExe.ts`. Create `web/src/u4/game/titleView.ts`. Test:
`web/tests/u4/titleExe.test.ts`, `web/tests/u4/titleView.test.ts` (new).

**Interfaces (produced):**

```ts
// titleExe.ts TitleTables gains:
viewScript: number[]; // D_36E2 (0x76E2), to and with its first byte of 0x90 or more: 548 bytes
viewBase: number[]; // D_00C8 (0x40C8), the 15 actors' base tiles
// titleView.ts
export const VIEW_COLUMNS = 19;
export const VIEW_ROWS = 5;
export class TitleView {
  readonly squares: Uint8Array; // D_3A24: the view as shown, row by row (19 by 5); D_3683's to begin
  flow: number; // Gra_animFlow's turns: the flowing tiles' rows run down this many
  constructor(t: TitleTables);
  animate(rand: () => number): void; // C_034D: each actor's frame from its base; the flow on a row
  step(): void; // C_041A: the script on to its next frame, or a tick of its wait
  tick(rand: () => number): void; // animate, then step (C_05A4's pair)
}
```

- [ ] **Step 1: Failing tests.** titleExe: "reads the view's script and its actors (D_36E2, D_00C8)" -
      `viewScript.length` 548, its last byte `>= 0x90`, its first `0x88`; `viewBase` `[0x40, 0x80, 0x10, 0x38, 0x38,
      0xc8, 0xc8, 0x24, 0x20, 0x88, 0xf0, 0xf8, 0x4d, 0x4f, 0x4e]`. titleView (a seeded byte source): "shows D_3683
      at its first frame" (after one tick `squares` equals `t.view`); "opens the moongate at the castle's gate: phases
      0x40-0x43 at column 17, row 2, on ticks 10-13"; "a walker shows one of its two frames" (every tick 1-700 where
      slot 7's fighter stands, 0x24 or 0x25 at its square); "comes round after 701 ticks" (squares at ticks 702 and
      1403 equal tick 1's); "flows a row a tick" (`flow` is the ticks' count).
- [ ] **Step 2: Run, they fail** (no `viewScript`, no module).
- [ ] **Step 3: Implement.** `C_041A`'s entries as TITLE_0.C:122-160: high nibble 0-6 put actor `b & 15` at row
      `b >> 4`, column `next & 0x1f`, tile `viewBase[slot] + (next >> 5)`, its base the tile itself but slot 1's
      (`viewBase[1]`); 0x70 takes it off; 0x80 lays the actors over D_3683 into `squares` and waits `b & 15` ticks;
      0x90 and up go back to the start. `C_034D` as TITLE_0.C:73-102 over 32 slots with `rand() < 0xc0`.
- [ ] **Step 4: Run, pass.** `npx vitest run tests/u4/titleExe.test.ts tests/u4/titleView.test.ts`. Commit.

### Task 2: The view on the title (C_05A4), Return to the view, idle

**Files:** Modify `web/src/u4/ui/titlePicture.ts`, `web/src/u4/game/title.ts`. Test: `web/tests/u4/titleView.test.ts`,
`web/tests/u4/title.test.ts`.

**Interfaces:**
- Consumes: `TitleView` (Task 1).
- Produces: `viewPicture(squares: ArrayLike<number>, tiles: readonly Indexed[], flow: number): Indexed` (304 by 80;
  the flowing tiles - `u4/ui/animate.ts FLOWING` - their rows run down `flow`, the bottom row coming round to the top,
  as `U4TileEffects`); `VIEW_RECT = [8, 104, 311, 183]` (where `Gra_0` draws it, the box's inside). `U4Title` keeps
  one `TitleView` for its life; `content()`: `gameKeys 'JCR'`, `gameLine('R')` "Return to the view" (TITLE.EXE's
  D_0130 words, at column `(0x28 - 18 - 2) >> 1`), `idleKey 'R'`, `attract` and `line('R')` the view.

- [ ] **Step 1: Failing tests.** titleView: "draws the squares in SHAPES.EGA's tiles" (square (3, 1)'s pixels are
      `tiles[squares[22]]`'s) and "runs the water down a row a flow" (a deep-water square, flow 1: its row 0 is the
      tile's row 15, its row 1 the tile's row 0). title (pad only, a seeded `g.random`, `tileSet 'original'`): "plays
      the view when left idle; a press brings the menu back" - a key cuts the opening, 200 polls of nothing, the view
      (`fx.image` of a 304 by 80 picture at (8, 104), at least ten frames), then Pad.B, then the menu drawn with
      "Return to the view" among its lines; "Return to the view chosen by pad" - Down, Down, Pad.A, frames, Pad.A, the
      menu again; "goes on where it was" - two views, the second's first squares not D_3683's; "in Enhanced, the copper
      with the view's hole, let go after" - `tileSet 'standard'`: `chromeHole` given `[8, 104, 311, 183]` then null.
- [ ] **Step 2: Run, they fail.**
- [ ] **Step 3: Implement.** `viewPicture` from `readShapes(files, 'ega')`. `U4Title.playView()`: `chrome(true,
      BOX_Y)`, `chromeHole(VIEW_RECT)`, flush keys; a tick of `TitleView` a tick of the engine (`TICK_MS`), the picture
      drawn, the creatures on as the menu's `tick`; until any key; then `chromeHole(null)` and the title whole again
      (`draw`, `banner`).
- [ ] **Step 4: Run, pass.** Commit.

### Task 3: The opening (C_068C)

**Files:** Modify `web/src/u4/data/titleExe.ts`. Create `web/src/u4/ui/opening.ts`. Modify `web/src/u4/game/title.ts`.
Test: `web/tests/u4/titleExe.test.ts`, `web/tests/u4/opening.test.ts` (new), `web/tests/u4/title.test.ts`.

**Interfaces:**
- Consumes: `TitleView`, `viewPicture`, `VIEW_RECT` (Tasks 1-2); `composeTitle`, `creatureFrame` (titlePicture.ts).
- Produces:

```ts
// titleExe.ts TitleTables gains:
dissolve: number[]; // D_32D0 (0x72D0): its 64 words' low bytes, the masks GR_B_EGA reads
dissolveSeed: [number, number]; // D_03CC, D_03CD (0x43CC): 0x35, 0x9B
// opening.ts
export type Piece = 'wait' | 'signature' | 'and' | 'line' | 'origin' | 'present' | 'ultima' | 'quest' | 'box' | 'creatures';
export interface OpeningArt { title: Indexed; animate: Indexed; tiles: readonly Indexed[] }
/** C_068C over `screen` (320 by 200, black): each yield the piece drawn and the ms to wait; given back true once a key came. */
export function openingSteps(screen: Indexed, art: OpeningArt, t: TitleTables, view: TitleView, rand: () => number):
  Generator<{ piece: Piece; ms: number }, number, boolean>; // returns the creatures' frames played (D_0036's count)
```

The pieces, as TITLE_0.C:188-280 (the copies `Gra_3`'s: width in bytes, rows, source byte and row, screen row and
byte); the waits the port's ruling (1985 timed them by busy loops scaled to the machine): `u_delay(1, 1)` 1000 ms;
a signature dot 8 ms; a dot of the line 7 ms; a step of Origin or "present" 110 ms; a pass of the dissolve 35 ms; a
step of "Quest" 90 ms; of the box 40 ms; of the creatures two ticks of the view (`TICK_MS` each).

1. wait; the signature dot by dot (colour 3, two pixels wide); wait. 2. "and"; wait. 3. the line, x 86-237 at row 31.
4. Origin, 9 steps: rows 21..21+k-1 of the picture at 30-k (rising from the line); wait. 5. Unless a key came: "present",
5 steps (its rows 5-k..4 at 33, coming down), wait; "Ultima IV" by `Gra_B`, 57 passes (below); wait. Else both whole.
6. "Quest of the Avatar", 6 steps: rows 81..81+k-1 at 86-k and rows 93-k..92 at 86 (opening from its middle).
7. The box, 20 steps: the view's D_3683 squares (`viewPicture`, flow from `view.animate`) laid in the box's picture at
(8, 104), its middle `k * 2` bytes from byte `20 - k`, rows 96-191. 8. The creatures, 32 steps: the next frame of each
(`daemonFrames`, `dragonFrames` from 0), its bottom k rows at the screen's top, the view ticked twice and drawn in the
box. A key cuts each piece short to its last state and every later piece is drawn whole; the screen then ends as the
title whole (`composeTitle`), the creatures in their last frames, the view's squares in the box.

`Gra_B` (GR_B_EGA): per pass p (0-56), the region's rows from the bottom up, its bytes left to right; a byte whose
picture has any pixel lit draws the next of the generator's numbers (`DL = cc + 0x1D` with carry `c`; `DH = DL`;
`DL = DL + cd + c`; `cc = DL; cd = DH`; `r = DL & 7`), and its eight pixels shown where `dissolve[p + r]` has their
bit (the leftmost the high), black elsewhere. The speaker's click (port 61h) is left for plan 11.

- [ ] **Step 1: Failing tests.** titleExe: "reads Gra_B's masks and seed" (64, the first eight 0, the last eight
      0xFF, `[0x35, 0x9b]`). opening (pure): "draws 1985's pieces in order" (the distinct pieces in order: wait,
      signature, wait, and, wait, line, origin, wait, present, wait, ultima, wait, quest, box, creatures); "Origin rises
      from the line" (at its first step row 29 holds the picture's row 21 at x 72-239, rows 21-28 black); "Ultima IV
      dissolves in" (at its first pass fewer than a tenth of the logo's lit pixels shown, at its last all, and nothing
      but the logo's own colour or black in its rectangle); "the box unrolls from its middle" (at its first step only
      x 152-167 of rows 96-191 drawn, the view's first square there at its last); "ends as the title whole" (rows 32-95
      and 184-191 equal `composeTitle`'s; the corners the creatures' 32nd frames); "a key cuts it short" (true given back
      at the first yield: no more yields, the same last screen but the dissolve skipped). title: "a key cuts the opening
      and spends it: the menu, no view"; the existing "makes a new game" test opens with a key cutting the opening.
- [ ] **Step 2: Run, they fail.**
- [ ] **Step 3: Implement** `openingSteps`, and `U4Title.playOpening()`: `chrome(false)`, a black screen as an
      `Indexed`; the time owed summed and slept a tick (`TICK_MS`) at a time, the screen drawn (`asResource`) before
      each sleep, a key polled after; once one came, the generator run out told so; the title's creature counters
      take the frames played. `content().opening` is it (true where it ran its course: the title menu then plays the
      view, its `attract`).
- [ ] **Step 4: Run, pass.** Commit.

### Task 4: The record, the checks, the browser

**Files:** Modify `docs/fixing-1985.md` (a "The title (plan 9a)" section), `web/src/u4/game/title.ts`'s header
(the "Not yet" note), `web/src/dev/u4title.ts`'s header if it names what the title lacks.

- [ ] **Step 1:** fixing-1985.md: the opening and view as 1985's (the pieces, the script, its loop), what the port
      sets (the waits, a tick of the view each of the engine's, the view in SHAPES.EGA's tiles in both looks, the flags'
      flutter and the dissolve's clicks not drawn or sounded - the map's and plan 11's), R and idle (1985 waited for
      ever; the engine's idle goes to the view, as Ultima V's).
- [ ] **Step 2: Checks** from `web/`: `npm run -s lint`, `npm run -s build`, `npx prettier --check src tests tools`,
      `npx vitest run tests/u4/`.
- [ ] **Step 3: Browser** (own dev server, headless Playwright, `u4title.html` and `?ux=standard`): shots of the
      opening mid-way and the view (scratchpad `9ab-shot-1-opening.png`, `9ab-shot-2-view.png`, and the Enhanced
      view); the console clean. Commit.
