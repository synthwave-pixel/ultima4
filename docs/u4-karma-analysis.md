# Ultima IV karma: analysis for a word / action / deed model (Story and Modern)

> **Superseded (2026-12-18):** the Story/Modern karma was reworked; see `docs/superpowers/specs/2026-12-18-u4-karma-rework-design.md`. Kept for the history of the design.

2026-11-29. Analysis only: nothing in the game changed. The owner's brief: a modernized karma for Story and Modern,
built like Ultima V's port (word = dialog, action = in-game decisions, deed = quest progress) by instrumenting Ultima
IV's existing dialog and events - no new dialog, no map changes; Classic keeps 1985's. The owner's example: alms pay
once per beggar, which turns the beggars into a small quest line.

Lines of dialog are named here by place and record (`loc.rec`, the record 1-based as the journal and `g.virtue.alms`
key them), the person's name and a few words of gist; the game's text is not reproduced.

Places: 1 Castle Britannia, 2 Lycaeum, 3 Empath Abbey, 4 Serpent's Hold, 5 Moonglow, 6 Britain, 7 Jhelom, 8 Yew,
9 Minoc, 10 Trinsic, 11 Skara Brae, 12 Magincia, 13 Paws, 14 Buccaneer's Den, 15 Vesper, 16 Cove.

## 1. Ultima V's port (`web/src/game/modernKarma.ts`, spec `docs/superpowers/specs/2026-10-17-modern-karma-design.md`)

- **Pools, not virtue meters.** Four pools 0-99: words, deeds, battle, quest. Words, deeds and battle start at 75,
  quest at 0. The karma the game reads is `round(0.425 words + 0.425 deeds + 0.15 battle + quest / 10)`, capped by
  the weakest conduct pool (under 25: at most 74; under 10: at most 49). The virtue is only a tag on each change,
  tallied to name the virtue "known" most in each pool.
- **Words** (about 60 conversation choices, `CHOICES` keyed `file:talk:label`): once per choice, the first answer
  only; +1 to +3, and three betrayals at -5 to -15. "Families" cap a kind of answer across the land (dissent 3,
  faith 2, loyalty 2, right 3). Hooked in talk.ts where a question is put and where it is answered. No dialog was
  added; a test reads the real TLK files and fails if the table names a line the scripts don't have.
- **Deeds** rise and fall freely: alms +3 Compassion once per beggar per game day, a prisoner freed +5 once each,
  shrine gold, a paid resurrection; theft, a town chest, cannon on a door, attacking or killing townsfolk.
- **Battle**: a fight won +1 Honor (+2 Valor when outnumbered), fled with foes standing -3 Honor; cheated or auto-won
  fights earn nothing.
- **Quest**: milestones once each (a shrine's quest +6, the Shadowlord +10, a dungeon first entered +1, a ruined
  shrine +2, each regalia +3); one penalty, the mantra given to Blackthorn -15.
- **No decay**, no time throttles except the beggars' day.
- **Modes**: both karmas are always kept; Classic reads 1988's byte, Story and Modern read the pools. Modern alone
  charges the cheats (Honesty, quietly).
- **Seen by the player**: the journal's "The Path" tier word, and under Story and Modern four cards (In word, In
  deed, In battle, In the quest), each a tier word and the virtue most shown. No numbers, no karma lines: the game's
  own words for the act or reply are tinted blue or red when karma moved.
- **Saved** as `path` beside the save; a save without it starts fresh (75/75/75/0), not seeded from 1988's byte.
- **Reuse**: only the pure parts (`POOLS`, `VIRTUES`, `modernKarma`, `PathState` encode/decode, the tier tables)
  could be imported; `deed` and the hooks take Ultima V's `Game`.

**What doesn't carry over.** Ultima V's karma is one number; its virtues are flavour. Ultima IV's eight virtues are
each a gate: a shrine elevates only at 99, a companion joins only at 40 or more, Lord British, Hawkwind and the Codex
read each one, and the mystic arms want all eight elevated. So Ultima IV needs eight readings, one per virtue - three
pools times eight virtues, or pools that feed each virtue's meter. Ultima V's code is a pattern here, not a library.

## 2. Ultima IV's karma today (`web/src/u4/game/virtue.ts`, `docs/u4-virtue-audit.md`, `docs/fixing-1985.md`)

- **State.** `g.s.karma[8]` in PARTY.SAV (offset 0x146; Honesty, Compassion, Valor, Justice, Sacrifice, Honor,
  Spirituality, Humility), 0-99. A new game starts each at 50, +5 to the virtue chosen at each of the gypsy's seven questions (the Avatar's own ends at 65). 0 is an
  Eighth (set only at a shrine: three cycles at exactly 99); losing one sets 99 then takes the loss; the floor is 1.
  Classic's timers live in PARTY.SAV (`lastMeditation`, `lastFound`, `lastKarmaTalk`); Story's and Modern's in
  the port's `g.virtue` (VirtueState: `alms` by beggar, `humble` askers, `blood`, `hawkwind`, `fled`, `reagents`
  this visit, `found` reagent tiers), saved beside PARTY.SAV.
- **One deed table** (`DEEDS`, 24 deeds, a column per mode) applied by `deed(g, name, say)`; the throttles live at the
  call sites. The owner's decision 1 (audit section 8): one karma, PARTY.SAV stays DOS's, plus a deed table.

| Deed | Where | Change | Classic throttle / Story & Modern |
|---|---|---|---|
| boast | talk.ts question | Humility -5 | none |
| humble | talk.ts question | Humility +10 | 16-move tier / each asker once a game |
| alms | talk.ts give | Compassion +2 | 16-move tier / each beggar once per 100 moves |
| lastGold | talk.ts give | Sacrifice +3 (a fix, every mode) | none |
| attackInnocent | attack.ts | Compassion -5, Justice -3, Honor -3 | none |
| townChest | chest.ts | Honesty, Justice, Honor -1 | none |
| fleeUnhurt | combat.ts flee | Valor, Sacrifice -2 | wandering fights only; eased also spares foes beyond reach |
| battleLost | combat.ts endFight | Valor -2 | none |
| fledInnocent | combat.ts endFight | Compassion, Justice +2 | none / none harmed, once per 100 moves |
| foeFlees | foes.ts | Compassion, Justice +1 | none |
| victory | combat.ts endFight | Valor: Classic a coin 0/1, eased +1 | none |
| roomCleared | combat.ts roomLeft | Modern: Valor +1 | a cleared room stays empty for the trip |
| memberKilled | foes.ts | Classic: Sacrifice +1 | none |
| killCreature | combat.ts | Modern: Compassion -2 | a fight the party began |
| killTownsman | combat.ts | Modern: Compassion -5, Justice -5 | a fight the party began |
| reagents | provisions.ts | Honesty, Justice, Honor +2 | none / once a town visit, never when paid short |
| reagentsShort | provisions.ts | Honesty, Justice, Honor -4 | none |
| blood | care.ts | Sacrifice +5 | every goodbye / once per 100 moves |
| bloodRefused | care.ts | Sacrifice -5 | same |
| hawkwind | hawkwind.ts | Spirituality +3 | shares the shrine's 100 / his own 100 |
| find | search.ts | Honor +5 | each thing once; a reagent once a tier |
| skullAloft | use.ts | every virtue -5 | none |
| skullCast | use.ts | every virtue +10 | once |
| meditation | shrine.ts | Spirituality +3 a cycle | once per 100 moves |
| wrongMantra | shrine.ts | Spirituality -3 | Classic keeps the 100 spent; eased gives it back |

- **Readers.** Shrine elevation (99), companion join (40, else "not ... enough", noted in the journal), Lord
  British's help lines (any or all elevated), Hawkwind's counsel (bands 20/40/60/99 and the Eighth), the Codex (all
  elevated, else sent out), the mystic arms (all elevated), the journal's virtue cards, the Virtues screen (a band word
  per virtue - Astray, Wavering, Seeking, Steadfast, Ready - and an ankh for an Eighth; numbers only in the cheats),
  and Story's "Lose an Eighth?" before an act that would cost one (boast, blood refused, town chest, attack, a flee,
  reagents paid short, the skull held aloft; never a wrong mantra).
- **Seen by the player.** Nothing says a gain; a loss is said only as "Thou hast lost an Eighth!". Story and Modern
  mark acts that cost karma ("Attack!", "Steal chest", "Skull!", the flee warning, "No!" at the healer).
- **The creaks the audit lists** (sections 2 and 4): farms (reagents, blood, alms, humility, fleeing the innocent -
  eased since by throttles); silent changes; a member fleeing an evil foe at full hit points costs valor and
  sacrifice unseen; attacking a hostile guard costs; killing an innocent costs nothing once it attacked; valor a coin
  flip; "Art thou an avatar?" Yes counts as a boast.
- **Modes in code.** The DEEDS column, `easedKarma` (Story and Modern), `keepsEighth` (Story), and the throttle
  branches at each site. Tests: `web/tests/u4/virtue.test.ts` most, then shrine, talk, newGame, and about twenty more.

## 3. The dialog (all 16 places' TLK files, read with the port's own reader)

256 records, 16 a place. **241 put a yes/no question** (15 have none). 21 are humility questions; the other 220 change
nothing today. A question comes after one topic (`questionAfter`: job, health or a keyword), so it is reached only by
asking that topic.

**Humility questions (21; Yes is a boast, -5; No +10 once per asker in Story and Modern):** 1.4 guard, 1.7 prisoner,
1.11 Shawn, 2.8 Estro, 3.6 gate guard, 3.9 Diane, 5.6 Patric, 6.14 Julio, 6.15 Mentor, 7.6 Sir Hrothgar, 7.14 X,
8.5 Talfourd, 8.6 Flamis, 8.15 guard, 11.12 White, 12.1 Katrina, 12.5 Faultless, 12.6 Heywood, 12.7 Slim,
12.16 Virtuebane, 14.4 Silver John. Several aren't about pride at all: three ask whether the party are pirates or
an avatar (1.7, 7.14, 14.4), and some reply as if Yes were the right answer.

**Beggars (12 records whose people stand as beggars, tile 0x58):** 1.7 prisoner, 2.16 Shylock, 3.14 Humlock,
4.13 Roderick, 5.11 Daranor, 6.16 Sprite, 8.9 a beggar in the cells, 8.13 Frida, 9.3 Bob, 9.5 Gimble, 11.5 Granted,
11.14 Ambule. **Nine of them ask for help in their own question** (2.16, 3.14, 4.13, 6.16, 8.13, 9.3, 9.5, 11.5,
11.14) - a Yes there costs nothing today, and Give is a separate command. Three non-beggars ask for food or gold too
(9.4 Linda Sue, 9.9 Alex, 14.2 Rankbreath), but Give works only on beggars ("I do not need thy gold").

**What the other questions are** (my reading; each could carry a word without a new line):

- **Pledges** - "dost thou strive for / art thou ...", a virtue named or plain: Honesty 2.2, 5.3, 5.8, 11.1;
  Compassion 3.2, 6.2, 16.11; Valor 1.12, 4.2, 4.6, 7.1, 7.2, 7.5, 7.15, 7.16; Justice 8.1, 8.14; Honor 10.1, 10.3,
  10.12, 10.14; Spirituality 11.2, 11.11, 15.11, 15.12, 15.15; Humility 12.13, 12.14; virtue at large 5.4, 9.10.
- **Boasts not flagged** (a Yes claims perfection, as the humility questions do): 5.9 never lied, 10.6 honorable at
  all times, 11.3 always the right path.
- **Questions the game state can check** - "hast thou the rune", "dost thou know the mantra", "art thou on the
  quest", "hast thou found the shrine / the altars", "art thou a partial avatar / elevated in all eight", "dost thou
  have a ship / the stone": 1.15, 2.5, 2.7, 3.4, 3.5, 3.15, 4.14, 5.1, 6.10, 6.13, 7.4, 7.9, 7.10, 8.16, 9.13, 9.15,
  10.13, 10.15, 11.13, 13.12, 13.13, 14.15, 15.8 and more. A true answer could be honest and a false one a lie.
- **Confessions and intentions** - "dost thou mean to steal / art thou a thief / come to turn thyself in / allowed in
  here": 1.14, 2.14, 3.3, 4.8, 8.3, 13.1, 13.2, 14.5, 15.10, 15.16. Honesty if what follows bears the answer out
  (said No, then stole a chest in that town: a lie).
- **Promises** - 9.6 Jude (the skull used only at the Abyss's mouth), 14.16 Sniflet (the balloon used only for good),
  7.11 Nostro (lead him out), 6.12 Sebastian and 11.6 Mitre (find the skull / the stone), 6.8 Cricket (be quiet).
  Each can be kept or broken by what the party does later: the skull held aloft away from the Abyss breaks Jude's.
- **One that speaks of the rules:** 6.9 a guard in Britain asks whether the party kills non-evil creatures.
- **Chit-chat and lore** (music, soup, smoke, wine, "More?", "know ye this?", riddles): the rest, perhaps half. No
  karma.

**Talk that changes karma today:** the humility questions, Give to a beggar (alms, last gold), Hawkwind, the healer's
blood. Lord British's and the companions' talk change none (a companion's join only reads karma).

## 4. Events a tracker can hook (no new text, no map change)

- **Talk** (`talk.ts`): a topic asked (`conversation`, `says` -> `learnFrom` -> the journal's `heard`), the question's
  answer (`question`, the `yes` boolean), Give (`give`), the join (`join`), the anger roll. A person is
  `location.record`, stable across saves.
- **The journal** (`journal.ts`): already a once-only record of each clue heard (`heard`: `place.record.clueId`),
  shrines come to, visions seen (`v * 3 + cycle`), dungeons entered, syllables, companions named and refused. The
  best source for quest deeds: a mantra, rune, stone, shrine or syllable first learned.
- **Shops and care**: reagents (paid in full or short), healer services and blood, the inn, Hawkwind, the guild,
  horses (`shops.ts`, `provisions.ts`, `care.ts`, `hawkwind.ts`).
- **Theft**: a town chest (`chest.ts`; the square turns to floor, so naturally once).
- **Fights** (`combat.ts`, `attack.ts`, `foes.ts`): who began it (`provoked`), the foe evil or not, a member fleeing
  (unhurt or not), a foe fleeing, the party fled, victory, a kill, an innocent attacked or killed, a room cleared
  (`g.dungeon.cleared`, per trip).
- **Quest** (`search.ts`, `shrine.ts`, `use.ts`, `dungeon.ts`, `codex.ts`): each rune, stone and thing found (PARTY.SAV
  bits), a reagent's moon, a shrine entered and each cycle meditated, a mantra said right or wrong, a dungeon first
  entered, an altar answered, the three-part key, the bell, book and candle used, the skull cast or held aloft, the
  Abyss opened, the Codex's questions.
- **Lord British**: healing and each level raised (`lordBritish.ts`).

**Records already kept and the save.** `g.virtue`, `g.journal`, `g.words`, `g.fog`, `g.mapped`, the cleared rooms;
PARTY.SAV's karma, items, runes, stones. `serializeU4` writes PARTY.SAV plus the port's optional fields; each has a
validator that defaults when missing, so a new record (say `g.karma`, the pools) is additive: no version bump, and
PARTY.SAV's bytes stay DOS's. (The codec's `same()` compares only party, monsters, dungeon map and rooms; a change to
the pools alone would not count as changed for the autosave's de-duplication - to check.)

## 5. What the analysis suggests

- **Keep eight meters; make them derived.** Everything reads `karma[v]`, and PARTY.SAV must hold it for DOS. Under
  Story and Modern each virtue's meter could be computed from its three pools - word, action, deed - and written
  back, so every reader keeps working unchanged. Classic keeps `deed()` and its table as they are.
- **Most sources become once-only, keyed by who or what.** The humility askers already are; the beggars, pledges,
  promises, quest milestones and shops (per town) can be keyed the same way. The action pool keeps some repeatable
  ups and downs - victories over evil, fleeing, harm to the innocent, meditation - as the owner suggested.
- **Budgets matter.** With once-only sources, each virtue needs enough of them to reach 99 from where the gypsy
  leaves it (50 to 65: the Avatar's own virtue wins three of the seven questions), or the shrines can't be had. Rough counts of once-only sources per virtue from section 3 and
  4: Humility the most (21 askers, two pledges), Valor many pledges and every dungeon and stone, Compassion the 12
  beggars and three pledges, Honesty the checkable answers, Spirituality the shrines, visions and Vesper's and Skara
  Brae's questions, Justice the fewest (two pledges, reagents, confessions). Amounts would be sized per virtue so the
  sum reaches 99 with room to spare.
- **Deeds tie karma to the quest**: a virtue's rune, mantra, shrine and stone would each pay that virtue, so the quest
  itself raises karma - the 1985 design's intent, said only in the manual.

## 6. Questions for the owner

1. **Repeatable or finite?** Can a player still reach 99 by doing a virtue's acts over and over (victories, meditation,
   alms each day), or only by the once-only sources, sized so that a player who plays well reaches it?
2. **How do the pools combine into a virtue?** A sum (each pool a share of the 99), or Ultima V's weighted mix with a
   floor where one pool is low?
3. **Lies.** Should a false answer to a question the game can check ("hast thou the rune?" said Yes without it) cost
   Honesty, and a promise later broken (Jude's skull, the confessions) cost Honor or Honesty?
4. **The beggars as a quest line**: does a Yes to a beggar's own question pledge the gift, so Give completes it (word
   then action), or does Give alone count?
5. **Starting point**: does the gypsy's reading still set the starting meters (50 + 5 a card), with the pools filling
   from there?
6. **After an Eighth**: an elevated virtue is 0 and any loss takes it away. Do the pools keep counting once a virtue
   is elevated, and does a loss there still cost the Eighth (with Story's question first)?
7. **Visibility**: keep the band words and marks, add Ultima V's tint on the words of a reply or act that moved karma,
   or add pool cards to the journal (In word, In deed, In the quest) per virtue?
8. **Existing saves**: start the pools from the save's meters (so a save in progress keeps its place) or fresh?
