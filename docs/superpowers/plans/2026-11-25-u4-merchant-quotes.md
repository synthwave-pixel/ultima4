# Merchant quotes (Ultima IV) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.
> Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** With the Dialog setting on Play, a merchant's words go to the speech box only, framed in quotation marks,
and the narration, the "<keeper> says:" leads and the party's answers go to the log, as Ultima V's
`game/merchantSpeech.ts` routes them. With Dialog on the log, the log reads exactly as it does today, no quotes.

**Spec:** `docs/superpowers/specs/2026-11-25-u4-finish-polish-design.md`, section 4 (owner-approved).

**Architecture:** 1985's shop lines carry no quotation marks (unlike 1988's), so Ultima V's parting by marks cannot
be reused; each `say` site is sorted by hand instead. A new `u4/game/merchantSpeech.ts` holds three ways to print:

- `say(g, words)`: the merchant's words. Log: `talk.ts says` as today. Play: held for the box; consecutive words
  join one quotation.
- `sayAs(g, line, { tail })`: a line with a fixed lead ("Winston says:", "The Innkeeper says:", "He says:",
  "A blind woman turns to you and says:"), split at the first `says:`/`asks:`; with `tail`, a last sentence after an
  ellipsis that is narration (the reagent seller's goodbye). Log: the whole line through `says`, as today. Play: the
  lead (and tail) to the log, the words to the box.
- `narrate(g, text)`: the log in both settings (the shop's sign, "Welcome to ...", the inn's stroll).

The held quotation is closed - written to the box's window as `"words"`, wrapped and paged by `talk.ts wrapped` -
before the party is asked anything (`shops.ts ask`, `dial`, `yesNo`, `offerReady`, `readLine` in Keyboard input),
before a lead, before narration (which first lets the box be read, so the log's order stays the story's), before
Hawkwind's pauses, and at the visit's end (`openShop`). The shopText fields stay as read; the split is made where
they are said (the spec leaves the split's method to the builder).

**Tech stack:** TypeScript, Vitest (`web/tests/u4`), the developer's GOG data.

## Global constraints

- U4 only: nothing outside `web/src/u4`, `web/tests/u4`, `docs`.
- No word of 1985's changes; no 1985 text in code or tests beyond what tests already match on.
- Log mode prints byte-for-byte as before (each shop's existing tests unchanged).
- Commits end with "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>".

## Sorting (narration / lead / speech)

| Shop | Narration (log) | Lead (log in Play) | Speech (box) |
| --- | --- | --- | --- |
| Arms, armour | welcome + shop name | keeper + buyOrSell, fine, bye | everything else |
| Food | welcome + shop name | keeper + good | everything else |
| Pub | - | keeper + welcome, whatll, tooMany, says | everything else |
| Reagents | - | blind (the whole lead), keeper + bye (its "and ..." tail narration) | everything else |
| Guild | - | keeper + welcome, goodMate, seeMore, bye | avast, the rest |
| Healer | welcome + shop name | keeper + peace, perform, asks, more, bye | everything else |
| Inn | stroll | horse, welcome, wrongPlace | everything else |
| Horses | - | - | all |
| Hawkwind | - | onlyWith, otherPath, notSubject, partial, farewell | welcome, intro, paths, counsel, shrine |

## Rulings

- An unattributed "Welcome to <shop>" before "<keeper> says:" (arms, armour, food, healer) is the shop's sign:
  narration. Cost if wrong: the shop's name in the log, not the box (one call each).
- The "<keeper> says:" leads stay in the log (the spec's routing bullet), unlike Ultima V's `unnamed`, which leaves
  them out of the log. Cost if wrong: a filter in `sayAs`.
- Two leads in a row before a question (the pub's) give the box two quotations, a line each, not one merged.

## Tasks

- [ ] 1. Tests (RED): `tests/u4/merchantQuotes.test.ts` - a recorder of what each window is given; for each of the
      ten kinds, Play: the box has the merchant's words in quotes and no lead, the log has the narration, the leads
      and the answers and none of the words; Log: no quotes, the log as before.
- [ ] 2. `merchantSpeech.ts` (say, sayAs, narrate, close, toParty) and `talk.ts` exports (`learnFrom`, `boxSays`,
      `narrates`).
- [ ] 3. Sort the sites in `shops.ts`, `provisions.ts`, `care.ts`, `hawkwind.ts`; close before every question.
- [ ] 4. Checks: lint, build, prettier, `npm test`, `test:nodata`; the fuzz, fights and sleep sims against baseline.
- [ ] 5. Docs: `fixing-1985.md` (the "not done" line), the shops' module comments.
- [ ] 6. Enhanced screenshots with Dialog on Play: weapons, a healer, the inn.
- [ ] 7. Whole-branch review (opus, code-reviewer.md); one fix pass.
