# Upstream PR #39: the layout a game hands the gypsy's choice (`ChoiceLayout`) — working notes

2026-11-19. For ultima5, on `origin/main` (#36-#38 merged): branch `choice-layout`, commit `2009494`, its worktree at
the session's scratchpad (`u5-choice-layout`; the session could not write under the ultima5 checkout's
`.worktrees/`). Plan 9b, task 1. No behaviour change for Ultima V.

## The problem

The Standard look's gypsy choice (`storyText.ts setChoice`, `Effects.choice`, `screen.ts`) set its question and
answers where Ultima V's gypsy screen has its bowls: each answer under its bowl (columns 6-126 and 190-310, y
150-197), the question in the column between the bowls' smoke (106-214, y 4-104), the band from y 149 cleared.
Ultima IV's gypsy is set over 1985's own pictures (`docs/u4-endgame-audit.md` section 4, answer 5(a)): two cards at
x 8-103 and 216-311, y 12-135, the abacus between them at x 128-191, y 24-135, with its beads. The question box would
sit over the abacus and its beads; and TITLE.EXE's pictures run to y 151, so a clear from 149 would cut three of
their rows.

## The design

- `ChoiceLayout`: `columns` (the answers' two, EGA pixels), `answers` (their band's top and bottom), `question` (its
  box: left, top, right, bottom), `clear` (the band the screen clears before setting). `ULTIMA5_CHOICE` holds today's.
- `setChoice(question, left, right, lit, measure, layout)` reads its constants from the layout; the sizing rule, the
  balanced lines, the panel and the colours as before. `CHOICE_COLUMNS` kept, as `ULTIMA5_CHOICE.columns`.
- `Effects.choice(question, left, right, lit, layout)`; `screen.ts` clears `layout.clear` (clipped to the screen).
- `intro.ts` passes `ULTIMA5_CHOICE` in both its calls: Ultima V's screen as it was.
- Ultima IV's layout (`u4/game/gypsyCards.ts U4_CHOICE`): the question across the band's top (4,152-316,176), each
  answer under its card (4-108 and 212-316, y 178-199), the band 0,152-319,199 cleared.

## Log

- Test first: "sets the choice where a game's layout puts it" failed with the question set at Ultima V's y 4-104.
  My first filter for the question's lines took the lit answer's second line too; corrected to the question's words.
- Suites in the worktree: 298 files, 2394 passed, 5 skipped; nodata 67 files, 554; tsc, lint, build, prettier clean.
- Pushed with the default credential (the session refused the `-c credential.helper` form); PR #39 opened, not merged.
- Merged into ultima4's plan 9b branch (task 2).
