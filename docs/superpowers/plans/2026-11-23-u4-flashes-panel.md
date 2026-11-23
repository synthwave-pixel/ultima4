# Ultima IV Flashes, Prompt and Panel Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Batch 3 of the UX-polish pass: in Enhanced, Ultima V's short pulse in place of 1985's long inverted wash
(spells, healer, Lord British, gates), Ultima V's moongate (the party fades into the gate, the gate sinks), the
frame-coloured prompt cap and turning cursor, the gem map's whole-cell marker, the party panel's spacing and plain
numbers, the moons spaced out, sailing lines that fold with their meaning, and the log's blank lines looked at.

**Architecture:** Ultima IV's own modules only. `sounding.ts` grows one `flash` (Enhanced: `draw.pulse` 100 ms, or a
100 ms inversion where the look has no pulse; Retro: 1985's inversion for the whole sound) that `warble` and the two
inline gate/avatarhood inversions use, and a `gateSinks` for Enhanced's moongate driven by `moveSounds` through a new
optional `gate` hook the play screen supplies. The prompt goes through one `printPrompt(g)` in `enhanced.ts`, used by
play.ts and dungeonPlay.ts; `promptKey` gains the turning cursor in Enhanced. Panel and borders change in
`enhanced.ts`; the gem map in `peer.ts`; sailing words in `move.ts` (Enhanced only via a `MoveWorld.plain?` flag).

**Tech Stack:** TypeScript, vitest; the shared engine (web/src/game, web/src/ui) used, never changed.

**Spec:** the owner's brief for batch 3 (items 1-8) as relayed in this session; the review's shots in the scratchpad's
review-explore/shots and review-look/shots; Ultima V's main at the scratchpad's u5ref (read only).

## Global Constraints

- Change only web/src/u4, web/tests/u4, docs (not docs/features.md), web/tools/sim, web/tools/pilot/u4. Every other file under web/src is shared and stays byte-identical.
- No change to rules, RNG or the order of rolls: `node --import ./tools/node-ts.mjs tools/sim/u4fuzz.ts fights=2000` (from web/), stdout only, byte-identical to the baseline captured before any change (`2000 fights, 0 with faults`).
- Controller first: nothing new needs a keyboard.
- No 1985 content (text or art) in source or docs.
- Deterministic tests. Retro keeps 1985 exactly wherever an item is Enhanced only (items 1, 2, 3, 4's numbers, 6, 7).
- Commits local only; messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Never add the symlinks.

## Rulings made up front

- **Flash length.** Enhanced: 100 ms (Ultima V's SPELL_FLASH_MS), the sound started first and awaited after, so it keeps
  its full length and what follows waits for it as before. Where the Draw has no `pulse` (a look without one; the
  tests' FakePlatform), a 100 ms inversion, as Ultima V's castEffect falls back.
- **Every inversion of the view about a sound is treated alike:** `warble`'s five callers (spells, healer, Lord
  British's heal, raise and level-ups), the full moons' gate to the Shrine of Spirituality (play.ts) and partial
  Avatarhood (shrine.ts). Retro keeps each exactly.
- **The moongate in Enhanced.** At the gate left: the view drawn with the party on the gate's square (the play screen
  redraws centred there, the position put back at once - drawing only, no roll), the gate's tile revealed over the
  party pixel by pixel (Draw.revealStep, Ultima V's reveal pace: 8 steps a tick), then the gate sinking (Remastered:
  `draw.moongate(rows, 'grass', 5, 5)` 15 to 1, two ticks each, as Ultima V; another look: Ultima IV's own rising
  tiles 0x42, 0x41, 0x40, then grass, four ticks each). The gate's sound plays meanwhile and is awaited. At the gate
  reached: the view drawn there, the second sound with a 100 ms pulse. Travel and its moment unchanged.
- **The cursor** turns at the command prompt and the fight's (every `promptKey` but Ztats'), Enhanced only; erased only
  if drawn (no stray space in a log that never idled).
- **Sailing words (item 6), Enhanced only:** a ship's sail says its way alone, as a step does and as Ultima V's ship
  does ("South"); "Slow progress!" becomes "Slowed!" (fits with a two-digit count). Retro keeps 1985's words.
- **F/G gap (item 4):** no room - the box is nine text rows, eight members and the food line, the band under it and the
  log under that; noted, not done.
- **Moons (item 5):** eight cells centred on the view, cap, space, Trammel, two spaces, Felucca, space, cap (cells 8-15,
  as the bottom border's "Wind:" line and "Auto").

## Review Focus

- A gate stepped into in a town or with the effects off: no hang, the sound skipped, the animation still short.
- An eighth member with a long name and a three-digit maximum: at least one space before the hit points; a weighed mark (magic "50/60") still fits.
- The prompt still standing after a menu backed out of: no second cap, no cursor left behind.
- Sailing against the wind for ten moves: the folded line still reads "Slowed! (x10)".
- Retro screens: the inversion, the white arrow, the column flash, zero-padded numbers, 1985's words.

---

### Task 1: Short flashes (item 1, all callers)

**Files:** Modify `web/src/u4/game/sounding.ts`, `web/src/u4/game/play.ts` (shrine gate), `web/src/u4/game/shrine.ts`
(Avatarhood). Test: `web/tests/u4/flashes.test.ts`; update the 1985 expectations in `worldSounds.test.ts`,
`magicSounds.test.ts` (and any other) to set `g.options.tileSet = 'original'`.

**Interfaces:** Produces `flash(g: U4Game, sound: () => Promise<void>): Promise<void>` (sounding.ts) - Retro: invert,
await sound, invert; Enhanced: start sound, pulse (or invert) 100 ms, unpulse, await sound. `warble` uses it.

- [ ] Tests: Enhanced `warble` records `pulse`, `unpulse` around 100 ms of sleep and the sound in full (drawn order
  `['sound warble', 'pulse', 'sleep 100', 'unpulse']`), no invert; Enhanced without `pulse` inverts twice around
  `sleep 100`; Retro `['invert', 'sound warble', 'invert']`; the healer, Lord British's level-up and the shrine gate in
  Enhanced never invert for longer than one sleep of 100 ms.
- [ ] Run, see them fail; implement; run the u4 suite's sound tests; commit.

### Task 2: The moongate in Enhanced (item 1)

**Files:** Modify `sounding.ts` (`moveSounds(g, asked, redraw, gate?)`), `play.ts` (supplies `gate`: redraw at the
gate's square). Test: `flashes.test.ts`.

**Interfaces:** `moveSounds(g, asked, redraw, gate?: () => [number, number] | null)` where `gate()` draws the view
centred on the gate left and returns its view cell (always [5, 5]) or null (no Enhanced gate: 1985's warbles).
`gateSinks(g: U4Game): Promise<void>` draws the reveal and the sinking at view cell (5, 5).

- [ ] Tests: Enhanced: `revealStep` called 256 times on cell (5,5) with the gate's art tile, then `moongate` rows 15..1
  (Remastered) or `tile` 0x42, 0x41, 0x40, grass (PC EGA); the sound 'moongate' twice; `redraw` between; no invert.
  Retro: unchanged sequence (the existing test). A U4Play test: stepping into the open gate in Enhanced leaves the
  party at the far gate, `near` as before, and no `g.random` call more than Retro's.
- [ ] Run, fail; implement; pass; commit.

### Task 3: The prompt cap and cursor (item 2)

**Files:** Modify `enhanced.ts` (`printPrompt(g)`), `play.ts` and `dungeonPlay.ts` (use it), `keyboardPad.ts`
(`promptKey(g, idle, cursor = true)`; Ztats passes false). Test: `web/tests/u4/promptCap.test.ts`; update tests that
find the prompt by 0x10 in Enhanced (logFold, logLines, logWidth, pause, prompt) to find either prompt.

**Interfaces:** `printPrompt(g: U4Game): void` - Enhanced: the blue cap (`text.printCap(2)` in blue, as `cap`); Retro:
U4_OWN's 0x10. `PROMPT_CHARS` not exported: tests use a helper of their own.

- [ ] Tests: Enhanced prompt cell at column 24 has `cap === 2` and the code 2; Retro has 0x10 in font 2; promptKey in
  Enhanced prints glyphs 5,6,7,8,5 on successive idles without moving the cursor and a space on the key; Retro prints
  none; no space printed when no idle ran.
- [ ] Run, fail; implement; fix the tests that read 0x10; pass; commit.

### Task 4: Party panel spacing and plain numbers (item 4)

**Files:** Modify `enhanced.ts` (`memberLine`, `enhancedPanel`). Test: `web/tests/u4/enhanced.test.ts`.

- [ ] Tests: "Geoffrey" 600/600 reads `Geoffrey    600` (one space at least, the most dropped); "Iolo" 600/600 keeps
  `/600`; food 90 gold 3127 reads `F:90     G:3127` (gold ending at the line's end); aboard ship `SHP:5` plain; Retro's
  panel still `F:0090` and `G:3127`.
- [ ] Run, fail; implement; pass; commit.

### Task 5: The gem map's marker (item 3)

**Files:** Modify `peer.ts` (`showVision`). Test: `web/tests/u4/peer.test.ts`.

- [ ] Tests: Enhanced: the first flash inverts the whole cell (x1..x1+3, y1..y1+3), then every fourth idle again;
  Retro: one column at a time as before.
- [ ] Run, fail; implement; pass; commit.

### Task 6: The moons spaced (item 5)

**Files:** Modify `enhanced.ts` (`enhancedBorders`). Test: `enhanced.test.ts`.

- [ ] Tests: top border cells 8-15 read cap, space, Trammel, space, space, Felucca, space, cap; "Auto" still at 9-14;
  the dungeon's `L1` unchanged; the area cleared covers cells 5-18 either way.
- [ ] Run, fail; implement; pass; commit.

### Task 7: Sailing lines that fold (item 6)

**Files:** Modify `move.ts` (`MoveWorld.plain?: boolean` - Enhanced's words), `play.ts` (supplies it). Test:
`web/tests/u4/logFold.test.ts`.

- [ ] Tests: in Enhanced, three sails south against the wind fold to `South (x3)` / `Slowed! (x3)`; ten to
  `Slowed! (x10)`; in Retro, `Sail South!` and `Slow progress!` as 1985's.
- [ ] Run, fail; implement; pass; commit.

### Task 8: Log space (item 7, look first)

- [ ] Look at Ultima V on 5192 (entering a town, a fight's start, the autosave note) beside Ultima IV on 5197; trim
  in Enhanced only what Ultima V trims too, with a test per trim in `logLines.test.ts`; Retro unchanged. Record the
  ruling either way.

### Task 9: The sea's seam (item 8, report)

- [ ] Zoom both ports at a deep/shallow edge; decide upstream or U4-only; fix only if U4-only and in U4's code.

### Task 10: Browser check, docs, all checks, review

- [ ] Own dev server on 5197, headless chromium on 9344; frames before/after of the moongate, a spell, the prompt,
  the panel, the gem map, the moons, sailing; Enhanced/Remastered and Retro/PC EGA; contact sheets to the scratchpad's
  flash-fix.
- [ ] Docs: "Flashes, prompt and panel (2026-11-23)" in docs/u4-features.md and docs/fixing-1985.md as fits.
- [ ] lint, build, prettier, npm test, test:nodata, the fuzz byte-identical. Final opus review; fix Critical/Important.
