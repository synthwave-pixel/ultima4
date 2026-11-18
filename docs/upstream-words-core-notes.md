# Upstream PR G: words and the speech box for any game — working notes

2026-11-18. For ultima5, on `origin/main` (independent of #30 and #31, touching none of their files): worktree
`ultima5/.worktrees/words-core`, branch `words-core`, commit `c394b94`. Plan 3, task 1. A refactor: no behaviour change
for Ultima V.

## The problem

Ultima IV's talk (plan 3, task 5) wants Ultima V's way of learning words and its speech box. Both read Ultima V:
- `words.ts` `Vocabulary.learn(g: Game)` built "what the game answers to" from TOWNE/DWELLING/CASTLE/KEEP.TLK and
  DATA.OVL tables (`answerable`), and `townsfolkSaying` counted words over those TLKs with DATA.OVL's compressed table.
- `speech.ts` read `g.s.actors`/`g.s.npcs`/`g.talk.npc` for where the speaker stands, called `frame.ts updateFrame` to
  draw the view again and `animating` to keep the map moving while a page waits.

## The design

- `lexicon.ts`: `Lexicon { answerable(g: GameCore): Set<string>; startingWords: readonly string[] }`, `useLexicon`,
  `lexicon()` (null before a game sets one). `learn` and `answersTo` read it.
- `KNOWN_FROM_THE_START` stays in words.ts as the starting words where no game has set a lexicon (ruling: Ultima V's
  tests build `new Vocabulary()` and import the list from words.ts; it is data, importing nothing of Ultima V's rules;
  Ultima V's `Game` builds its Vocabulary in a field initialiser, before its constructor sets the lexicon, so the
  default must be Ultima V's for nothing to change).
- `ultima5Lexicon.ts`: `answerable` (as `ultima5Answers`) and `townsfolkSaying`, moved unchanged; Game sets it next to
  `useSaves`.
- `saysWord.ts`: moved from cmds.ts unchanged; cmds.ts re-exports it for its importers.
- `speech.ts`: `Speaker { at; redraw; animate }`, `useSpeaker(g, s)` (a WeakMap by game); `ultima5Speaker.ts` holds
  the three calls; Game sets it.
- Not split: `merchantSpeech.ts` (ruling: Ultima IV's talk uses speech.ts alone; shops are plan 5).

## Log

- tsc mapped the importers of `townsfolkSaying`: talkMenus.ts, tests/greyson, tests/keywordlabels, tools/talk/analysis,
  tools/talk/reach - import paths only.
- First run in the worktree failed 4 desktop updater tests: the worktree's `desktop/` had no packages (`npm ci` there
  fixed it; not this change).
- Suites: main 2343 passed, 5 skipped; branch 292 files, 2350 passed, 5 skipped (+3 lexicon, +4 fence). nodata 530
  (main 526). tsc, lint, format, build clean.
- Browser (dev server, `?play&new&peek&at=town:1`, the clock set to noon): talking to the gypsy with Dialog on Play -
  the speech box beside her, paged with its arrow; the word menu (Name, Job, See, Shadowlords, Council, Take leave);
  Shadowlords asked, the answer in the box, "Black" learnt from it and offered, Shadowlords dimmed; her question at
  Take leave answered No; Dialog set to the log, her last words in the log. No console errors.
