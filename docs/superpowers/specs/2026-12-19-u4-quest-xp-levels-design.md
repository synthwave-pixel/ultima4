# Story/Modern experience: shared kills, quest XP measured in levels

Owner's decisions, 2026-12-19. Supersedes the amounts in
`2026-12-04-u4-quest-xp-design.md`; its milestones and their ids stay.

## Why

Playtester tuono21 (issue #10, discussion #29) found Story's early levels too
fast: Avatar level 7, companions level 5, with about 80% of the towns done and
no shrines yet. Two causes:

- Story gives the Avatar each kill whole and splits another copy among the
  companions, so fighting pays the Avatar far ahead of 1985.
- Quest milestones pay flat XP. Against thresholds that double (100, 200,
  400 ... 6400), the current total of 2,975 is about four levels for a fresh
  party and less than one at level 7. Done early, the quest lifts everyone
  fast; done late, it hardly counts.

Goal: the quest is worth roughly **three levels to every member, whenever it
is done**, and Story's fighting pays no more than 1985's in total.

## Goals, non-goals

- Goal: Story shares kills the way Modern does.
- Goal: each milestone pays a fraction of a level, set by the member's own
  level.
- Goal: early milestones (places, runes) count for less than late ones
  (elevations, dungeon bottoms).
- Goal: the log shows one number for a milestone, and the docs say how XP is
  earned.
- Non-goal: Classic. It stays 1985's in every respect.
- Non-goal: the level thresholds, Lord British's raising, 100 HP a level,
  1985's find XP to the Avatar (100 a rune, 400 for the artifacts and each set
  of mystic arms), kill values. All unchanged in every rule set.
- Non-goal: changing anyone's XP in an existing save. Milestones already paid
  stay paid.
- Anti-goal: a low payment floor. 4 XP at level 1 is fine (owner).

## Approaches considered

- **A. Story shares kills like Modern** (chosen). Each living member gets
  the kill divided by the living, rounded up.
- **B. Cheaper early milestones** (chosen). Done by the weights below, not by
  changing flat amounts.
- **C. Split quest XP among the party instead of paying each member**
  (rejected). The party is small early, so it would not slow the early levels;
  it would shrink late rewards and punish recruiting.
- **Quest XP scaled by the Avatar's level for everyone** (rejected). It
  catches companions up quickly, but "three levels" would hold only for the
  Avatar, and one elevation could lift a companion several levels.
- **Quest XP scaled by each member's own level** (chosen). Every member
  moves the same fraction of a level per milestone.

## Design

### 1. Kills (Story)

`blows.ts giveXp`: Story uses Modern's branch. Each living member gets
`ceil(n / alive)`; a lone member gets it whole. Classic is unchanged.

### 2. The join check (Story)

`talk.ts`: Story takes Modern's check: the level the whole party's XP would
give (`partyLevel`) against `100 * size + 100`, as well as the Avatar's hit
points. Without it, shared kills would leave the eighth companion waiting on a
level 8 Avatar. Classic keeps the Avatar's hit points alone.

### 3. Quest XP in levels

A milestone has a weight `w`, a fraction of a level. A living member at
earned level `L` gets `round(w * gap(L))` XP:

- `L` is the level their XP earns (`levelFor(xp)`), not the level their hit
  points show. Lord British's raising lags, and the payment should not.
- `gap(L)` is the XP from level `L` to `L + 1`: 100 at L1, 100 at L2, 200 at
  L3, 400 at L4, 800 at L5, 1600 at L6, 3200 at L7. At L8 it stays 3200, so the
  log still shows a number; XP still stops at 9999.
- The level is read once per payment. A payment that crosses a level boundary
  is not split.
- The dead get nothing, as today, and each milestone still pays once.

Weights (my call; the owner may adjust). They add up to about 3 levels:

| Milestone                        | Count | Weight each | Total    |
| -------------------------------- | ----- | ----------- | -------- |
| A place's clues all heard        | 16    | 0.03        | 0.48     |
| A rune                           | 8     | 0.02        | 0.16     |
| Mandrake, nightshade first found | 2     | 0.05        | 0.10     |
| Every moongate travelled         | 1     | 0.05        | 0.05     |
| Alms to every beggar             | 1     | 0.05        | 0.05     |
| Every companion joined           | 1     | 0.10        | 0.10     |
| A dungeon's deepest level        | 7     | 0.10        | 0.70     |
| A virtue elevated                | 8     | 0.12        | 0.96     |
| A part of the key                | 3     | 0.05        | 0.15     |
| The Word of Passage              | 1     | 0.05        | 0.05     |
| An altar of the Abyss            | 7     | 0.03        | 0.21     |
| **All**                          |       |             | **3.01** |

For example, a place at L3 pays 6 XP (25 today), and an elevation at L6 pays
192 (100 today).

The late-companion catch-up (joining at the Avatar's level less two) stays.

### 4. What the log says

A milestone says `+N XP`, where N is the total paid divided by the number of
members who were paid (the living), rounded. The words "each" go, since the
members' amounts now differ. Kill and quick-fight messages are unchanged.

### 5. Docs

- `docs/u4-modern.md` ("Experience from the quest"): kills shared in Story
  and Modern, quest milestones worth about three levels to each member whenever
  they are done, how a payment is worked out, and that `+N XP` is the party's
  average.
- `docs/u4-features.md`: the "Experience for the quest" table becomes the
  weights, with a worked example.
- `README.md`: "Modern (the default) shares experience" becomes true of
  Story too; check the wording.
- `journalHints.ts`: check the companions and levels hints still read true
  for Story's join check.

## Left to the builder

- Where the weights live (replacing `QUEST_XP`), and the helper names.
- Updating the tests that pin today's flat amounts (`questXp`, `join`,
  `journal`, `shrine`, `abyss`, `search`, `karmaWorld`, `journalPages`,
  `dungeonSearch`).
- The pilot bot: skip its Story grind step (`bot.js`, the `grind` row),
  since Story's join check becomes Modern's.

## How it is checked

- Unit tests: Story's kill split, Story's join check, a payment at several
  levels, the dead unpaid, the `+N XP` average, Classic unchanged.
- One pilot Story run, compared with today's run 5 (Avatar XP at the first
  visit to Lord British, and every member's at the end).
