# A fight's feedback (1985's hit tiles, Ultima V's marks) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ultima IV's fights show what happens: 1985's missiles and hit tiles in every interface, look and rules; in
Enhanced Ultima V's turn marker, bursts, Auto label and victory cue; in Retro 1985's active and hurt rows; a log that
reads straight; foes' turns paced to be seen.

**Architecture:** The fight's screen (`CombatView`) gains an optional `show: FightShow` that only the play screen
(`play.ts`) gives: it draws the view as last drawn with one tile laid on a field square, the view afresh, and a panel
row inverted. The rules' code (`combat.ts`, `foes.ts`, `magic.ts`) calls small helpers (`fightShow.ts`) at 1985's
drawing points - awaited, never consuming `g.random`, never calling `view.draw` - so the sims and tests (no `show`)
run exactly as before. Marks are drawn by a hook at the end of every view refresh (`drawSquares`' `marks`).

**Tech Stack:** TypeScript, Vitest (`web/tests/u4`, `FakePlatform` with recording `draw`/`sleep`), the fight helpers
(`fightHelpers.ts field`, `rolls`).

**Spec:** the owner's brief (2026-11-23, "combat feels unpolished"): items 1-6; 1985's sources U4_COMBA.C (C_61D1,
C_60F1, TryDamage, w_missed, DrawBlow, COM_main's Gra_11), U4_AI.C (C_978C, C_9BE5, C_96B9, C_9764, CheckJinx),
U4_SPELL.C (C_6466, SPL_Tremor), U4_ANIM.C (C_3C54, C_36C7); Ultima V's web/src/game/combat.ts (hitFlash,
drawCombatMarks, victoryTune) and frame.ts (autoTitle).

## Global Constraints

- No shared file changes: only web/src/u4, web/tests/u4, docs (not docs/features.md), web/tools/sim,
  web/tools/pilot/u4.
- Rules and randomness unchanged: no new `g.random` call, the order of every existing one kept, no new
  `view.draw()` call in rules code (the fuzz's `draw` spends its own dice). The fuzz (`u4fuzz.ts fights=2000`) and the
  scratch fingerprint (rolls, keys, end state) identical before and after; seed-pinned tests pass unchanged.
- Everything new that waits or draws happens only where `view.show` is given; Enhanced-only items also ask
  `enhanced(g)`.
- Controller-first; no new key. ASCII strings only; no Ultima IV text or art beyond what the port uses.
- Tests deterministic: recording `draw` stubs and recorded `p.sleep`, no real timers.
- Commits end with "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>".

## Rulings (decided here)

- 1985's order is kept for each drawing (C_3C54 with hit_tile): a blow's square 0x4D then the hit tile; a shot's
  0x4D (the magic wand's 0x4E) square by square, the hit 0x4F (the wand's 0x4E); a spell's bolt its own tile
  (Magic Missile 0x4D, Fireball 0x4F, Iceball 0x4E, Kill 0x8C) square by square and on the foe; Tremor's and Jinx's
  0x4F on the foe struck; a foe's missile its own tile square by square and on the member hit; a foe's blow 0x4D on
  the member. The magic axe's return (DrawBlow) is drawn. A field's burn (C_9F7B) draws no tile (1985's sound only).
- Timings (ms): a square of flight 35; a blow's square 70; a hit tile at least 110, and while its sounds play
  (the sounds the turn waited for after it, now waited with the tile shown); a burst frame 60 (three); a foe's step
  60, the foes' half's steps 480 at most in all; the victory cue 500. No setting scales them: Ultima IV's fights have
  no speed setting, Ultima V's delays are fixed too; Smooth motion is the screen's own.
- A hit tile shows in every interface and look; the view is drawn as it last was with the tile laid on (so a foe
  killed stays in sight under its hit), then afresh.
- 1985's row flash (Gra_11 about C_96B9 and C_9764) in both interfaces whenever a foe's blow lands or a missile
  strikes; Enhanced's burst only when the blow does harm (damage over 0); a death's burst over the one falling, then
  the view afresh (they are gone: no corpse).
- The log: a member's name prints as a turn of its own when another member was named last (endTurn, name, endTurn),
  so nothing folds across members; the same member named again keeps the fold with their move made again (one
  member's "Pass (x3)" stays as it is). Every attack in a fight is logged "Attack: <way>" on one line (the menu's,
  the snap's, A's and X's asked way), as Britannia's; backed out of, the line ends there.
- "Auto" on the map's top border in place of the moons (or the dungeon's level) while auto combat plays the turn in
  hand or the foes' half for it; the player's own turn shows the moons.
- The victory cue is a new effect map entry `victory` (1985 silent: Upgrade (2001) keeps the silence; the suites'
  `victory1`), with the view pulsed; a fight won only (not a room left, not fled).

## Review Focus

- A fight in Retro: hit tiles drawn through PC EGA's tiles (no Remastered art), no marker or burst, the row flash.
- A menu box over the view while marks are drawn: the marks are masked out of `g.covers`.
- A foe killed by the party's last blow ends the fight: the hit tile and burst still play before the cut.
- Auto combat with sixteen foes: the foes' half stays under a second of beats.
- A member killed by a foe's missile: the row flash, the tile, the burst over them, then gone; the panel's line dead.

---

### Task 1: The show seam, and the party's blows and shots

**Files:**
- Create: `web/src/u4/game/fightShow.ts`
- Modify: `web/src/u4/game/combat.ts` (CombatView, attackDir, shoot, tryDamage, missed, new strikeShown, axeBack)
- Test: `web/tests/u4/fightShow.test.ts`

**Interfaces:**
- Produces (fightShow.ts): `interface FightShow { tile(x, y, tile): void; view(): void; clear(): void; row(i): void }`;
  `SQUARE_MS = 35, BLOW_MS = 70, HIT_MS = 110, BURST_MS = 60, FOE_STEP_MS = 60, FOES_STEPS_MS = 480,
  VICTORY_MS = 500`; `fly(g, view, squares, tile): Promise<void>`; `held(g, view, ms): Promise<void>` (the sounds
  and at least `ms`); `fall(g, view, x, y, magic): Promise<void>`.
- Produces (combat.ts): `CombatView.show?: FightShow`; `strikeShown(g, view, foe, killer, damage, tile, magic):
  Promise<void>`.

- [ ] Step 1: tests with a recording show (`tile`/`view`/`clear`/`row` pushed to a list): a sword's hit east logs
  `tile 3,5 0x4d`, `tile 3,5 0x4f`, then `clear`; a miss (roll 255) `tile 3,5 0x4d`, `clear`; a sling at (6,5)
  flies `tile 3,5 0x4d` .. `tile 6,5 0x4d` then `tile 6,5 0x4f`; a magic wand's flight and hit 0x4e; a dagger with
  no one beside thrown from the next square; a magic axe's hit three squares off returns 0x4d to the member's
  square; the same fight without `show` and with it spends the same `g.random` sequence and says the same lines.
- [ ] Step 2: run `npx vitest run tests/u4/fightShow.test.ts` - fails (no show drawn).
- [ ] Step 3: implement; `tryDamage` and `missed` async, `shoot` counts squares flown for the axe's return.
- [ ] Step 4: the test file and `tests/u4/combat.test.ts tests/u4/fightSounds.test.ts tests/u4/attack.test.ts` pass.
- [ ] Step 5: commit.

### Task 2: The spells' bolts and Tremor

**Files:** Modify `web/src/u4/game/magic.ts` (missile handler with its tile, tremor async, fightView carries show),
`web/src/u4/game/spellCard.ts` (MagicView.show?), combat.ts castInFight's view. Test: `fightShow.test.ts`.

- [ ] Step 1: tests: Magic Missile east at a foe 3 squares off draws 0x4d on each square to it and on it, then
  `clear`; Fireball 0x4f; Iceball 0x4e; Kill 0x8c; a bolt with no foe in line flies to the wall and is "Failed!";
  Tremor draws 0x4f on each foe it strikes; the random sequence unchanged.
- [ ] Step 2: fail. - [ ] Step 3: implement. - [ ] Step 4: `magic.test.ts fightMagic.test.ts` pass. - [ ] Step 5: commit.

### Task 3: The foes' missiles and blows, and 1985's row flash

**Files:** Modify `web/src/u4/game/foes.ts` (foeTurn, missile, melee, blow, jinxed async; `hurtShown` in
fightShow.ts). Test: `fightShow.test.ts`.

**Interfaces:** `hurtShown(g, view, m, tile, harm): Promise<void>` - row inverted, `tile` (0 none) on the member's
square, Enhanced burst when `harm`, held, row back, `clear`.

- [ ] Step 1: tests: an orc's blow that lands: `tile` 0x4d on the member, `clear`, `row 0`, `row 0` round the
  hurt; turned by armour: 0x4d only; a foe's missile (kind 0x4d from (6,5)) flies square by square to
  the member and the row flashes with the tile on them; a sleep missile 0x47 that misses (Failed.) still flashes; a
  missile stopped by a wall draws no row; Jinx draws 0x4f on the foe struck; rolls unchanged (sleepRulings,
  fightSounds, foes tests pass unchanged).
- [ ] Step 2-5 as above.

### Task 4: The play screen's show, and Retro's active row

**Files:** Modify `web/src/u4/game/play.ts` (combatView.show, panel's Retro row). Test:
`web/tests/u4/fightScreen.test.ts`.

- [ ] Step 1: tests through `U4Play`: in a fight, `show.tile(3, 5, 0x4f)` draws 0x4f at (3,5) and the other squares
  as the last refresh drew them (PC EGA, Retro); `show.row(1)` inverts 192..319 x 16..23 in Retro, 192..311 in
  Enhanced; Retro's panel prints the turn's member's line inverse (and no other).
- [ ] Steps 2-5.

### Task 5: The fight's marks at the end of every refresh (Enhanced's turn marker)

**Files:** Modify `web/src/u4/game/viewArt.ts` (drawSquares' `marks` hook), `play.ts`, `fightShow.ts`
(`fightMarks(g)`), `enhanced.ts` (`turnColour(g, i)`). Test: `fightScreen.test.ts`.

- [ ] Step 1: tests: Enhanced, a member's turn: each refresh draws `marker(x, y, colour)` on them in their panel
  colour (asleep lavender, low red) and the snap target's `aim` (Snap targets on); after an idle refresh still there;
  none in the foes' half; none of the marker in Retro; drawn masked by `g.covers`.
- [ ] Steps 2-5.

### Task 6: Enhanced bursts - a member hurt, a death

**Files:** `fightShow.ts` (fall, hurtShown's burst), `combat.ts` (afterTurn's burning death), `foes.ts`
(fieldOnFoe's death in foesTurn). Test: `fightShow.test.ts`.

- [ ] Step 1: tests (Enhanced, `g.draw.burst` recorded): a foe killed by a blow bursts frames 1, 2, 3, 0 on its
  square after the hit tile, then `clear`; a member hurt bursts once; a member killed bursts again; Retro none;
  `g.random` unchanged.
- [ ] Steps 2-5.

### Task 7: Foes' turns paced

**Files:** `foes.ts` foesTurn; `fightShow.ts stepBeat(n)`. Test: `fightShow.test.ts`.

- [ ] Step 1: tests: with a show, a foe that steps waits `FOE_STEP_MS` (recorded `p.sleep`), one asleep none;
  sixteen foes stepping wait 30 each (480 / 16); without a show no sleep at all.
- [ ] Steps 2-5.

### Task 8: "Auto" on the frame

**Files:** `enhanced.ts` (enhancedBorders' `auto`), `autocombat.ts` (`autoShown(g)`), `play.ts` panel. Test:
`fightScreen.test.ts`.

- [ ] Step 1: tests: enhancedBorders with auto prints "Auto" between caps at columns 9-14 of row 0 and no moon
  glyph; autoShown true in All for any turn and the foes' half, in Allies false on the Avatar's turn, false Off.
- [ ] Steps 2-5.

### Task 9: Victory's cue

**Files:** `web/src/u4/audio/soundMap.ts` (`victory`), `fightShow.ts victoryCue`, `combat.ts startFight`. Test:
`fightShow.test.ts`.

- [ ] Step 1: tests: a fight won in Enhanced with a show pulses the view, plays `victory`, waits VICTORY_MS, unpulses,
  before `g.battle` is put away; fled or Retro: none; the effect map's tests pass.
- [ ] Steps 2-5.

### Task 10: The log

**Files:** `combat.ts` memberTurn (Named.who; `write`), `play.ts` combatView.write. Tests:
`web/tests/u4/fightLog.test.ts`; `keyboardPad.test.ts` (its "Dir: " is now "Attack: ").

- [ ] Step 1: tests with the log laid as play.ts lays it: two members each stepping North: the second's "North"
  never counted on the first's line (no "(x2)" anywhere); one member passing three times: "Pass (x3)" with the
  name's line "(x3)" (as logFold's); a menu attack logs "Attack: East", a snap attack "Attack: East", A then East
  "Attack: East" on one row.
- [ ] Steps 2-5.

### Task 11 (optional): Sleep shown

**Files:** `magic.ts` sleep async, `fightShow.ts sleptShown`. Enhanced: each foe slept pulsed in turn (80 ms).

### Task 12: Docs, checks, browser, review

- [ ] docs/fixing-1985.md: an entry "A fight's feedback (2026-11-23)"; docs/u4-features.md: a line under fights.
- [ ] lint, build, prettier, npm test, test:nodata, fuzz 2000 and the fingerprint identical.
- [ ] Browser verification (Playwright, port 5195) and contact sheets; a fresh opus reviewer on the branch.
