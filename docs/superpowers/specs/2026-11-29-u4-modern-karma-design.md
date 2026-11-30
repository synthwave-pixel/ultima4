# Ultima IV modern karma: word, action and deed (Story and Modern)

Owner-approved direction, 2026-11-29 (the conversation's decisions, in order, are in `docs/u4-karma-catalog.md`
rounds 1-6; the findings behind them in `docs/u4-karma-analysis.md`). This spec is what a builder plans from; the
catalog is the source list the code's table is built from.

## Intent

1985's karma is creaky: invisible, farmable by repeating the same act, and harsh in ways a player can't see coming
(a member fleeing at full hit points quietly costs valor and sacrifice). The owner wants it modernized for Story and
Modern as Ultima V's port did its own: karma moved by what the player **says** (word), **does** (action) and
**achieves in the quest** (deed), most sources paying once - "moving from repeated actions to single actions" - and
some of it shown. In the owner's words: model the old game's overall progression, "just bringing a bit more nuance
and modern complexity", and "err slightly on the side of niceness for the player's experience, not make it harder".

## Goals

- Each of the eight virtues has a word, an action and a deed pool; the virtue's karma is computed from them.
- Words and deeds rise only, each source once; actions rise and fall, with repeatable ways up for every virtue.
- No soft lock: every virtue can always still reach 99, whatever the player did before.
- A new character starts where 1985's did (50, plus the gypsy's reading).
- The journal shows each pool as a band word; replies and acts that moved karma are tinted (Story and Modern).

## Non-goals and anti-goals

- **No new dialog, no changed lines, no map changes.** Everything is instrumentation of what the game already has.
  Never ship or quote Ultima IV's text in code comments, docs or tests beyond a few words to identify a line.
- **Classic is untouched**: 1985's karma, the DEEDS table's classic column, its throttles, its display.
- **No change to what reads karma**: the shrines (99), the companions' join (40), Lord British, Hawkwind, the Codex,
  the mystic arms, the Virtues screen read `g.s.karma[v]` as today.
- **No numbers shown** to the player (the cheats aside, as today).
- Anti-goal: a player locked out of an Eighth, or out of the ending, by anything they did or missed.
- Anti-goal: harder than 1985 overall.

## Constraints

- PARTY.SAV stays DOS's: `g.s.karma[8]` keeps 1985's meaning (1-99, 0 an Eighth) and is written from the pools.
- The new record is the port's own, saved beside PARTY.SAV as the other port records are (`serializeU4`, optional
  field with a validator; no version bump).
- Ultima IV code only (`web/src/u4`, `web/tests/u4`, docs). Nothing shared with Ultima V changes.
- Rules policy: bug fixes in every mode; this is a rule change, so Story and Modern only.

## Approaches considered

1. **Keep today's deed table and tighten throttles** (what Story and Modern have now). Cheap, but karma stays
   invisible, mostly repeatable, and blind to dialog.
2. **Ultima V's model as is**: four pools making one karma, virtues only tags. Doesn't fit: Ultima IV's eight
   virtues are each a gate (shrine, companion, Codex).
3. **Per-virtue word, action and deed pools computed from a record of events** - **chosen**: eight readings for the
   eight gates, Ultima V's word/deed idea, events stored rather than points so the tuning can change freely.

## The model

### Pools, starts and the meter

Per virtue v:

| Pool | Start | Full | Moves | Stored as |
|---|---|---|---|---|
| Word | 0 | 25 | rises only, each source once | the set of word-source ids done |
| Action | 25 + 5 for each gypsy pick of v | 37 | rises and falls | a running number, -33 at the least |
| Deed | 25 | 37 | rises only, each source once | the set of deed-source ids done |

(The owner's split "C": of the 49 to earn above 1985's start of 50, words 25, actions 12, deeds 12.)

- **Word and deed fill by share.** Each source has raw points (and a weight, default 1). A pool is full when the
  player holds two thirds of what that virtue offers in it: `fill = raw / (2/3 x offered)`. Word's share of the meter
  is `25 x min(1, fill)`; deed's `25 + 12 x min(1, fill)`. For deeds, `offered` counts only sources reachable before
  that virtue's own elevation (the Abyss's altars and the like don't count toward it, though they still pay). Honor's
  finds and Valor's depths (below) are **bonus** sources the same way: they pay but don't count in `offered` - about
  26 finds and 49 dungeon levels would otherwise raise those two thresholds past the rest of their quest. What a pool
  holds above full is **surplus**: `25 x (fill - 1)` for words, `12 x (fill - 1)` for deeds.
- **Actions count as they stand**, at most 37. The gypsy's reading may start a virtue's actions above 37 (the Avatar's
  own: 40); the excess is a **cushion** spent first by penalties. Play never raises actions above 37 (the cushion is
  the reading's alone).
- **Forgiveness** (the owner's rule): where actions are below 0, word and deed surplus brings them back toward 0, never
  above. Action's share of the meter: `min(37, A)` where `A >= 0`; else `min(0, A + surplus)`.
- **The meter**: `round(word + action + deed + carried)` (carried: see reconciling; 0 for a new game), at most 99, at
  least 1. 99 needs all three full (25 + 37 + 37), or within half a point of it, since the meter rounds.
- **Rounding**: pools keep their fractions; only the meter is rounded.
- **Eighths**: elevation at a shrine works as today (three cycles at 99) and writes 0, the record noting the virtue
  elevated; its pools go on counting. An act that would bring the computed meter under 99 loses the Eighth as 1985's
  karmaDown does ("Thou hast lost an Eighth!"), Story asking first (`keepsEighth`); a penalty the cushion absorbs
  doesn't. Regaining it means 99 again and the shrine's three cycles.

A new character, by gypsy picks (the reading is a knockout: one virtue three picks, one two, two one, four none):
0 picks 50, 1 pick 55, 2 picks 60, 3 picks 62 with a cushion of 3 (1985: 50, 55, 60, 65).

### Word sources

From the game's own data; listed in the catalog (round 3), to be carried as a table in the code:

1. **Lord British's virtue topics** (his topic list: the eight virtues, truth, love, courage, pride, virtue):
   a virtue +2, a principle +1 to each of its virtues, pride +1 Humility, virtue +1 to all.
2. **Townsfolk's virtue topics** (a keyword naming a virtue or principle), the first time asked: +1.
3. **The yes/no questions** (241 records): pledges +3; an honest answer to a boast +2; a humble answer +2 (the 18
   humility askers about pride); a beggar's plea answered Yes +1 Compassion and +2 Sacrifice; a promise made +3
   (Jude, Sniflet); a checkable truth +1 Honesty (the game state says what is true: the rune held, the mantra known,
   on the quest, partial avatar); a confession's No +1 Justice; Yew's turn-thyself-in answered truly +3 Justice.
4. **Leads followed**: a keyword the person never introduces (not in their name, look, job, health or other answer),
   so the player brought the word from someone else (the game offers it only once heard). 109 such topics; about 75
   are quest leads, paid as the catalog lists (a rune +3, a mantra +3 and +1 Spirituality, a syllable +2 to each
   virtue of its principle, the stones and quest things +1, Yew's court chain, the rest +1 to the place's virtue).
5. **A guard greeted** in each of the 12 places with one: +1 Honor.

Rules:
- A question pays on its **first true answer**. A false answer pays no word, costs its action once (below), and
  leaves the question open.
- A line about a principle pays each virtue made of it: Truth - Honesty, Justice, Honor, Spirituality; Love -
  Compassion, Justice, Sacrifice, Spirituality; Courage - Valor, Sacrifice, Honor, Spirituality.
  This holds for topics and pledges alike ("seek truth" pays all four of Truth's virtues +3), and a topic or pledge of
  virtue at large pays +1 to all eight. (With this applied, the catalog's round 7 recounts each virtue's offer: 52 for
  Valor to 109 for Spirituality.)
- Incidental credits (the +1 Spirituality a mantra, syllable or stone lead pays) weigh half.
- The three humility-flagged questions that aren't about pride (1.7 the prisoner, 14.4 Silver John, 7.14 X) pay
  nothing and cost nothing.

### Action sources

- **Repeatables** (every virtue has one; throttles as today's eased ones):

  | Virtue | Repeatable |
  |---|---|
  | Honesty, Justice, Honor | reagents paid in full, once a town visit |
  | Compassion, Justice | fleeing non-evil foes with none harmed, once per hundred moves; a non-evil foe flees |
  | Valor | a victory over evil foes; a room cleared (each once a trip) |
  | Sacrifice | blood given, once per hundred moves |
  | Spirituality | a cycle meditated, once per hundred moves; Hawkwind's counsel, once per hundred moves |
  | Humility | Hawkwind's counsel, once per hundred moves |
  | every virtue | a cycle at its own shrine +3 (as meditation's), once per hundred moves |

- **Once-only acts**: alms to each of the 12 beggars (Compassion +3, +1 more where that beggar's plea was answered
  Yes first; Sacrifice +1); Jude's promise kept (the skull cast at the Abyss after promising, Honor +3); and the
  firsts, +1 each unless marked: from the catalog's round 2 - the first poisoning (Sacrifice), the first victory
  with a companion dead (Sacrifice +2), a member's first death (Sacrifice), each healer service first paid for a
  companion (Sacrifice), the first companion raised (Spirituality +2), each reagent first used in a mix
  (Spirituality), each spell first cast (Spirituality, weight a third), the first sleep (Humility), the party's
  first fall (Humility), the first time robbed (Humility), a companion's refusal first taken (Humility), Lord British
  first asked for help (Humility), each beggar talked to (Humility), a companion's poison first cured and the first
  Heal on another member (Compassion), the first fight won at sea and the first pirate ship taken (Valor), each of
  Lord British's level raisings (Honor), the first alms to all 12 beggars (Justice +3), each prisoner talked to
  (Justice); and from `docs/u4-karma-actions.md` - a gem first peered into and each moongate first travelled
  (Spirituality), a ship first boarded and a torch first lit in a dungeon (Valor), a camp first made (Humility).
- **Repeatables added in round 2** (throttled once per hundred moves each, as today's eased throttles): a thief
  caught (a won fight with a rogue or gremlin that stole, Justice +2); mercy to the beaten (a fight won with no blow
  at a fleeing foe, Justice +1); a victory with no member fled (Honor +1).
- **Creatures by virtue** pay **in addition to** a victory's Valor +1, +1 to the creatures' virtue, once per hundred
  moves per virtue: outlaws (rogues, pirates, gremlins) Justice; any evil foe near a town or castle (within 8
  squares) Honor; the strongest kinds (daemons, dragons, balrons, hydras, liches, reapers, zorns, gazers, lava
  lizards) or foes outnumbering the party, Valor; the undead (ghosts, phantoms, skeletons, liches, wisps)
  Spirituality.
- **Penalties** (all here, never in words or deeds): every DEEDS loss today (attacking the innocent, a town chest,
  reagents paid short, fleeing unhurt, "Battle is lost", blood refused, a wrong mantra, the skull held aloft), the
  boast (-2, once per asker, replacing -5), a false answer to a checkable question (-1, once per asker), a confession
  belied (said No, then stole a chest in that place: -2 Honesty), Jude's promise broken (the skull held aloft after
  promising: -5 Honor). Modern alone keeps its kill-the-innocent penalties and charges the cheats a little Honesty,
  quietly.
- Fleeing an evil foe also pays Humility +1 (once per hundred moves; never more than the Valor it costs).

### Deed sources

Once each (catalog "Common deeds"): its town first entered 1; its mantra first heard 2; its rune 3; its shrine first
entered 2; its first and second visions 1 each; its companion joins 2; its dungeon first entered 2 (Hythloth for
Humility; the Abyss for Spirituality, after elevation); its stone 3; each principle thing of it 2 (the book, candle,
bell); its Abyss altar 2 (after); the skull cast 2. Before elevation that offers 17 (Humility), 19 (Honesty,
Compassion, Valor) or 21 (the rest), full at 11.3, 12.7 or 14 raw: the mantra, rune and shrine a meditation needs
anyway (7), the town, the two visions and the companion (12), and for most virtues one thing more - its principle's
thing, its dungeon entered or its stone. Bonus (paying, not counted in `offered`): Honor, each thing found the first
time 1; Valor, each level reached for the first time in each dungeon 1 (levels 2-8).

### Recording in every mode, and reconciling

- **Every mode records events** (Classic too): the journal and the record stay whole, so a switch to Story or Modern
  has a true history. Classic's karma still moves by Classic's own rules; the record does not drive it.
- **One reconcile step**, run on loading a save, on switching into Story or Modern, and after the source table
  changes: where the computed meter differs from `g.s.karma[v]` (a Classic stretch, a save played under DOS, a
  retune, a save from before the record), **the stored karma wins**. A per-virtue **carried** term - kept in the
  record, positive or negative - makes the computed meter read what PARTY.SAV holds:
  - **positive** (the save is ahead of the record): penalties spend it before the cushion and actions; it is trimmed
    whenever the meter's sum would pass 99, so it never acts as a second cushion;
  - **negative** (the save is behind): action gains repay it before they raise actions, **even with actions full** -
    so the repeatables always lead back to 99; word and deed gains raise their pools as usual and leave it alone (no
    gain counts twice).
- **An Eighth is never lost by reconciling**: a virtue at 0 is elevated; its carried term makes it compute to 99, and
  only an act that lowers the computed meter takes the Eighth.
- So no save, mode switch or retune loses ground; the kind reading of "never locked out".

### Soft-lock rules (tests)

1. Words and deeds only rise.
2. Every penalty lands in actions; every virtue has at least one repeatable action up.
3. For every virtue, the deed sources reachable before its elevation reach its deed threshold, and its word sources
   reach its word threshold.
4. Actions never go under -33.
5. A test reads the real TLK files and fails if the source table names a record, question or keyword the files don't
   have (as Ultima V's `modernkarma.test.ts` does).

## What the player sees (Story and Modern only)

- **Journal**: each virtue's card gains three lines - in word, in action, in deed - each a band word. Words and deeds:
  Untried, Begun, Growing, Strong, Full (fill 0, above 0, a third, two thirds, 1). Actions, Exemplary (37 or more)
  checked first: Fallen (under 0), Faltering (under its counted start, at most 37), Steady, Upright (three quarters
  of the way to 37), Exemplary. The virtue's own band stays as today (Astray, Wavering, Seeking, Steadfast, Ready; the ankh).
- **Tint**: the game's own words for a reply or an act that moved karma are tinted blue (up) or red (down), as Ultima
  V's. No new line is said.
- The marks Story and Modern already put on costly acts stay.
- Classic shows neither the cards' lines nor the tint.

## Modes

- **Classic**: today's code path, untouched (`deed()` with the classic column and its throttles).
- **Story and Modern**: the new model, one catalog. Story asks before an Eighth is lost and spares the
  kill-the-innocent penalties; Modern charges them and the cheats.
- A save changing rules: the new record is kept in every mode, so switching to Story or Modern computes from it, and
  to Classic leaves `g.s.karma` as it stands (from then on Classic's own changes).

## Saves

- The record (word and deed ids, actions, throttle stamps, elevated virtues) is an optional field beside PARTY.SAV.
- A save without it: deeds and many words are rebuilt from what the save holds (runes, stones and things in
  PARTY.SAV; shrines, visions, dungeons entered, clues heard in the journal; words and keywords heard in the
  vocabulary); actions start at 25 (the reading is not saved); then the reconcile step's carried term makes each
  virtue read what PARTY.SAV had. (The owner: there are no saves but those made for testing.)

## Left to the builder

- File and type names (a source table module and a karma-state module beside `virtue.ts` are the obvious split).
- How each DEEDS call site routes to the new model in Story and Modern (likely: `deed()` dispatches by rules).
- The tint's mechanism in Ultima IV's talk and message rendering.
- Confirming every catalog entry record by record (which questions are checkable, and against what game state;
  which leads are real), and dropping or adding entries where the data says so, the thresholds re-checked by the test.
- Exact throttle keys (they follow today's `g.virtue` patterns).

## Defaults the owner may still change

Fill share two thirds; Honor's finds and Valor's depths as bonus sources; the own-shrine cycle +3; the band cuts;
incidental credits at half; Hawkwind for Humility and meditation for each shrine's virtue;
penalties' amounts; the firsts' amounts (+1, a few +2); the creatures' credit in addition to Valor's, once per
hundred moves; events recorded in every mode; the stored karma winning a reconcile (the carried term); the pools'
band words; the cushion not counting above 37.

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
