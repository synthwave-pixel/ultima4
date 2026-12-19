# Ultima IV modern karma: word, action and deed (Story and Modern)

> **Superseded (2026-12-18):** the Story/Modern karma was reworked; see `docs/superpowers/specs/2026-12-18-u4-karma-rework-design.md`. Kept for the history of the design.

Owner-approved direction, 2026-11-29. The conversation's decisions, in order, are in `docs/u4-karma-catalog.md`
rounds 1-15 and in this spec's revision of the same day; the findings behind them are in `docs/u4-karma-analysis.md`.
This spec is what a builder plans from. Where the catalog's earlier rounds differ, this spec wins.

## Intent

1985's karma is creaky. It is invisible, it can be farmed by repeating the same act, and it is harsh in ways a player
can't see coming (a member fleeing at full hit points quietly costs valor and sacrifice). The owner wants it
modernized for Story and Modern, as Ultima V's port did its own. Karma moves by what the player **says** (word),
**does** (action) and **achieves in the quest** (deed). Most sources pay once - "moving from repeated actions to
single actions" - and progress shows. In the owner's words: model the old game's overall progression, "just bringing
a bit more nuance and modern complexity", and "err slightly on the side of niceness for the player's experience, not
make it harder". Gains should be few enough to feel significant, and deliberate wrongs should weigh.

## Goals

- Each of the eight virtues has a word, an action and a deed pool; its karma is computed from them.
- Two kinds of virtue:
  - **Action virtues** (Compassion, Valor, Justice, Honor) also rise by acts that recur in ordinary play: the
    fights, and the outlaws and roads they bring.
  - **Quest virtues** (Honesty, Sacrifice, Spirituality, Humility) rise only by words, deeds and acts done for the
    first time. Honesty's trade is a relationship with each vendor, not a repeatable.
- **No timers.** Nothing in the new model is limited by a count of moves; limits are once ever, once per kind, once
  per place, or once per fight. The journal can show every one of them.
- No soft lock: every virtue can always reach 99 again, whatever the player did before. Penalties are a debt that
  atonement at the virtue's own shrine always repays.
- A new character starts a little under 1985's, and every companion's virtue clears their 40 from the start, as in 1985.
- The journal shows each pool as a band word, and each virtue's stats (counts of acts); behind a hint button, what is still open, by person and town. The same
  computation, printed in full, is a report on any save.
- The replies and acts that moved karma are tinted (Story and Modern).

## Non-goals and anti-goals

- **No new dialog, no changed lines, no map changes.** Everything is instrumentation of what the game already has.
  Never ship or quote Ultima IV's text in code comments, docs, tests or hints beyond a few words to identify a line.
- **Classic is untouched**: 1985's karma, the DEEDS table's classic column, its throttles and its display.
- **No change to what reads karma.** The shrines (99), the companions' join (40), Hawkwind's counsel and the band
  words (20, 40, 60, 99), and Lord British, the Codex, the mystic arms and the Abyss (Eighths only) read `g.s.karma[v]`
  as today.
- **No numbers shown** to the player, the cheats and the report aside.
- **Importing a DOS save is not a goal.**
- Anti-goal: a player locked out of an Eighth, or out of the ending, by anything they did or missed.
- Anti-goal: karma farmed by repeating an act that isn't ordinary play.

## Constraints

- PARTY.SAV keeps DOS's format: `g.s.karma[8]` holds the active system's eight numbers in 1985's meaning (1-99, 0 an
  Eighth).
- The new record is the port's own, saved beside PARTY.SAV as the other port records are (`serializeU4`, an optional
  field with a validator; no version bump).
- Ultima IV code only (`web/src/u4`, `web/tests/u4`, `web/tools`, docs). Nothing shared with Ultima V changes.
- Rules policy: bug fixes in every mode; this is a rule change, so it applies to Story and Modern only.

## Approaches considered

1. **Keep today's deed table and tighten throttles** (what Story and Modern have now). Cheap, but karma stays
   invisible, mostly repeatable, and blind to dialog.
2. **Ultima V's model as is**: four pools making one karma, with virtues only as tags. Doesn't fit: Ultima IV's eight
   virtues are each a gate (shrine, companion, Codex).
3. **Per-virtue word, action and deed pools computed from a record of events** - **chosen**. It gives eight readings
   for the eight gates and Ultima V's word/deed idea. Events are stored rather than points, so the tuning can change
   freely and the journal and the report read the same record.

## The model

### Pools, starts and the meter

For virtue v, with p gypsy picks (one virtue has 3, one 2, two 1, four 0), the action start is `s = 20 + 5p`:

| Pool | Start | Full | Moves |
|---|---|---|---|
| Word | 0 | 25 | rises only; fills by share |
| Action | s (20, 25, 30 or 35) | 37 | action virtues: a running value; quest virtues: fills by share; both less any debt |
| Deed | 25 | 37 | rises only; fills by share |

A new character therefore starts at **45, 50, 55 or 60**, against 1985's 50, 55, 60 and 65:
- Every virtue clears the companions' 40 by 5 or more, so every companion will join from the start, as in 1985.
  One ordinary penalty (a boast, a chest, an owed vendor) leaves it over 40; attacking the innocent (Compassion -8)
  does not.
- The thrice-picked virtue is the Avatar's own class, whose companion never joins.
- Every companion still needs the Avatar's experience (maximum hit points at least 100 x party size + 100), as today.
- Every start reads Seeking or Steadfast, as 1985's do.

From the start to 99 is 54 less 5 a pick: words 25, actions 17 less 5 a pick, deeds 12.

**Filling by share.** Each once-only source has raw points and a weight (default 1). `raw`, `offered` and `open`
below are weighted sums: points times weight (a spell first cast weighs a third).
- A pool is full when the player holds two thirds of what that virtue offers in it: `fill = raw / bar`, where
  `bar = min(2/3 x offered, raw + open)`.
  - `open` is what is still to be had: sources neither done nor forfeit, and reachable (before elevation, for deeds
    and a quest virtue's actions).
  - The second term is the **guard**: the bar never rises above what is left. A player who has forfeited or missed
    too much to reach two thirds fills the pool by doing everything still open. That costs more, but it never locks
    them out.
- For deeds, and for a quest virtue's actions, `offered` counts only sources reachable before that virtue's own
  elevation. The Abyss's altars and the like don't count toward it, though they still pay.
- Honor's finds and Valor's depths are **bonus** sources the same way: they pay, but don't count in `offered`.
  About 26 finds and 56 dungeon levels would otherwise raise those two thresholds past the rest of their quest.
- What a pool holds above full is **surplus**: `25 x (fill - 1)` for words, `12 x (fill - 1)` for deeds, and
  `(37 - s) x (fill - 1)` for a quest virtue's actions.

**Actions.** `A = s + E - X`, never under -33:
- `E` is what has been earned, from 0 to `37 - s`:
  - **action virtues**: a running value, raised by their repeatables and once-only acts;
  - **quest virtues**: `(37 - s) x min(1, fill)` over their once-only acts.
- `X` is the **debt**: what is still owed of the virtue's penalties, never more than would take A to -33. Each
  wrong to put right (a boast or lie per asker, an owed vendor) is its own entry. The atoned wrongs are one entry per
  kind ("town chests"), so the debt stays small however often a wrong is done.
- Payments go to the oldest entries first. An action virtue's gain pays its debt first, then raises E. A quest
  virtue's new source raises E by its share; its debt is paid only by atonement.
- **Putting a wrong right** removes what is left of its entry. What was already paid is not refunded, and nothing is
  credited twice.
- A vendor's penalty is one entry while anything is owed to them. Shorting again while owed adds no entry, even if
  that entry has been paid off. Once the vendor is square, a new short payment makes a new one.
- **Atonement**: each cycle meditated at the virtue's own shrine pays 3 of its debt. It never earns: with no debt, a cycle pays nothing. 1985's own rest between meditations, one a
  hundred moves ("weary"), still applies; it is the shrine's rule, not the model's.
- **Three kinds of wrong**, by how each is mended:
  - **Put right**: a boast, a lie and a vendor paid short are penalties only until the player makes them good.
    Answering the same asker truly later clears that asker's penalty, but the question's word is **forfeit**: a word
    pays only when the first answer was true. Repaying a vendor clears theirs (below). So a lie told for a secret
    (13.12 and 13.13 tell where the mystic arms lie) costs a little for good, which the pool's third of slack
    absorbs, and the guard keeps even a habitual boaster able to fill it.
  - **Atoned**: the rest (a town's chest, attacking the innocent, Jude's promise broken,
    Modern's kills) stay in the debt until atonement pays them, or, for an action virtue, its gains.
  - **The mark**: the skull, below.
- **Forgiveness** (the owner's rule): while A is under 0, the virtue's surplus brings it back toward 0, never above.

Each pool's share of the meter:
- words: `25 x min(1, fill)`;
- deeds: `25 + 12 x min(1, fill)`;
- actions: `min(37, A)` where `A >= 0`, else `min(0, A + surplus)`.

**The skull's mark.** The skull is its own thing:
- The first time it is held aloft, every virtue takes a **mark of 1**, once ever. Holding it aloft again adds
  nothing. The mark is not a debt, and no shrine atones it.
- The mark is covered by the virtue's surplus (what is left after forgiveness). Only what the surplus can't cover
  comes off the meter.
- It never blocks 99 for good. Any source done past full covers it. Where nothing is left to do (a pool filled by
  the guard, below), casting the skull at the Abyss lifts it, and that needs no elevation.
- Casting the skull into the Abyss, the game's own end for it, lifts the mark.
- For an elevated virtue, an uncovered mark takes the Eighth, as 1985's skull did, with Story asking first.

**The meter** is `round(words + actions + deeds - uncovered mark)`, at least 1 and at most 99. 99 needs all three pools full, or within half a point of it. Pools keep their fractions; only
the meter is rounded.

**Eighths.** Elevation at a shrine works as today (three cycles at 99) and writes 0; the record notes the virtue
elevated, and its pools go on counting. An act that would bring the computed meter under 99 loses the Eighth, as
1985's karmaDown does ("Thou hast lost an Eighth!"), with Story asking first (`keepsEighth`). Regaining it means 99
again and the shrine's three cycles.

The lowest a virtue can read is 1. Actions at -33 with full words and deeds and no surplus read 29. With a full
surplus (words 12.5, deeds 6, a quest virtue's actions up to 8.5) it reads about 47 or more.

### Word sources

Kept only where the player **chooses** something with the virtue's meaning, or **follows the quest's own thread**.
Each pays its one virtue, except the Word's syllables and the principle's things, which pay each virtue of their
principle (Truth: Honesty, Justice, Honor, Spirituality. Love: Compassion, Justice, Sacrifice, Spirituality.
Courage: Valor, Sacrifice, Honor, Spirituality).

| Kind | Records | Pays |
|---|---|---|
| Pledges: Yes to "dost thou seek / strive for ..." | Honesty 2.2, 5.3, 5.8, 11.1; Compassion 3.2, 6.2, 16.11; Valor 1.12, 4.2, 4.6, 7.1, 7.2, 7.5, 7.15, 7.16; Justice 8.1, 8.14; Sacrifice 9.1, 9.9, 9.10; Honor 10.1, 10.3, 10.12, 10.14; Spirituality 5.4, 11.2, 11.11; Humility 12.13, 12.14 | +4 |
| Humble answers: No to the 18 boasts | 1.4, 1.11, 2.8, 3.6, 3.9, 5.6, 6.14, 6.15, 7.6, 8.5, 8.6, 8.15, 11.12, 12.1, 12.5, 12.6, 12.7, 12.16 | Humility +2 |
| An honest answer where a lying Yes would pay (its reply gives a secret) | 2.7 partial avatar; 13.12 and 13.13 all eight | Honesty +3 |
| An honest answer to a boast the game doesn't flag | 5.9 never lied (No); 11.3 always the right path (No) | Honesty +2; Spirituality +2 |
| Promises | 9.6 Jude, 14.16 Sniflet | Honor +5 |
| The record's questions (true by what the party has done) | 8.9 the felon's cell, No; 8.3 turn thyself in, answered truly; 6.9 kill non-evil creatures, No. (Intent to steal or make trouble - 1.14, 2.14, 4.8, 13.1, 13.2, 14.5, 15.10, 15.16 - is role play alone: owner, 2026-11-30) | Justice +2, 8.3 +5; 6.9 Compassion +2 |
| The rune's lead (a chain pays once, at its end) | one a virtue | +4 |
| The mantra's lead | one a virtue | +4 |
| The stone's lead | 6.7, 9.7, 10.4, 11.16, 12.15, 16.3, 16.8, each to its stone's virtue: seven for eight virtues, so one virtue has none and offers 2 less than tabled (the builder confirms which) | +2 |
| The Word's syllables | 2.1 truth, 3.1 love, 4.1 courage | +3 to each virtue of the principle |
| The principle's things | the book 2.5; the candle 3.7, 3.16; the bell 4.9, 4.14 (once a thing) | +2 to each virtue of the principle |

Rules: **truth, or a lie and then the truth.** 1985 had no lies: only the 21 humility questions touched karma (a
boast -5 every time it was said, a humble answer +10 once in sixteen moves, so farmable), and any question could be
asked again freely with no memory of the last answer. Here each question has a short history:
- **A true first answer** pays its word, and the question is **settled**: later answers to that asker count for
  nothing either way.
- **A false first answer** (a boast, a lie) forfeits that one question's word for good (what that asker would have
  paid, not the pool) and costs its penalty, once. The question
  stays **open**: the player may go on lying, at no further cost, or come back and tell the truth.
- **The truth told later** clears the penalty and settles the question. So the paths are truth (word paid), lie then
  truth (word lost, penalty cleared), or a lie left standing (word lost, penalty kept until put right).
- Some truths change with play: "No" to 2.7 is true until the first Eighth, "Yes" after. A Yes once it has become true
  puts an earlier lying Yes right.
- **A pledge or a promise** is neither true nor false. A No pays nothing, costs nothing, forfeits nothing, and
  leaves it open for a Yes later.
- **The record's questions** are judged by the record's counters:
  - **an intent-to-steal asker**: role play alone (owner, 2026-11-30): neither answer pays or costs, and a chest
    stolen there after costs only the chest. A thief would say No, and so would the honest; only a fool says Yes.
  - **8.3, turn thyself in**: Yes is true if the record counts a town's chest stolen or an attack on the innocent, and
    No otherwise.
  - **8.9, the felon's cell**: No is true unless the record counts an attack on the innocent.
  - **6.9, killing non-evil creatures**: No is true unless the record counts a creature not evil killed by the party,
    in any mode. Every mode records the kills; only Modern charges them.
- Any false first answer forfeits its word. Only the lie table's answers (below) also cost a penalty.
- The three humility-flagged questions not about pride (1.7 the prisoner, 14.4 Silver John, 7.14 X) pay nothing and
  cost nothing.

Not word sources:
- Lord British's topics, townsfolk's virtue topics, guards greeted and the checkable truths other than those above;
- the other quest things and the chit-chat chains;
- 10.6, where the game praises Yes, and 3.3, where both answers are told to leave;
- the beggars' pleas: a Yes pays only through the gift that follows.

| Virtue | Sources | Offered | Full at | One source, in the meter |
|---|---|---|---|---|
| Honesty | 13 | 42 | 28.0 | 1.8-3.6 |
| Compassion | 9 | 29 | 19.3 | 2.6-5.2 |
| Valor | 13 | 47 | 31.3 | 1.6-3.2 |
| Justice | 19 | 51 | 34.0 | 1.5-3.7 |
| Sacrifice | 10 | 32 | 21.3 | 2.3-4.7 |
| Honor | 13 | 46 | 30.7 | 1.6-4.1 |
| Spirituality | 13 | 39 | 26.0 | 1.9-3.8 |
| Humility | 23 | 54 | 36.0 | 1.4-2.8 |

### Action sources

**The action virtues' repeatables** (none timed):

| Act | Karma | Limit |
|---|---|---|
| A victory over evil foes | Valor +1 | each fight |
| A dungeon room of evil foes cleared | Valor +1 | each room once a trip |
| All fled from non-evil foes, none of them harmed, by hand | Compassion, Justice +2 | once (was each fight) |
| A thief caught (a won fight with the rogue or gremlin that stole) | Justice +2 | each theft |
| A fight won against outlaws (rogues, pirates, gremlins) | Justice +1 | each fight (on top of each kind's first) |
| A victory with no member fled | Honor +1 | each fight |

(Revised by the owner, 2026-12-04, as auto combat and quick fights came: the harmless left in peace pays once, and
only in a fight played by hand - auto combat and quick fights leave such a fight on their own, and karma for what the
game did unasked made no sense; a non-evil foe fleeing pays nothing, as it flees only once wounded and so paid for
harming the harmless till they ran - Classic's 1985 deeds keep both; and outlaws beaten became Justice's repeatable,
outlaws brought to justice, so Justice is filled by ordinary play. Both are still counted for the stats.)

(Mercy to the beaten - Justice +1 for a victory with no blow at a fleeing foe - removed by the owner, 2026-12-04: 1985 never rewards sparing an evil foe, and it went against the grain.)

**The action virtues' once-only acts** (+1 unless marked):
- **Compassion**:
  - alms to each of the 12 beggars +3, and +1 more where that beggar's plea was answered Yes first;
  - a companion's poison first cured;
  - the first Heal cast on another member.
- **Valor**:
  - each of the strongest kinds first beaten (daemon, dragon, balron, hydra, liche, reaper, zorn, gazer, lava lizard);
  - the first fight won against foes outnumbering the party;
  - the first fight won at sea, and the first pirate ship taken;
  - the first ship boarded;
  - the first torch lit in a dungeon.
- **Justice**:
  - each kind of outlaw first beaten (rogue, pirate, gremlin);
  - alms given to all 12 beggars +3;
  - each prisoner talked to.
- **Honor**:
  - an evil foe first beaten near each town and castle (within 8 squares), once a place;
  - each of Lord British's level raisings;
  - Jude's promise kept (the skull cast at the Abyss after promising) +3.

**The quest virtues' acts**: once-only, filling the action pool by share.

| Virtue | Acts | Offered |
|---|---|---|
| Honesty | each reagent vendor first paid in full +2 (Moonglow, Skara Brae, Paws, Buccaneer's Den); the first honest trade in each of the 15 places with a shop +1, a bonus (owner, 2026-11-30: in no offer) | 8 |
| Sacrifice | the first blood given +5; the first time the last gold is given +3; a gift to each of the 12 beggars +1; the first poisoning; the first victory with a companion dead +2; a member's first death; each healer service (cure, heal, raise) first paid for a companion | about 27 |
| Spirituality | the first cycle meditated at each of the 8 shrines; each virtue first asked of Hawkwind (8); each reagent first used in a mix (8); each spell first cast (26, a third each); each moongate first travelled (8); the first companion raised +2; the first gem peered into; each undead kind first beaten (ghost, phantom, skeleton, liche, wisp) | about 49 |
| Humility | the first flight from an evil foe +2; Hawkwind's first counsel +2; each beggar talked to (12); the first sleep; the party's first fall; the first time robbed; a companion's refusal first taken; Lord British first asked for help; the first camp | about 22 |

**Penalties** (all into the debt, never into words or deeds):

| Wrong | Karma | Limit |
|---|---|---|
| A boast to a humility question (18 askers) | Humility -4 | once per asker; cleared by a humble answer to the same asker later |
| A lie the record can check (6 askers): Yes at 2.7, 13.12 or 13.13 when untrue; 8.3, 8.9 or 6.9 answered falsely | Honesty -3 | once per asker; cleared by a true answer to the same asker later |
| A town's chest ("Steal chest", or Cast Open on it) | Honesty, Justice, Honor -3 | each chest |
| Attacking the innocent ("Attack!"; the ship's cannon on a creature not evil) | Compassion -8, Justice -5, Honor -5 | each attack |
| Jude's promise broken (the skull aloft after promising) | Honor -10 | once |
| A reagent vendor owed (paid short, "Short!") | Honesty -4, Justice -2, Honor -2 | fixed per vendor while owed, however much; cleared when the vendor is repaid |
| A member fleeing an evil foe unhurt; "Battle is lost" | Valor -2 | wandering fights, as 1985's |

- Modern alone also charges a creature not evil killed in a fight the party began (Compassion -2), a townsman killed
  (Compassion -5, Justice -5), and the cheats (Honesty, quietly).
- **Dropped in Story and Modern**: blood refused (morally awkward), the Sacrifice part of fleeing (fleeing is Valor's
  business) and a wrong mantra (a puzzle solved clumsily is no wrong).
- The skull held aloft ("Skull!") is no penalty in this table: it is the mark, above.
- So the quest virtues' penalties are these:
  - Humility: the boast, put right by a humble answer.
  - Honesty: the lie and the owed vendor, put right; and the town's chest and Modern's
    cheats, atoned at the Shrine of Honesty.
  - Sacrifice and Spirituality: none.

### The vendors' ledger

Each of the four reagent vendors keeps a ledger in the record:
- **Honest**: the first full payment pays Honesty's once-only act. Every vendor not owed is honest.
- **Owed**: a short payment adds **twice the shortfall** to what that vendor is owed, and the vendor's fixed penalty
  stands while anything is owed. Shorting again adds to the sum, not to the penalty.
- **Repaid**: paying over the price takes the overpayment off what is owed. At 0 the vendor is honest again and the
  penalty is cleared. Overpaying a vendor owed nothing is a gift, worth nothing in karma.

So stealing reagents is a short-term gain, and getting back into good graces costs double. The pay dial already runs
from nothing to all the party's gold, starting at the price.
- It keeps "Short!" below the price.
- While the vendor is owed, it marks amounts over the price "Amends", and "Square" at the amount that clears the
  debt (the port's own words, a mark as "Short!" is).
- Story asks before a short payment would lose an Eighth, as now.

Classic keeps 1985's: every purchase pays, every short payment costs.

### Deed sources

Each pays once:

| Deed | Points |
|---|---|
| Its town first entered | 1 |
| Its mantra first heard | 2 |
| Its rune | 3 |
| Its shrine first entered | 2 |
| Its first and second visions | 1 each |
| Its companion joins (none for the Avatar's own class, whose companion never joins: not in that virtue's offer) | 2 |
| Its dungeon first entered (Hythloth for Humility; the Abyss for Spirituality, after elevation) | 2 |
| Its stone | 3 |
| Each principle's thing of it (the book, candle, bell); Humility, of no principle, takes 2 from each as a bonus (owner, 2026-11-30) | 2 |
| Its Abyss altar (after elevation) | 2 |
| The skull cast (every virtue; a bonus, in no offer) | 2 |

- Before elevation that offers 17 (Humility), 19 (Honesty, Compassion, Valor) or 21 (the rest), full at 11.3, 12.7
  or 14 raw.
- What fills it: the mantra, rune and shrine that a meditation needs anyway (7), then the town, the two visions and
  the companion (12). Most virtues need one thing more: the principle's thing, the dungeon entered or the stone.
- Bonus, paying but not counted in `offered`:
  - Honor: each thing found the first time 1 (the swamp's nightshade and mandrake once each, not once a tier).
  - Valor: each level reached for the first time in each dungeon 1 (levels 2-8 of eight dungeons, the Abyss
    included: 56).
- "Before elevation" means before the virtue's first elevation. After an Eighth is lost, the same sources count,
  and the hints list what is open again.

### Two systems, side by side

- **Both karma systems run in every mode**, each by its own rules, and are stored apart:
  - **Classic's**: 1985's eight numbers, moved by the DEEDS table's classic column and its throttles, exactly as
    Classic plays today;
  - **the new model's**: the record (below), computed into eight meters.
- **The mode picks which one the game reads.** `g.s.karma` (PARTY.SAV) holds the active system's numbers, and the
  record holds the other's. A mode switch swaps them; nothing is reconciled.
- **Eighths are shared.** An elevation under either system holds under both: Classic's number reads 0, and the
  record notes the virtue elevated. Only the active system can lose an Eighth, and while a virtue is elevated the
  inactive one leaves it alone.
- **A switch can make a virtue jump** (Classic 85 against Story 70), so a companion may join under one and refuse
  under the other. That is accepted: the mode is chosen at the start, and switches are rare.
- Today's Story and Modern DEEDS columns retire: Story and Modern read the new model.
- A port save from before the record (there are only test saves) starts the record empty: starts of 35 for the
  Avatar's own class's virtue and 20 for the rest. Then every source the save's own state proves done is marked done
  (the runes, stones and things held, the companions in the party, the places entered and visions seen as the journal
  has them, the mantras and leads heard, an Eighth's shrine), and a joined companion's own question forfeit: what can
  never be done again must not hold a pool's bar up for good (the final review's finding, 2026-11-30).

### The record: values, not a log

The record stores what the model needs as values, never as a list of events:
- the ids of the once-only sources done, and of the questions forfeit;
- each asker's state (open or settled);
- the four vendors' ledgers;
- the per-place marks;
- a **counter per repeatable kind**: a victory adds 1 to "victories", a chest taken 1 to "town chests", a foe let go
  1 to "foes let go";
- the debt's entries;
- each virtue's start, the action virtues' earned values, the elevated virtues and the skull's mark;
- Classic's eight numbers.

Its size is fixed by the source table. Playing longer changes the values, never the size: a test plays thousands of
fights, chests and short payments and checks that the saved record's length stays the same.

### Soft-lock rules (tests)

1. Words and deeds only rise.
2. Every penalty lands in the action debt. Atonement at the virtue's own shrine always repays it, and every shrine
   stays reachable. A wrong to put right can also be cleared by the act it names: the asker and the vendors stay
   where they are.
3. For every virtue, the sources reachable before its elevation reach its word and deed thresholds. For a quest
   virtue, its acts reachable before elevation reach its action threshold. With the guard, a pool can always be
   filled by doing everything still open, whatever was forfeit or missed.
4. Actions never go under -33.
5. No source in Story or Modern is limited by a count of moves.
6. A test reads the real TLK files and fails if the source table names a record, question or keyword the files don't
   have (as Ultima V's `modernkarma.test.ts` does).

## What the player sees (Story and Modern only)

**The journal's virtue card** keeps the virtue's band (Astray, Wavering, Seeking, Steadfast, Ready; the ankh for an
Eighth) and adds a line per pool:
- words and deeds: Untried, Begun, Growing, Strong, Full (fill 0, above 0, a third, two thirds, 1);
- actions: Fallen (under 0), Faltering (under its start), Steady, Upright (three quarters of the way to 37), Exemplary
  (37). Exemplary is checked first.

**The hint button** on a card lists, under 99, what is still open in each pool not full. It names the person and the
town ("Dupre, in Trinsic"), or the thing and the place ("the rune, in Trinsic"; "the Shrine of Honor"). It is the
port's own words, never 1985's lines, and never shows a source after the virtue's elevation. (Owner, 2026-11-30: the
list is grouped by place - what to put right first, then each place in the places' order with its own heading, then
the rest - and a deed says where it is had: a shrine and its visions, a dungeon and its stone by the nearest town, the
white and black stones and the bell, book and candle by who tells of them.)
- A wrong to put right names it: the asker to answer truly ("Dupre, in Trinsic"), or the vendor owed, with the gold
  still owed ("the reagent shop in Paws: 24gp").
- An atoned debt says to atone at the virtue's own shrine.
- An action virtue under full names a repeatable that would raise it.
- A quest virtue names its open first acts ("a beggar in Britain not yet given to").

The plain card shows only the band words. Karma is never shown as a number. The gold owed to a vendor is the one
number a hint gives: it is money, and the player needs it to make amends.

**Tint**: the game's own words for a reply or an act that moved karma are tinted blue (up) or red (down), as Ultima
V's, firsts included. The colour is the whole of the feedback: no line is added to say what moved. A first with no
words of its own (a moongate travelled, say) shows only in the journal.

**Stats**: each virtue's card, under its pool lines, shows the counts the record keeps for that virtue. They are
counts of acts, never karma:

| Virtue | Stats lines |
|---|---|
| Honesty | vendors dealt with honestly, of 4; places traded in, of 15; vendors owed |
| Compassion | beggars given to, of 12; foes let go; fled from the harmless, none harmed |
| Valor | victories; rooms cleared; the strongest kinds beaten, of 9; dungeon levels reached, of 56 |
| Justice | outlaw kinds beaten, of 3; thieves caught; outlaws' fights won; prisoners heard |
| Sacrifice | blood given; beggars given to, of 12; healer services paid for a companion, of 3 |
| Honor | victories with none fled; towns and castles kept safe, of 16; things found; Lord British's raisings, of 7 |
| Spirituality | shrines meditated at, of 8; virtues asked of Hawkwind, of 8; moongates travelled, of 8; spells cast, of 26; reagents mixed, of 8; undead kinds laid to rest, of 5 |
| Humility | humble answers, of 18; beggars heard, of 12 |

The "of N" totals are the journal's own habit ("Companions 4/7").

**The one exception: misfortunes that pay.** A few firsts are bad luck that the model rewards, and blue on their own
words would read as cheering them. Those keep their words untinted, and once, after them, a single line prints in
blue (the port's own words; no conversation changes):

| Firsts | Line |
|---|---|
| Humility: the first time robbed; the first sleep; the party's first fall; a companion's refusal first taken; the first flight from an evil foe (its Valor cost tinted red as usual) | You feel... humbled. |
| Sacrifice: the first poisoning; a member's first death; the first victory with a companion dead | You feel... selfless. |

The marks on costly acts stay ("Steal chest", "Attack!", "Skull!", "Flee!", and "Short!" in every mode). Classic
shows none of the cards' lines, the stats, the hints or the tint.

## The report: the same computation, for us

- **The cheats' Virtues line or a dev panel** shows each virtue's full working:
  - Classic's number and the new meter, side by side;
  - each pool's raw value, fill and surplus;
  - the debt's entries;
  - every source, done or open, with its amount;
  - the counters.
- **`web/tools/u4/karma-report`** prints the same from a save file, so a save sent in answers "why isn't Honor 99?"
  on its own. It flags what can't happen: an unknown source id, actions outside -33 to 37, a meter outside 1-99, or a
  debt larger than its counter allows (a chest debt over 3 a chest counted).

## Modes

- **Classic**: reads Classic's system, whose code path is today's, untouched.
- **Story and Modern**: the new model, one catalog. Their karma differs in three things:
  - **Story asks first**: before a boast, a short payment, a chest, an attack, the skull or anything else would lose
    an Eighth ("Lose an Eighth?"), the act asked again on No. Modern doesn't ask.
  - **Modern charges kills**: a creature not evil killed in a fight the party began, Compassion -2; a townsman,
    Compassion -5 and Justice -5. Its fights mark such a foe's Attack "Attack!". Story charges only the attack itself.
  - **Modern charges the cheats**, Honesty, quietly.

  The rest of the two modes' differences are not karma (see the overview in the catalog's round 14).
- Switching rules swaps which system the game reads (see "Two systems, side by side").

## Saves

- The record is an optional field beside PARTY.SAV (`serializeU4`, a validator, no version bump), holding what "The
  record: values, not a log" lists.

## Left to the builder

- File and type names. A source table module and a karma-state module beside `virtue.ts` are the obvious split.
- How each DEEDS call site feeds both systems; likely `deed()` applies Classic's column and records the event for
  the new model, every time.
- The tint's mechanism in Ultima IV's talk and message rendering, and the hint button's place on the card for the
  controller.
- Confirming every catalog entry record by record (which stone each stone lead names, which prisoners and beggars,
  the healer services), and dropping or adding entries where the data says so, with the thresholds re-checked by
  the test.

## Defaults the owner may still change

- The base start of 45 and 5 a pick.
- The two misfortune lines' words.
- The amounts: pledges +4, humble answers +2, and the rest as tabled; the penalties as tabled; a vendor repaid at
  twice the shortfall.
- The fill share of two thirds, the guard, and Honor's finds and Valor's depths as bonus sources.
- Atonement at +3 a cycle.
- Which virtues are quest virtues.
- The band words and their cuts.
- Both systems kept side by side, with Eighths shared.
- Which stats each card shows.

## After the pilot (owner, 2026-11-30)

The pilot reached Honesty's and Humility's 99 by under half a point, so both were eased: Honesty's honest trades are a
bonus (its offer the four vendors), and Humility takes a bonus from the bell, book and candle (above). The hints are
grouped by place (above). The development tier's Raise a virtue is, in Story and Modern, a full atonement of the
virtue's debt - its wrongs no longer asked for, a vendor still owed his gold - never a 99 the model would read back
down; at 99 it elevates, as Classic's does. The tint covers a mantra first heard, a dungeon first entered, a moongate
first stepped into (its step a line of its own) and an Abyss altar. The askers of intent to steal or make trouble are
role play alone, and the confession belied is gone with them; a save holding either has it dropped on restore.

## Warnings and feedback (owner, 2026-11-29)

**The test**: would a player reasonably expect this action to change karma? If so, no warning beforehand - the tint
says afterwards that it was noticed. If not - it seems contextually fine, as Ultima V's Get on Iolo's crops did - a
subtle mark beforehand, as "Steal chest" for Get and "Attack!" for an attack that costs karma or calls the guards.

**No accidental karma loss by bumping.** Walking into things, people and creatures never does anything that costs
karma; every such act stays in the command menu, chosen deliberately ("players will sort of cruise to be the Avatar,
and have to kind of deliberately choose the actions that cost them karma").

Applied:

| Case | Decision |
|---|---|
| Cast Open on a town's own chest (theft) | no new mark: the menu already shows "Steal chest" before Cast; the act's words tinted red (Story, Modern) |
| A boast to a humility question | no mark; the reply tinted red in the log |
| A lie to a checkable question | no mark; tinted after |
| Firing the ship's cannon on a creature not evil | no mark: a dramatic act; Story and Modern charge it as attacking the innocent and tint it after |
| Reagents' "You pay" dial under the total | **"Short!" on the dial, in every mode** (important feedback whatever the rules) |
| A bump on a locked town door | **no longer jimmies** (every mode): Jimmy from the menu only, a key spent only when chosen |
| A bump on a creature not evil (Britannia) | already Blocked; stays |
| A bump on a person in a town | already Talk; stays |
| A town's chest | already the menu's Steal chest alone; stays |
| A step into a foe in a fight | strikes, as now: a fight with the innocent comes only of a deliberate Attack!, and the kills' cost with it |
| A step off the field (fleeing) | as now: fleeing is an act a player expects to touch valor, and Story and Modern warn at the edge |

The marks "Steal chest", "Attack!" and "Skull!" stay in every mode, as the code has them.
