# The Abyss compared - Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans (the owner's standing choice: inline, no pausing).

**Goal:** Dev mode free of Modern's cheat charge, an End game dev cheat, and the pilot's Abyss runs from a mouth save
in two scenarios, compared.

**Spec:** docs/superpowers/specs/2026-12-17-u4-abyss-endgame-design.md

## Global Constraints

- No Ultima IV text quoted in code, comments or commits. Commits end with the Co-Authored-By line.
- Not the full suite: the touched tests, tsc, eslint, prettier. bot.js: prettier, eslint, `node --check`, a live check.

### Task 1: dev mode drops Modern's charge (cheats.ts)

- Test (tests/u4/karmaJournal.test.ts, "the cheats' karma"): with `setDevMode(true)` a Modern Gold +500 leaves
  Honesty's debt 0; the existing charge tests run with `setDevMode(false)` (and restore it after).
- Code: `applyCheat` returns early when `devMode()`.

### Task 2: End game (cheats.ts DEV_CHEATS)

- Test (tests/u4/cheats.test.ts): in a party of 3 with a mage among them, after End game every mixture and reagent is
  at `stockCap(rules, 'consumable')`; weapons[15], armours[7], weapons[11] are 8 less what was readied; each member's
  weapon is 15 where `classMay` allows, else the highest index they may; armour likewise; hp = maxHp, mp = manaCap,
  status Good; food, gold, gems, keys, torches at their caps. Listed in the dev tier's Britannia list.
- Code: `{ label: 'End game', available: notInFight, apply }`, readying by `readyArm`.

### Task 3: serve.mjs GET /moment

- Test (tests/u4/pilotServe.test.ts): a moment POSTed is read back by GET `/moment?run=&name=`; 404 for none.

### Task 4: bot - tally, Modern cheats in dev mode, maxxed play, Abyss runs

- `B.cheat`/`B.cheatHere` count by label into `B.log.cheats` with gold and food deltas.
- `B.playerCheats` and `cheatBarred`: Modern allowed while dev mode is on.
- `B.maxxed` flag: abyssTurn's liberal casting and Full restore.
- `B.abyssRun(n, scenario)`: the moment fetched, put back from the title, the run's settings used, End game for
  maxxed, `B.end`, the result posted as `a<n>-<scenario>-result`.
- Checks: prettier, eslint, `node --check`; live on one page.

### Task 5: the eight runs and the report
