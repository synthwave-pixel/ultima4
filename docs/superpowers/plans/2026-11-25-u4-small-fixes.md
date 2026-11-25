# Ultima IV small fixes (batch 3) - plan

Spec: `docs/superpowers/specs/2026-11-25-u4-finish-polish-design.md`, section 3. Built on main after Ultima V's PR #56
(`TitleContent.boxTop`, `SaveCodec.cardDetail`, `choose` starting on a choosable line). Executed inline, TDD: each task's
test seen failing first, then the change, then the test passing. Checks and sims at the end (builder rules).

Kept narrow: another builder adds the world map at the same time (A menu's "Map", fog in play.ts/U4Game, a field in
saves.ts, `u4-features.md`), so each edit stays in the lines its bullet needs.

## Task 1. Step-back echo, and Get chest's order

Files: `web/src/u4/game/arms.ts` (readyCommand), `magic.ts` (castCommand, castBy, castInFight), `play.ts` (getChest),
`dungeonPlay.ts` (getChest); test `web/tests/u4/stepBack.test.ts`.

- A command asked from a Commands menu (`fromMenu`) says its name ("Ready weapon", "Cast Spell!", "Get Chest!") only
  once its first question is answered, so B there leaves the log as it was. Its first question: the member ("Who",
  "Player", "Who opens?") for a party of more than one; for a party of one, Ready's wares and Cast's spells (the name
  and the "for:" line then said together as the ware is taken). A letter's command (Classic R, C, G) and Y's Cast say
  their names at once, as before.
- Get chest above ground: "Who opens?" first, then Story's Eighth question (keepsEighth), so B at "Who opens?" never
  asks it again.
- Tests: the log (every line printed, captured from the play screen) holds none of the command's names after B at the
  first question, for Ready weapon, Cast (party of one and of two), Get chest above ground and below; Get chest in a
  town under Story asks "Who opens?" before the Eighth, and B at it asks no Eighth.

## Task 2. The title's box

Files: `web/src/u4/game/title.ts`; test `web/tests/u4/title.test.ts`.

- `content().boxTop = BOX_Y` (96: the picture's box border is rows 96-191, checked on TITLE.EGA), so a dialog at the
  title ends at pixel 87, a row clear of the border.
- Enhanced: the title drawn from a copy whose box border (rows 96-191, outside the view's hole) is index 1, the
  frame's blue, so the copper bevels it as Ultima V's box. Retro draws 1985's picture unchanged (index 9).
- `clearBox` also empties the box's top border of " Options: " and its spinner, the border put back from the picture.
- Tests: the boxTop's dialog frame; the border's pixels drawn in index 1 under Enhanced, 9 under Retro; the top
  border's cells empty after clearBox (the name step), the border's pixels as the picture's.

## Task 3. Name entry centred

Files: `web/src/u4/game/newGame.ts`; test `web/tests/u4/newGame.test.ts`.

- The name's field at column 14 (`(40 - 11) >> 1`, over "Type a name"), each of the question's two lines centred in
  the box. Shared `askName` is not changed.
- Test: the row 0x13 name begins at column 14; the question's lines' centres within half a column of the box's.

## Task 4. The class on "Whose journey?" cards

Files: `web/src/u4/game/saves.ts` (cardDetail), `game.ts` (the names given to the codec); test `web/tests/u4/slots.test.ts`
or a new `cards` test under `tests/u4`.

- `ultima4Saves.cardDetail(d)`: the Avatar's class as Ztats names it (AVATAR.EXE's names, `names[77 + cls]`, the
  player's file), known to the codec once a U4Game is made. No word of 1985's is added to the repository.
- Test: a card reads "<name>, <class>, level <n>"; two Avatars of one name, class and level still get "(2)".

## Task 5. Shop compare's border title

Files: `web/src/u4/game/shops.ts`; test `web/tests/u4/shops.test.ts`.

- While the panel weighs a ware (the Wares list, Ready it?), Enhanced's party box border says "Damage" (weapons) or
  "Defence" (armour), as Cast's "Mana" (enhanced.ts boxTitle); cleared after. Retro: unchanged, as Mana.
- Test: the border's row 0 reads the word while the list is up, and not after.

## Task 6. Tests only

- `opening.test.ts` "dissolves...": the mismatches collected, one `expect`.
- `pause.test.ts`: one prompt after a relayout from Retro to Enhanced (the Enhanced cap, no arrow left); after a
  font-only change; and after a change made from the Pause menu over an open Commands menu.

## Task 7. The 0xFE cell

Files: `web/src/u4/ui/remastered.ts`; test `web/tests/u4/remastered.test.ts`.

- ASHORE's whole cells start at `max(first - 1, own) + 1` rounded up to a multiple of 4, so no four-frame block
  holds one. Test: the side ashore's cell is a multiple of 4 and past every own cell.

## Finish

Lint, build, prettier, `npm test`, `test:nodata`; the fuzz, fights and sleep sims against the baselines; Playwright
shots (Enhanced and Retro title box at the name step, the centred name, a card with the class, a shop compare); a
fresh review subagent, one fix pass; `docs/fixing-1985.md` noted.
