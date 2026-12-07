# Figures C: shots by weapon - Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** In Enhanced, the party's shots drawn by weapon: sling a stone; bow, crossbow and magic bow an arrow pointing its way (nearest of eight); dagger a spinning dagger; magic axe a spinning axe, out and back; flaming oil fire sparks. The wand keeps its blue star; creatures' shots are unchanged (but evil's red sphere, plan B).

**Architecture:** The shot art is new art of our own, drawn by code in `tools/art/u4newTiles.ts` at numbers past Ultima IV's 256 (0x100-0x112) in the new-tiles sheet, which grows rows to hold them. `remasteredArt` derives them into cells of their own (`U4Remastered.shots`). The fight's show learns a `Shot` (kind and frame) in place of plan B's `evil` flag; `fly` works the frame out from the flight's origin and the square; play.ts lays the shot's cell where Remastered has it, else the rules' tile as before.

**Tech Stack:** TypeScript, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-07-u4-figures-design.md` ("Shots by weapon"; "Settled after the builder check": Shots).

## Global Constraints

- Enhanced (Remastered art) only: Retro and the period looks draw 4D (and the wand's 4E) as ever. The rules unchanged: 4D is still the blow's tile, hit text and timings the same.
- Weapons (Ultima IV's numbers): dagger 2 → dagger; sling 3 → stone; bow 7, crossbow 8, magic bow 13 → arrow; oil 9 → fire; magic axe 11 → axe. The wand 14 and every other weapon: no shot (the tile).
- A dagger or axe turns once a square (four frames); an arrow points the nearest of eight ways from where it was loosed; fire two frames, alternating.
- New art drawn by code, never traced; the committed sheet equals `drawNewTiles()` (`npm run u4art`).

## Review Focus

- The shot kind taken from the weapon before it is spent: the last dagger or oil thrown ("Last one!") still flies as a dagger or fire.
- Classic (4-way) shots fly one square per `fly` call: the frame must come from the origin, not the call's index.
- The magic axe's flight back spins and comes from where it landed.
- A dagger thrown from the blow's square (attackDir's fall-through) flies as a dagger.
- A sheet without the shot rows (an old one, or none): `shots` empty, the tile drawn, no crash.

---

### Task 1: The shot art

**Files:** Modify `web/src/u4/ui/newArt.ts` (exported `SHOTS`, sheet reader reads every row), `web/tools/art/u4art.ts` (sheet grows to the last drawing's row), `web/tools/art/u4newTiles.ts` (the drawings; exported `turn(t: Tile): Tile`, a quarter turn clockwise), `web/src/u4/ui/remastered.ts` (`U4Remastered.shots: Partial<Record<ShotArt, number[]>>`), regenerate the sheet. Tests: `web/tests/u4/newArt.test.ts`, `web/tests/u4/remastered.test.ts`.

**Interfaces:** Produces `SHOTS = { stone: [0x100, 1], arrow: [0x101, 8], dagger: [0x109, 4], axe: [0x10d, 4], fire: [0x111, 2] }` and `type ShotArt = keyof typeof SHOTS` in newArt.ts; arrow frames are headings 0-7 from north clockwise; `U4Remastered.shots[kind][frame]` a cell.

- [ ] **Step 1: Failing tests.** newArt: every SHOTS tile drawn; arrow frame k+2 is `turn` of frame k (k = 0, 1, ..., 5), dagger and axe frame k+1 `turn` of frame k; the stone only greys (7, 8, 15); fire only reds and yellows (4, 12, 14, 6). remastered: with the sheet, `r.shots.arrow` 8 distinct cells each with drawn pixels; with no sheet, `r.shots` has no arrow.
- [ ] **Step 2: Run** `npx vitest run tests/u4/newArt.test.ts tests/u4/remastered.test.ts` - Expected: FAIL.
- [ ] **Step 3: Implement**; `npm run u4art`.
- [ ] **Step 4: Run** the same and `tests/u4/artMap.test.ts` - Expected: PASS.
- [ ] **Step 5: Commit** `Art: the party's shots by weapon - stone, arrows, dagger, axe, fire`.

### Task 2: Shots flown by weapon

**Files:** Create `web/src/u4/game/shots.ts` (`shotOf(weapon: number): ShotArt | null`, `heading(dx: number, dy: number): number`, `shotAt(kind, from, x, y): Shot`); modify `fightShow.ts` (`Shot = { kind: ShotArt | 'evil'; frame: number }`; `tile(x, y, tile, shot?: Shot)`; `fly(g, view, squares, tile, kind: ShotArt | 'evil' | null = null, from?)`; `hurtShown(..., shot?: Shot)`), `foes.ts` (evil as `'evil'`), `freeAim.ts` and `combat.ts` (the weapon's kind, taken before it is spent; from the shooter, the axe back from where it landed), `play.ts` (the shot's cell laid where Remastered has one). Tests: `web/tests/u4/shots.test.ts` (new), `fightShow.test.ts`, `freeAim.test.ts`.

- [ ] **Step 1: Failing tests.** shots: `shotOf` per the Global Constraints; `heading(0,-1)=0, (1,-1)=1, (1,0)=2, (2,1)=2 ... (-1,-1)=7`; `shotAt('dagger', [2,5], x, y).frame` = Chebyshev distance mod 4; `shotAt('fire', ...)` mod 2; arrow = heading from origin. A bow shot in Ranged: Ultima V and in Classic records shots of kind arrow; the last dagger thrown records dagger; the magic axe's way back records axe; the wand none; evil's sphere `{kind: 'evil'}` (plan B's test reworded).
- [ ] **Step 2: Run** - Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npx vitest run --project ultima4`, tsc, eslint, prettier - Expected: PASS.
- [ ] **Step 5: Browser check** on the worktree's server: a bow's arrow and a thrown dagger mid-flight (screenshot); Retro still 4D.
- [ ] **Step 6: Commit** `Fights: the party's shots drawn by weapon in Enhanced`.
