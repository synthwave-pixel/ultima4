# Game and machine settings, new-game presets, and the new menus: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ultima IV's settings split into game settings kept with the character and machine settings kept with the
device; Initiate New Game sets the game settings from a Modern, Story or Classic preset; the menus regrouped into
Audio, Gameplay, Appearance, System and Manage Saves.

**Architecture:** The shared engine (`web/src/game`, `web/src/ui`) is Ultima V's, kept for upstream; its tests
(`web/tests/*.test.ts`) are Ultima V's. Every shared change is a seam Ultima IV turns on from `web/src/u4/main.ts`;
with no seam set, Ultima V behaves exactly as today. `g.options` stays one `Options` object; only where its keys are
read from and written to changes.

**Tech Stack:** TypeScript, Vite, Vitest. Run from `web/`.

**Spec:** `docs/superpowers/specs/2026-12-15-u4-settings-presets-design.md`

## Global Constraints

- Shared files keep Ultima V's behaviour when no seam is set; `npx vitest run tests/settingsMenus.test.ts tests/menuBack.test.ts tests/menucounts.test.ts tests/characters.test.ts tests/transfer.test.ts tests/titleMenus.test.ts tests/saves.test.ts tests/steamSaves.test.ts` (Ultima V's, called "the Ultima V tests" below) stays green after every task that touches a shared file.
- Game keys: `tileSet`, `rules`, `ranged`, `autoAim`, `quickFights`, `autoCombat`, `tiles`, `font`, `dialog`, `scanlines`, `pcScanlines`, `statusLetters`, `smoothMotion`, `dungeonMap`, `dungeonView`, `soundChoice`.
- Machine keys: `input`, `keyboard`, `maxInput`, `autoPause`, `musicLevel`, `effectsLevel`, `batterySaver`.
- `snapTargets` is in neither list: never stored by Ultima IV, always `true` from the defaults, so Snap attacks (`autoAim`) alone decides.
- Storage keys: machine record `ultima4.settings` (`SETTINGS_KEY`), character record `ultima4.char.<id>.settings` (`charKey(id, 'settings')`), last-played mark `ultima4.lastPlayed` (new). Only the character record is a Steam key.
- `U4_DEFAULTS` = the shared `DEFAULTS` plus `ranged: 'u5'`.
- In-game text: plain `'`, no curly quotes. No Ultima IV text quoted in comments or docs.
- TDD: each test watched failing first, then a mutation check of the change it pins.
- Verification per task: the task's tests, the Ultima V tests above where shared files changed, `npx tsc --noEmit -p .`, `npx eslint <changed files>`, `npx prettier --check <changed files>`. Not the full suite.
- Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; stage explicit paths.

## Review Focus

1. A first run with no character: changing Input at the title's Settings writes the machine record only and makes no character record (Task 1 test `first run keeps machine settings without a character`).
2. Storage that refuses reads or writes (a private window): `loadOptions` gives the defaults and `saveOptions` does not throw (Task 1 test `refused storage`).
3. Browsing characters at the title (Journey Onward's list) switches game settings to each character's and leaves machine settings alone (Task 3 test `browsing characters keeps machine settings`).
4. The Pause menu opened over a command's menu: Manage Saves' Load a save is grey with the mid-command note (Task 7 test `load a save is grey mid-command`).
5. An old save or record carrying `snapTargets: false`: snap targeting still follows Snap attacks (Task 2 test `old snapTargets ignored`).

---

### Task 1: The settings split seam (shared `settings.ts`, `storage.ts`)

**Files:**

- Modify: `web/src/game/settings.ts` (`loadOptions`, `saveOptions` near lines 471-494; new exports)
- Modify: `web/src/game/storage.ts` (`deleteCharacter`, lines ~318-325)
- Test: `web/tests/u4/settingsSplit.test.ts`

**Interfaces:**

- Produces, in `settings.ts`:
  - `interface SettingsSplit { game: readonly string[]; machine: readonly string[]; defaults: Options }`
  - `useSettingsSplit(split: SettingsSplit | null): void`, `settingsSplit(): SettingsSplit | null`
  - `holdGameSettings(on: boolean): void` (while on, `saveOptions` writes machine keys only)
  - `gameSettingsOf(o: Partial<Options>): Partial<Options>` (the split's game keys only; all of `o` with no split)
  - `storedGameKeys(): Set<string>` (the game keys the chosen character's record holds)
  - `moveToSplit(): void` (once-only move; marks the machine record `{ split: 1 }`)
- With a split set: `loadOptions()` = `split.defaults` ← the machine record's machine keys ← the chosen character's record's game keys (both through `normaliseOptions`), then `lookOffered`. `saveOptions(o)` writes the machine keys (plus `split: 1`) to `SETTINGS_KEY` and, unless held or no character is chosen, the game keys to `charKey(id, 'settings')`.

- [ ] **Step 1: Write the failing tests** in `web/tests/u4/settingsSplit.test.ts` (use `memoryStore`/`useStore` from `tests/u4/magicHelpers.ts`; a split `{ game: ['tiles','rules'], machine: ['input','musicLevel'], defaults: DEFAULTS }`):
  - `saves each key to its own record`: choose character `a`, set `tiles: 'c64'`, `input: 'letters'`, `saveOptions` → `ultima4.char.a.settings` holds `tiles` and not `input`; `ultima4.settings` holds `input` and not `tiles`.
  - `machine settings are shared, game settings are each character's`: `a` saves `c64`/`letters`; choose `b`, `loadOptions()` → `input: 'letters'`, `tiles: DEFAULTS.tiles`.
  - `first run keeps machine settings without a character`: no character chosen, `saveOptions({...input:'letters'})` → no `char.` key written; machine record has `input`.
  - `held game settings are not written`: `holdGameSettings(true)`, save `tiles: 'c64'` → `a`'s record unchanged, machine keys written; `holdGameSettings(false)` after.
  - `refused storage`: a store whose `getItem`/`setItem` throw → `loadOptions()` equals the split defaults (after `lookOffered`), `saveOptions` does not throw.
  - `moveToSplit takes machine keys from the character in use`: before: `a`'s record `{tiles:'c64', input:'letters'}`, machine record `{input:'controller'}`; after `moveToSplit()` with `a` chosen → machine record `input: 'letters'`, `split: 1`; a second call changes nothing.
  - `deleting the last character keeps the machine record`: with the split, `deleteCharacter('a')` leaves `ultima4.settings` as it was.
  - `no split: as before`: `useSettingsSplit(null)`; `saveOptions` writes the whole object to the chosen character's record, as today.
- [ ] **Step 2: Run them, watch them fail.** `npx vitest run tests/u4/settingsSplit.test.ts` → FAIL (`useSettingsSplit` not exported).
- [ ] **Step 3: Implement** the Interfaces above in `settings.ts`; in `storage.ts deleteCharacter`, skip copying the last character's record into `SETTINGS_KEY` when `settingsSplit()` is set.
- [ ] **Step 4: Run** the task's tests and the Ultima V tests named in Global Constraints → PASS. Mutation check: make `saveOptions` write game keys while held → `held game settings` fails.
- [ ] **Step 5: Commit** `web/src/game/settings.ts web/src/game/storage.ts web/tests/u4/settingsSplit.test.ts`.

### Task 2: Ultima IV turns the split on; saves stop overriding; one snap setting

**Files:**

- Modify: `web/src/u4/game/savedSettings.ts` (rename `SAVED_SETTINGS` → `GAME_SETTINGS`; add `MACHINE_SETTINGS`, `U4_DEFAULTS`; `takeSavedSettings` fills only missing keys)
- Modify: `web/src/u4/main.ts` (before `loadOptions()` at ~line 111: `useSettingsSplit(...)`, `moveToSplit()`)
- Modify: `web/src/u4/game/snap.ts:54` (read `autoAim` only)
- Test: extend `web/tests/u4/savedSettings.test.ts` and `web/tests/u4/snap.test.ts`

**Interfaces:**

- Consumes: Task 1's `useSettingsSplit`, `moveToSplit`, `storedGameKeys`.
- Produces: `GAME_SETTINGS` (exactly the Global Constraints' game keys, in that order), `MACHINE_SETTINGS`, `U4_DEFAULTS: Options & { ranged: Ranged }`, `takeSavedSettings(g, saved)` now taking a save's value only for a game key not in `storedGameKeys()`, writing through `saveOptions` (no machine key ever taken).

- [ ] **Step 1: Failing tests:**
  - `a save never overrides the character's look`: character record `tiles: 'c64'`; restore a save whose `settings.tiles` is `'apple2'` → `g.options.tiles === 'c64'`.
  - `a save fills what the record lacks`: record without `dialog`; save `dialog: 'log'` → `'log'`, and the record now holds it.
  - `a change in play survives quitting without a save`: set `tiles` in play through `saveOptions`, `loadOptions()` again → kept.
  - `game settings list`: `GAME_SETTINGS` equals the Global Constraints list; `snapTargets` in neither list; `U4_DEFAULTS.ranged === 'u5'`.
  - `old snapTargets ignored`: a record and a save with `snapTargets: false`, `autoAim: true` → the snap mark is shown (`snap.ts` marks a target).
- [ ] **Step 2: Watch them fail.** `npx vitest run tests/u4/savedSettings.test.ts tests/u4/snap.test.ts`
- [ ] **Step 3: Implement.** In `u4/main.ts`: `useSettingsSplit({ game: GAME_SETTINGS, machine: MACHINE_SETTINGS, defaults: U4_DEFAULTS })`, then `moveToSplit()`, then the existing `currentCharacter(); g.options = loadOptions()`. Saves keep writing `settingsToSave` over `GAME_SETTINGS`.
- [ ] **Step 4: Pass**, plus `tests/u4/showcase.test.ts`. Mutation: let `takeSavedSettings` take every key → `a save never overrides` fails.
- [ ] **Step 5: Commit.**

### Task 3: The last-played character

**Files:**

- Modify: `web/src/game/characters.ts` (new `LAST_PLAYED_KEY`, `markPlayed`), `web/src/game/storage.ts currentCharacter` (lines ~305-312), `web/src/game/titleMenu.ts` (after `saveCodec().restore(...)` at ~440 and ~487), `web/src/u4/game/title.ts newCharacter` (~line 358)
- Test: `web/tests/u4/lastPlayed.test.ts`

**Interfaces:**

- Produces: `LAST_PLAYED_KEY = storageKey('lastPlayed')`; `markPlayed(id: string): void`; `lastPlayed(): string | null` (null when unset or that character is gone). `currentCharacter()` with none chosen: `lastPlayed()` if set, else the newest save's, as today.

- [ ] **Step 1: Failing tests:**
  - `the opening follows the last played, not the newest save`: `a` saved later than `b`; `markPlayed('b')`; nothing chosen → `currentCharacter() === 'b'`, and `loadOptions().tiles` is `b`'s.
  - `a deleted last-played falls back to the newest save`.
  - `the mark is the machine's`: `isSteamKey(LAST_PLAYED_KEY) === false`; `isSteamKey(charKey('a','settings')) === true`; `isSteamKey(SETTINGS_KEY) === false`.
  - `browsing characters keeps machine settings`: machine `input: 'letters'`; choose `a`, then `b`, `loadOptions()` each → `input` stays `'letters'`, `tiles` each character's.
- [ ] **Step 2: Watch them fail.**
- [ ] **Step 3: Implement**; call `markPlayed` where the title takes up a save and where a new character is made.
- [ ] **Step 4: Pass**, plus the Ultima V tests. Mutation: drop the `lastPlayed()` branch → the first test fails.
- [ ] **Step 5: Commit.**

### Task 4: Import and export under the split (shared `transfer.ts`)

**Files:**

- Modify: `web/src/game/transfer.ts` (export ~84-95; import ~205-247)
- Test: `web/tests/u4/transferSplit.test.ts`

**Interfaces:**

- Consumes: `settingsSplit()`, `gameSettingsOf()`.
- With a split: export writes `gameSettingsOf(...)` only; import's settings are `normaliseOptions(file.settings ?? file.save's own settings)`, game keys only; an added character's record = `loadOptions()` (defaults + machine) ← the file's game keys, never `g.options`; Replace = the namesake's record ← the file's game keys. Without a split: unchanged.

- [ ] **Step 1: Failing tests:** `an added import starts from the defaults and the file, not the character in use` (current `tiles: 'apple2'`, file `rules: 'classic'` only → new record `tiles: U4_DEFAULTS.tiles`, `rules: 'classic'`); `an import with no exported settings takes the save's own`; `export carries game keys only` (no `input`); `replace takes the file's game keys`.
- [ ] **Step 2: Watch them fail.** - [ ] **Step 3: Implement.** - [ ] **Step 4: Pass**, plus the Ultima V tests. Mutation: spread `g.options` back in → the first test fails. - [ ] **Step 5: Commit.**

### Task 5: Presets and the new game's order

**Files:**

- Create: `web/src/u4/game/presets.ts`
- Modify: `web/src/u4/game/newGame.ts` (`askAdventure` ~46-55, the step loop in `newGame` ~171-223), `web/src/u4/game/title.ts newCharacter` (~343-363)
- Test: `web/tests/u4/presets.test.ts`, extend `web/tests/u4/newGame.test.ts`

**Interfaces:**

- Produces: `type Preset = 'modern' | 'story' | 'classic'`; `applyPreset(o: Options, p: Preset): void` (sets every game key: `U4_DEFAULTS`' then the column below); `CLASSIC_FIRST_LOOK: Tiles = 'c64'`; `askClassicLook(g: U4Game): Promise<Tiles | null>` (null on B).
- Columns (spec "The presets"): all three take `U4_DEFAULTS` for `quickFights`, `autoCombat`, `font`, `dungeonMap`, `dungeonView`.
  - modern: `tileSet 'standard'`, `rules 'modern'`, `ranged 'u5'`, `autoAim true`, `tiles 'modern-pc'`, `dialog 'play'`, `scanlines false`, `pcScanlines true`, `smoothMotion true`, `statusLetters false`, `soundChoice 'classical'`.
  - story: as modern but `rules 'story'`, `soundChoice 'ambient'`.
  - classic: `tileSet 'original'`, `rules 'classic'`, `ranged 'u4'`, `autoAim false`, `tiles` asked, `dialog 'log'`, `scanlines true`, `pcScanlines true`, `smoothMotion false`, `statusLetters true`, `soundChoice 'upgrade'`.
- New-game steps: `'name' | 'address' | 'adventure' | 'look' | 'appearance'`. B at adventure → address; B at look → adventure; B at the mirror → adventure. `askAdventure` returns the preset or null on B, and applies it.
- The Look list: `looksOffered('original')`, each with its Look-line note, `CLASSIC_FIRST_LOOK` first-highlighted.
- `title.ts newCharacter`: `holdGameSettings(true)` before `newGame`, `false` in `finally`; made → `chooseCharacter(newCharacter())`, `markPlayed(id)`, `saveOptions`; not made → `g.options = loadOptions()`, `g.hooks.applyOptions?.(g.options)`.

- [ ] **Step 1: Failing tests:** `each preset sets exactly its column` (all 16 game keys, three presets); `Classic asks the look with C64 first and offers Retro's looks`; `B at Thine Adventure goes back to Lady/Sir`; `B at the Look goes back to Thine Adventure`; `Classic never reaches the mirror`; `abandoning a new game leaves the previous character's record unchanged and no new character`; `a new character never takes the previous character's settings`.
- [ ] **Step 2: Watch them fail.** - [ ] **Step 3: Implement.** - [ ] **Step 4: Pass**, plus `tests/u4/title.test.ts tests/u4/mirror.test.ts`. Mutation: Story's `soundChoice` to `'classical'` → the preset test fails. - [ ] **Step 5: Commit.**

### Task 6: The Apple looks always have scanlines

**Files:**

- Modify: `web/src/game/settings.ts` (new seam), `web/src/ui/pageHooks.ts:349`, `web/src/game/menu.ts` Scanlines line (~1263-1268), `web/src/u4/main.ts`
- Test: `web/tests/u4/appleScanlines.test.ts`

**Interfaces:**

- Produces: `useAlwaysScanlines(looks: readonly Tiles[]): void`; `scanlinesOn(o: Options): boolean` (true for a listed look, else today's `tileSet === 'standard' ? scanlines : pcScanlines`). Ultima IV sets `['apple2', 'apple2e', 'apple2c']`.
- The Scanlines line under a listed look: label `Scanlines: On`, note `The Apple looks always have scanlines.`, its act changes nothing.

- [ ] **Step 1: Failing tests:** `an Apple look draws scanlines with both settings off` (each of the three, both interfaces); `another look follows the player's own`; `the line shows On and does nothing under an Apple look, the stored values untouched`.
- [ ] **Step 2-5** as above; mutation: drop `apple2e` from the list → the first test fails.

### Task 7: The menus

**Files:**

- Modify: `web/src/game/menu.ts` (export line builders; seams), `web/src/game/titleMenu.ts` (case `0x53`, ~line 494), `web/src/game/characterMenu.ts` (Manage Saves' list, ~line 22), `web/src/game/gameCore.ts` (`GameHooks`)
- Create: `web/src/u4/game/settingsLists.ts`
- Modify: `web/src/u4/game/pause.ts` (lines ~112-180), `web/src/u4/main.ts` (hooks)
- Test: `web/tests/u4/settingsLists.test.ts`, extend `web/tests/u4/pause.test.ts` and `web/tests/u4/pauseOverMenu.test.ts`

**Interfaces:**

- `menu.ts` exports (each today's line, unchanged words): `soundLine`, `musicLine`, `effectsLevelLine`, `batterySaverLine`, `interfaceLine` (with its Retro-under-Remastered question), `inputLines`, `autoPauseLine`, `rulesLine`, `snapAttacksLine`, `maxInputLine`, `quickFightsLine`, `editionLines`, `optionsMenu`; `gameplayLines`/`settingLines` rebuilt from them, Ultima V's lists unchanged.
- `GameHooks` gains `titleSettings?: () => Promise<number>` (titleMenu's `0x53` calls it in place of `settingsMenu(g, true)` where set) and `manageSavesLines?: () => Setting[]` (appended to the title's Manage Saves).
- `settingsLists.ts`: `u4GameplayLines(g)` = Back, Rules, Auto combat (`AUTO_COMBAT_NAMES`, `AUTO_COMBAT_NOTES`, `setAutoCombat` from `u4/game/autocombat.ts`, as `pause.ts` uses today), Quick fights, Ranged (`rangedLine`), Snap attacks (note adds that it also marks the target; no Snap targets line); `u4AppearanceLines(g)` = Back, Interface, then `appearanceLines(g)` without its Back; `systemLines(g)` = Back, Input and Keyboard (as today, only after a keyboard press), Max input, Auto Pause, Battery saver; `manageSavesLines(g, at)` = Back, Load a save (moved from `pause.ts`, its mid-command grey kept), Export, Import, `editionLines`; `titleSettingsLines(g)` = Back, Audio (Music level and Sound FX level only), System. Each list opened through `optionsMenu`.
- Pause menu: Resume, Party order, Audio, Gameplay, Appearance, System, Manage Saves, Cheats, Save game, Save and quit. Appearance's close lays the screen out again where the interface changed (`settings(...)` already compares `screenOf`).
- `u4/main.ts`: `g.hooks.titleSettings`, `g.hooks.manageSavesLines = () => editionLines(g)`; `g.hooks.gameplayLines` no longer set.

- [ ] **Step 1: Failing tests:** each list's labels in order (spec "The menus"); `the title's Settings holds Audio's two levels and System only`; `the Pause menu has no Auto combat or Load a save line`; `load a save is grey mid-command`; `Retro under Remastered in Appearance asks and changes to PC EGA`; `the title's Manage Saves ends with the edition lines`; `Ultima V's Settings and Gameplay are unchanged` (labels as today with no hooks).
- [ ] **Step 2-5** as above, plus the Ultima V menu tests; mutation: put Auto combat back on the Pause menu → its test fails.

### Task 8: Docs, upstream notes, and the game checked in the browser

**Files:**

- Modify: `README.md` (settings and new-game sections), `docs/features.md` (where it names the Settings lists), `docs/developer-notes.md` (the split and presets, a paragraph)
- Create: `docs/upstream-settings-split-notes.md` (the seams of Tasks 1, 3, 4, 6, 7 in the format of `docs/upstream-u4-sound-seams-notes.md`; no PR made)

- [ ] **Step 1:** Write the docs; `npx prettier --check` them.
- [ ] **Step 2:** On the worktree's server (https 5292), with audio muted: a new game each way (Modern, Story, Classic with Apple //e) — the presets shown in the menus, the Apple's scanlines on; the title's Settings shows Audio's levels and System only; change the Look in play, quit without saving, reload → kept; the opening in the last-played character's look.
- [ ] **Step 3: Commit**, then fast-forward main from the worktree branch.
