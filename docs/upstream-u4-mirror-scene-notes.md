# Upstream PR K: the scene a game shows its mirror in — working notes

2026-11-19. For ultima5, off `origin/main` (`5f122ef`): worktree `ultima5/.worktrees/u4-mirror-scene`, branch
`u4-mirror-scene`, commit `d6d9997`, PR #37 (base `main`; open, not merged). Plan 8g, task 1. One seam, no behaviour
change for Ultima V. Not stacked on #36 (`u4-remastered-seams`, still open): it does not touch `appearanceMenu.ts`.

## The problem

Ultima IV's mirror (plan 8g, `docs/u4-remastered-audit.md` §6 item 7) is Ultima V's Appearance screen. Its body read
Ultima V's own: Britannia (`readBritannia`, `g.cycles`), the title's bedroom (MISCMAPS.DAT, `intro.ts drawScene`,
`titleBanner`) and its `Game` (`addressedAsLady` reads Ultima V's save).

## The design

- `MirrorScene` { `rect`, `world()`, `scene(step)`, `banner(name)`, `lady()` }: where a game shows its mirror.
- `chooseLook(g: GameCore, start, scene, who?)`: the screen, unchanged, drawing the scene it is given.
- `ultima5Mirror(g: Game)`: the bedroom under Britannia, as before; `chooseAppearance(g, start, who?)` is
  `chooseLook(g, start, ultima5Mirror(g), who)`. Every export kept.

## Log

- The worktree needed `npm ci` in `web/` and `desktop/`, and the `gamedata/` links (as #36's).
- Suites: branch 296 files, 2384 passed, 5 skipped; nodata 65 files, 547. tsc, lint, build, prettier clean.
- Merged into ultima4 main cleanly (plan 8g, task 2).
- Review (plan 8g): `bca5264` on the branch adds Ultima V's Lady at the mirror ("draws a Lady Avatar as she is ... a Sir
  as he is"; a mutation of `ultima5Mirror`'s `lady` to false kills it). Suites: 296 files, 2385 passed, 5 skipped;
  nodata 547; tsc, lint, build, prettier clean. Pushed to PR #37 and merged into ultima4 again.
