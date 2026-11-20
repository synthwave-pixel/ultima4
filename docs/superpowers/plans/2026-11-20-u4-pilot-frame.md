# Plan 12a: the pilot's frame (Ultima IV) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ultima IV's Cheats page with Ultima V's two tiers and UX, a browser console bot for Ultima IV in
`web/tools/pilot/u4/`, and the first stretch (the title to Britannia in Modern) played by it through Playwright.

**Architecture:** The Cheats page stays in `web/src/u4/game/cheats.ts`: a `Cheat` list per tier (`CHEATS`,
`DEV_CHEATS`), `cheatsFor(g, dev)`, and `cheatsMenu` with Ultima V's red development lines and Konami code (shared
`devMode.ts`, `konami.ts`, `menu.ts` `choose`, by import). Ultima IV's play loop is state-driven, so a cheat that
moves the party sets the state (location, square, town or dungeon loaded) and the loop takes it up on its next round;
no `Relocate` is thrown. The bot is one console script, `bot.js`, evaluated in the dev server's page: keydown/keyup
pairs of the keyboard-as-controller keys, `window.u4` read for planning, Ultima IV's modules imported for reading
only (`walkable`, `localSave.read`), a run log kept in localStorage.

**Tech Stack:** TypeScript, Vitest (headless pad tests on `FakePlatform`), plain browser JavaScript for the bot,
Playwright (the session's MCP browser tools) to drive the dev server's page.

**Spec:** `docs/superpowers/specs/2026-11-17-ultima4-port-design.md` (order of work step 12) and
`docs/u4-walkthrough-audit.md` section 11 (binding: the owner's answers and the revised split's 12a).

## Global Constraints

- Shared files (outside `web/src/u4`, `web/tests/u4`, `docs`, `web/tools/sim`, and new Ultima IV-only files or
  folders) do not change. `web/tools/pilot/bot.js`, `extra.js`, `shots.mjs`, `README.md` are upstream: left alone.
- Never ship Ultima IV's text or art: every name a cheat or the bot shows is read from the player's files
  (`g.data.exe.placeNames`, `names.slice(151, 159)`, `reagentNames`). Nothing from `gamedata/walkthroughs` goes in.
- Controller-first: every cheat's prompt is a menu (`choose`), reachable by pad alone; tests press pad keys only.
- The players' tier is always offered; the development tier only when `devMode()` is on, its lines `Colour.brightRed`.
- The bot presses only the controller's keys (as a keyboard read as a controller) and never writes `window.u4`.
- Checks from `web/`: `npm run -s lint`, `npm run -s build`, `npx prettier --check src tests tools`, `npm test`,
  `npm run -s test:nodata`, `node --import ./tools/node-ts.mjs tools/sim/u4fuzz.ts fights=2000` ("0 with faults").
- Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Rulings (recorded here and in the report)

1. **No karma cost for the players' tier.** Ultima V charges its Modern karma's separate Deeds pool; Ultima IV's
   Modern has no such pool, only the eight virtues the quest is made of. Cost if wrong: a `penalty` field and a
   charge later; nothing else changes.
2. **Nightshade and mandrake go in the development tier** ("Nightshade, mandrake"): they are found, not bought, by the
   new moons at their squares - a stretch of the quest. The players' Reagents give the buyable six, 30 more each.
3. **Renew virtue becomes "Raise a virtue..."** in the development tier: a virtue (or all eight) chosen from the files'
   names; each pick raises it one step - to 99 (ready for its shrine), then from 99 to 0 (elevated, an Eighth of
   Avatarhood).
4. **Go to...** offers the 31 places with a square of their own (Spirituality's shrine shares Humility's square in
   AVATAR.EXE's table and is reached by the moongates: left off). Castles, towns, villages and shrines: the party on
   foot on the place's square in Britannia, to Enter as a player would. The seven dungeons: gone into at level 1 (as
   Ultima V's Go to). The Abyss: its mouth (its way in, the bell, book and candle, is a stretch of its own).
5. **A craft is left where it stood** when a cheat moves the party (Return to castle, Go to): put in Britannia's table
   at the party's square (or at the place's door, from inside), as X-it leaves it; the party arrives on foot.
6. **Return to castle** puts the party where Lord British's raising does (his castle's second floor, by him), alive
   and as it was: nothing taken, nothing given.
7. **Slay every foe and Auto kill earn nothing**: no experience, and the victory's valor (and a room's) not paid
   (`Battle.cheated`), as Ultima V's `cheatedFight`. Lord British, whom no blow kills, is simply gone.
8. **Spot-run starters** in the development tier: "The quest's items" (runes, stones, bell, book, candle, horn, wheel,
   skull, the key's three parts), "Mystic arms" (eight of each, as Search gives them), "The companions" (a party of
   eight, PARTY.NEW's), "A ship" (aboard one on the water beside the party). Not given: words (Add word is the way),
   the moons, the balloon.
9. **The bot's A in the name question is Enter**: the name question takes a keyboard's letters as typed (its own
   rule, `characterQuestions.ts`), so the letter Z would type; Enter is A there in controller input. Arrow keys for
   the d-pad everywhere (the questions read arrows as typed too); Z for A, X for B, Escape for Start elsewhere.

## Review Focus

1. A cheat that moves the party from inside a dungeon or town: the loop must take the new place up (no stale dungeon,
   town, or Britannia window) - tested for Exit dungeon, Return to castle from a dungeon, Go to from a town.
2. A cheat opened mid-fight from a member's turn: Full restore and Slay every foe apply; the moving cheats are not
   offered (`available` false in a fight) - tested.
3. Dev mode off: none of the red lines is offered, and the Konami code turns them on in the Cheats list only - tested.
4. Caps: gold 9999, food 9999 rations (999900), gems/keys/torches/reagents/mixtures 99 - tested at the cap.
5. The bot left idle: a synthetic keydown without keyup is a held key that repeats (`ui/holds.ts`) - the bot always
   sends the pair (checked in the run: no drift while it waits).

---

### Task 1: The Cheats page's frame and the players' tier

**Files:**
- Modify: `web/src/u4/game/cheats.ts` (rewrite: keeps `addWord`)
- Modify: `web/src/u4/game/pause.ts` (the Cheats line's note)
- Test: `web/tests/u4/cheats.test.ts`

**Interfaces:**
- Produces: `interface Cheat { label: string; available(g: U4Game): boolean; apply(g: U4Game): Promise<string> | string }`;
  `CHEATS: Cheat[]`; `DEV_CHEATS: Cheat[]` (Task 2 fills it); `cheatsFor(g: U4Game, dev: boolean): Cheat[]`;
  `cheatsMenu(g: U4Game): Promise<void>`; `addWord(g, typed): string` (unchanged); `leaveCraft(g: U4Game): void`;
  `toCastle(g: U4Game): void`.

- [ ] **Step 1: Write the failing tests** in `cheats.test.ts` (`describe('the players’ cheats')`):
  - the Cheats list by pad (`script(g, p, [Pad.Start, 'Cheats', Pad.B, Pad.B])`) with `setDevMode(false)` is exactly
    `['Full restore', 'Return to castle', 'Gold +500', 'Food +100', 'Gems, keys, torches', 'Reagents', 'Add word']`.
  - Full restore: a party of 3 (one 'D' at 0 hp, one 'P', one 'S'), all 'G' at `maxHp`, mp at `manaCap(cls, int)`; in a
    fight (`field`) the member's hp full and status 'G'.
  - Gold +500 from 9800 is 9999; Food +100 adds 10000 and stops at 999900; Gems, keys, torches +10 each, 99 at most;
    Reagents: the first six +30 (99 at most), nightshade and mandrake (6, 7) unchanged.
  - Return to castle from Britannia on a ship: location 1, `g.town.floor === 2`, square (0x13, 0x08), out (0x56, 0x6c),
    on foot, a ship (0x10-0x13) left in `g.outMonsters` at the old square; gold, food, arms unchanged. From a
    dungeon (`inDungeon`): `g.dungeon === null`, location 1. Not offered in a fight.
  - Add word by pad, as today (keep the existing tests, with the list now longer).
  - Each by pad through the Pause menu once (`[Pad.Start, 'Cheats', 'Gold +500', Pad.A, Pad.B, Pad.B]`): the answer's
    box shown (`Gold: 700.`), the Pause menu back after B.
- [ ] **Step 2: Run them, see them fail:** `npx vitest run --mode u4 tests/u4/cheats.test.ts` (expect failures on labels).
- [ ] **Step 3: Implement** the `Cheat` list, `cheatsFor`, `cheatsMenu` (Ultima V's: `g.choiceSeen` feeds `Konami` on
  the list titled 'Cheats' alone while `devMode()` is off; done: `enableDevMode()`, "Dev cheats enabled - CAN BREAK
  YOUR GAME!" in the log, the list again; development lines `Colour.brightRed`; the answer by `showText(g, 'Cheats',
  wrap(said))`). Add word's apply asks the letter picker as today. `toCastle` is `death.ts raised`'s placing without the
  death: `outMonsters` kept from Britannia, `g.dungeon = null`, `load(g, 'LCB_2', 2)`, the square and way out.
  `leaveCraft` follows `move.ts` C_4164 (first free of slots 31..8 of Britannia's table, else a random one 16-31).
  Pause note: "Help with the grind; with the development cheats on, shortcuts in red."
- [ ] **Step 4: Run them, see them pass;** run `tests/u4/pause.test.ts` too.
- [ ] **Step 5: Commit** "Plan 12a: Ultima IV's Cheats page takes Ultima V's two tiers - the players' ...".

### Task 2: The development tier

**Files:**
- Modify: `web/src/u4/game/cheats.ts`, `web/src/u4/game/game.ts` (`autoKill = false`), `web/src/u4/game/battle.ts`
  (`cheated?: boolean` on `Battle`), `web/src/u4/game/combat.ts` (Auto kill at each member's turn; no valor for a
  cheated fight or room)
- Test: `web/tests/u4/cheats.test.ts`

**Interfaces:**
- Consumes: Task 1's `Cheat`, `leaveCraft`, `cheatsFor`.
- Produces: `slayFoes(g: U4Game): number` (every foe gone, `b.cheated = true`, the count); `U4Game.autoKill`.

- [ ] **Step 1: Write the failing tests** (`describe('the development cheats')`):
  - with `setDevMode(true)` the list in Britannia is the players' seven then `['Raise every level', 'Auto kill: Off',
    'Mix 10 of every spell', 'Nightshade, mandrake', "The quest's items", 'Mystic arms', 'The companions', 'Raise a
    virtue...', 'Go to...']` (+ 'A ship' only beside water, 'Exit dungeon' only below, 'Slay every foe' only in a
    fight); with `setDevMode(false)` none of them; their `colour` is `Colour.brightRed` (read from the menu's items:
    test through `cheatsFor` and `DEV_CHEATS.includes`).
  - the Konami code by pad at the Cheats list (`K.Up, K.Up, K.Down, K.Down, K.Left, K.Right, K.Left, K.Right, Pad.B,
    Pad.A`) with dev mode off turns it on and the list shown again has 'Go to...'; the B of the code does not close it.
  - Raise every level: a member at maxHp 100, xp 0 is level 2 (maxHp 200, xp >= 100); one at 800 unchanged.
  - Exit dungeon (from `inDungeon(DECEIT)`, by the play loop: `[Pad.Start, 'Cheats', 'Exit dungeon', Pad.A, Pad.B,
    Pad.B]` then out of keys): location 0, at Deceit's square, `g.dungeon === null`.
  - Auto kill: On, then a fight (`field` with two orcs) played by `fight()`: won with no Exp. said, no karma change.
  - Slay every foe in a fight: all foes null, `b.cheated`, `endFight` says Victory! and valor unchanged.
  - Mix 10: every one of the 26 mixtures +10, 99 at most. Nightshade, mandrake: reagents 6 and 7 +30.
  - The quest's items: `runes === 0xff`, `stones === 0xff`, items bits skull, candle, book, bell, keyC, keyL, keyT,
    horn, wheel set (castSkull and the used bits not).
  - Mystic arms: `weapons[15] === 8`, `armours[7] === 8`. The companions: `size === 8`, members 1-7 PARTY.NEW's.
  - Raise a virtue...: Valor at 50 -> 99 -> 0 (two picks), 'All eight' raises each one step.
  - Go to... Moonglow from a town (Britain): location 0, at Moonglow's square, `g.town === null`; Despise: location
    0x12, `g.dungeon` loaded, level 0; the Abyss: its mouth; the list has 31 places, no second Humility.
  - A ship: beside water on foot, aboard a ship on the water square, hull 50.
- [ ] **Step 2: Run them, see them fail.**
- [ ] **Step 3: Implement** each cheat (Rulings 2-8). Auto kill in `combat.ts fight()`: before each member's turn,
  `if (g.autoKill && devMode()) slayFoes(g)`; `endFight` and `roomLeft` skip their valor when `b.cheated`.
- [ ] **Step 4: Run them, see them pass;** then the whole `--mode u4` suite.
- [ ] **Step 5: Commit** "Plan 12a: the development tier ...".

### Task 3: The bot's frame

**Files:**
- Create: `web/tools/pilot/u4/bot.js`, `web/tools/pilot/u4/README.md`

**Interfaces (the console's `bot`):**
- `bot.key(name)` one press (keydown then keyup): `'up' 'down' 'left' 'right' 'A' 'B' 'Start' 'Enter'`.
- `bot.ready(ms)` waits for the game to wait (`screen.waiter`), `bot.press(...names)`, `bot.menu()` the menu shown,
  `bot.pick(re | index)` moves the bar by the d-pad (two columns across) and presses A, `bot.closeMenus()`.
- `bot.newGame({ lady, rules, reading, cards })` from the title to the first prompt in Britannia (the name suggested,
  the address, the mirror's Done, Thine Adventure by label, the story read through, The Reading by label, the
  cards' answers by the d-pad and A, the farewell, Journey Onward).
- `bot.journeyOnward()` (the title's first line, a saved game taken up), `bot.save()` (Pause, Save game),
  `bot.quit()` (Pause, Save and quit: the page reloads), `bot.keep(name)` (the saved game's text, from
  `localSave.read()`, kept in the log and returned).
- `bot.cheat(label, ...then)` Pause, Cheats, the line, then each further menu's line; the answer read and closed.
- `bot.path(x, y)` / `bot.walk(x, y, { budget })` BFS over Britannia's 256x256 (wrapping) or the place's 32x32 by
  `walkable` (`/src/u4/game/move.ts`), creatures as walls, one arrow per step, replanned each step; a fight met is
  played by `bot.fight()` (Auto combat All, set from the Pause line by pad; where it hands back, snap attack, else
  Pass).
- `bot.shot(name)` posts the canvas's PNG to `web/tools/pilot/shots.mjs` (port 5198).
- `bot.log` the run's record: `{ keys, moves, fights, deaths, karma: {virtue: n}, words: [], events: [] }`, updated
  after every press (fights by `g.battle` appearing, deaths by Lord British's raising's marks, words by
  `g.words.all()` growing), kept in localStorage `pilot.u4.log`; `bot.report()` prints it.

- [ ] **Step 1:** Write `bot.js` (a `/* global */` line for the browser's globals: the shared eslint config gives
  them only to `tools/pilot/*.js`).
- [ ] **Step 2:** Write `README.md` in the style of Ultima V's: how to load it, each call, the key rule, the log.
- [ ] **Step 3:** `npx eslint tools/pilot/u4` and `npx prettier --check tools` clean.
- [ ] **Step 4: Commit** "Plan 12a: Ultima IV's pilot ...".

### Task 4: The first stretch, played

- [ ] **Step 1:** `npx vite --port 5191` in `web/`; `node tools/pilot/shots.mjs`; Playwright opens
  `http://localhost:5191/?autoscan=true` (a fresh profile: no save).
- [ ] **Step 2:** Evaluate the bot; `await bot.newGame({ rules: /^Modern/, reading: 'cards' })`; `bot.shot` at the
  cards and in Britannia; then a spot check of the frame: `bot.cheat('Gold +500')`, `bot.walk` a few squares toward the
  virtue's town, `bot.save()`, the report.
- [ ] **Step 3:** Every bug found: a headless test in `web/tests/u4/`, the fix in every mode, a row in
  `docs/fixing-1985.md` if it is 1985's. Screenshots copied to the scratchpad.

### Task 5: The record, the checks, the review

- [ ] **Step 1:** `docs/developer-notes.md`: "The pilot (Ultima IV)" paragraph after "The pilot"; Ultima IV's
  development cheats beside Ultima V's list.
- [ ] **Step 2:** All the checks of Global Constraints; long output to files, tails read.
- [ ] **Step 3:** Whole-branch review by an opus reviewer subagent; its fixes; checks again; commit.
