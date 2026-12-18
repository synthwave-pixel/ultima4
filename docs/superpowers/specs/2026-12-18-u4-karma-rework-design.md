# Ultima IV: Story and Modern karma, reworked (design)

2026-12-18. The owner's direction, from a review of the karma as it stands (`docs/superpowers/specs/2026-11-29-u4-modern-karma-design.md`, the model in `web/src/u4/game/karma/`). This design changes Story and Modern only. Classic keeps 1985's karma, its boast flags included.

Dialogue is named `place.record`. No line is quoted here.

## Why

The review found the Story/Modern karma sound in shape, but with four problems:

- **Too picky at the top.** A virtue needs each of its three parts full on its own. One missing quest step holds it at 98.
- **Hard to follow.** It starts at 45–60, with fixed bases inside each part.
- **Murky in places:**
  - "always" and "never" questions that punish a new character's honest Yes;
  - avatar questions that can cost;
  - companions' own questions lost when they join.
- **Loopholes:**
  - the skull is almost free after its first use, and wins fights;
  - one short payment to a reagent seller buys reagents for 1 gold forever.

The owner wants two ways through the game to work:

- **The mainline player** follows the quests, explores, and becomes the Avatar. They should get there without grinding, and without it being trivial.
- **The "breaking bad" player** tries evil first and sees real consequences: virtues driven below zero, companions refusing. They can then turn back to the mainline and still finish.

Both start "fine": a default character can recruit every companion.

Karma should feel like quests, not points.

## Goals

- **A simple scale.** Each virtue starts at 0 plus small gypsy bumps, climbs to 99 for the Eighth, and can fall below 0.
- **Many ways to 99.** Doing about two-thirds of what a virtue offers gets there, in any mix of its three parts.
- **Wrongs are always visible**, and the player is told plainly how to remove each one.
- **Story/Modern and Classic are two separate tracks.** Both are kept at once; switching rules mid-game and back changes nothing on either.
- **Questions that carry karma look different**, so the player knows a Yes or No here matters.

## Non-goals and anti-goals

- **No change to Classic's karma**, its 1985 numbers, or its boast flags (1.7, 7.14 and 14.4 stay flagged there).
- **No new dialogue, and no changed lines.**
- **Not grindable.** Repeating a fight or a purchase must not carry a virtue to 99.
- **Not trivial.** One errand (six purchases, thirteen dungeon levels) must not fill a whole part.
- **Never a soft lock.** Every wrong can be undone, and the guard stays: missed or forfeited sources lower the bar rather than locking a virtue.

## The scale

    virtue = min(99, start + talk + actions + deeds) − wrongs outstanding − the skull's mark

The result is clamped to −99 … 99. An Eighth shows as before, from the record's `elevated`.

The floor is enforced when a wrong lands, not just on display: a wrong only adds what still fits above −99, as today's `debtRoom` does at −33. A player deep in evil never owes more than the climb back from −99, and the cost of a wrong can depend on the order things happened in. That's accepted.

- **Start.** 0, plus 2.5 for each gypsy pick of that virtue. That's half of today's +5 a pick, so the class virtue starts at 7.5. The owner asked for "class karma at 50%".
- **The three parts' full marks** match the owner's 20 / 40 / 40 split:

  | Part        | Full mark |
  | ----------- | --------- |
  | Talk (word) | 20        |
  | Actions     | 40        |
  | Deeds       | 40        |

  All three full is 100, so a virtue with every part full reads 99.

- **How a part fills.** Each part's share is `full × min(2, fill)`, where `fill = raw / bar` and `bar = min(⅔ × offered, raw + open)` as today. The guard stays.
  - A part can **overflow** to twice its full mark, and the overflow counts toward the total. This is the cushion: extra talk can make up for a skipped action, and so on.
  - Since a part's bar is two-thirds of its offer, most parts top out near 1.5 × full. The 2 × cap binds only where incidental sources pile up.
- **Incidental points fill at most half a part** (the anti-grind rule). Some sources can be repeated or picked up by the way:
  - repeatables: victories, rooms cleared, thieves caught, outlaws beaten, wins with none fled;
  - Honesty's honest trades;
  - Valor's dungeon depths;
  - Honor's finds;

  These count toward a part's raw only up to half its bar, and never past full: incidental points make up a shortfall inside a part, but they never overflow it. In formula terms, `fill = min(2, once/bar + min(0.5, incidental/bar, max(0, 1 − once/bar)))`. The other half of every part must come from the virtue's own quests and once-only firsts, and only those overflow.
  - The skull-cast and altar bonuses are quest milestones, not incidental. They count as once-only and are uncapped.
  - For the action virtues (Compassion, Valor, Justice, Honor), the action part becomes fill-based like the quest virtues'. The bar is two-thirds of the once-only offer; repeatables top up to at most half of it. This replaces today's `earned` capped at `37 − s`.

- **What 99 takes.** About 99 of the roughly 150 a virtue offers (talk up to 30, actions up to 60, deeds up to 60), so about two-thirds of everything, in any mix. Talk can be skipped entirely (actions and deeds alone reach about 120). Actions and deeds can't: without either, the other two reach about 90. So a virtue always needs both doing and questing. The builder confirms the exact per-virtue figures with the real source table (see Testing).
- **Source points are not rescaled.** Each part's share is normalized by its own bar, so moving to 20/40/40 changes only the full marks. Words gain about 30% of today's earnable span, actions and deeds roughly double to treble. That's the "bump the rewards" the owner asked about, done by the formula.

## Wrongs: after the cap, and plainly mended

Wrongs come off **after** the 99 cap, so a virtue done in full shows every wrong at once. As today, that loses an Eighth: Story asks "Lose an Eighth?" first, Modern doesn't. A virtue can fall to −99.

**Amounts are doubled** from today's to match the longer climb (about 1.8 ×), rounded:

| Wrong                               | Cost                                   |
| ----------------------------------- | -------------------------------------- |
| Lie                                 | Honesty −6                             |
| Boast                               | Humility −8                            |
| Short payment to a vendor           | Honesty −8, Justice −4, Honor −4       |
| Town chest                          | Honesty, Justice and Honor −6 each     |
| Attacking the innocent              | Compassion −16, Justice −10, Honor −10 |
| A harmless creature killed (Modern) | Compassion −4                          |
| A townsman killed (Modern)          | Compassion and Justice −10 each        |
| Fleeing unhurt                      | Valor −4                               |
| Battle lost                         | Valor −4                               |
| Jude's broken promise               | Honor −20                              |
| A players' cheat (Modern)           | Honesty −2                             |

**How a wrong is removed.** Only two ways, so the player can always say what to do:

1. **Put it right**, where the wrong has a person or place behind it: tell the asker the truth, answer the boasted-to humbly, repay the vendor double.
2. **Atone** at that virtue's shrine. Each meditation cycle removes 6 (today 3), oldest wrongs first. The shrine's one meditation per hundred moves still applies.

Good deeds no longer pay debts off; that replaces today's rule that an action virtue's gains pay its debt first. They still add to the virtue's good, which is capped.

**Clarity.**

- When a wrong lands, the log names the virtue and the remedy in one line, in the act's red tint.
- The journal keeps a **Wrongs** list: each outstanding wrong, what it cost, and its remedies ("Tell Scatu the truth, or atone at the Shrine of Honesty"). An entry goes when it's paid off, whichever way.
- Today's stale "answer X humbly" hints after atoning disappear by construction.

## The skull

- **Each use adds 5 to a mark of its own**, on every virtue, up to 99. The mark is kept apart from wrongs.
- **Casting the skull into the Abyss clears the whole mark.** This is the "breaking bad" player's redemption. While the mark stands, no virtue can reach 99, so it must be cast before the last Eighths.
- **A skulled fight pays no victory**: no Valor or Honor, no "first beaten" firsts, no room cleared. It ends like the horn's rout.
- Jude's promise is unchanged in kind; only its cost doubles.

## Talk

**The karma questions' picker.** In Story and Modern, the questions that carry karma use a new Yes/No picker:

- laid out side by side, with neither answer pre-selected, like the Lady/Sir picker (`askAddress`, `web/src/game/characterQuestions.ts`);
- the arrows choose, then confirm;
- in both input modes: with keyboard input Y and N still work, but the picker is shown instead of typing.

The questions that use it: pledges, boasts, the "always/never" questions, the avatar questions, the record askers and the promises.

The ordinary prompt stays for the other 190-odd questions and for the intent askers. Classic always uses the ordinary prompt.

**Changes to the askers** (`karma/sources.ts` `ASKERS`):

- **"Always/never" questions stop costing.** A humble No still pays Humility +2; a Yes forfeits the chance, with no penalty.
  - Moved from the boasts to the unflagged list: 2.8, 8.5, 8.6, 8.15, 11.12, 12.7.
  - Aristotle 10.6 joins them (Humility +2 for No).
  - 5.9 and 11.3 are unchanged.
- **Superlative boasts stay boasts:** 1.4, 1.11, 3.6, 3.9, 5.6, 6.14, 6.15, 7.6, 12.1 (removed below), 12.5, 12.6, 12.16. The new picker is their signal.
- **Avatar questions never cost.** A true answer pays Honesty +3 as now; a false Yes forfeits the chance, with no lie penalty.
  - Covers 2.7, 13.12 and 13.13.
  - X 7.14 joins them as a secret asker, true with all eight Eighths.
  - Classic keeps 7.14's 1985 boast flag.
- **Companions' own questions carry no karma:** 7.1, 8.1, 9.1, 10.1, 11.1, 12.1 leave every asker list. Asked, they're ordinary questions.
- **Gweno 6.2** ("do you give") pays Compassion +4 on Yes only once alms have been given. Before that, Yes is neither true nor false, and the question stays open.
- Intent askers are unchanged (role play only).

## Other changes

- **Hawkwind.** One source: Spirituality +4 on the party's first counsel. Gone: today's eight per-virtue counsel sources (Spirituality +1 each) and Humility's first-counsel +2.
- **Vendors.** A seller refuses to sell while she is owed for 100 gold or more of reagents.
  - The 100 is the shortfall still unpaid: `owed / 2`. It goes down as she is repaid.
  - The short-payment dial can't take it past 100.
  - Repaying is still double what was shorted.
  - The penalty still lands once per seller while owed.
  - **No soft lock.** A refusing seller offers to take what she's owed instead. The existing pay dial opens on the amount owed, in the port's own words (no Ultima IV text). Paying in full puts the wrong right and she trades again. Paying part of it lowers the debt, and below 100 she trades again.
  - Atoning at the shrines clears the karma but not the gold. Her refusal stands, and the Wrongs list keeps a line for the gold owed, without a karma cost, until it's paid.
- **The cannon.** The ship's Fire line gets the "!" mark when a broadside would hit a creature that isn't evil. In Modern, a broadside kill also costs the kill, like a melee kill.
- **Companions (Story/Modern).** A companion joins at 0 or above in their virtue and refuses below 0. Classic keeps its 40.
- **Hawkwind's bands (Story/Modern).** Below 0 Astray, 0–32 Wavering, 33–65 Seeking, 66–98 Steadfast, 99 Ready. Classic keeps 1985's.
- **Journal (Story/Modern).**
  - Compassion's "repeatable" hint goes (it has none).
  - The deed part is presented as the virtue's **quests**, each named: town, mantra, rune, shrine and visions, dungeon, stone, companion, bell/book/candle. Talk and actions stay as today's hint lists.
- **Journal (Classic).** The karma pages and hints are hidden; the virtue page says only to visit Hawkwind.

## Two tracks

- **Story/Modern's meter lives only in its own record** (`karma/record.ts`). It is no longer written into the 1985 karma bytes (`g.s.karma`, PARTY.SAV), which stay Classic's alone.
  - Today `engine.ts` copies the meters there each turn, and `syncKarma` swaps the two sets of numbers when the rules change. Both go.
- **Everything that reads karma asks the live track:** companions, Hawkwind, shrines and elevation, the journal, Story's "Lose an Eighth?" question, the debug views.
  - The 1985 convention "karma 0 = an Eighth" stays in Classic's bytes only.
  - Story/Modern reads Eighths from `elevated` and allows 0 and negatives.
- **Eighths are shared between the tracks**, as now (the owner is fine with a rule switch keeping them).
- **Classic's numbers keep moving in every mode, as now**, so switching to Classic mid-game finds them where 1985 would have them, and switching back finds Story/Modern's record untouched.

## Saves

- Old saves keep their record. Its meters are recomputed by the new formula on load.
- **Changes to an old save's open wrongs on load:**
  - wrongs from the companions' questions and from the "always/never" and avatar askers are dropped;
  - every other entry is doubled to the new scale;
  - a held skull mark becomes 5.
- A save from before the record exists is rebuilt as `migrate.ts` does today.

## Approaches considered

- **Overflow with the 20/40/40 split on a 0-based scale.** Chosen by the owner. Several ways to 99, with the parts weighted towards doing and questing over talk.
- **Quests as blocks**, where each virtue has named quests and 99 means completing five of seven. More legible, but a full rewrite of the sources. Taken in part: the deed part is shown as quests in the journal.
- **A lower bar** (half instead of two-thirds) without overflow. Rejected: one missing quest step would still hold a virtue below 99.

## Calls made in writing this (for the owner to check)

- The +2.5 gypsy bump, as half of today's.
- Wrongs doubled.
- Atonement 6 a cycle.
- Good deeds no longer pay off debts.
- The skull +5 a use, its mark cleared by casting.
- Incidental points capped at half a part.
- Aristotle and the always/never set pay Humility for No.
- 1.4 stays a boast.
- Gweno pays only after alms.
- The picker in both input modes.
- The vendor's 100 counts gold shorted, with repayment at double.
- Hawkwind's new source worth 4.
- The band cut-offs.
- Incidental points never overflow, so actions and deeds are both always needed.
- The −99 floor enforced when a wrong lands.
- A refusing seller takes repayment, and atonement doesn't end her refusal.
- The skull-cast and altar bonuses count as quest milestones.

## Left to the builder

- The exact per-virtue figures, from the real source table.
- The picker's drawing, in each look.
- The journal's Wrongs and Quests layout.
- The log line's wording for a wrong and its remedy (no Ultima IV text).
- How the record's version is bumped for the migration.

## Testing

- Unit tests on the model:
  - start values;
  - each part's full and overflow;
  - the half-incidental cap;
  - wrongs after the cap and the −99 floor;
  - the skull's mark adding and clearing;
  - atonement and putting right.
- A table test over the real sources: for each virtue and start, 99 is reachable with two-thirds of everything and not by incidental sources alone. Six purchases, thirteen depths or fourteen finds fill at most half a part.
- Tests for the asker changes and the picker's use.
- Vendor refusal at 100.
- Companions at 0 and below.
- Tests that switching rules leaves both tracks unchanged.
- A migration test.
- A grid of bot runs in Story and Modern, to see the curves on the new scale and that the Codex opens.
