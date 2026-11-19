# Upstream PR J: the companions' colours apart, furniture unoutlined, the tones and caps — working notes

2026-11-19. For ultima5, off `origin/main` (`5f122ef`, #34 and #35 merged): worktree
`ultima5/.worktrees/u4-remastered-seams`, branch `u4-remastered-seams`, commit `85aad40`, PR #36 (base `main`). Plan
8d, task 1. Four seams, no behaviour change for Ultima V.

## The problem

Ultima IV's Remastered above ground (plan 8d, `docs/u4-remastered-audit.md` §6 item 4) needs, of Ultima V's modules:
- The companions' colours (decision 2(a): the party dressed as Ultima V dresses a companion). They were in
  `game/companions.ts`, which reads Ultima V's `Game`, `zstats.ts CLASSES` and DATA.OVL.
- Its own furniture stand-ins (the hull's pieces, the wheel, the ankh, the altar, the bridge's rails) and the sign
  plates drawn in cells past the Standard sheet's (8c's cells from 640) - which `StandardArt.isOutlined` took for actors
  (`tile >= ACTORS && tile < cells`) and outlined.
- The frame's tones by place (`chromeTone.ts`'s were private) for Ultima IV's own places.
- The lettering (font, runes, caps) without `loadStandardArt`, which decodes the whole tile sheet: Remastered for
  Ultima IV decodes it again itself (`u4/ui/remastered.ts loadRemastered`). `loadCaps` was private.

## The design

- `game/companionLooks.ts`: `PRESETS`, `Preset`, `presetLook(name, mage)`, and `preset(name, cls)` as before
  (`presetLook(name, cls === 'M')`); `companions.ts` imports `preset` and re-exports `PRESETS` and `preset`.
- `StandardArt.furniture: Set<number>`: excluded from `isOutlined`; empty unless a game fills it.
- `chromeTone.ts`: `export` on `OVERWORLD` and `SHRINE`; `dungeonTone(level)` the dungeon branch's grey, clamped 0-7.
- `loadArt.ts`: `export` on `loadCaps`.

## Log

- The worktree needed `npm ci` in `web/` and `desktop/`, and the `gamedata/` links (the `ultima5` folder and the
  Internet Archive zip: `install.test.ts` reads the zip).
- Suites: branch 298 files, 2389 passed, 5 skipped; nodata 552. tsc, lint, build, prettier clean.
