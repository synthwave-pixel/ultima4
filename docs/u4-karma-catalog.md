# Ultima IV karma catalog: words, actions and deeds for each virtue (Story and Modern) - proposal

> **Superseded (2026-12-18):** the Story/Modern karma was reworked; see `docs/superpowers/specs/2026-12-18-u4-karma-rework-design.md`. Kept for the history of the design.

2026-11-29. A proposal to edit, not a decision. It builds on `docs/u4-karma-analysis.md` (where the dialog
references come from) and the owner's direction: each virtue's karma is three pools - **word** (dialog), **action**
(in-game choices), **deed** (quest progress) - of a 33-point budget each, every pool with a balanced set of ways up,
and anything that can go down done so it can never lock a player out of finishing. Classic keeps 1985's karma as
it is. Dialog is named `place.record` and person; no line is added or changed, and none is quoted.
Later rounds supersede earlier ones (the 33-point pools and the 17/17/16 starts below gave way to rounds 3-5); the
spec, `docs/superpowers/specs/2026-11-29-u4-modern-karma-design.md`, holds the decisions.

## The frame

**Pools and the meter.** Each virtue has a word, an action and a deed pool, each 0 to 33. The virtue's meter -
`g.s.karma[v]`, what the shrines, the companions, Lord British, Hawkwind, the Codex and the Virtues screen already
read - is their sum, at most 99, written back after every change (PARTY.SAV stays DOS's). An elevated virtue (an
Eighth) still reads 0 as 1985's does; its pools keep counting.

**Where a new character starts** (owner-approved 2026-11-29: "Half, gypsy in words"). 1985 starts every virtue at 50 and the gypsy adds 5
to the virtue chosen at each of seven questions (the Avatar's own ends at 65). Pools starting at 0 would start every
meter at 0, and no companion would join (40 needed) until much later. So: each pool starts at about half - word
17, action 17, deed 16 (50, as 1985) - and the gypsy's fives go into the word pool (the reading is the first thing
the player says). So each pool has about 16 to earn: the "need" in the tallies below. The pool's offer should be at
least half again what it needs, so a player who misses a third of a virtue's sources still fills it.

**Soft-lock rules.**

1. **Words and deeds only rise.** Each source pays once (a person's question the first time it is answered, a
   milestone the first time it is reached). Nothing in either pool is ever taken away, so a word or deed source missed
   is only a source missed, never a hole.
2. **Every penalty lands in the action pool.** A lie, a broken promise, a boast, a theft, harm to the innocent,
   fleeing: all actions. Even where the wrong is said rather than done (a boast, a lie), it is charged as an act.
3. **Every virtue's action pool has a repeatable way up**, so any penalty can be earned back however late (table
   below). The most general: a cycle meditated at a virtue's own shrine pays that virtue (once per hundred moves, as
   meditation is throttled today).
4. **Deeds reachable before the virtue's own elevation fill the deed pool.** Elevation needs 99, so the deed pool must
   fill from what can be done before that shrine: the Abyss's altars come too late to count.
5. **After an Eighth** a penalty to that virtue takes the Eighth as 1985's does (Story asks first), and the action
   pool's repeatable way up earns it back - then three cycles at the shrine again.
6. A test sums each pool's sources against its need, and checks every virtue has a repeatable action, so a later
   change can't quietly break a pool.

**Repeatable ways up in the action pool** (rule 3):

| Virtue | Repeatable |
|---|---|
| Honesty | reagents paid in full, once a town visit (today's eased throttle) |
| Compassion | fleeing non-evil foes with none of them harmed, once per hundred moves; a non-evil foe flees |
| Valor | a victory over evil foes |
| Justice | reagents paid in full; fleeing non-evil foes unharmed |
| Sacrifice | blood given at a healer, once per hundred moves |
| Honor | reagents paid in full |
| Spirituality | meditation (any shrine); Hawkwind's counsel, once per hundred moves |
| Humility | Hawkwind's counsel, once per hundred moves (asking for guidance) - new |
| every virtue | a cycle meditated at its own shrine, once per hundred moves - new |

## Common deeds (every virtue, once each)

| Deed | Points | Before its elevation? |
|---|---|---|
| Its town first entered (Moonglow, Britain, Jhelom, Yew, Minoc, Trinsic, Skara Brae, Magincia) | 1 | yes |
| Its mantra first heard (the journal's mantra note) | 2 | yes (needed for the shrine) |
| Its rune found | 3 | yes (needed for the shrine) |
| Its shrine first entered | 2 | yes |
| Its shrine's first and second visions (one cycle, two cycles) | 1 each | yes |
| Its companion joins (Mariah, Iolo, Geoffrey, Jaana, Julia, Dupre, Shamino, Katrina) | 2 | yes |
| Its dungeon first entered (Deceit, Despise, Destard, Wrong, Covetous, Shame; Hythloth for Humility; the Abyss for Spirituality) | 2 | yes, but the Abyss: no |
| Its stone found (blue, yellow, red, green, orange, purple, white, black) | 3 | yes |
| A principle's thing found, for the virtues it makes: the Book (Truth: Honesty, Justice, Honor, Spirituality), the Candle (Love: Compassion, Justice, Sacrifice, Spirituality), the Bell (Courage: Valor, Sacrifice, Honor, Spirituality) | 2 each | yes |
| Its altar in the Abyss answered | 2 | no |
| The skull cast into the Abyss | 2 | possible but late |

Before elevation that is 17 for a virtue with no principle (Humility), 19 with one (Honesty, Compassion, Valor), 21
with two (Justice, Sacrifice, Honor), 21 for Spirituality (three principles, no dungeon before) - against a need of
16 or 17. **Tight, and it changes the order of play**: to elevate a virtue the player would need its town, mantra,
rune, shrine, companion and most of its dungeon and stone first. Question 2 below.

Honor alone has more: **each thing found the first time** (1985's "find", Honor +5 each today) pays Honor 1.

## Words, actions and penalties by virtue

Amounts are first guesses. "Asked" = the answer to that person's own question, the first time only.

### Honesty

- **Words** (offer 31, need 16 less the gypsy's):
  - Pledges (seek or strive for truth) +2 each: 2.2 Beth, 5.3 Cromwell, 5.8 Shakespeare, 11.1 Shamino.
  - 5.9 Browning (never lied?): No +1.
  - A true answer to a question the game can check, +1 each (22): the mantra known (1.15, 6.10, 9.15, 15.8),
    on the quest (2.5, 3.15, 5.1, 6.13), a partial avatar or all eight (2.7, 13.12, 13.13), the altars solved (3.5),
    the altar room found (7.4), the bell (4.14), the stone (7.9, 10.15), the rune (8.16, 9.13), a ship (7.10, 14.15),
    enlightened in honor (10.13), the shrine found (11.13). Each to be confirmed record by record.
- **Actions**: reagents paid in full +2 (repeatable). Gold to Hawkwind? none.
- **Penalties** (actions): reagents paid short -4; a town chest -1; a false answer to a checkable question -1 (once per
  asker); a lie shown by deeds - said No to "dost thou mean to steal?" and then stole a chest in that place - -2;
  Modern only, the cheats -1 quietly (Ultima V's).

### Compassion

- **Words** (offer 22): pledges (seek love, give to the needy, carry love) +2: 3.2 Marcy, 6.2 Gweno, 16.11
  Rabindranath; 6.9 the guard (dost thou kill non-evil creatures?) No +2; Yes to a beggar's own plea +1 each (2.16
  Shylock, 3.14 Humlock, 4.13 Roderick, 6.16 Sprite, 8.13 Frida, 9.3 Bob, 9.5 Gimble, 11.5 Granted, 11.14 Ambule);
  +1 each: 5.5 Christen (a friend), 7.11 Nostro (lead him out), 3.8 Chinup, 16.6 Paul, 16.7 Linda.
- **Actions**: alms - Give to each of the 12 beggars - +3 once per beggar (36), +1 more where the party said Yes to
  that beggar's plea first (the promise kept: the beggars' small quest line); fleeing non-evil foes, none harmed, +2
  (once per hundred moves); a non-evil foe flees +1.
- **Penalties**: attacking an innocent -5; Modern only (today's decision 6), a non-evil creature killed in a fight the
  party began -2, a townsman -5.

### Valor

- **Words** (offer 21): pledges (valiant, brave, train, fight for Britannia) +2: 1.12 Seesha, 4.2 the gate guard, 4.6
  Shyra, 7.1 Geoffrey, 7.2 Lord Robert, 7.5 Sir William, 7.15 Slithe, 7.16 Timrod; +1: 4.5 the ranger, 4.9 Garam,
  13.8 Damsel (the depths), 6.12 Sebastian and 11.6 Mitre (will you go after it).
- **Actions**: a victory over evil foes +1 (repeatable); a room cleared +1 (each room once a trip; Modern only today).
- **Penalties**: a member fleeing an evil foe unhurt -2 (wandering fights, as now); "Battle is lost" -2.

### Justice

- **Words** (offer 19 - thin): pledges +2: 8.1 Jaana, 8.14 Pinrod; 8.3 the guard (come to turn thyself in?) - a true
  answer +2 (Yes where the party has a theft or an attack on the innocent behind it, else No); 8.13 Frida Yes +1;
  confessions answered No, +1 each: 1.14, 2.14 Catriona, 4.8, 13.1 Wilmoore, 13.2 Francesca, 14.5 Slysam, 15.10
  Friday, 15.16 Dyka; 3.3 Suzanna (allowed in here?) No +1; 6.9 the guard No +1; the truth and love pledges (2.2,
  3.2) +1 each.
- **Actions**: reagents paid in full +2 (repeatable); fleeing non-evil foes unharmed +2; a non-evil foe flees +1.
- **Penalties**: reagents short -4; a town chest -1; attacking an innocent -3; a theft after a confession's No -1;
  Modern only, a townsman killed -5.

### Sacrifice

- **Words** (offer 19 - thin): Yes to a beggar's own plea +1 each (the same nine as Compassion: helping is both);
  +2: 9.1 Julia (wilt thou help?), 9.9 Alex (wilt thou give?), 9.4 Linda Sue (spare food), 9.10 Shentis (strive for
  virtue); +1: 14.2 Rankbreath, 9.16 the guard.
- **Actions**: blood given +5 (once per hundred moves, repeatable); the last gold given +3; gold to a beggar +1 once
  per beggar (12); a companion raised at a healer +2 (Ultima V's paid resurrection).
- **Penalties**: blood refused -5; a member fleeing an evil foe unhurt -2.

### Honor

- **Words** (offer 15 - the thinnest): pledges +2: 10.1 Dupre, 10.3 Publius, 10.12 Lexington, 10.14 the guard;
  promises +2: 9.6 Jude (the skull used only at the Abyss), 14.16 Sniflet (the balloon only for good); 10.6
  Aristotle (honorable at all times?) No +1; 13.7 Sir Hobie +1; 10.8 Rigmore +1. Short by itself: raise Trinsic's to
  +3, or let Honor's word pool be smaller and its deed pool larger (question 3).
- **Actions**: reagents paid in full +2 (repeatable); Jude's promise kept - the skull cast at the Abyss after
  promising - +3.
- **Penalties**: attacking an innocent -3; a town chest -1; reagents short -4; Jude's promise broken - the skull held
  aloft anywhere else after promising - -5.

### Spirituality

- **Words** (offer 14 - short): +2: 11.2 Emerson, 11.11 Dickens, 5.4 Rebelias; +1: 11.8 Michaelangelo (far along the
  path - checkable), 15.11 Randal (the shrines, visited often?), 15.12 Dirgen, 15.15 Corkrin, 16.5 the ankh, 5.12
  Inoo, 11.3 Santayana (always the right path?) No, 16.15 Charm.
- **Actions**: a cycle meditated +3 (once per hundred moves, any shrine); Hawkwind's counsel +3 (once per hundred).
- **Penalties**: a wrong mantra -3 (its hundred moves given back, as now); the skull held aloft -5 (every virtue).

### Humility

- **Words** (offer 23): a humble answer to each humility asker +1 (18 of the 21: 1.4, 1.11, 2.8, 3.6, 3.9, 5.6, 6.14,
  6.15, 7.6, 8.5, 8.6, 8.15, 11.12, 12.1, 12.5, 12.6, 12.7, 12.16; the three that aren't about pride - 1.7 the
  prisoner and 14.4 Silver John, pirates, and 7.14 X, an avatar - pay nothing); +2: 12.14 Ruskin (seek humility);
  +1: 12.13 Splot, 15.9 Joseph, 12.4 Casperin.
- **Actions**: Hawkwind's counsel +2 (once per hundred moves; new); a cycle at the Shrine of Humility (rule 3).
  Humility has the fewest acts of its own: little in 1985 is humble but an answer.
- **Penalties**: a boast at a humility question -2 (once per asker; today's -5); the skull held aloft -5.

## Tally (need: about 16 a pool, less the gypsy's fives in words)

| Virtue | Words offered | Actions: repeatable? | Deeds before elevation |
|---|---|---|---|
| Honesty | 31 | yes | 19 |
| Compassion | 22 | yes | 19 |
| Valor | 21 | yes | 19 |
| Justice | 19 thin | yes | 21 |
| Sacrifice | 19 thin | yes | 21 |
| Honor | 15 short | yes | 21 + each thing found |
| Spirituality | 14 short | yes | 21 |
| Humility | 23 | yes (new) | 17 tight |

## Questions for the owner

1. ~~Starting point~~ - settled: word 17 plus the gypsy's fives, action 17, deed 16.
2. **Deeds and the order of play**: is it right that a virtue can't reach 99 without its town, mantra, rune, shrine,
   companion, dungeon and stone - tying karma to the quest - or should the deed pool start higher (or need less) so
   the old orders of play still work?
3. **Fixed 33/33/33, or per virtue?** Honor's and Spirituality's words are short and Humility's acts are few. Either
   size their amounts up, or let a virtue's pools differ (say Honor's words 25 and deeds 41), still 99 in all.
4. **Penalties all in the action pool**: agreed? It is what makes words and deeds safe.
5. **Lies and promises**: a false answer to a checkable question, a confession belied, Jude's promise broken - in?
6. **Hawkwind for Humility, meditation for each shrine's own virtue**: the two new repeatables. Agreed?
7. **Story and Modern alike**, or Story kinder (today Story skips the kill penalties and Modern pays a cleared room)?

## Round 2 (owner, 2026-11-29, and riffs on it)

**Owner's direction.** The gypsy's reading counts in the word pool alone. Honesty pays both ways: a true answer goes
up in words, a lie goes down in actions - a player who does both keeps the word, loses the action and can earn it
back. Achievement-style firsts are welcome. Justice needs ideas of its own, not other virtues' leftovers. Creatures
could carry virtues of their own.

**Where firsts go (my proposal).** A one-time first that is an act - the first poisoning, the first raise - goes in
the action pool as a once-only rise; quest milestones stay deeds. That fills the action pools from both sides
(repeatables and firsts), and Humility's thin acts most of all.

**Facts checked.** Ultima IV has four member states - good, poisoned, asleep, dead - and **no charm**; sleep is the
nearest. Guards with their own conversation stand in 12 places (not Moonglow, Skara Brae, Magincia or Cove). The
game counts as not evil: the seahorse, rats, bats, spiders, insects and pythons (and every person). The rogue steals
gold and the gremlin food.

**Creatures by virtue** (a victory's virtue by the foes' kind, small and repeatable - or once per kind as a bestiary
first):

| Virtue | Foes | The idea |
|---|---|---|
| Justice | rogues, pirates (ships and crews), gremlins | outlaws and thieves brought to justice |
| Honor | any evil foe beaten near a town or castle on the surface | the patrol: keeping the roads safe for the people |
| Valor | daemons, dragons, balrons, hydras, liches, reapers, zorns, gazers, lava lizards; or any fight where the foes outnumber the party | the fights that take courage |
| Spirituality | ghosts, phantoms, skeletons, liches, wisps | the restless dead laid to rest |
| Compassion | the non-evil kinds, let flee unharmed (as today) | mercy |

**The owner's ideas and more, by virtue** (once-only firsts unless marked repeatable):

- **Honesty**: a true answer up (words), a lie down (actions); the first completed purchase at each merchant (every
  shop in every town - a merchants' round, its count to take from the shop table); in Modern, a cheat used (quietly).
- **Compassion**: a companion's poison first cured (a healer's cure or the spell); the first Heal cast on another
  member; Yes to a beggar's plea then the gift (the beggars' line).
- **Valor**: fleeing an evil foe down (as now); each dungeon's deepest level reached so far (a deed: going deeper);
  the first fight won at sea; the first pirate ship taken; a victory when outnumbered (repeatable, Ultima V's +2).
- **Justice** (its own at last):
  - outlaws beaten (the table above);
  - **a thief caught**: a fight with a rogue or gremlin that has stolen, won - "justice served" (once per hundred
    moves);
  - **fairness**: alms given to every one of the 12 beggars (an achievement on top of each beggar's own);
  - **the condemned heard**: talking to each prisoner (Castle Britannia's cells, Yew's cells);
  - **the court**: a true answer to Yew's court guard (8.2) and to the turn-thyself-in guard (8.3);
  - ~~**mercy to the beaten**: a fight won without a blow struck at a foe fleeing (repeatable, throttled).~~ (removed by the owner, 2026-12-04: 1985 never rewards sparing an evil foe, and it went against the grain.)
- **Honor**: a guard greeted in each of the 12 places that have one; the patrol victories; each of Lord British's level
  raisings reported to him (8); promises kept (Jude, Sniflet); a victory with no member fled.
- **Sacrifice**: the first victory with a companion lying dead; the first poisoning; a member's first death (1985's
  memberKilled, made a first); each healer service first paid for a companion (cure, heal, raise).
- **Spirituality**: the first companion raised (a healer or the spell); each reagent first used in a mix (8); each
  spell first cast (26 - perhaps a point each third); each moongate first travelled (8); the undead victories; Hawkwind
  asked about every virtue.
- **Humility**: fleeing an evil foe - Valor down, Humility up (the owner's; throttled, once per hundred moves, so a
  flee isn't a Humility farm); the first time the party falls asleep (charm's stand-in); the whole party's first
  fall (Lord British's rescue); the first time robbed; a companion's refusal ("not ... enough") first taken; Lord
  British first asked for help; talking to each beggar (the lowly, heard - not given to); Magincia's ruins entered.

**Two cautions.** Fleeing that pays Humility is a trade a player can feel: it should never pay more Humility than it
costs Valor, and a throttle keeps it from being a farm. And the firsts are fun but invisible unless something says
so - a reason to settle how karma is shown (question 7 of the analysis).

## Round 3: the word pool in full (owner, 2026-11-29)

**Owner's direction.** Words start at 0, the gypsy's fives added on top; more dialog may count, values may rise, and
a line may raise more than one virtue - above all anything like a quest completed, such as a word learnt from one
person and asked of another. The aim is 1985's progression with more nuance, erring kind: never harder.

**So each virtue's word sources must offer about 45 or more** (33 to fill from nothing, and room for what a player
misses). The gypsy's fives then sit above 33 as forgiveness for bad actions (the rule as the owner set it: what words
and deeds hold above 33 brings a negative action back toward 0, never above).

**Rules for words** (kind ones):

- A source pays once. A question pays on its **first true answer**: a false answer pays nothing in words, costs its
  action once, and leaves the question open - "Hast thou the rune?" answered No early (true) pays, and answered Yes
  without it is the lie. A pledge or a humble answer pays the first time it is given.
- A line about a principle pays each virtue made of it: Truth - Honesty, Justice, Honor, Spirituality; Love -
  Compassion, Justice, Sacrifice, Spirituality; Courage - Valor, Sacrifice, Honor, Spirituality.

**The five word sources** (all found in the game's own data; nothing added):

1. **Lord British's virtue topics** (his own list: truth, love, courage, the eight virtues, pride, virtue, avatar,
   quest): asking him of a virtue +2 to it; of a principle +1 to each of its virtues; of pride +1 Humility; of virtue
   +1 to all eight. Reachable from the first hour.
2. **Townsfolk's virtue topics**, asked the first time - their keyword names a virtue or principle, +1: Honesty and
   truth 11 (2.6, 2.10, 2.12, 5.3, 5.4, 5.5, 5.8, 5.9, 5.14, 11.1 and 5.9's second), Compassion and love 14 (3.4,
   3.9-3.12, 6.1, 6.9-6.11, 6.13, 6.14, 16.6, 16.11), Valor and courage 7 (4.9, 7.6, 7.8, 7.15, 7.16, 8.2), Justice 11
   (2.8, 3.11, 8.1, 8.2, 8.5, 8.6, 8.8, 8.13-8.16), Sacrifice 3 (3.12, 9.10, 9.14), Honor 4 (10.1, 10.3, 10.6, 10.8),
   Spirituality 4 (3.13, 11.2, 11.11, 12.2), Humility and pride 9 (5.6, 6.15, 12.1, 12.4, 12.7, 12.14, 15.6, 15.7),
   virtue at large 3 (9.10, 15.12, 15.15: +1 to all).
3. **The questions** (section "Words, actions and penalties by virtue" above), resized: a pledge +3; an honest answer
   to an unflagged boast +2; a humble answer +2 (18 askers); a beggar's plea answered Yes +1 Compassion and +2
   Sacrifice; a promise made +3 (Jude, Sniflet); a checkable truth +1 Honesty; a confession's No +1 Justice; the
   court's turn-thyself-in answered truly +3 Justice.
4. **Leads followed** - the quest completions. A topic is a lead where the person never introduces its word
   (not in their name, look, job, health or other answer), so the player must have carried it from someone else: the
   game offers a keyword only once its word has been heard (`Vocabulary.forStub`). 109 such topics in the 256
   records; about 75 are quest leads:
   - **runes** +3 to the rune's virtue: 5.15 William (Honesty), 6.5 Pepper (Compassion), 7.11 Nostro (Valor), 8.5
     Talfourd (Justice), 9.13 Mischief with 9.14 Azure before (Sacrifice), 10.7 Terrin with 10.9 Winthrop and 10.11
     Kline before (Honor - a chain of three, +1 each link before the last), 13.9 Wheatpin and 13.10 Barren
     (Humility), 12.14 Ruskin and 12.15 Nate (Magincia's);
   - **mantras** +3 to the mantra's virtue and +1 Spirituality: 5.3 Cromwell, 6.8 Cricket, 7.8 Aesop, 9.12 Damon,
     10.11 Kline, 11.14 Ambule and 11.15 Barren, 12.5 Faultless and 12.6 Heywood;
   - **the Word's syllables** +2 to each virtue of the principle: 2.1 Robert Frasier (Truth), 3.1 Lord Robert (Love),
     4.1 Sentri (Courage); and the Word itself asked of 11.9 Romasco, 13.4 Zair, 16.12 Brother Zair, +1 Spirituality;
   - **the stones** +1 Spirituality and +1 to the place's virtue: 6.7 Joe, 9.7 Alkerion, 10.4 Skitle, 11.16 Isaac,
     12.15 Nate, 16.3 Sloven, 16.8 Merlin;
   - **the principle's things** +1 to each virtue of it: the book (2.5 Father Antos), the candle (3.7 Derek, 3.16
     Brother Antos), the bell (4.9 Garam, 4.14 Sister Antos);
   - **the other quest things** +1 Spirituality: the horn (3.3, 3.15, 12.9), the wheel (4.3), the orbs (4.13), the
     mystic arms (9.2, 13.12, 13.13), the sextant (10.5), the skull (9.6 Jude, 14.6 Ragnar: also +1 Honor), the
     Abyss (4.4, 16.10), the Codex (16.5), Hythloth (14.8), the altars (1.10), the gate (16.4);
   - **justice's own chain**: Yew's court - misdemeanor and felony asked of the court guard (8.3) and the beggar in
     the cells (8.9), +1 Justice each;
   - **the rest** (+1 to the place's virtue): Serpent's Hold's "who are you looking for" chain (4.11 and 4.12 asking
     after Garam and Durham), 4.16 Michelle (Sentri, the healer), 1.13 Chuckles (the clue, from 2.13 Zajac), 3.8
     Chinup (the grove), 13.15 Little Jon (from 12.2 Ghostly), the reagents' lore (8.4 and 10.10 mandrake, 10.2 and
     11.4 nightshade, 14.9 Starlight), 6.2 Gweno (the beggars, Compassion). About 30 are not leads (chit-chat, a
     riddle's next line): nothing.
5. **Greeting a guard** in each of the 12 places that have one (the owner's): +1 Honor each - talk, so words.

**Tally of the word pool** (offered, against 33 to fill from 0):

| Virtue | Lord British | Topics | Questions | Leads | Guards | Offered |
|---|---|---|---|---|---|---|
| Honesty | 4 | 11 | 36 | 9 | - | 60 |
| Compassion | 4 | 14 | 26 | 10 | - | 54 |
| Valor | 4 | 7 | 29 | 9 | - | 49 |
| Justice | 5 | 11 | 22 | 12 | - | 50 |
| Sacrifice | 5 | 3 | 28 | 13 | - | 49 |
| Honor | 5 | 4 | 22 | 15 | 12 | 58 |
| Spirituality | 6 | 7 | 17 | 49 | - | 79 |
| Humility | 4 | 9 | 42 | 6 | - | 61 |

(Leads include the town's-virtue +1s; Spirituality's are many because every mantra, syllable, stone and quest thing
pays it a little - it may want trimming. Every pool now offers half again what it needs or more; the amounts are
still guesses to tune, and each checkable question and lead is to be confirmed record by record in the table the
code will carry - a test reading the real TLK files, as Ultima V's does.)

**The starting point, again.** With words from 0, a new character starts at 33 to 48 if actions and deeds start at
half (17 and 16), below 1985's 50 to 65. To keep 1985's start - the owner's "model the old progression" - action and
deed pools could start at 25 each: 0 + 25 + 25 = 50, plus the gypsy's fives = 1985's 50 to 65 exactly. Actions and
deeds would then need only 8 more each to fill, which also settles the order-of-play worry (question 2): a virtue's
deeds would no longer demand its dungeon and stone first.

## Round 4: store what happened, compute the points (owner's questions, 2026-11-29)

The owner asked whether the 33 spread should be rebalanced, and whether tracking everything for the journal makes
multipliers easy (say, Spirituality's dialog counting half, since it comes up so often).

**Store the events, not the points.** Every word and deed source is a named entry in a table the code carries (id,
pool, virtues and amounts, a weight). The save keeps only which ids have happened - a set, as Ultima V's `done` -
and the journal reads the same set. Each pool's points are computed from the set every time. So amounts, weights
and multipliers can be tuned at any time without touching a save, and a test can recompute every pool's offer. Only
the action pool is a running value (its repeatables and penalties depend on order, and the -33 floor with them),
with its throttles' stamps as today's `g.virtue` keeps them.

**Fill by share, not by raw points** (my proposal). A pool is full when the player has done a set share of what
that virtue offers in it - say two thirds - whatever the raw total: `fill = earned / (share x offered)`, at most 1,
the excess kept as surplus for the forgiveness rule. Virtues rich in sources (Spirituality's 79) and lean ones
(Valor's 49) then take the same effort; a source added or removed later moves the threshold with it instead of
breaking the balance. Multipliers stay for the cases that want them: a credit that is incidental - the +1
Spirituality on every mantra, syllable and stone - can weigh half, so the virtue's own lines matter more.

**Rebalancing the spread.** With fills by share, the pools' sizes are only their weights. Starting at 1985's 50 (words
0, the gypsy's fives on top; actions and deeds holding the other 50 at the start), what is left to earn - 49 - can be
split three ways:

| Split | Words earn | Actions earn | Deeds earn | Pools (start -> full) |
|---|---|---|---|---|
| A, words-heavy (round 3) | 33 | 8 | 8 | 0->33, 25->33, 25->33 |
| B, even | 17 | 16 | 16 | 0->17, 25->41, 25->41 |
| C, between | 25 | 12 | 12 | 0->25, 25->37, 25->37 |

A leans on dialog, the safest pool (it only rises); B gives acts and the quest an equal say, at the cost of the
order-of-play worry coming back unless the deed share is set low enough; C is between.

## Round 5: decisions so far, and the gypsy in actions (owner, 2026-11-29)

**Decided.**

- **Split C**: what is left to earn after 1985's start of 50 is split words 25, actions 12, deeds 12. Pools (start ->
  full): words 0 -> 25, actions 25 -> 37, deeds 25 -> 37.
- **The gypsy's reading counts in actions, not words** (the owner's reasoning: the choices are made blind at the start;
  in words they would throw the word pool's tuning out of balance; actions are the pool that rises and falls in play
  anyway, so the reading's weight softens there). The owner offered two ways - all of it in actions, or a minor bonus
  spread over the three, actions most. **Proposed: all in actions** - words stay purely what is said in play and deeds
  purely the quest, so each tunes alone, and the spread's small word and deed bonuses would buy little.
- Penalties all land in actions; a true answer up in words, a lie down in actions; firsts (achievements) welcome;
  Justice has its own sources (rounds 2 and 3).

**The numbers with the gypsy in actions.** Each pick is +5 to that virtue's actions: 25 +5 per pick, up to 40 for
the Avatar's own (three picks). The action pool's raw value may sit above its 37: the excess is a **cushion** that a
penalty spends before the virtue's number drops - a starting store of good conduct in the virtues chosen, which play
then moves like any other action. So a new character's virtues read:

| Picks | Actions (raw) | Counts | Meter at the start | 1985's |
|---|---|---|---|---|
| 0 | 25 | 25 | 50 | 50 |
| 1 | 30 | 30 | 55 | 55 |
| 2 | 35 | 35 | 60 | 60 |
| 3 (the Avatar's own) | 40 | 37, cushion 3 | 62 | 65 |

1985's start, but for the Avatar's own virtue 3 short - its action pool already full, its cushion 3. (To match 65
exactly, let a cushion count in the meter up to the pool's cap; I'd leave it: 62 is kind enough and keeps the cap a
cap.)

**Proposed for the rest** (the owner's to change):

- **Fill share**: words and deeds full at two thirds of what the virtue offers in them; the excess is surplus for the
  forgiveness rule.
- **New repeatables**: Hawkwind's counsel pays Humility; a cycle at a virtue's own shrine pays that virtue.
- **After an Eighth**: a penalty to that virtue takes the Eighth as 1985's does, Story asking first.
- **Story and Modern share the catalog**, keeping today's split: Story asks before an Eighth is lost and spares the
  kill-the-innocent penalties; Modern charges them and the cheats.
- **Saves**: deeds and many words can be rebuilt from what a save already holds (runes, stones and things in
  PARTY.SAV; shrines, visions, dungeons, clues and words heard in the journal and vocabulary); the action pool is then
  set so each virtue's meter reads what the save had.

## Round 6: what the player sees, and a starting character both ways (owner, 2026-11-29)

**Decided: cards and tint, in Story and Modern only.** Each virtue's journal card gains three lines - in word, in
action, in deed - each a band word, no number. The game's own words for a reply or an act that moved karma are tinted
(blue up, red down), as Ultima V's. Classic shows neither: it keeps 1985's karma, the band word per virtue and the
ankh, as today.

**Band words for the pools** (proposed; the virtue's own bands stay Astray, Wavering, Seeking, Steadfast, Ready, the
ankh for an Eighth). Words and deeds by how far from their start to full: Untried (none yet), Begun, Growing, Strong,
Full. Actions, which fall as well as rise: Fallen (below 0), Faltering (below its start), Steady (from its start),
Upright (most of the way), Exemplary (full).

**The example.** The gypsy's seven questions are a knockout (four questions, two of their winners, the last two): one
virtue is chosen three times (the Avatar's own), one twice, two once, four never. A paladin, then: Honor three
times, Valor twice, Compassion and Honesty once.

At the start:

| Virtue | Picks | 1985 / Classic | New: words | actions (raw) | deeds | New meter | Band (both) |
|---|---|---|---|---|---|---|---|
| Honesty | 1 | 55 | 0 | 30 | 25 | 55 | Seeking |
| Compassion | 1 | 55 | 0 | 30 | 25 | 55 | Seeking |
| Valor | 2 | 60 | 0 | 35 | 25 | 60 | Steadfast |
| Justice | 0 | 50 | 0 | 25 | 25 | 50 | Seeking |
| Sacrifice | 0 | 50 | 0 | 25 | 25 | 50 | Seeking |
| Honor | 3 | 65 | 0 | 40 (37 and a cushion of 3) | 25 | 62 | Steadfast |
| Spirituality | 0 | 50 | 0 | 25 | 25 | 50 | Seeking |
| Humility | 0 | 50 | 0 | 25 | 25 | 50 | Seeking |

The Virtues screen reads the same in both; only the journal's cards say more in the new. Honor's card:

    Honor              Steadfast
      In word          Untried
      In action        Exemplary
      In deed          Untried

Justice's: Seeking; in word Untried, in action Steady, in deed Untried.

The first hour, both ways (words filling by share: full at two thirds of the virtue's offer - Honor's 58 offered,
full at about 39 raw, so each raw point is worth about 0.65 of the meter; pools kept with their fractions, the meter
rounded):

| Act | 1985 / Classic | New (Story, Modern) |
|---|---|---|
| Lord British asked of honor, truth, courage and virtue | nothing | Honor words +5 raw (about +3); the replies tinted blue; Honesty, Valor, Justice, Spirituality and the rest +1 to +2 raw each |
| A beggar in Britain: his plea answered Yes, then gold given | Compassion +2 (Classic once a 16-move tier; Story and Modern once per hundred moves per beggar) | the Yes: Compassion words +1 raw, Sacrifice +2 raw; the gift: Compassion actions +3, +1 more for the promise kept - this beggar once; tinted |
| A humility asker answered Yes (a boast) | Humility -5 | Humility actions -2 (25 to 23: meter 48, Seeking); the question stays open - a humble answer later still pays its words; tinted red |
| A member flees orcs unhurt | Valor -2, Sacrifice -2 | Valor actions -2, Sacrifice actions -2, Humility actions +1 (once per hundred moves); the flee's warning as today |
| The rune of Honor found in Trinsic | Honor +5 (a find) | Honor deeds +3 (Honor's deed pool: Begun) and +1 for a thing found |
| Trinsic's pledges said (four, Yes) | nothing | Honor words +12 raw (about +8): Honor's card in word: Growing |

After that hour (recounted in round 7: about 75) the paladin's Honor reads about 62 + 3 + 8 + 3 = 76 in the new (the deeds' 4 raw worth about 3: Honor's
deeds full at two thirds of its 21 before elevation, about 14 raw for 12; Steadfast; its card: in word
Growing, in action Exemplary, in deed Begun), where 1985's would read 70 - the new rises by what the player says and
finds, 1985's mostly by the find.

## Round 7: the math rechecked (2026-11-29)

**What holds.**
- The starts: 0 + 25 + 25 = 50, plus 5 a pick in actions. Three picks give 62 with a cushion of 3; 1985 gave 65.
- The cap (25 + 37 + 37 = 99) and split C (25 + 12 + 12 = 49 to earn).
- The forgiveness formula. It has no jump at 0: just under 0 reads 0, the same as just above.
- The floor: -33 with no surplus reads 1.
- The deed offers: 17, 19 and 21.
- The example's bands: under 60 is Seeking, under 99 Steadfast.

**Slips found, fixed here and in the spec.**

1. **Round 3's topics column was off.**
   - It counted Valor's six topics as 7.
   - It applied the principle rule to Honesty, Compassion and Valor, but not to the four virtues made of two or three
     principles.
   - It gave virtue at large (+1 to all) to Spirituality only.

   The questions column did the same with the principle pledges (2.2 and 11.1 truth, 3.2 and 16.11 love, 4.2 courage,
   9.10 virtue). Recounted from the TLK dump with the rule applied throughout:

   | Virtue | Lord British | Topics | Questions | Leads | Guards | Offered (round 3) | Full at | Meter a point |
   |---|---|---|---|---|---|---|---|---|
   | Honesty | 4 | 14 | 37 | 9 | - | 64 (60) | 42.7 | 0.59 |
   | Compassion | 4 | 17 | 27 | 10 | - | 58 (54) | 38.7 | 0.65 |
   | Valor | 4 | 9 | 30 | 9 | - | 52 (49) | 34.7 | 0.72 |
   | Justice | 5 | 26 | 33 | 12 | - | 76 (50) | 50.7 | 0.49 |
   | Sacrifice | 5 | 15 | 36 | 13 | - | 69 (49) | 46.0 | 0.54 |
   | Honor | 5 | 14 | 32 | 15 | 12 | 78 (58) | 52.0 | 0.48 |
   | Spirituality | 6 | 21 | 33 | 49 | - | 109 (79) | 72.7 | 0.34 |
   | Humility | 4 | 12 | 43 | 6 | - | 65 (61) | 43.3 | 0.58 |

   Spirituality's figures are before its incidental credits are halved. Fill by share absorbs the change:
   - no threshold breaks;
   - each virtue still offers half again what fills it;
   - a line is worth a little less in the virtues the principles feed;
   - Justice is no longer thin in words.
2. **Honor's finds and Valor's depths** were in no virtue's offer, yet the example counted the rune's find. Counted
   in the offer, about 26 finds would set Honor's deed threshold and 49 dungeon levels Valor's, tying both to most of
   the quest. They are now **bonus** sources, like the sources after elevation: they pay, and fill those pools sooner
   (often into surplus), but don't count in the offer.
3. **"99 needs all three full"** wasn't exact. The meter rounds, so pools within half a point of full also read 99.
4. **The carried term** said "repaid by gains" without saying which gains. Now:
   - Action gains repay a negative carried term, even with actions full, so the repeatables always lead back to 99.
   - Word and deed gains don't repay it: they raise their pools, so nothing counts twice.
   - A positive carried term is trimmed whenever the sum would pass 99, so it never becomes a second cushion.
5. **Small gaps:**
   - The own-shrine cycle had no amount. It is now +3, as meditation's.
   - For a three-pick virtue, the action band "under its start" clashed with "full". Exemplary is now checked first,
     and the start counts as at most 37.
   - The word and deed bands had no cuts. They are now above 0, a third, two thirds, and full.

**The example, recounted.**
- **The paladin's Honor after the first hour: 75** (1985's 70).
  - Words: 5 (Lord British) + 12 (the four pledges) + 2 (Dupre's and Publius's honor topics) + 1 (Trinsic's guard
    greeted) = 20 raw. At 0.48 a point, that is 9.6.
  - Deeds: the rune's 3 and its find's 1. That is 4 of the 14 raw that make 12, so 3.4.
  - So 62 + 9.6 + 3.4 = 75.
- **Humility after the boast: 49.** Lord British's virtue topic gives 0.6, plus 23 in actions and 25 in deeds.

## Round 8: fewer, bigger sources; a lower start; the journal as hint and debugger (proposal, 2026-11-29)

The owner asked for four things:
- a journal that works both as an in-game hint and as a debugger, so a player short of 99 can see what's missing and
  a save sent in can be analysed;
- a few penalties raised;
- perhaps a lower start, so gains feel bigger;
- fewer word sources, each worth more.

### Where the game reads karma (checked in the code)

| Reads | Where | What it needs |
|---|---|---|
| A companion joins | talk.ts `join` | 40 or more in their virtue (or an Eighth); under 40: "not ... enough" |
| Hawkwind's counsel | hawkwind.ts `counselBand` | bands under 20, under 40, under 60, under 99, 99 |
| The Virtues screen, journal band | virtue.ts `bandWord` | the same cuts: Astray, Wavering, Seeking, Steadfast, Ready |
| Elevation | shrine.ts | exactly 99, and three cycles |
| Lord British's help, the Codex, the mystic arms, the Abyss | lordBritish.ts, codex.ts, search.ts | Eighths (0) only |
| The floor | virtue.ts `karmaDown` | 1 |

1985's starts are 50, plus 5 for each gypsy pick: 50, 55, 60 or 65. The two unpicked-or-once starts read Seeking; the
twice- and thrice-picked read Steadfast. Every start is at least 10 above the companions' 40.

### A lower start: the options

The companions' 40 is the only line a lower start can cross: it decides whether a companion joins at first meeting.

| Option | Start (0 / 1 / 2 / 3 picks) | Pools at the start (words / actions / deeds) | To earn | Above the companions' 40 |
|---|---|---|---|---|
| Today's spec | 50 / 55 / 60 / 62 (cushion 3) | 0 / 25 + picks / 25 | 49 | 10 or more |
| **A** | 45 / 50 / 55 / 60 | 0 / 20 + picks / 25 | 54 (words 25, actions 17, deeds 12) | 5 or more |
| B | 40 / 45 / 50 / 55 | 0 / 20 + picks / 20 | 59 (25, 17, 17) | 0 for the four unpicked virtues: one penalty and that companion refuses until it is earned back |
| C | 30 / 35 / 40 / 45 | 0 / 15 + picks / 15 | 69 (25, 22, 22) | below for most: companions join only once their virtue is earned - a new order of play |

**Proposed: A.** Gains count for a tenth more, the cushion goes (three picks reach 35 in actions, under 37), and no
companion is put out of reach by the first boast. Every start still reads Seeking or Steadfast.

### Penalties: deliberate wrongs weigh more

The rule: the wrongs a player chooses, and which the menu marks, weigh more; those that come of a hard fight, or a
typo, stay as they are. The floor stays -33.

| Wrong | Spec now | Proposed |
|---|---|---|
| A boast to a humility question (once per asker) | Humility -2 | -4 |
| A lie to a question the record can check (once per asker) | Honesty -1 | -3 |
| A town's chest ("Steal chest") | Honesty, Justice, Honor -1 | -3 each |
| Attacking the innocent ("Attack!") | Compassion -5, Justice -3, Honor -3 | -8, -5, -5 |
| A confession belied (said No, then stole there) | Honesty -2 | -5 |
| Jude's promise broken (the skull aloft after promising) | Honor -5 | -10 |
| The skull held aloft ("Skull!") | every virtue -5 | -10 |
| Reagents paid short (now warned "Short!") | Honesty, Justice, Honor -4 | as is |
| Blood refused | Sacrifice -5 | as is |
| A member fleeing unhurt; "Battle is lost" | Valor (and Sacrifice) -2 | as is |
| A wrong mantra | Spirituality -3 | as is |

### Words, trimmed: a choice made, or the quest's own conversation

The dialog re-read (all 241 questions). A word source is kept when the player **chooses** something with the
virtue's meaning, or **follows the quest's own thread**; one paying for mere browsing goes.

**Kept** (amounts proposed):

| Kind | Records | Pays |
|---|---|---|
| Pledges: Yes to "dost thou seek / strive for ..." | Honesty 2.2, 5.3, 5.8, 11.1; Compassion 3.2, 6.2, 16.11; Valor 1.12, 4.2, 4.6, 7.1, 7.2, 7.5, 7.15, 7.16; Justice 8.1, 8.14; Sacrifice 9.1, 9.9, 9.10; Honor 10.1, 10.3, 10.12, 10.14; Spirituality 5.4, 11.2, 11.11; Humility 12.13, 12.14 | +4 to its one virtue |
| Humble answers: No to the 18 boasts | 1.4, 1.11, 2.8, 3.6, 3.9, 5.6, 6.14, 6.15, 7.6, 8.5, 8.6, 8.15, 11.12, 12.1, 12.5, 12.6, 12.7, 12.16 | Humility +2 |
| An honest No where a lying Yes would pay (the reply gives a secret) | 2.7 partial avatar, 13.12 and 13.13 all eight | Honesty +3 (a true Yes later pays nothing more) |
| An honest answer to a boast not flagged | 5.9 never lied (No); 11.3 always the right path (No) | Honesty +2; Spirituality +2 |
| Promises | 9.6 Jude, 14.16 Sniflet | Honor +5 |
| The record's questions (true by what the party has done) | intent to steal or trouble, No: 1.14, 2.14, 4.8, 13.1, 13.2, 14.5, 15.10, 15.16; 8.9 the felon's cell, No; 8.3 turn thyself in, answered truly; 6.9 kill non-evil creatures, No | Justice +2 each, 8.3 +5; 6.9 Compassion +2 |
| The rune's lead (a chain pays once, at its end) | one a virtue | +4 |
| The mantra's lead | one a virtue | +4 |
| The stone's lead | the seven stone records (6.7, 9.7, 10.4, 11.16, 12.15, 16.3, 16.8), each to its stone's virtue | +2 |
| The Word's syllables | 2.1 truth, 3.1 love, 4.1 courage | +3 to each virtue of the principle |
| The principle's things | the book 2.5; the candle 3.7, 3.16; the bell 4.9, 4.14 (once a thing) | +2 to each virtue of the principle |

**Dropped:**
- **Lord British's virtue topics.** Everyone asks them in the first five minutes, so they tell nothing about the
  player.
- **Townsfolk's virtue topics** and **guards greeted**: browsing.
- **The checkable truths** but the three above. They are fragile to map, and a truthful "No, I have not the rune"
  is no choice.
- **The other quest things, the chit-chat chains, the incidental Spirituality credits and virtue at large.**
- **10.6 Aristotle**: the game praises Yes, so paying No would contradict it.
- **3.3 Suzanna**: both answers are told to leave.
- **The beggars' pleas.** A Yes now pays only through the gift: the action's +1 for the promise kept, already there.
- **The principle rule for pledges.** A pledge pays its one virtue; only the syllables and the things, the quest's
  own principle pieces, pay each virtue of their principle.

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

About 110 sources in all, against round 7's several hundred. A source now moves the meter by 1.4 to 5 points, where a
line moved it by a third to three quarters of a point. Every virtue fills from sources reachable before its
elevation: its pledges, its rune and its mantra alone come within a source or two of full.

The cost: with fewer sources the third that may be missed is only a handful. A player who never meets Compassion's
three pledgers can't fill Compassion's words, which is the journal's job to show.

### The journal: a hint for the player, a report for us

**One source of truth.** Every card line is computed from the record: the sources' table, the ids done, the action
log. The report on a save is that same computation, printed in full.

**The card** (Story and Modern), each pool's band and, under 99, what is open:

    Honor                      Steadfast
      In word     Growing
        Dupre's pledge, in Trinsic, not yet made
        2 more with folk not yet met
      In action   Exemplary
      In deed     Begun
        Its shrine, its companion, its dungeon

The hint's rules:
- People and places are **named only once the player has met or heard of them** (the journal already keeps who was
  met and what was heard). The rest are counted. A source after the virtue's elevation is never listed.
- The words are the port's own, never 1985's lines.
- Actions under full name a repeatable that would raise them ("blood given at a healer").
- No numbers, as now.

**The record grows a log.** Today's design keeps actions as a running number, which can't say why it is low. The
record would also keep the action events:
- every penalty and once-only act in full, with the move it came on;
- the repeatables as a count and last move per kind.

That is small and bounded.

**The report** (for us; a save sent in):
- The cheats' Virtues line, or a dev panel, shows the full computation per virtue:
  - the stored karma against the computed;
  - each pool's raw value, fill and surplus;
  - the cushion and the carried term;
  - every source, done or open, with its amount;
  - the action log.
- A tool, `web/tools/u4/karma-report`, prints the same from a save file, so "why isn't Honor 99?" is answered from the
  save alone. It also flags what can't happen: a computed value that disagrees with the stored one beyond the carried
  term, an unknown source id, actions outside -33..37.

### Questions for the owner

1. **The start**: A (45), B (40) or C (30)?
2. **The hints' spoilers**: name only who and what the player has met or heard of, counting the rest (proposed);
   name everything; or counts only?
3. **Lord British's topics**: dropped (proposed), or kept as one small first-hour source each?
4. **The penalties** above: as proposed, or softer or harder?

## Round 9: the owner's answers to round 8, and the start redrawn (2026-11-29)

**Decided.**
- **Lord British's topics are dropped** from words.
- **Hints sit behind a hint button** on the journal's card, and name the town and the person outright: "Dupre, in
  Trinsic". Never 1985's line, and never a source after the virtue's elevation. The plain card shows only the band
  words.

**The start, redrawn.** The owner's aim: a new character's picked virtues reach the companions' 40 at once, and the
unpicked fall a few points short.

What the code shows:
- The start numbers include the gypsy's picks.
- The Avatar's own class companion never joins ("I cannot join thee": talk.ts `companion`), so the thrice-picked
  virtue has no companion to win.
- Every companion also needs experience: the Avatar's maximum hit points at least 100 x the party's size + 100. The
  first therefore joins at level 2, the second at level 3, and so on. No companion joins at the very start in any
  mode; karma decides only whether one joins once the Avatar is ready.

**Proposed: a base of 37, +5 a pick.**

| Picks | Start | Pools (words / actions / deeds) | The companion |
|---|---|---|---|
| 0 (four virtues) | 37 | 0 / 17 / 20 | 3 short: one pledge in the companion's own town makes it up |
| 1 (two virtues) | 42 | 0 / 22 / 20 | joins |
| 2 (one virtue) | 47 | 0 / 27 / 20 | joins |
| 3 (the Avatar's own) | 52 | 0 / 32 / 20 | none (the Avatar's class) |

Left to earn are 62: words 25, actions 20 (17 to 37), deeds 17 (20 to 37).

Every companion's town holds its virtue's pledges, so the 3 points are a small first errand:
- Moonglow 5.3 and 5.8, Britain 6.2, Jhelom 7.1-7.16, Yew 8.1 and 8.14, Minoc 9.1, 9.9 and 9.10, Trinsic 10.1-10.14,
  and Skara Brae 11.2 and 11.11 each have pledges.
- Magincia has its four humble answers (12.1, 12.5-12.7), and three of them make 3.
- Several companions ask the pledge themselves: Geoffrey, Jaana, Julia and Dupre ask a pledge, and Katrina the
  humble question.
- One pledge is +2.9 (Justice) to +5.2 (Compassion), so 37 becomes 40 in every virtue but Humility, which needs three
  humble answers.

A base of 35 would leave a once-picked virtue exactly at 40, so any penalty there would turn the companion away. 36
needs two pledges in Justice's case.

One change in tone: the unpicked virtues start Wavering (under 40) on the Virtues screen and in Hawkwind's counsel,
where 1985's all start Seeking or better.

**The repeatable actions** (every one that moves karma more than once; Story and Modern):

| Act | Karma | Throttle |
|---|---|---|
| Reagents paid in full | Honesty, Justice, Honor +2 | once a town visit, never with a short payment |
| A victory over evil foes | Valor +1 | none |
| A room of evil foes cleared (dungeon) | Valor +1 | each room once a trip |
| All fled from non-evil foes, none of them harmed | Compassion, Justice +2 | once in a hundred moves |
| A non-evil foe flees | Compassion, Justice +1 | none |
| Blood given at a healer | Sacrifice +5 | asked once in a hundred moves |
| A cycle meditated, any shrine | Spirituality +3 | once in a hundred moves |
| A cycle at a virtue's own shrine | that virtue +3 | once in a hundred moves |
| Hawkwind's counsel | Spirituality +3, Humility +2 | once in a hundred moves |
| A thief caught (a won fight with the rogue or gremlin that stole) | Justice +2 | once in a hundred moves |
| ~~Mercy to the beaten (won, no blow at a fleeing foe)~~ | ~~Justice +1~~ | removed by the owner, 2026-12-04: 1985 never rewards sparing an evil foe, and it went against the grain |
| A victory with no member fled | Honor +1 | once in a hundred moves |
| Outlaws beaten (rogues, pirates, gremlins) | Justice +1, on top of the victory's | once in a hundred moves |
| An evil foe beaten within 8 squares of a town or castle | Honor +1, on top | once in a hundred moves |
| The strongest kinds beaten, or foes outnumbering the party | Valor +1, on top | once in a hundred moves |
| The undead beaten | Spirituality +1, on top | once in a hundred moves |
| A member fleeing an evil foe | Humility +1 (with Valor and Sacrifice -2 when unhurt) | once in a hundred moves, never more than the Valor lost |

The repeatable losses: reagents short, a town chest, attacking the innocent, fleeing unhurt, "Battle is lost", blood
refused, a wrong mantra and the skull aloft. A boast and a lie are once per asker.

The fastest way back, per virtue:
- **Valor, Compassion and Justice** are quick: fights, and foes let flee, are unthrottled.
- **Honesty** has only its shrine and reagents, and reagents cost gold. It is the slowest back from a theft, about 5
  a hundred moves.
- **Sacrifice** is blood +5 and its shrine +3, about 8 a hundred moves.
- **Spirituality** is meditation, its shrine and Hawkwind, about 9.
- **Honor** gets its shrine and its patrol and no-flee victories, about 5.
- **Humility** has its shrine and Hawkwind, about 5.

From the floor (-33) to full (37) is 70: about 1,400 moves for the slow virtues.

## Round 10: two kinds of virtue, no timers (owner, 2026-11-29)

Decided, and written into the spec (which now holds the whole model; it wins where earlier rounds differ):

- **Two kinds of virtue.**
  - Action virtues (Honesty, Compassion, Valor, Justice, Honor) keep repeatables that recur in ordinary play.
  - Quest virtues (Sacrifice, Spirituality, Humility) rise only by words, deeds and first-time acts; their action
    pools fill by share.
  - Blood, meditation and Hawkwind become once-only: the first blood given; the first cycle at each shrine; each
    virtue first asked of Hawkwind, and his first counsel. The first flight from an evil foe is a once-only Humility
    act. The last gold given pays once.
- **Penalties are a debt**, repaid by atonement: each cycle at the virtue's own shrine pays 3, and never earns.
- **Dropped penalties in Story and Modern**:
  - blood refused (morally awkward);
  - the Sacrifice part of fleeing (fleeing is Valor's business);
  - a wrong mantra (a puzzle solved clumsily is no wrong).

  The quest virtues' only penalties left are the boast (Humility) and the skull aloft.
- **No hundred-move timers.** Limits are once ever, once per kind, once per fight, or once a town visit. The creature
  bonuses become once per kind (or once per place for Honor's patrol). 1985's own rest between meditations at a
  shrine stays: it is the shrine's rule.
- **The start: 37 + 5 a pick** (37 / 42 / 47 / 52); round 8's word list and penalties; hints behind a button, naming
  person and town.

## Round 11: the skull's mark, owning up, and the Avatar's own companion (owner, 2026-11-29)

- **The skull is its own thing.** Its first holding aloft gives every virtue a mark of 1, once ever. Later holdings
  add nothing.
  - The mark is no debt, and no shrine atones it. Surplus covers it; only what surplus can't cover comes off the
    meter.
  - Casting the skull into the Abyss, already the game's own redemption for it, lifts the mark.
  - It can't block 99: with under 1 of surplus, over a third of the virtue's word sources are still open.
- **Owning up.** A boast or a lie leaves its question open, so answering the same asker truly later clears that
  asker's penalty. The quest virtues' one penalty, the boast, needs no shrine.
- **Counts.**
  - 18 boasts, Humility -4 each.
  - 6 lies the record can check, Honesty -3 each: a lying Yes at 2.7, 13.12 or 13.13, and a false answer at 8.3,
    8.9 or 6.9.
  - 6 places where a confession can be belied (the intent-to-steal askers), Honesty -5 once a place: Castle
    Britannia 1.14, the Lycaeum 2.14, Serpent's Hold 4.8, Paws 13.1 and 13.2, Buccaneer's Den 14.5, Vesper 15.10 and
    15.16.
- **Once a town visit**: only reagents paid in full (Honesty, Justice, Honor +2), at the four reagent shops. A visit
  begins on entering the town, so stepping out and in again starts a new one. It is the one repeatable that gold can
  buy. (Its dungeon cousin, a room cleared, is once a room a trip.)
- **The Avatar's own companion.** The journal's companion list already leaves out the Avatar's own class:
  - journalPages.ts `companionLines` skips it, and the count reads n/7.
  - The town's clues still count that companion's talk, since they can be talked to. Only Join is refused.
  - The new model must do the same in deeds: "its companion joins" is not in the Avatar's own virtue's offer, so
    that virtue's deed pool fills without it. That is now in the spec.

## Round 12: the vendors' ledger; Honesty a quest virtue (owner, 2026-11-29)

- **Boasts and lies are put right by the truth.** They are penalties only until the same asker hears the true
  answer.
- **Reagents: a ledger per vendor**, the owner's design.
  - The four vendors are Moonglow, Skara Brae, Paws and Buccaneer's Den.
  - A vendor is honest once paid in full and while owed nothing.
  - A short payment owes twice the shortfall, under one fixed penalty (Honesty -4, Justice -2, Honor -2) while
    anything is owed.
  - Overpaying repays it.
  - Stealing reagents is a short gain, and the way back costs double.
  - The pay dial already allows paying over the price, from nothing up to all the party's gold. While owed, the dial
    marks "Amends" over the price and "Square" at the clearing amount.
- **The repeatable goes**: "reagents paid in full, once a town visit" was the one karma gold could buy.
  - Honesty, with no repeatable left, becomes a **quest virtue**. Its acts fill by share: each vendor first paid in
    full +2, and the first honest trade in each of the 15 places with a shop +1 (the owner's round 2 merchants' idea,
    a place at a time so it isn't 46 errands).
  - Justice and Honor keep their fight repeatables.
- **Shops, from the shop tables**:

  | Kind | Count | Places |
  |---|---|---|
  | Weapons | 6 | 6, 7, 9, 10, 14, 15 |
  | Armour | 5 | 6, 7, 10, 13, 14 |
  | Food | 5 | 5, 6, 8, 11, 13 |
  | Pubs | 6 | 6, 7, 10, 13, 14, 15 |
  | Reagents | 4 | 5, 11, 13, 14 |
  | Healers | 10 | 1-8, 11, 16 |
  | Inns | 7 | 5, 6, 7, 9, 10, 11, 15 |
  | Guilds | 2 | 14, 15 |
  | Horses | 1 | Paws |

  That is 46 shops in 15 places (all but Magincia).

## Round 13: the owner's answers to round 12, and a lock found and closed (2026-11-29)

**Decided.**
- **Owning up** clears the penalty, but the question's word is forfeit: a word pays only on a true first answer.
- **Hints show the gold owed** to a vendor: the one number they show.
- **An owed vendor** costs Honesty -4, Justice -2, Honor -2.

**A lock found, and closed.** Forfeit words never come back, so enough boasts could put a word pool past filling.
Humility's words fill at 36 of 54; ten boasts would leave 34. The spec now has a **guard**:
`bar = min(2/3 x offered, raw + open)`. The bar never rises above what is still to be had. The forfeiter fills the
pool by doing everything left: a cost, never a lock. The skull's mark is covered by surplus. With no surplus and
nothing left to do, casting the skull at the Abyss lifts it, and that needs no elevation.

**The slack before the guard**, a third of each offer:

| Virtue | Words | Quest actions |
|---|---|---|
| Honesty | 14 | 7.7 |
| Compassion | 9.7 | - |
| Valor | 15.7 | - |
| Justice | 17 | - |
| Sacrifice | 10.7 | 9 |
| Honor | 15.3 | - |
| Spirituality | 13 | 16.2 |
| Humility | 18 (nine boasts) | 7.3 |

## Round 14: truth after a lie, learning lines, a start of 45, and Story against Modern (owner, 2026-11-29)

**1985's answers.** Only the 21 humility questions touched karma:
- a boast cost -5 every time it was said;
- a humble answer paid +10 once in sixteen moves, so it could be farmed.

Every other question was karma-free, and any question could be asked again with no memory of the last answer.

**Decided.**
- **The chain**: truth (word paid, settled), lie then truth (word forfeit, penalty cleared, settled), or a lie left
  standing.
- **Learning lines**, for firsts: the act's own words untinted, then "You feel... humbled." (and its fellows) once, in
  blue.
- **A start of 45 + 5 a pick** (45 / 50 / 55 / 60): every companion joins from the start, as in 1985. Pools are words
  0, actions 20 + picks, deeds 25. That leaves 54 to earn: words 25, actions 17 less 5 a pick, deeds 12.

**Story against Modern, from the code.** Both differ from Classic in the same ways:
- poison stops at 1 hit point;
- consumables stack higher;
- a cleared dungeon room stays empty for the trip;
- aboard ship the hull takes a whirlpool, twister or bomb, which never kill;
- a parked ship is never destroyed;
- camp heals by the plain roll;
- a town's chest holds more gold;
- a sleeping member wakes when struck;
- a healer's cure clears poison;
- torches add to the light left;
- the orb's cost is told;
- the Codex gives three tries;
- the gypsy is their own;
- townsfolk anger by the Apple II's margin, not the PC's;
- each swamp reagent keeps its own find timer.

Where the two differ:

| | Story | Modern |
|---|---|---|
| Hunger | never hurts | takes members down to half their hit points |
| A gremlin's theft | 5 hundredths of food, only with a blow that lands | 15 hundredths, with a blow that lands |
| A fight's experience | the Avatar gets it whole; the companions share it again | split evenly among the living |
| A companion's join | the Avatar's hit points | the Avatar's hit points, or the party's level |
| A broadside aboard ship | never kills | can kill |
| A parked ship struck | nothing | the hull -10 (never under 1) |
| Yew's Vorpal | slow to anger (the Apple's margin) | quick (the PC's) |
| Karma: an act that would lose an Eighth | asks first | doesn't ask |
| Karma: killing the innocent | the attack's penalty only | the kill costs too, and fights mark it "Attack!" |
| Karma: the cheats | free | cost Honesty, quietly |

A dungeon room cleared pays Valor in Modern today. The new spec pays it in both, as an action virtue's repeatable.

## Round 15: colour as the feedback, and a builder's read (2026-11-29)

**Owner.**
- "That one question's word" is the one asker's reward, not the pool.
- The extra blue line is only for misfortunes that pay:
  - "You feel... humbled." after Humility's robbed, sleep, fall, refusal and first flight;
  - "You feel... selfless." after Sacrifice's poisoning, first death and victory with a companion dead.
- Every other first is shown by its tint alone, so the game isn't turned into a mechanical readout.

**A fresh builder's read of the spec** found these, now settled in it (my calls, for the owner to check):

| Found | Settled |
|---|---|
| A penalty taken from a positive carried term could never be atoned | penalties always add debt; a positive carried term is only trimmed at 99 |
| Putting right after the penalty was paid: refund? | the debt is entries; putting right removes what is left of its entry, never refunds |
| A vendor's penalty atoned while still owed: charged again on the next short payment? | no: one entry while owed; a new one only after the vendor is square |
| A No to a pledge or promise | neither true nor false: nothing paid, nothing lost, open for a Yes |
| When the record's questions are true | judged by the action log (chests, attacks on the innocent, kills of the not-evil, recorded in every mode) |
| Honesty, a quest virtue, has atoned penalties (chest, belied, cheats) | the spec said quest virtues never need a shrine: corrected, Honesty's do |
| The stone leads are seven, for eight virtues | one virtue offers 2 less; the builder confirms which |
| The skull cast deed's virtues and offer | every virtue, a bonus, in no offer |
| "Before elevation" after an Eighth is lost | before the first elevation; the hints list what's open again |
| Each virtue's start was never saved | now in the record (the rebuild takes 35 for the Avatar's own class, 20 for the rest) |
| The weight was in no formula | raw, offered and open are weighted sums |
| "Around 41" with full surplus; "54 to earn"; "49 dungeon levels" | about 47 or more; 54 less 5 a pick; 56 |
| The action log "small" yet listing every chest | repeatables (atoned wrongs too) kept as counts per kind; bounded by the table |

## Round 16: two systems side by side; values, not a log; stats on the cards (owner, 2026-11-30)

- **Both karma systems are kept at once, stored apart.** Every act moves Classic's eight numbers by 1985's rules, and
  the new model's record by its own. The mode only picks which the game reads, and a switch swaps them. Eighths are
  shared. The reconcile step and the carried term are gone.
- **Importing a DOS save is not a goal.** The rebuild of a save without the record is gone: such a save (test saves
  only) starts the record empty.
- **The record stores values, not events.** It keeps ids of the once-only sources, a counter per repeatable kind
  ("victories" and a count, not each fight), the debt per kind, the ledgers and marks. The rolling list of recent
  changes isn't needed. The record's size is fixed by the source table, and a test holds it there.
- **Stats on each virtue's card**: the counts the record keeps, as extra lines for the virtue they belong to (for
  example, victories and rooms cleared under Valor; beggars given to under Compassion), in Story and Modern.
