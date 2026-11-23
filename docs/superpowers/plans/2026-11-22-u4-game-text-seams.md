# Game-text seams (ultima5) and Ultima IV's own settings words - Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ultima V's wording no longer shows through the engine's shared code in Ultima IV's builds: macOS Sync's
messages, the Settings notes and the service worker's cache names come from the game.

**Architecture:** Part 1 is one ultima5 pull request (branch `game-text-seams`, worktree
`ultima5/.claude/worktrees/game-text-seams`) adding game-neutral seams with Ultima V's text and behaviour as the
default; Part 2 merges it into this repository and supplies Ultima IV's words through the seams, in `web/src/u4` only.
The settings seam follows the existing `useAudioWords` / `useLooks(…, ownNotes)` pattern (settings.ts): a game's entry
sets a partial table, menu.ts reads it before Ultima V's.

**Tech Stack:** TypeScript, Vite 7 + vite-plugin-pwa (Workbox generateSW), vitest.

**Spec:** the task brief (game-text seams, Parts 1 and 2).

## Global Constraints

- Ultima V's text and behaviour stay identical (but for the Scanlines note, which overflowed: a U5 bug, fixed).
- Ultima V's service-worker cache names stay as they are (`music`), so its players' kept tunes are kept.
- No Ultima IV original game text in notes: our own words. Nothing of the private walkthroughs.
- A note fits the note box: `wrap(note).length <= 4` (menu.ts NOTE_ROWS 4, WIDTH 21).
- Stay out of the other builder's files (journal, cheats, Stats pause, log).
- Commit messages end `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

- A game that sets only some words: the rest fall back to Ultima V's (seam test covers partial tables).
- `useSettingWords(null)` restores Ultima V's (tests run in one process; U4 tests must not leak into U5's project - they
  run in separate vitest projects, but the seam test resets anyway).
- Ultima V's tests inside this repository see `tests/brand.ultima5.ts` in brand.ts's place: the new brand exports must
  be mirrored there or those tests break.
- The music route's pattern must not catch the other game's folder (`/music/` vs `/u4music/`).
- U4's built sw.js: one music cache, `ultima4-music`, no `music`.

---

### Task 1 (ultima5): macOS Sync names the brand's game

**Files:** Modify `web/src/game/macSync.ts` (the three "Ultima V"s); Test `web/tests/macSync.test.ts`.

- [ ] Test `never names a game itself: the brand's GAME_NAME`: macSync.ts's source has no `Ultima V` (readFileSync), and
  `syncText({...rules:'unreadable'})`, `syncText({...rules:'needed'})`, `syncNote({...rules:'missing'?…}, true)` (the
  'no game here yet' case) contain `GAME_NAME`. Run: fails on the source scan.
- [ ] Import `GAME_NAME` from `../brand.ts`; template the three strings. Run: passes.

### Task 2 (ultima5): settings words seam, and every note fits

**Files:** Modify `web/src/game/settings.ts` (beside AudioWords), `web/src/game/menu.ts` (RULES_NOTES, Interface,
Status letters, FONT_NOTES, Scanlines); Test `web/tests/settingWords.test.ts` (new), `web/tests/help.test.ts`.

**Interfaces (Produces):**
```ts
export interface SettingWords {
  rules?: Partial<Record<Rules, string>>;
  interface?: Partial<Record<TileSet, string>>; // the Interface line's note under Enhanced ('standard') / Retro ('original')
  statusLetters?: string;
  font?: Partial<Record<FontChoice, string>>;
}
export function useSettingWords(words: SettingWords | null): void;
export function settingWords(): SettingWords; // {} for Ultima V's
```
- [ ] Test (settingWords.test.ts): with null, the Rules/Interface/Status letters/Font notes are Ultima V's exact text
  today (pinned strings); with a partial table, the given ones are said and the rest are Ultima V's; null again
  restores. Run: fails (no export).
- [ ] Test (help.test.ts): every note of settingLines(title), gameplayLines, appearanceLines, audioLines, over both
  interfaces x every look x font x Sound x rules, wraps to <= 4 rows. Run: fails on Scanlines (5 rows).
- [ ] Implement; menu.ts reads `settingWords().x?.[k] ?? ULTIMA_V[k]`. Scanlines note becomes
  "Dark bands over the picture, as an old monitor had; each interface its own." (4 rows). Run: both pass.

### Task 3 (ultima5): service-worker caches named for the game

**Files:** Modify `web/src/brand.ts`, `web/vite.config.ts`; Create `web/tools/serviceWorker.ts`; Test
`web/tests/serviceWorker.test.ts` (needs no game files).

**Interfaces (Produces):**
```ts
// brand.ts
export const MUSIC_FOLDER = 'music';
export const cacheNameFor = (id: string, name: string): string; // 'ultima5' -> name; else `${id}-${name}`
export const cacheName = (name: string): string; // cacheNameFor(GAME_ID, name)
// tools/serviceWorker.ts
export function runtimeCaching(): RuntimeCaching[]; // the music route: /\/<MUSIC_FOLDER>\/[a-z]+\/[A-Z0-9]+\.[0-9a-f]{8}\.ogg$/, CacheFirst, cacheName('music'), expiration 160 / 90 days, rangeRequests
```
- [ ] Test: cacheNameFor('ultima5','music') === 'music'; cacheNameFor('ultima4','music') === 'ultima4-music';
  runtimeCaching() for Ultima V is one route named 'music' matching `/ultima5/music/classical/BRITLAND.3fa9c01d.ogg`
  and not `/u4music/...`; vite.config.ts's source has no `cacheName: '` literal and uses `runtimeCaching()`. Fails.
- [ ] Implement; vite.config.ts `runtimeCaching: runtimeCaching()`. Run: passes; `npm run build` and grep
  `dist/sw.js` for `cacheName:"music"`.

### Task 4 (ultima5): checks, commit, PR

- [ ] `npm run format:check`, `npm run lint`, `npm test`, `npm run build` (ci.yml's). Commit; `git push -u origin
  game-text-seams`; `gh pr create --repo synthwave-pixel/ultima5 --base main`. Do not merge. Unlink, remove worktree.

### Task 5 (ultima4): merge, mirror brand, Ultima IV's words

**Files:** Modify `web/tests/brand.ultima5.ts` (mirror MUSIC_FOLDER, cacheNameFor, cacheName), `web/src/brand.ts`
(`MUSIC_FOLDER = 'u4music'`), `web/vite.config.ts` (drop U4's own u4music route: the shared one is now U4's);
Create `web/src/u4/game/settingWords.ts` (U4_SETTING_WORDS + useU4SettingWords), set from `web/src/u4/main.ts` and
`web/src/dev/u4title.ts` beside `useLooks`; Modify `web/src/u4/ui/periodLooks.ts` REMASTERED_NOTE (5 rows -> <= 4);
Test `web/tests/u4/settingWords.test.ts`, `web/tests/u4/serviceWorker.test.ts`.

- [ ] `git fetch ultima5 game-text-seams && git merge --no-ff ultima5/game-text-seams`.
- [ ] Tests: with U4's words set (and useLooks(U4 looks, u4LookNotes()), useU4Sound()), every note of the four lists over
  both interfaces x U4's looks x font x Sound x rules fits 4 rows and none says 1988, "Ultima V", "Path", or a "C"
  status; Classic's note says 1985 as creation's "Classic (as in 1985)" does. SW: U4's runtimeCaching() is one route,
  `ultima4-music`, matching `/ultima4/u4music/...` and not `/music/`; `U4_TUNES.folder === MUSIC_FOLDER`. Fail first.
- [ ] Write the words (ours), wire them, shorten the Remastered note. Pass.
- [ ] Build; check dist/sw.js declares `ultima4-music` and no `"music"`.
- [ ] Checks from web/: lint, build, prettier --check src tests tools, npm test, test:nodata, u4fuzz fights=2000.
  Commit locally.

### Task 6: review

- [ ] Fresh opus review of both diffs; fix Critical/Important with tests.
