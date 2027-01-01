# Fixing 1985

What the port found where the PC version of Ultima IV (u4-decompiled, the port's base) differs from the Apple II's
(u4remasteredA2's `documented` branch) or meets an item of the remaster's `fixed` list, and what was decided. A bug -
a fault neither version meant - is fixed in every mode; a difference of design that changes how the game plays as
players have known it is brought to the owner first, and becomes a Thine Adventure rules row or a fix by their word.
(Ultima V's counterpart is `docs/fixing-1988.md` in ultima5.)

## Britannia (plan 2)

The world above ground, from the PC's U4_EXPLO.C, U4_ANIM.C and U4_MAIN.C, played a turn at a time (the spec's clock
tied to turns). Each holds a test in `web/tests/u4/` (world, moongates, wanderers, play).

- **The moons and the wind by turns (design: the port's, the spec's).** The PC stepped Trammel and Felucca, and rolled
  the wind's turn (C_35C7: one time in 64), on its clock's calls (t_callback), so the moons went round and the wind
  turned while it waited for a key; the Apple's moons go by moves. Here both step once a turn (moons.ts, move.ts
  windTurn), the PC's counters at its fastest machine's pace: a moongate is waited for by Pass or a camp, at the food
  and moves that cost, and the same gates open at any frame rate. The moons stand still in a town (C_3B83) and below
  ground, as 1985's. A save keeps the phases (PARTY.SAV) and the wind starts north after a load (the PC's U4_INIT.C).
- **The whirlpool to Lock Lake (kept as 1985: the owner's, after 12d).** A whirlpool on the party carries it, aboard a
  ship, to Lock Lake by Cove (C_7918, every mode): water of its own, 200 squares no sea reaches, the great land of
  Britain its shore. The party walks home; the ship stays on the lake. Cove's hint in the journal says so (The journal,
  below); Summon a ship serves a party with no other (Cheats). Ships and the lake as a whole - the whirlpool's carrying,
  ships left on the lake, more than one ship, the pirates the only source, the hull - are kept for the owner's later
  look (`docs/u4-walkthrough-audit.md`, After 12d).
- **Ship help (the owner's, 2026-12-19: Story and Modern).** Ultima III's port's: a party on the coast (on foot or
  horseback beside sailing water) with no ship and no pirate within 16 squares, its Avatar past the second level, is
  sent a pirate on the sea 7 to 12 moves of water off, out of the view and inside the window; then none for 150 turns in Britannia
  (shipHelp.ts, called before C_5851's roll). With the four wanderers' slots taken it replaces the creature farthest
  off. Classic spawns as 1985. Playtest F36.

## Towns (plan 3)

- **Open and Jimmy east and west only (PC), any way (Apple II).** The PC's CMD_Open and CMD_Jimmy (U4_EXPLO.C) refuse
  a door north or south ("Not Here!"); the Apple's `cmd_open_door` and `cmd_jimmy_lock` (ULT4.s) take any of the four.
  Every one of the 57 doors in the sixteen places' maps is reached from the east or the west, so the two never differ
  in play. Kept as the PC has it. (Checked 2026-11-18, against GOG's .ULT files.)
- **A horse left in a town took a townsman's place (both versions' bug, fixed: the remaster's "dismounting horse in
  certain townes").** C_4164 (the Apple's `@find_empty_slot` too) looks for a free slot from 31 down to 8, Britannia's
  things', in a town as well; with 8-31 all taken - Minoc, Jhelom, Paws, Vesper, Magincia, the Lycaeum, Empath Abbey,
  Serpent's Hold, Buccaneer's Den and Lord British's upper floor - it rolls one of 16-31, and the townsman there is
  gone. In a town the port looks through all 32, and Board takes the horse back from any of them, as the remaster does;
  Britannia's 8-31 are unchanged. Every mode (`move.ts` leave, take; slots.test).
- **Someone in the way steps aside at two Passes (the port's, Ultima V's ultima5 5f1dd61; Story and Modern, a Thine
  Adventure rules row).** 1985's townsfolk wander a random way half the turns (C_5293), so one in a doorway or a
  passage was waited out Pass after Pass. In Story and Modern one of the place's people who wanders - one of the eight
  classes, a guard, a citizen, a bard, a jester, a beggar or a child, its movement 1-0x7f; not one posted (0),
  following (0x80) or hostile (0xff), nor a horse, the bull, Lord British or a creature - beside the party at two
  Passes in a row (B, Space or A's Pass) takes one step at the second to a square not beside it, by its own wandering's
  rules (C_4E94: within the place, onto nobody nor the party, onto ground it may stand on), which of those open by
  chance; where none is, it stays. That step is its move for the turn; anything but a Pass between starts the count
  again. Ultima V's takes it under every rules setting; here it changes 1985's town rules, so Classic is 1985's, no
  chance spent on it (`townsfolk.ts` passAside, stepAside; play.ts; `web/tests/u4/stepAside.test.ts`).
- **A follower finds his way (the port's; Story and Modern).** 1985's follower (movement 0x80, C_51A7) takes one
  straight step toward the party a turn, across or down, and waits where it is walled: Jhelom's Nostro, freed from the
  passage inside the town wall, falls behind at its first corner and is stuck for good once the party leaves it. In
  Story and Modern one who follows and has a conversation (Nostro alone in the files; the 31 shopkeepers who follow
  have none, and stay behind their counters) steps along a shortest way to a square beside the party, round corners
  and through secret doors, by C_4E94's rules for the step; of the ways as short, the one over the fewest of the
  line's squares. The hostile, and Classic, are 1985's (`townsfolk.ts` wayStep; followRoute.test).
- **The library's lettering (the remaster's, not taken).** The Apple's remaster relabels the Lycaeum's shelves for Lord
  Terence's "look under T" (its shelves are lettered A, E, I, N, R, V, so T falls on R's); the port reads the PC's
  LYCAEUM.ULT as it is: the puzzle as 1985 set it.

## Talk (plan 3)

- **Karma could wrap round (PC bug, fixed).** karma_dec (U4_UTIL.C) takes a virtue down and sets it to 1 "if it is 0
  or less" - but the virtues are unsigned 16-bit, so 3 less 5 is 65534, never caught; the next karma_inc then caps it
  at 99, an Avatar's worst made best. The port keeps a virtue at 1 at least, as the code means. (Talk's humility
  question takes 5; the deeds of plan 6a more: Virtue.) Every mode.
- **Angered into a fight: the PC at a margin of 0x40, the Apple II at 0x80 (design difference, the owner's rules
  row).** Every answer first rolls a random byte against the record's turn-away chance; under it, the townsman turns
  away - or, the margin large enough, cries "On guard! Fool!" and turns hostile. The PC (C_A4B4) fights at a margin of
  0x40, the Apple (`talk_prompt`, TALK.s) at 0x80. Five records have chances of 64 or more: Suzanna (Empath Abbey),
  Gimble (Minoc) and a guard of Trinsic at 64 (the PC: a fight one question in 256; the Apple: never), Vorpal (Yew) at
  96 (the PC: one in eight; the Apple: never), Brigant (Buccaneer's Den) at 128 (the PC: one in four; the Apple: one in
  256). The owner's choice (talk.ts `angerMargin`): Classic the PC's 0x40 - the one row where Classic takes the PC's
  design over the Apple's; Story and Modern the Apple's 0x80, the PC's near-random attacks felt as a bug, but Brigant
  keeps the PC's in both and Vorpal the PC's in Modern.
- **The humility question agrees.** Both weigh it only where the record says, a boast -5 and modesty +10 once in a
  while (the PC by sixteen moves, the Apple by the tens digit of its decimal move count: kept as the PC).
- **Bye.** The PC says "Bye."; the Apple "<pronoun> says: Bye." Kept as the PC.
- **The words heard, matched as a typed word is (the port's learning, plan "loose ends").** 1985 has no list: the player
  types, and C_A4B4 matches the first four letters, a keyword shorter than four only whole (`strnicmp(k, typed, 4)`).
  The port's list learnt Ultima V's way (any word beginning with a keyword of three letters or more), so a beggar's BEG
  came with "begone", Brigant's IT with "itself", Honor's mantra BEH with "behind", and the topic was offered under a
  word that typed would not answer. Now a word heard says a keyword, a topic or a mantra as typed it would (u4Lexicon
  `matches`, the shared Lexicon.says of ultima5 PR #38): BEG is offered once "beg" is heard, as "beg"; a long topic by
  its first four ("heal" is Lord British's health, as typed). Every mode; of plan 6a's note (Virtue, below), "behind" is
  no longer learnt for BEH, "summon" still is for SUMM (four letters, as typed), and "lumber" is LUMB's, a keyword.
- **A keyword the health topic masked (both versions' slip, fixed).** C_A4B4 tries name, look, job and health before
  a townsman's two keywords, each on four letters, so Calabrini's (Moonglow's inn) and Michelle's (Serpent's Hold) HEAL,
  health's own four, was never answered typed (the remasters rename it: the Apple's "masking HEALTH", the C64's
  "conflict with health"). The controller's menu always offered it on a line of its own. Typed (Keyboard input), a
  keyword a standard topic would mask is answered to anything that says it but the topic's word whole: "heal" and
  "healing" are the keyword, "health" (or a word it begins, "healthy") the health; to anyone else "heal" is the health,
  as before (`talk.ts` interest; words.test). Every mode. No other keyword of the sixteen places meets a standard topic.
- **Estro's keyword (the PC's slip, fixed).** Estro of the Lycaeum calls his work "Research" but listens for REAS: only
  "reason", a word strangers say in other towns, reached his first answer, his own word never - the PC's slip in both
  its versions, and the first Apple release's; the later Apple and Amiga releases read RESE, as the C64 remaster mends
  it ("misspelled keyword") and the Apple remaster's `fixed` branch has it. RESE, two letters of LYCAEUM.TLK at the PC's
  offset, every mode, a mod's file left as it is, as v1.01 mended the Yew prisoner's SINE (`data/patches.ts`
  TALK_FIXES; words.test).
- **The C64 remaster's talk repairs, the PC's already.** Water's, Alkerion's, Shamino's and Charm's questions, the Yew
  prisoner's SINN and Serpent's Hold's gate guards (their conversation number, not Baron Sentri's) are Origin's v1.01
  (GOG's copy; Steam's v1.00 patched to it, data/patches.ts V101). Thevel's question follows his first keyword in both
  PC versions: his "regular Joe" is the Apple's data alone. Nothing to do.
- **LOOK and Katrina, the Apple's own.** The Apple prints "YOU SEE A" before a description that has its own "A" (the
  remaster's "redundant word"); the PC's TLK_look says "You see " (D_2AC5), as the port. The Apple's join prints both
  excuses where Katrina's virtue is short ("humbleexperienced"); the PC's TLK_join returns after the first, as the
  port's join (talk.ts).
- **The remasters' spelling and grammar of the talk (not taken).** Both rewrite many lines' spelling, punctuation and
  case; the port reads the PC's TLKs as they are (the text fixes are B3's alone, Creation).
- **Four questions the Apple's remaster makes humility's (not taken: the owner's).** Its `fixed` branch's talk data
  flags Browning's (Moonglow), Aristotle's (Trinsic), Santayana's (Skara Brae) and Slysam's (Buccaneer's Den) questions
  as humility tests ("NPC questions worded as humility tests were not flagged"); both 1985 versions and the PC's v1.01
  flag the same 21 records (`docs/u4-virtue-audit.md` section 1), and the port reads the PC's flags. Four more askers
  would be four more boasts to lose an Eighth by and, in Classic, four more farms: a change of play, kept for the owner.
- **Britain's child's song (the port's, plan 12b: the pilot's find).** A keyword with a space in it - the PC's TLKs have
  one, the child's HO E, the first four characters of his song as typed - was never offered by controller: its words
  one at a time are no word of the game's. Heard, the phrase it begins is kept as one word ("ho eyo", as said) and the
  menu offers it (u4Lexicon.ts spacedKeywords, learnSpaced; words.test).

## Lord British (plan 3)

- **His help's fourth rule: the PC ANDs the karmas' bits (PC bug, fixed).** C_E21E (U4_LB.C) sends the party to the
  Seer Hawkwind when no virtue is yet elevated - written `_hones & _compa & ... & _humil`, a bitwise AND, which two
  karmas sharing no bit end (32 and 64: none elevated, yet the rule fails and he speaks of the stones). The Apple II
  (`lb_help`, u4remastered's lord_british_help.s) tests each virtue for 0, as the PC means. The port asks the Apple's
  question. Its sixth rule (any not elevated) ORs them, which is right either way. Every mode.
- **The Abyss's answer stops short on the PC (PC bug, fixed).** In AVATAR.EXE (GOG's and Steam's alike) the answer
  to "abyss" (D_6DF2) has seven stray bytes and a NUL after "...remaining in Britannia!", so the PC prints a little
  garbage there and stops; the rest - where in the Abyss the Chamber of the Codex lies, and who alone may enter it -
  lies unread behind the NUL. The Apple II says all of it. The port reads on past the stray bytes (avatarExe.ts).
  Every mode.
- **Levels stop at 8.** C_E4C3 raises a level for each doubling of 100 in a member's experience; experience is held
  under 10000, so 8 is the top, as the manual says. The port caps it at 8 as well, so a save edited past 9999 is not
  levelled to 10 (1000 hit points). No play difference.
- **Levelling raises the dead.** C_E4C3 makes a member Good as it levels them, dead or not - on the PC and the Apple
  II (both set the status to G). Kept: the 1985 game's, in both.
- **His help's first rule.** The Apple II's move count is decimal (BCD) and its first rule reads only part of it,
  so its early advice comes back every 10,000 moves (the remaster's `fixed` list); the PC's count is a 32-bit number
  and the rule `moves < 1000` holds once. Kept as the PC.
- **Moonglow's island.** The Apple II's Lord British puts Moonglow on the wrong island (the remaster's `fixed` list);
  the PC's text, which the port reads, has it on Verity Isle. Nothing to do.
- **The gallop ends at his raising (port bug, fixed: the pilot's find, plan 12a).** C_0EB1 clears D_95C6, the gallop,
  as it raises the party, and U4_END.C as the Codex's door takes the party in; the port kept its gallop on the play
  screen, so the next horse mounted after a raising set off at a gallop unbidden. Now the game's (U4Game.gallop),
  cleared at the raising, at the Codex's door and with a horse a cheat leaves, as X-it clears it (death.ts, codex.ts,
  cheats.ts). Every mode.

## Combat (plan 4)

The owner's rules for combat (2026-11-18): Classic is the Apple II's design with the PC's bugs fixed, but for two
choices of the owner's (the angered townsman's margin, above, and experience). Every row is every mode unless it names
one; `A2:` lines are `ULT4.s` on u4remasteredA2's `documented` branch. Each holds a test in `web/tests/u4/`.

- **The hit (design: the Apple II's).** The PC never misses from 40 dexterity and hits 129 + dex in 256 below it
  (TryDamage, U4_COMBA.C:290); the Apple hits under 128 + 2 dex (A2:7484-7495). The Apple's, in every mode
  (blows.ts memberHits; blows.test).
- **Experience (the owner's).** Both versions give a kill's worth to the killer. Classic keeps that; Story and Modern
  share it among the living short of the cap, rounded up (blows.ts giveXp; Story's as Modern's since 2026-12-19). Story
  and Modern also pay the quest's milestones to each living member, each a part of the member's own level, about three
  levels in all (2026-12-04, measured in levels since 2026-12-19: questXp.ts,
  [the table](u4-features.md#experience-for-the-quest)), as Computer Gaming World argued Ultima IV should have.
  Experience stops at 6,400, the eighth level, in every mode, rather than 9,999 (2026-12-19, experience.ts).
- **A companion's join (the owner's).** TLK_join takes a companion where the Avatar's hit points are at least 100 for
  each of the party they would make: an eighth wants level 8. Classic keeps that. Story and Modern, whose shared experience would make each companion slow the next, take one too
  where the party's experience in all would give that level (talk.ts partyLevel), as if every fight's had gone to the
  Avatar; with no visit to Lord British needed for it. The pilot's find (plan 12c). In Story and Modern a companion
  joins at the Avatar's level less two at the least (2026-12-04, talk.ts).
- **How many foes (PC bug, fixed: the Apple II's).** The PC reads a creature's group size (D_242A) only on a roll of 0,
  so any creature comes 2-8 strong; the Apple reads it always, `(rand % max + max) / 2` (A2:6063-6075). Every mode
  (battle.ts foeCount; battle.test).
- **A pack's leader (design: the Apple II's).** One roll: 1 in 32 the leader's leader, 3 in 32 the leader (A2:6096-6105);
  the PC rolled 1 in 32 and then 1 in 8 apart.
- **Food in a fight, and rounds as moves (design: the Apple II's).** The PC eats a ration's hundredth a member each
  round and counts each round a move (U4_COMBA.C:172, U4_AI.C:556-561); the Apple does neither (A2:4246-4250,
  6704-6716). The Apple's: a fight neither starves the party nor brings the moves' tiers of creatures nearer.
- **Karma for attacking the innocent (design: the Apple II's).** Compassion 5, justice 3, honor 3 (A2:1020-1030); the
  PC took 5 of each (CMD_Attack). For a townsman, or a creature not evil.
- **The wisp (design: the Apple II's).** Its leap ends its turn (A2:6334-6349); the PC's wisp leapt and acted.
- **Chests (design: the Apple II's traps; the owner's gold).** The PC's trap code can reach acid and poison alone
  (C_7150's mask leaves bit 0 clear); the Apple springs any of the four, acid 9 in 16, sleep and poison 3, the bomb 1
  (A2:2609-2711). Gold: Classic 0-99 (the Apple's), Story and Modern 10-96 (the PC's).
- **Burns and blows on the whole party (design: the Apple II's).** Fire or lava 0-29 (the PC's 16-47). A broadside,
  a serpent's fire, a whirlpool or a chest's bomb: aboard ship the hull 10 and each member half the time 0-24 (the PC's
  10-24, the crew spared aboard ship) (A2:8983-9042) - the Apple's routine taken whole. A twister's four blows the
  crew's alone: the Apple strikes with the party's transport set to the twister, so the hull is never touched
  (`enter_twister`, A2:5485-5497); the PC took 10 of the hull four times and spared the crew. A ship that sinks raises
  the party at once (C_0EB1 does not return), and nothing more of that turn is played.
- **Harm to ship and crew by mode (the owner's).** Classic: the Apple's, above. Story and Modern aboard ship (the
  owner's, after 12e): the hull is the party's armour - every blow on the whole party, a broadside, a sea creature's
  fire, the whirlpool or the twister's four, is rolled as above and then scaled by (100 - hull) / 100, rounded down,
  from the hull as it stood before the blow (the wheel's 99 lets 1% through, a hull of 1 lets 99%), and takes 10 of the
  hull, never below 1: the ship never sinks. The hull keeps its 50 on boarding another ship, its mending to 50 and the
  wheel's 99. Modern's broadsides and fire may still kill, the whirlpool and twister never; Story's blows never kill at
  sea (each member left 1), so its ship is lost only with a fight. A party dead aboard ship - Modern's blows, or a
  fight lost at sea in either - hears "The ship goes down with all hands!" (the port's) before the raising, which
  leaves it on foot at the castle and the ship gone, as 1985's. Off a ship, Story and Modern: a broadside or fire as
  1985; a whirlpool, a twister or a chest's bomb hurts, never kills (each member left 1) (wanderers.ts harmFor,
  death.ts SHIP_LOST; wanderers.test, death.test). A hull a Classic save left at 0 takes the whole blow and stays 0.
- **Every creature beside the party attacks (the owner's).** Both versions let one attack a turn (C_5712 returns at
  the first); the next waited a turn. Each now attacks in its turn: a fight won, the creatures after it go on from
  where the turn left off; a fight fled or lost ends the turn (wanderers.ts creaturesTurn).
- **Britannia's creatures' steps (the owner's: between the two).** Turned back to where they came from one time in
  two (the PC 1 in 4, the Apple 3 in 4); three tries to step, chasing or wandering (the PC 4 and 3, the Apple 2).
- **The battlefield by ground.** A dungeon's entrance (0x09) fights on DUNGEON.CON (the PC's: the game's file for
  it; the Apple has no case and fights on grass); tiled floor (0x16) on the Apple's stone ('D', which is
  DUNGEON.CON; the PC fought on grass).
- **The cannon (design: the PC's).** Passes through a whirlpool and the balloon; the Apple's struck any object.
- **Kept as the PC where the Apple II errs.** The Balron's field (the Apple's red missile is a bug its remaster
  fixes, A2fix:8336-8381); a creature's blow turned by the member's armour (the Apple reads the wrong field, A2:7035,
  unfixed by the remaster); fleeing at full health judged on the whole hit points (the Apple compares the hundreds,
  A2:7313-7317).
- **Poison and hunger on the march (the owner's).** Classic's kill as 1985's; Story's and Modern's poison stops at 1
  hit point, Modern's hunger at half a member's hit points, Story's never hurts (Ultima V's eased rules).
- **Lord British's raising (the owner's).** 1985 wakes a dead party with 200 gold and 200 rations, the arms and armour
  carried and not readied gone. Classic keeps that. Story and Modern only top the gold and food up to 200 each and keep
  the arms and armour: a death costs the place, the dungeon and the aura (death.ts). Found by the pilot's lone Avatar,
  whose six deaths each took its gold; Story matches Modern for now, so the gentlest rules never cost more at a death.
  Kept for a closer look later (`u4-walkthrough-audit.md` section 12).
- **All is lost (the port's, from Ultima V: the owner's, 2026-12-11).** 1985 leaps a dead party straight to Lord
  British's side. Now, in every rule set, the view fades to black after the death's lines, and a menu offers the last
  save, one of the seven before it (each greyed where there is none) or Lord British's aid; his words, and his castle,
  come only once he is chosen. A save taken up begins play afresh from it (death.ts allIsLost, TakenUp; main.ts).
  The raising itself is unchanged, Classic's included.
- **A foe's hit points signed (PC bug, fixed).** `char _HP` (U4_COMBA.C:182): a foe left above 127 read as dead, and
  one struck more than 128 past 0 as standing. Unsigned, as the Apple's borrow.
- **A creature's blow read as BCD (PC bug, fixed).** C_96B9 rolls 0 to power/4 less one and then reads it as BCD,
  `(x >> 4) * 10 + x % 10`: 39 at most, and some values never. The roll, as the Apple's.
- **A sleep field takes the strong (PC bug, fixed).** C_9F7B sleeps a creature when its hit points are a roll or more;
  the Apple, when the roll is (A2:6606-6612), as xu4. The Apple's: the weak sleep.
- **A rogue's theft wraps (PC bug, fixed).** C_9BA6 took the gold as unsigned and wrapped to about 65,000 when there
  was less than it took; none left instead.
- **A chest in a creature's slot (PC bug, fixed).** C_8228's precedence (`si >= cond ? 8 : 0`) let a chest left
  outdoors take one of the eight creatures' slots; slots 8-31 only (since 2026-12-29 the chests' own, 32-55).
- **Townsfolk's strength (PC bug, fixed).** C_7C25 added a townsman's tile unhalved, past the power table into the
  next (the remaster's "enemy strength for non-monsters"); halved.
- **Oil at range 0 (PC bug, avoided).** C_60F1's loop never ran and left its result unset; the range dial is 1-9.
- **The dungeon's file left open at death (PC bug, nothing to do).** C_0EB1 zeroes the TLK's handle where it means
  the dungeon's; the port holds no files.
- **The remaster's fixes for combat.** Bridge trolls never come at the balloon aloft (landed on a bridge with the party
  aboard, they come as on foot: the owner's); a chest is never attacked, nor talked to (C_7DFE clears the slot's talk
  with it); townsfolk's strength (above). Its stack overflows - attacked by wandering creatures or bridge trolls, the
  whole party killed, a moongate's jump, Ztats in a fight - are the Apple's own (6502 frames left by a JSR, JMP or
  BRUN); the port's are calls that return. The skull in a fight is Items' (plan 5c).
- **Combat's erratic figures (the remaster's, the Apple's own).** The remasters give a townsman fought as a foe a
  figure that animates sanely (a prone body, a horse, the walking figure, Yew's campfire, an ankh). The PC flips bit 0
  of any foe's tile under 0x90 each frame (C_3D35: a horse turning about, an ankh a chest); the port draws a foe's tile
  as it came, flipping none (battle.ts, play.ts).
- **Names for the "phantoms" and a campfire that spits fire (the remaster's, not taken).** A townsman fought whose tile
  has no creature's name - a horse, an ankh, a campfire - is "Phantom" (names[20]) in the PC's lines, and the port's
  (data/avatarExe.ts creatureName); Yew's campfire, attacked, walks and strikes as any townsman (C_98E4). The Apple's
  remaster's own names and a stationary fire are enhancements, a change of play: kept for the owner.
- **One member alone in a fight (the remasters' "select an active character", the port's Solo).** Ultima V's Solo on
  a fight's menu by controller, for a party of more than one, till that member leaves the field or is hurt
  (combat.ts); 1985 had none.
- **Auto combat spares the innocent (the owner's, after 12c; every mode).** In a fight the party began - its own Attack
  on a townsman or a creature not evil - auto combat never strikes one, and where only they are left it hands the fight
  back ("Auto combat spares the innocent"): theirs is the player's choice, at the karma it costs (autocombat.ts
  spared). The pilot lost Compassion's Eighth to seahorses that came with nixies.
- **Auto combat fights what a harmless creature began (the owner's, 2027-01-01; every mode).** It had walked the party
  out of every fight that rats, bats, spiders, insects or pythons began, which read as fleeing for no reason. Such a
  fight is not the party's doing and killing in it costs nothing (combat.ts innocentKilled), so it is fought as any, quick
  fights with it. Classic's compassion and justice for fleeing the innocent are still had by fleeing by hand.
- **A save loaded anywhere (the owner's, 2027-01-01).** Manage Saves' Load a save was grey over a command's menu, so in
  most of a fight. It is had everywhere now, and the save is restored only once the play screen it was chosen in has been
  left (death.ts TakenUp, takeUp), so nothing a talk, a shop or a fight puts back as it ends lands on it.
- **A room's exit walled up behind the first out (1985's, fixed in every mode).** "All must use same exit!" holds a room's
  party to the side its first member left by, but a trigger may wall that side up: Deceit's level 2, the room at the west
  end of its second row, shuts its west doorway when (6, 5) is stepped on - under anyone standing in it, who can still step out -
  and opens it again at (5, 2), which nothing tells. With no way left to that side for anyone in the room, the next side
  taken becomes the party's (combat.ts sameExit, exitOpen). The room itself is as 1985 drew it.
- **A room that changes says so (the owner's, 2027-01-01; Story and Modern).** A step onto one of a room's trigger squares
  (67 of the 176 rooms have them) changed others without a word or a sound, as in 1985, and a wall come from nowhere read
  as a fault. Now "You hear a click...", a click, and the changed squares blink (combat.ts trigger, fightShow.ts clicked),
  only where a square did change; one line for a way opened, a wall or a hazard alike. Classic is as 1985, silent.
- **Kept as 1985 (the pilot's, plans 12d and 12e).** A pirate's ship chases in a straight line alone (C_5443, C_5500),
  land between leaving it turning where it is. A beaten pirate's ship on a landing's one square: X-it at sea, step onto
  it, Board (a new hull, 50), or walk over the ships to the shore. A room whose foes no blow reaches - a ghost or zorn
  in rock, a Reaper or Balron behind fields, a chest in a ring of energy - is answered by 1985's spells (Tremor, Undead,
  Dispel, Negate) or by leaving it, which costs no virtue; the journal's Tips tell it (The journal, below).

- **The owner's for the controller and the eased rules.** Y casts in a fight, as C. The last dagger or flask of oil
  kept in Story and Modern (Ultima V's): struck at arm's length, never thrown away. A round in which no member can act
  (all asleep) is shown before the next. A member burned to death is Killed!, as from a blow. What costs karma says
  so (Ultima V's port): Attack! for a townsman or a creature not evil, Steal chest for a town's own; the same action
  underneath, and the keyboard's A and G as 1985's. Walking into anyone never attacks (1985's Blocked!) - but
  for an evil creature in Britannia, attacked as A's Attack would (the owner's, 2026-11-27: Ultima V's; no karma at
  stake).
- **No armour bonus (plan 4b, the owner's).** Armour is the Apple's in every mode: a foe's blow is turned when the
  armour's value is the roll (0-255) or more. Ultima V's Story and Modern bonus was weighed with the fight simulator
  (`web/tools/sim/u4fights.ts`) and set aside. Armour turns melee blows only (spells, breath and missiles go round
  it), so a bonus does little to a fight's cost - Story +48 and Modern +16 took 3-19% off, and even every blow turned
  leaves 71% - while it makes the best armour untouchable: the Mystic Robe (248) turns every blow from +8, Magic
  Plate (208) from +48.
- **Auto combat (plan 4b, Ultima V's).** The Commands menu's Auto combat: Off, Allies (the Avatar the player's),
  All; B twice turns it off. Each turn played strikes the snap target, else steps the shortest way to a square to
  strike from, round walls and over nothing that burns, poisons or sleeps where it can. A dagger only at arm's
  length; oil (but for the last flask, kept), and a halberd with a foe beside (it reaches two squares, not one), left
  to the player for that turn: the party's stock theirs to throw. Thirty turns, or twelve rounds, with no foe hurt hand the fight
  back. The line is the fight's, and the Pause menu's too (plan "loose ends").
- **The same in both (checked).** Magic points back each round; sacrifice up 1 when a member is killed; a gremlin
  takes 25 rations (Classic keeps it; Story and Modern below); a town's own chest costs honesty, justice and honor 1
  each.
- **The gremlin (the owner's, after 12e; Story and Modern).** C_9CBC takes 25 rations each turn a gremlin stands beside
  a member (one step, not fleeing), with no roll and before its blow, which is then struck as any other: a gremlin
  could empty the packs while its blows were all turned. In Story and Modern it steals only when its blow lands - past
  Protection and the member's armour (C_9BE5), whatever the blow's damage - and takes 15 rations in Modern, 5 in
  Story, after the blow; its 'stolen' sound with the theft. Classic is 1985's (foes.ts gremlinTakes; foes.test).
- **Vehicles and chests kept apart, 24 of each (a bug, fixed in every mode; the owner's, 2026-12-29, after a player's
  report).** The two rules below kept every craft at the chests' cost: all in the one table's 24 slots, so with 24
  ships, horses and the balloon about every fight's chest was dropped without a word - soonest in Story and Modern,
  where nothing clears a parked craft. The owner: "That seems like an 80s optimization we don't need anymore". Now
  Britannia's 8-31 are its vehicles' alone, and the chests fights leave have 24 slots of their own after the table's 32
  (maps.ts CHESTS; a town's too, so no chest takes a townsman's), and neither takes the other's. With 24 vehicles about,
  one more - X-it's, a beaten pirate's ship, a horse waiting by a town's gate, the balloon at Hythloth's mouth - lets the
  ship farthest from the party go, but never the only one; with no ship to spare, the farthest horse; never the balloon
  (X-it had gone over one of the 24 at random, the balloon among them). With 24 chests about, one more goes over the
  farthest chest. 1985's rolls for a full table are gone. A chest is drawn under whatever stands on it, and is shot,
  swallowed, looked at and taken as ever. A save keeps MONSTERS.SAV's and OUTMONST.SAV's 256 bytes and lists the chests'
  squares beside them (`chests`); an older save's chests are moved over as it is taken up; an older version loading a
  newer save leaves its chests out. (slots.ts; slotGaps.test, chestSlots.test.)
- **A thing left never erases the party's craft (a bug, fixed in every mode; the owner's ruling after 12d; since
  2026-12-29 as above).** With
  Britannia's things' slots 8-31 all taken, C_8228 puts a fight's chest or a pirate's ship in `8 + random % 24`,
  which may be a ship (0x10-0x13), a horse (0x14-0x15) or the balloon (0x18) the party left - gone. X-it's C_4164
  does the same with 16-31 when the party leaves a craft, and the balloon out of Hythloth is put in slot 31 whatever
  holds it. The port rolls as 1985 does (the random stream unchanged), but where the roll lands on a craft takes the
  next slot round holding none - for a chest or a pirate's ship, none at all where all 24 are craft; for X-it, round
  16-31, then 8-31; the balloon in slot 31 unless another craft is there, else the first free slot, else the next
  holding no craft (slots.ts; death.test, slots.test). Neither remaster's changelog names it; it is mended as the
  remaster mends 1985's bugs.
- **No craft ever written over, and a full table's farthest chest goes first (a bug, fixed in every mode; the owner's,
  2026-11-27, after Ultima V's #69; since 2026-12-29 as above).** Each pirate beaten leaves its ship, so ships piled up. Once all 24 slots held
  craft, X-it had only 1985's rolled slot, another craft. The owner: "maximize the player's closest access to a ship,
  reaping the furthest one away". The beaten pirate's ship is always left beside the party. Where Britannia's craft
  and the one the party rides would come to 24, the ship farthest from the party is let go for it, perhaps one the
  party parked, but never a horse or the balloon. With no ship about to let go, none is left. So the party's own craft
  always has a slot to be left in. And with every slot taken, a fight's chest, or a craft X-it leaves, goes over the
  thing farthest from the party that is no craft (the world's wrap counted), not a random one. Where some are as far,
  1985's roll decides. In Britannia only: a town's full table is its townsfolk, and keeps the roll (slots.ts
  farthestSlot, combat.ts shipSlot; slotGaps.test).
- **A horse left in a town is not lost (a bug, fixed in every mode; the owner's, 2026-11-27).** A place is read afresh
  from its file at each visit, so 1985 lost a horse dismounted in a town once the party walked out (or took up a save
  made there, which resumes outside). The place keeps the craft the party left (TownState.left); walking out, or a
  save made there, finds it waiting outside on the place's square in Britannia (town.ts outsideWith) - from Lord
  British's castle too, whichever floor it was left on. Paws's own horses are its own, as ever.
- **Every craft on a square may be taken (the owner's, 2026-11-27).** Two craft can share a square (a horse left on a
  ship's or the balloon's); 1985's Board takes the one drawn over the other, so the other could not be had till the
  first was moved. A's menu offers each - Mount horse, Board - and takes the one chosen; the keyboard's B as 1985's.
- **A whirlpool or twister leaves the party's craft alone (the owner's, after 12d; Story and Modern).** C_7821 clears
  everything else on a whirlpool's or twister's square each turn, and C_4E94 lets the two step onto any square (worldStep:
  only they may share one) - so a ship, horse or balloon the party left was gone when one passed over it. In Story and
  Modern a craft is passed over; creatures and chests are still swallowed in every mode, and Classic is 1985's
  (wanderers.ts swallow). The party is unchanged: a whirlpool on it still carries it, aboard a ship, to Lock Lake in
  every mode - and where the party stood on foot on the ship it had left (X-it at sea), that ship is the one carried, so
  no second ship is made (wanderers.test).
- **A parked craft is never shot away (the owner's, after 12e; Story and Modern).** C_5569's missile - a pirate's
  broadside, a sea creature's fire - clears the first thing it meets (slots 8-31) and a creature one time in four, so a
  ship or horse the party had left was gone; the party's own cannon (CMD_Fire) clears a thing likewise. In Story and
  Modern a craft (slots.ts isCraft) stops the shot and stands. A parked ship has no hull of its own in 1985 - the one
  hull is the party's, the ship left at ship_x, ship_y, and boarding any other makes it 50 - so in Modern a missile
  meeting the ship the party last left (the party not aboard) takes 10 off that hull, never below 1; any other craft,
  and every craft in Story, takes nothing. Nothing unoccupied ever sinks. Classic is 1985's. (wanderers.ts shootAt,
  fire; where the ship was left now kept on the game, U4Game.shipX, shipY; wanderers.test.) Checked for anything else
  that clears a parked craft: the pirate fleet (C_280A), Verity's daemons (C_27D9), the skull held aloft (C_05CE) and
  the window letting go (C_5712) touch only slots 0-7, where no craft is ever put (X-it and a fight's leavings take
  8-31); a fight's chest or ship and X-it already go round craft (slots.ts, after 12d); the whirlpool and twister
  already pass over them in Story and Modern (after 12d). Not saved, as before: after a load or a new game no parked
  ship is the party's until it next leaves one (saves.ts restoreU4, newGame.ts).
- **No Eighth lost to foes beyond reach (the owner's, Story and Modern; after 12d).** COM_CheckHitable lets no blow,
  missile or spell into ground none may stand on, nor strike one standing there: a zorn (or a ghost) that walks onto a
  mountain cannot be struck, and the fight is a stalemate the party can only flee - at valor and sacrifice 2 each for a
  member unhurt (C_7962), and valor 2 more for "Battle is lost!" (C_837A). In Story and Modern, where every foe left on
  the field stands on such ground (combat.ts unstruck, factored out of nextStep; a room's secret door, 0x49, is not
  such ground - one standing there is struck), the party leaves free: nothing for fleeing unhurt, Story's "Lose an
  Eighth?" not put, and at the end "The foe stands beyond reach!" in place of "Battle is lost!", no deed. It is judged
  at each member's flight, from where the foes stand then (a zorn may step down between flights), and again at the
  end, where it is the last flight's (the foes have no turn after the last member leaves). A foe that could still be
  struck anywhere on the field keeps the costs. Not covered: a serpent in water (missiles and spells reach water); and
  Tremor, which strikes a foe under 192 hit points wherever it stands, does not count (the test is the ground). No
  creature not evil can stand on such ground, so fleeing the innocent never meets it. Classic is 1985's
  (combat.ts beyondReach; beyondReach.test).

## Shops (plan 5a)

Each shop was ported from the PC's U4_SHOPS.C and checked against the Apple II's overlays (`SHPn.s` on
u4remasteredA2's `documented` branch: SHP0 weapons, SHP1 armour, SHP2 food, SHP3 pub, SHP4 reagents, SHP5 healer,
SHP6 inn, SHP7 guild, SHP8 horses, SHP9 Hawkwind; the counter in `ULT4.s`) and the remaster's `fixed` list. The rule
is the spec's: the Apple's design where the two differ, a bug fixed. No row has a Story or Modern difference. Each holds
a test in `web/tests/u4/` (shops, arms, provisions, healer, hawkwind, inn).

- **Readied as bought (the port's, Ultima V's port's; plan "loose ends").** 1985 sold a weapon or armour into the pack,
  to be readied after with R or worn with W. The weaponsmith and the armourer now ask "Ready it?" after a sale: Keep it
  packed (the bar on it, and B: 1985's outcome), or a member, beside what they have readied (the file's name, Hands or
  Skin for none); greyed where the member is dead or their class may not (D_2334, as CMD_Ready reads it), and not asked
  where no one may. Readied, the one put away goes back in the pack (to its cap, as Ready's: Shops, "Stocks to 999"),
  the ware out of it. Every mode and both inputs (the member's digit with letters), as Ultima V's port offers it in all.
- **Serpent's Hold's healer could not be reached (both versions' bug, fixed).** The counters' table (D_2CD4, the
  Apple's SHPS file, byte for byte the same) puts the castle's healer on row 0x0C; his counter is on row 0x12, the only
  way to him, so both 1985 games answered "Funny, no response!". The remaster patches SHPS (0x0C to 0x12); the port
  finds him on 0x12 (shops.ts shopAt). Every other merchant behind every counter of the sixteen places reaches his shop
  (shops.test). Hawkwind (row 0x19 of the castle) and Paws' stables (row 0x18) are patched in as both versions do.
- **Totals wrapped at 65,536 (PC bug, fixed).** C_CD1D and C_D16D multiply price by count in 16 bits: 33 magic bows
  cost 464gp, 10 magic plate 4464gp. Whole numbers in the port.
- **Paid for what the cap threw away (both versions' bug, fixed).** Weapons, armour and reagents stop at 99 and food at
  9999 rations, but both versions charged for the whole order first. The dial goes no higher than the party can hold
  (and pay for), so nothing is lost (arms.test, provisions.test). The guild's packs are as 1985's (5 torches, 5 gems,
  6 keys a time, a pack that would pass 99 filling to 99 at its price); a good held at 99 is not offered.
- **How many (the port's, for both).** The Apple's armouries sell one piece a time ("Would you like to buy one?"), the
  PC's ask how many; the port dials how many, at one price a piece, no different in gold. Reagents: the Apple takes one
  digit (0-9), the PC two; the dial goes to 99. Food: the Apple's 99 packs at most (the PC's 999, read into a `char`
  that wrapped past 127 - 300 packs bought 44).
- **Stocks to 999, one storage, Classic's 99 a soft cap (the owner's, after 12d).** Both 1985 versions hold every
  stock to 99 (the Apple's two BCD digits; the PC's caps in each shop, C_7631, C_8D6D and mixing). The owner's words:
  track each reagent separately and raise the consumables to 999 in Story and Modern, with one storage for every mode
  and Classic enforcing 99 as a soft cap. The consumables are the eight reagents, the 26 mixtures, torches, gems, keys,
  and the daggers and flasks of oil (Ultima IV's thrown arms, spent as thrown: its only ammunition): 999 in Story and
  Modern, 99 in Classic. Every other weapon, all armour and the sextants stay at 99 in every mode (a ruling: arms kept,
  not spent, need no more). PARTY.SAV's counts are 16 bits (state/party.ts), so 999 is saved and read as it is. Every
  addition goes through one rule (stock.ts addStock): never past the cap, and never lowering a count already over it -
  so a game switched from Modern to Classic keeps its 500 ash, buys no more (the line greyed), and finds no more by
  Search (its "Dropped some!" said) until it is under 99. The sites: the weaponsmith's daggers and oil, the reagent
  shop, the guild's packs, Search's mandrake and nightshade, mixing (by dial and by hand), Ready's and the shop's
  put-back, and the cheats' gems, keys, torches, reagents and mixtures. The rows above that name 99 for these are
  Classic's now. Food's 9999 rations and gold's 9999, and the grocer's and pub's 99 a dial, are unchanged. Ztats fits
  three figures in both looks (below, Ztats). (stock.test; arms, provisions, mix, search, cheats tests as Classic's.)
- **Bought back at half, each piece floored (design: the Apple II's; its bug fixed).** The PC halves the order's total,
  the Apple each piece (two flasks of oil fetch 4, the PC's 5). The Apple halves its BCD hundreds and units apart and
  loses an odd hundred's 50 (a mace for 0, a sword for 100: the remaster's "buy-back didn't carry the hundreds", a
  trainer option there); the port takes the true half. Selling more than is held, or a ware not held, cannot be asked:
  the list is what the party has (the PC's `loc_C`, read unset after "Thou dost not own that", is gone with it).
  Readied arms are not in the party's stock, in either version, so are never sold.
- **Bought back past 9999 gold (the PC's bug, fixed, every mode; Ultima V's sellMany, 2026-12-05).** C_CEBE and
  C_D2F8 take the pieces sold and clamp the gold at 9999, the rest lost: 3 leather armours at 100 each, sold with
  9,850 gold, fetched 149. The dial now stops at what the gold can take, a single piece is offered only where there is
  room for it, and with none the dealer buys nothing ("Thy purse can hold no more gold!", the port's words)
  (arms.test).
- **The armourer's "You can't pay!" (design: the Apple II's).** The Apple ends the visit (SHP1.s:183-188, "Good Bye");
  the PC asked "Anything else?". The weaponsmith asks "Anything else?" in both.
- **The armourers' names (the Apple II's, the owner's).** The PC names Britain's Winston, Jhelom's Valiant, Trinsic's
  Jean, Paws' Pierre and Buccaneer's Den's Limpy, and never says its sixth, Big John; the Apple has Jean, Valiant,
  Pierre, Limpy and Big John (SHP1.s's strings 7-11). No townsman names any of them. The port gives each shop the
  Apple's armourer, reading the names from the PC's file (all six are there).
- **The grocer: "You can only afford N packs" (design, moot).** The Apple sells the packs the gold pays for; the PC
  sells none and asks again. The dial stops at what the gold pays for, so it never arises.
- **The pub's rumours (design: the Apple II's).** Each pub knows one topic (D_5F34: Britain the black stone, Jhelom the
  sextant, Trinsic the white stone, Paws mandrake, the Den the skull, Vesper nightshade) at its price (D_5EF8: 20, 30,
  10, 40, 99, 25). The Apple's pub answers its own and none other (SHP3.s:271-273); the PC's `loc_C < D_9142` let a pub
  answer every topic from its own on, Britain's all six, each at that topic's price. The ale's gold is spent either way.
  The Apple matches the topic on its first four letters (the PC on the whole phrase, "mandrake root" its other way to
  ask): the port's menu offers the topics the party has learnt (u4Lexicon's four-letter stubs), typed in Keyboard
  input. An ale paid nothing is "Won't pay, eh" (the Apple's; the PC said nothing); under 2gp held, "not the gold"
  (1985's answer to a price typed past the gold, which the dial stops at); after an ale the Apple asks
  "Anythin' else?" once (the PC asked it, then "Somethin' else?"). The PC's "more gold" loop tests the wrong variable
  on Escape (`loc_A`, meaning `loc_E`): a beep lost, nothing more. Three ales a visit in both. No karma in either.
- **The Apple's pub prints a binary count as BCD** (SHP3.s:167, "Ya can only afford 0:" for 10 plates; never fixed by
  the remaster). The dial stops at what the gold pays for, so the line is never needed.
- **Reagents paid short (design: the Apple II's).** Both take honesty, justice and honor for paying less than asked,
  then give 2 of each for the purchase and sell the reagents all the same. The Apple takes 4 of each whatever the
  shortfall (SHP4.s:167-176); the PC 4 under 12gp short, else a third of it. Overpaying is taken, and buys nothing more,
  in both. Paying nothing: the Apple asks again ("Hey, come on... gold drop!"), the PC took nothing for nothing; the
  port asks again (B leaves the purchase). The dial offers the price first.
- **The guild (design: the Apple II's).** A No to "Will ya buy?" is grumbled at and more shown ("See more?"); the PC
  left. The sextant is item D in both, though the list names three: the port offers it once the party has heard the
  word (the Jhelom pub's rumour, "Ask for item D in the Guild shops!", or anyone's). "Buzz off swine!" ends the visit
  without a goodbye in both.
- **The stables.** As both: 100gp a member, the party mounted (no check for a horse already under it, in either).
- **The healer.** Prices (100, 200, 300), the free cure for the poor, who may be treated: as both. Healing the healthy:
  the PC says "Thou art already quite healthy!"; the Apple took 200gp for nothing (a bug: the PC's kept). A dead member
  may still be healed (hit points full, still dead) and is raised with the hit points death left, in both: kept, but
  at 1 hit point at least, every rule set (the owner's, 2026-12-08: 0 and Good read as a bug).
  Blood: offered to an Avatar of 400 hit points or more (never a dead one), 100 given, sacrifice +5, a refusal -5, in
  both; the Apple must have Y or N (no leaving it: taken), and crashed refusing from an elevated sacrifice (its "Thou
  hast lost an Eighth" cut short; the remaster restores it, as the PC and the port do: 99 less 5). The Apple's
  goodbye named Pendragon after a donation (the remaster's fix; no such bug in the port).
- **The inn's night (design: the Apple II's; its bug fixed; the PC's bug fixed).** The PC put every member alive to
  sleep and woke them Good - curing poison - and gave one point of magic (MP_recover, the turn's regeneration: a bug).
  The Apple wakes those already asleep and leaves the poisoned poisoned (SHP6.s:183-190), and fills each member's
  magic (SHP6.s:544-593). The Apple woke its sleepers with an invalid status 'A' (the remaster's fix: Good). The port:
  sleepers woken Good, poison kept in Classic and cured in Story and Modern (the owner's: the PC's cure as an easing), magic full (move.ts manaCap; the Apple's druid of odd intelligence a point over,
  not taken), 100-198 hit points to each member alive (both: rand(50) x 2 + 100). The party is left in the room.
- **The inn's ambush (the owner's, plan 4; a PC bug fixed).** One night in eight with the Avatar alive, in both:
  rogues (0xC8) on INN.CON. The Apple sends the Avatar out alone ("while out for a stroll"); the owner chose the PC's
  whole party (plan 4). Their number is the creature's group (plan 4's Apple count), though the party is in a town
  (C_7E7E's town rule is skipped in a camp fight). After it the PC's C_837A calls C_8283 with a stale D_95CC (never set
  to MOD_COM_CAMP), leaving a chest at the last fight's square - or, after a dungeon fight, writing into the town's map
  as a dungeon's; the Apple leaves nothing (ULT4.s:6892). Nothing is left. A party killed in the night is raised by
  Lord British and wakes in his castle, not in the inn.
- **Isaac.** Skara Brae's inn, one night in four without an ambush: the ghost by the bed, in both. The Apple's "You wake
  to an eerie noise!" is not in the PC's text, so is not said.
- **Hawkwind (both the same; an Apple bug).** He speaks with an Avatar Good or poisoned (the Apple's test is the PC's
  isCharaConscious); his bands (under 20, 40, 60, 99, and 99) and "Go to the Shrine" at 99; the virtue matched on four
  letters. His farewell's 3 spirituality comes once in the shrine's hundred moves, sharing the shrine's field
  (Party.f_1ea) on the PC; the Apple read the moves' units (a reward almost every visit, and the shrine's field spoilt:
  the remaster's fix). The PC's. The Apple ended on any word beginning "bye" or "none"; the port's menu has Take leave.
- **Leaving.** B leaves any question cleanly. The merchant's goodbye is said where 1985 says it (the weaponsmith's "Fare
  thee well!", the grocer's "Goodbye. Come again!", the healer's "May thy life be guarded..."), and not where 1985 left
  without one (the pub's Food er Ale left by Escape, the guild's "Buzz off swine!", the stables, the inn).

## Magic (plan 5b)

Mixing and casting were ported from the PC's U4_MIX.C and U4_SPELL.C and checked against the Apple II (`ULT4.s`
cmd_cast to spell_z_down, and `towne/MIX.s`, on u4remasteredA2's `documented` branch) and the remaster's `fixed` list,
whose only magic items are the Apple's own (a stack overflow on Z-down at a dungeon's foot; View's drawing of Wrong's
fifth level: dungeons, plan 7). The rule is the spec's: the Apple's design where the two differ, a bug fixed. One row
has a Story and Modern difference: a spell refused for its place. Each holds a test in `web/tests/u4/` (magicText, aura, mix, magic, spells, fightMagic).

- **The same in both (checked).** The recipes (D_277E and the Apple's `mixture_table`, byte for byte; read from the
  player's AVATAR.EXE), the costs (D_208C; the Apple's in BCD), a mixture's 99, the casters' magic by class and its
  point back each turn and round (move.ts manaCap, plan 4), Heal's 75-99, the four auras' ten turns, the missiles'
  damage (Magic Missile `rand % 64 | 16`, Fireball `% 128 | 24`, Iceball `% 224 | 32`, Kill 232), Blink's reach (the
  window's edge, back to ground the party may stand on; not by the Abyss), Gate's eight moongates (the Apple's
  `moongate_x`, `moongate_y` are AVATAR.EXE's), Winds' "From Dir:", Undead and Sleep sparing the undead, Sleep the
  Balron, the zorn's two rounds of Negate. Both name the spell "Dispell" (the PC's D_1E98, the Apple's SUBS.s): shown
  as "Dispel" (the owner's).
  Ultima IV's spells have no words of power; the name is all either says.
- **When a spell is paid for (design: the Apple II's).** The Apple takes the mixture and the magic at the spell's letter
  (`cmd_cast` @dec_mp), so a spell that will not work where it is cast - "Outdoors Only!", "Combat Only!", "Dungeon
  Only!", Blink or Gate aboard ship, Resurrect in a fight - costs both; the PC spent the mixture there but the magic only
  once the spell went (C_63B4). The Apple's in Classic (magic.ts castSpell); in Story and Modern a spell refused for its
  place is refused before anything is spent, the turn too (the owner's). Both spend the mixture on "M.P. too low!".
- **A question backed out of (the port's, the owner's).** Escape at a spell's own question - who, which
  way, which phase, which field - lost the mixture in both 1985 versions (and the magic on the Apple). The port's menus
  are left by B, and B at any of them leaves the cast with nothing spent, no turn either (magic.test "spends nothing").
  The spell list itself greys a spell none is mixed of, or that the caster's magic is short for, the bar free to rest
  there and the card saying why, so a mixture is not lost to "M.P. too low!" from it (spellCard.ts chooseSpell).
- **The spell at work (design: the Apple II's).** Jinx, Negate, Protection and Quickness are one at a time, ten turns,
  in both; the Apple counts them down each turn in Britannia and the towns as well as each round of a fight
  (`end_turn`, `end_foes_turn`), the PC only in fights and dungeons (cast in Britannia, an aura waited for the next
  fight). The Apple's (aura.ts). It was the fight's in plan 4; it is the game's now, shown beside the food, not saved
  (neither version saves it), and ended by Lord British's raising (C_0EB1's `spell_sta = 7`).
- **Light outside a dungeon (design: the PC's, the owner's).** The Apple lights 100 turns anywhere
  (`spell_light`), so Light cast before going down lights the dungeon's first turns. The PC says "Dungeon Only!": its
  dungeon light is Party.f_1dc, which in Britannia is the balloon's height, so Light outdoors would lift a balloon.
  PARTY.SAV has no other field for it; the port keeps the PC's (the Apple's spend: mixture and magic).
- **The balloon (design: the Apple II's).** Blink and Gate from the balloon, Dispel aloft, and Open anywhere outdoors in
  it, are cast on the Apple; the PC refused each ("Failed!").
- **The balloon's first boarding (the owner's, 2026-12-11).** A landed balloon answers a direction with only "Drift
  Only!", and nothing says how it goes up. In Story and Modern the first boarding of a game adds "Tip: Climb to take
  off!" (kept among the tips given, so once); Classic says nothing more.
- **View in a fight (design: the Apple II's).** The Apple refuses it (`spell_view`: "Failed!", paid); the PC let it be
  cast. View's map is Peer's (C_C403), done in plan 5c (Items, Peer).
- **Tremor (design: the Apple II's).** One roll a foe under 192 hit points: half struck for 255, a quarter frightened
  (`spell_tremor`); Lord British spared (the PC struck him for nothing).
- **A foe frightened was healed (both versions' bug, fixed).** Tremor sets a frightened foe's hit points to 23 (fleeing),
  in both; so does the Apple's Undead - a foe weaker than that raised to 23. The PC's Undead alone takes it down only
  from above 23, as meant. Never raised, in either spell (magic.ts frighten).
- **Sleep at the margin (design: the Apple II's).** The Apple puts a foe to sleep where the roll is its hit points or
  more, the PC where it is more: the weak sleep, as plan 4's sleep field.
- **Dispel and Energy beside the field's edge (PC bug, fixed).** SPL_Dispel and SPL_Energy test only `>= 11` of the
  square beside the caster, so a caster on the field's west or north edge read and wrote outside the field; the Apple
  checks the screen. The port checks all four edges.
- **Energy in a dungeon (PC bug, fixed in plan 7a).** SPL_Energy says "Failed!" on a square not empty and lays the
  field there anyway (no return after w_Failed); the Apple fails it (`bne @fail`): the Apple's (Dungeons, plan 7a;
  magic.ts dungeonSpell).
- **Dispel outdoors.** 1985 changed only the window of Britannia it held about the party (D_8742): the field came back
  when the window was read again. The game keeps its own WORLD.MAP (U4Game.world), the squares changed put back as the
  window scrolls past them or is read afresh (a leap, a town).
- **Mixing (design: the Apple II's, and the PC's way out).** A reagent the party has none of: the Apple says "NONE OWNED!"
  and asks again, the PC said "None left!" and left the mixing, the reagents already put in lost (a PC bug); the port
  greys it. Escape mid-mix puts the reagents back (the PC's; the Apple has no way out but Return). Return with none put
  in: the PC's "Nothing mixed!" (the Apple's "IT FIZZLES!", nothing spent in either). A controller mixes by the spell
  and a dial (the recipe taken, never wrong: Ultima V's port), the keyboard by the reagents' letters as 1985's; the
  spell's card shows the recipe either way (the owner's).
- **Resurrect.** Good, with the hit points death left, in both: kept, as the healer's raising (plan 5a), but at 1 hit
  point at least, every rule set (the owner's, 2026-12-08: 0 and Good read as a bug).
- **Mix in a fight.** Neither version has it ("Not Here!"): kept.
- **Mixing by the keyboard at a full mixture (both versions' bug, fixed).** CMD_Mix takes the reagents and then caps
  the count (U4_MIX.C: `> 99` back to 99), so a mixture at its cap mixed again lost its reagents for nothing - paid for
  what the cap threw away, as the shops' row. The controller's dial already stopped at the cap; by the keyboard the
  Spells list now greys a spell whose mixtures are at it (999 in Story and Modern, 99 in Classic, or over it), any
  other offered as 1985 offered all (`spellCard.ts` chooseSpell; mix.test). Every mode.

## Items (plan 5c)

Search, Use, Peer and Hole up were ported from the PC's U4_SRCH.C, U4_USE.C, U4_PEER.C and U4_HOLE.C and checked
against the Apple II's overlays (`britannia/SEAR.s`, `towne/SEAR.s`, `britannia/USE.s`, `towne/USE.s`,
`britannia/HOLE.s`, `britannia/TMAP.s`, and `ULT4.s`'s commands, on u4remasteredA2's `documented` branch), the
remaster's `fixed` list and the C64 remaster's. The balloon of plans 2-4 was checked with them. The rule is the spec's:
the Apple's design where the two differ, a bug fixed. No row has a Story or Modern difference. Each holds a test in
`web/tests/u4/` (itemText, search, use, peer, camp, balloon). Every line, the search table (D_2920), the runes' bits
(D_2904), the use words (D_0434), Peer's tile classes (D_2F72) and the camp's ambushers (D_26B8) are read from the
player's AVATAR.EXE, unpacked as DOS unpacks it (EXEPACK packed D_2F72 into runs: `data/exepack.ts`).

- **The same in both (checked).** The 23 squares and what each holds (D_2920 is the Apple's `item_xpos`,
  `item_ypos`, `item_location`, square for square); "You find..." and honor up 5 for each find; 400 experience to the
  Avatar for the bell, horn, wheel, skull, book, candle and the mystic arms, 200 for a stone, 100 for a rune, 9999 at
  most; the reagents 2-9 at a time, 99 at most; mandrake, nightshade, the skull and the black stone only when both
  moons are new (the white stone under any moons); the mystic arms, eight of each, only for an Avatar of all eight
  virtues; the telescope's knob A-P and the place's map; the bell rung, the book read and the candle lit at the Abyss's
  mouth (0xE9, 0xE9) each after the one before; the horn's ten turns in Britannia, which keep the Isle of Deeds'
  daemons away (C_27D9; the Apple's `spawn_daemon_guard`); the wheel aboard ship in Britannia at a hull of exactly
  50, to 99; the skull held aloft taking Britannia's creatures (0-7) or a town's people, all but Lord British, and
  every virtue down 5; Peer's 32x32 cells of 4x4 dots (the Apple's TMAP is the same map); Hole up in Britannia on
  foot, "Not Here!" in a place; one camp in eight ambushed by D_26B8's eight creatures (the Apple's
  `ambush_monsters`: orcs, skeletons, rogues, pythons, insects, slimes, trolls, wisps), the Good put to sleep, the
  fight on CAMP.CON; once in a hundred moves the sleepers woken, each member alive healed, their magic full, the
  poisoned left poisoned, the dead dead. The cooldown's tier is the PC's `moves & 0xF0` (the Apple's BCD tens digit),
  kept as the humility question's (plan 3).
- **The reagents' cooldown (both versions' bug, fixed).** "You find..." (C_8D4B; the Apple's `print_you_find` in
  Britannia) set the reagents' cooldown for every find, so the bell or a stone found kept the mandrake back for the
  rest of the moves' tier. Only a reagent sets it (the remaster's fix, 1.2.4). Every mode (search.test "keeps the
  reagents' cooldown").
- **A reagent over 99.** The PC says "Dropped some!"; the Apple caps it in silence. The PC's line is the player's own
  text: kept - now at the cap (999 in Story and Modern, 99 in Classic: Shops, "Stocks to 999").
- **Each reagent its own tier (the owner's, after 12d; Story and Modern).** Both 1985 versions hold the mandrake and
  the nightshade back by one tier (PARTY.SAV's lastFound, the moves' sixteens), so finding one barred the other till
  the next sixteen moves - and since the moons come new on the same sixteens each time, a party at one square's
  window could miss the other's for good (plan 12d's pilot). Story and Modern keep a tier for each, beside the save
  (virtue.ts VirtueState.found, -1 for never; an older save starts with both free); Classic keeps PARTY.SAV's one
  (search.ts reagentReady; stock.test). A switch of rules leaves each record as it was.
- **Search from the balloon aloft (design: the Apple II's).** The PC answers "Drift Only!" (CMD_Search); the Apple's
  `cmd_search` has no such test and searches the square below. The Apple's (search.test).
- **The telescope.** The PC shows the place's map with no mark (C_B9EF(0)); the Apple's TMAP flashes the party's own
  square on the other town's map, where it means nothing. The PC's. The knob is a menu of its letters, A-P, as 1985
  marks it (no names: the player learns which is which); B leaves it with no turn.
- **Use (the port's, the owner's).** 1985's typed word ("Use which item:") is a list of what the party holds, a line
  for each, by D_0434's words ("Stones" and "Keys" where more than one is held); B uses nothing and spends no turn,
  in Britannia, a town or a fight. The skull's line says it costs karma ("Skull!", as Ultima V's port marks such
  lines) everywhere but the Abyss's mouth. Use is offered on A's menu where anything is held, and on a fight's
  Commands menu (and U), where it takes the member's turn.
- **The stones outside a dungeon (PC bug, fixed).** C_0311 says "No place to Use them!" and then falls on into the
  altar room's routine (C_01E1), which says "Hmm...No effect!" - or, where a stale fight left the member on the middle
  square and D_943E set, asks for the four stones. The Apple's `use_stone` says the line alone; so does the port. Every
  mode (use.test).
- **The key.** The PC: "No place to Use them!"; the Apple: "Hmm...No effect!". The PC's line kept.
- **The skull held aloft is kept (design: the Apple II's).** The PC clears the skull's bit after either use
  (C_05CE's RST_MSK), so a skull held aloft is lost - to be searched for again at the new moons, never having been
  cast. The Apple's `use_skull` keeps it. The Apple's (use.test).
- **The skull in a fight (the PC's, the owner's).** The PC's C_05CE takes every foe of the fight but
  Lord British, and the fight is won. The Apple loads its Britannia overlay in a fight too, whose skull clears the
  map's creatures and never the fight's foes - its overlay knows no fight - so it only costs karma. Taken as an Apple
  oversight: the PC's. The PC's fight case also cleared all 32 of the map's things, the party's ship, horse or balloon
  among them (a bug); the port takes only Britannia's creatures (0-7), or a town's people, as out of a fight.
- **The skull in a dungeon's rooms (the PC's; the Apple's refusal its own).** The Apple's underworld Use refuses the
  skull in any fight below (`game_mode` negative: "no effect"), so no dungeon room took it; its remaster lets it work
  there. The PC's C_05CE works in a room as in any fight, every foe but Lord British taken, and so does the port
  (use.ts; combat.ts). The remaster also bars it everywhere in the Abyss (below, The Abyss).
- **The skull cast into the Abyss (Apple bug, the PC's).** The Apple's `use_skull_at_abyss` loads Y with `#$ea` (its
  own comment: "BUG: should be $ea"), so its +10 is written past the virtues and the party gains nothing. The PC's +10
  to each virtue (karma_inc: an Eighth stays 0), and the skull is gone for good (ST_CAST_SKULL; never found again).
- **The horn's sign.** spell_sta 1 (C_0553), shown beside the food where a spell's letter is (the port's aura,
  `aura.ts`); a spell cast puts its own in the horn's place, and the daemons may come again. (Plan 5b's record says the
  PC counted an aura only in fights and dungeons; its C_1C53 counts spell_cnt each turn too, as the Apple's `end_turn`:
  the port's count is both versions'.)
- **The horn drives off the daemons already out (Story and Modern; the owner's, 2026-12-14).** In 1985 the horn only
  keeps more from coming; those already out stay and fight. Blown in the valley that leads down to the Shrine of
  Humility, the horn now drives off every daemon there, on the map and on a fight's field (the fight simply ends): no
  fight is played, and nothing comes of it, no experience, no karma, no chest. Anywhere else it drives off nothing, so
  it is no way to be rid of daemons at large (`hornRout.ts`). Classic keeps 1985's horn. In Enhanced, wherever it is
  blown, the screen flashes in Courage's colour, the Bell's in the Codex's finale.
- **Peer (both; the PC's colours).** C_B9EF's twelve patterns of dots, by D_2F72's class of each tile (0x80 and up as a
  town's square), in EGA.DRV's colours for Gra_dot's 1-3 (its table at 0x1F3: green, blue, light grey); the party's
  cell flashed a column at a time (Gra_dot_XOR) till a key; Britannia's window about the party (read afresh where the
  balloon has drifted out of it), a town's map as it stands. "Peer at What?" with no gem; A's line grey. View is the
  same map, no gem spent (plan 5b's stub gone).
  The port's, from Ultima V (2026-12-05: its look.ts viewGem): in Remastered each square is its own tile, shrunk, the
  ground round a thing laid under it (viewArt.ts groundNear), and the party its own figure, blinking (falling back to
  the dots where the art cannot be drawn); in Modern and Story, on either screen, the picture is framed and named (Gem,
  View spell, Telescope, by the rules as Ultima V's: the owner's, 2026-12-06) and the creatures, townsfolk and craft in
  1985's NPC table stand on their squares, a yellow dot in the dots. Classic's picture is 1985's bare ground. The dungeon's level map (C_C23B) is unchanged (gemView.test).
  In Story and Modern a gem (or View) keeps the shape of what it shows on the map, as Ultima V's: Britannia's mountains
  on the world map, a town's walls and the windows in them on its map; not the ground, doors or places, and a secret door
  is left a gap (the owner's, 2026-12-11; britFog.ts keepGemView, gemMarks.test). Classic keeps nothing.
- **The night's healing (design: the Apple II's in Classic; the PC's in Story and Modern, the owner's).** Both heal each
  member alive by 99 and a roll masked with 0x77. The Apple adds it in BCD, so the roll is its two digits, each 0-7
  (0-77); the PC read the same mask as binary (0-119), about 21 more on average. Classic the Apple's, Story and Modern
  the PC's (camp.test). Magic full by class (move.ts manaCap: the PC's 99 then MP_recover; the Apple's
  `restore_mp`).
- **The ambush won leaves a chest (both, from a stale byte).** After the camp's fight both 1985 versions leave a chest
  at the camp for a creature that carries one (C_8283; the Apple's `foes_vanquished`), judged on a ground byte the camp
  never set (the PC's D_946C, the Apple's `pre_combat_tile`: the last fight's). The port judges the camp's own square
  (always ground the party stood on). Unlike the inn (plan 5a), where the Apple left nothing.
- **Hole up's words.** "Only on foot!" (the PC's w_OnlyOnFoot; the Apple's "MUST BE ON FOOT!"): the PC's, the
  player's text. The balloon, landed or aloft, is not on foot (both). A camp spends a turn.
- **The balloon (plans 2-4, checked).** Boarded landed, Klimb aloft, landed on grass alone ("Not Here!", the PC's
  "Already Landed!"), X-it landed only; it drifts with the wind (the wind from the north carries it south: C_3C08 and
  the Apple's `update_balloon`), a square at each of the clock's ticks - in 1985 on the clock (the PC's t_callback,
  counting a move each; the Apple's every fourth idle, counting none), in the port once a turn (the spec's clock tied
  to turns: plan 2), the PC's move counted; no creatures, spawning, whirlpools or twisters aloft (both), no trolls
  aloft (plan 4), no Attack or Get aloft ("Drift Only!"), no Enter from it (the PC's; the C64 remaster's fix for its
  entering a place from the air); leaving a place or dungeon onto Hythloth's square leaves a balloon at (0xE9, 0xF2)
  (C_2747; the Apple's `@spawn_balloon`). Its height is PARTY.SAV's own (the Apple saved the occlusion, not the
  balloon's height: the remaster's fix; nothing to do). New: A's Land is grey off grass.
- **Attack from the balloon aloft (the PC's, the owner's).** The Apple's `cmd_attack` has no balloon test, so its
  balloon could attack a creature beside it aloft; the PC says "Drift Only!", kept (plan 4, confirmed for plan 5c).
- **Search first where something lies (the port's, the owner's: Ultima V's).** The A menu puts Search at its head on a
  square where Search would find something now (search.ts somethingHere: the thing not yet had, at its moons, for the
  Avatar it needs; a rune not yet learnt; the telescope); elsewhere Search sits last but Pass. Every mode.
- **What this plan left to the plans after (all done).** Below ground Search's orbs, fountains and altars' stones
  (C_B9B2, U4_SRCH2.C), Peer's level map (C_C23B), the camp's redraw and the stones at an altar and in its altar room
  (C_0311, C_01E1): plan 7a (Dungeons). The Abyss's altars (C_0311 at 0x18) and what the bell, book and candle open:
  plan 9c (The Abyss). The shrines' runes, asked for at the door: plan 6a (Virtue).

## Virtue (plan 6a)

The eight karmas, the shrines and partial Avatarhood, ported from the PC's U4_SHRIN.C, karma_inc and karma_dec
(U4_UTIL.C) and every routine that moves karma, checked against the Apple II's `britannia/SHRN.s`, `towne/TALK.s` and
`ULT4.s` on u4remasteredA2's `documented` branch and settled with the owner in `docs/u4-virtue-audit.md` (its section 8,
the ten answers). The rule is the spec's: Classic the Apple's design, a bug fixed in every mode; here Story and Modern
take the owner's throttles and marks, and Modern alone the owner's new deeds. Every karma change is a row of
`virtue.ts`'s DEEDS (Classic, Story and Modern columns), applied through karma_inc and karma_dec; the port's own
throttle state is kept in the save beside PARTY.SAV, never in it, so a save carried to DOS still plays. Every line,
mantra, vision and rune picture is the player's (AVATAR.EXE's D_8322, D_8332, D_8362 and U4_SHRIN.C's lines,
`data/shrineText.ts`; RUNE_n.EGA). Each holds a test in `web/tests/u4/` (shrineText, virtue, shrine).

- **The same in both (checked).** Every deed's virtues and amounts but the rows below (the audit's section 1): a boast
  -5 humility, a humble answer +10, alms +2 compassion, attacking the innocent (the Apple's 5/3/3, plan 4), a town's
  chest 1 each, fleeing unhurt -2 valor and sacrifice, "Battle is lost!" -2 valor, all fled from the innocent +2
  compassion and justice, such a foe fleeing +1 each, "Victory!" over evil 0 or 1 valor, a member killed +1 sacrifice,
  reagents +2 each (paid short -4 first: the Apple's, plan 5a), blood +5 and its refusal -5, Hawkwind's +3
  spirituality, every find +5 honor, the skull -5 each aloft and +10 each cast (the PC's, plan 5c); karma 0-99, an
  Eighth (0) never raised and lost to 99 less the decrement. The shrine's flow (the rune, the virtue, the cycles 0-3,
  0 cycles or another virtue "unable to focus" with nothing spent, the hundred moves spent before the mantras, a wrong
  mantra -3, three cycles at exactly 99 elevating with no spirituality for it, +3 a cycle else), the mantras (SHRN.s's
  `virtues_and_mantras` is D_8322, on four letters) and the runes' letters of INFINITY.
- **Fleeing a night's ambush (port bug, fixed).** C_7962 takes valor and sacrifice for a member stepping off the field
  unhurt from an evil foe only in a wandering creature's fight (the PC's `CurMode == MOD_COMBAT`, U4_COMBB.C:101; the
  Apple's `mode_combat_wandering`, ULT4.s:7308-7310); the port took it in the camp's and the inn's ambushes too. A
  town's fight is a wandering one (MOD_COMBAT) in both, so costs. "Battle is lost!" (C_837A) still counts in an ambush,
  as both. Every mode (combat.ts fleeCosts; virtue.test).
- **The last gold to a beggar (both versions' bug, fixed: decision 3).** Sacrifice's first vision ("To give thy last
  gold piece unto the needy...", D*7F11) and the shipped HINTS.TXT promise sacrifice for it; the PC gives nothing
  (TLK_give), the Apple +3 \_honor* (TALK.s:553-559, "BUG: awarded HONOR (5)... SACRIFICE (4)"). +3 sacrifice, every
  mode, unthrottled (the party must find more gold to give its last again); the alms' compassion as ever beside it.
- **The talk timer (design: the Apple II's, decision 9).** The PC resets Party.f_1ec after every answer to any
  townsman's question (U4_TALK.C:85), so a plain question answered kept the next alms or humble answer back for the
  tier; the Apple resets it only for a boast, and for a humble answer or a gift that pays (TALK.s:561-565, 640-654).
  The Apple's, every mode; the tier is still the PC's moves by 16 (plan 3). Story and Modern write it the same (a save
  switched to Classic finds it as Classic would), but read their own throttles (below).
- **The Apple's talk overlay's own `dec_virtue` (Apple bug, nothing to do).** TALK.s:699-724 tests the borrow before
  the zero (`bcs` before `bne`): a boast at humility 5 leaves it 0 - an Eighth with no shrine - and at 1-4 wraps to
  96-99. Not fixed by the remaster. The port's karma_dec (plan 3's fix of the PC's unsigned wrap, above) covers both.
- **The vision per cycle (Apple bug, fixed).** The Apple's `shrine_msg_per_cycle` is `$18,0,0,0,...` (SHRN.s:362, "BUG:
  always msg 0"), so every meditation showed a virtue's first vision and the bell, book and candle's order and the two
  stones' places were never seen on the original Apple II; the remaster and the C64 remaster fix it. The PC indexes
  D_8332 by the cycles meditated (U4_SHRIN.C:142): the PC's, every mode (shrine.test).
- **The mantra's prompt times out (Apple bug, moot).** SHRN.s's `get_string` submits what was typed when its key wait
  times out (SHRN.s:399-402), so a slow typist lost 3 spirituality. The port's menus and typed lines wait.
- **The virtue and mantra matched (design, moot with menus).** The PC compares the whole word (`strnicmp(.., 16)`),
  the Apple its first four letters. Menus offer the words themselves; typed in Keyboard input, four letters (the
  Apple's, as the port's talk and Hawkwind).
- **The rune of entry.** The PC keeps the bit as `1 << v` (TST_MSK), the Apple as `$80 >> v`: the PC's, PARTY.SAV's.
- **"Thou hast lost an Eighth!"** The PC prints it in the status area (txt 31,10), the Apple in the log: the log.
- **The farms under Story and Modern (the owner's, decision 2).** Classic keeps 1985's. Story and Modern: each
  humility asker's No counted once a game (the place and the record), a boast still costing every time; each beggar
  once in a hundred moves; the reagents' +2 once a visit to the town (the owner's, after the pilot found a talk at the counter after another as cheap as 1985's farm) and never for a short payment (its -4 still taken); blood
  asked once in a hundred moves (the question itself: neither the gift nor a refusal again in that hundred); fleeing
  the innocent paid only where no foe was struck by the party (a blow or a spell, `Battle.harmed`), once in a hundred
  moves. The targeted throttles stand in for the 16-move tier, not beside it (virtue.test).
- **Hawkwind and the shrines (the owner's, decision 7).** Classic: Hawkwind's farewell and the shrine share Party.f_1ea
  (1985's: a party he sends to the Shrine of Spirituality through Britain's gate is "still weary"). Story and Modern:
  his own hundred moves; and a wrong mantra costs its 3 but gives the hundred moves back.
- **Story's and Modern's deeds (the owner's, decisions 6 and 8).** Decision 8, Story and Modern: every victory over
  evil 1 valor (1985's 0 or 1), a companion's death no sacrifice. Decision 6, Modern alone, and only in a fight the
  party began (`Battle.provoked`: its own Attack on a creature or a townsman, or a town whose guards its attack turned on
  it - their "Attacked by" fights after): a creature not evil killed by the party (a blow or a spell) costs 2
  compassion, a townsman (any tile under 0x80: a guard too) 5 compassion and 5 justice - Justice's third vision, "Kill
  not a non-evil beast...". A creature not evil that came at the party (rats in Britannia) may be killed for nothing;
  the fight's Attack! mark follows the same rule. The fight simulator (`tools/sim/u4fights.ts`, its karma column; its
  fights are begun by the creatures): rats fought to the end by auto combat now cost Modern no compassion (as Classic
  and Story: +0.3 to +1.2 a fight from the rats that flee); against orcs Story's and Modern's valor is 1 a fight,
  Classic's 0.47. (Before the owner's answer, Modern lost 4 to 15 compassion a rat fight from level 3 to 8.)
- **The acts that cost, marked (the owner's, decision 5).** Every mode keeps the port's marks (Attack!, Steal chest,
  Skull!). Story and Modern add: a flee that costs (unhurt, from evil, in a wandering fight) said at the member's turn
  at the field's edge ("Fleeing now costs valor and sacrifice!") and offered as Flee! (and the way) on the fight's menu;
  blood's refusal as No!; and in Modern a blow at a foe not evil as Attack! in a fight. Story asks "Lose an Eighth?"
  (No first, B is No; each virtue at stake named) before an act would lose an Eighth: an attack on the innocent, a
  town's chest, the skull held aloft, a flee (valor and sacrifice, or the last member's "Battle is lost!"), blood
  refused, a boast, a short payment. No spends nothing and no turn: blood and the boast are asked again, the payment
  dialled again. Nothing is asked of a mantra - the question would tell which is right.
- **The virtues shown (the owner's, decision 4).** A's menu offers Virtues in Britannia and the places, every mode, no
  turn: the eight in the view, each with its band as Hawkwind's counsel reads it (SHP_hawkwind: under 20, 40, 60, 99,
  and 99) in the port's words - Astray, Wavering, Seeking, Steadfast, and Ready at 99 - or Ultima IV's own ankh
  (CHARSET's 0) for an Eighth. No numbers: 1985 showed none but its debug readout (the PC's Alt-Z Ctrl-S, the Apple's
  Ctrl-S), and Ultima IV has no dev cheats page yet to show them on (plan 6b's).
- **The ankh not redrawn (the Apple's own).** The Apple's status line draws an ankh for each virtue at an Eighth and
  was not redrawn after an attack on townsfolk cost one (the remaster adds the redraw). The PC shows no virtues in play
  (dspl_Stats prints CHARSET's 7, an ankh with two of its rows blank, whatever the virtues). The port's panel shows the
  whole ankh (CHARSET's 0), a row for each virtue at an Eighth, as the 8-bit versions do (aura.ts maskAnkh); it and the
  port's Virtues are read afresh each time they are shown (virtue.ts), so nothing can stand stale.
- **The shrine as menus (the port's, the spec's word menus).** The virtue a list of the eight the party knows (all
  eight from the start: the gypsy's reading named them); the cycles a list 0-3 by their digits (1985's 0 kept, "unable
  to focus"); each mantra a list of those the party has heard, whole (the mantras are words the game answers to now,
  u4Lexicon), the bar on the last chanted. B at the virtue or the cycles sends the party out with nothing done (1985's
  Escape at the cycles); B at a mantra too, with no spirituality lost - Classic's hundred moves spent as 1985 spent
  them, Story's and Modern's given back. A controller party that has heard no mantra is "unable to focus" before
  anything is spent (an empty list: the review's fix). Keyboard input types the virtue and the mantra, and the cycles'
  digit; Escape there is B (nothing said at the virtue; no spirituality lost at a mantra), and an empty line 1985's
  wrong answer. The elevation's rune stays in the view till the key (the review's fix: the play's idle redrew
  SHRINE.CON over it).
- **Humility's mantra, heard turned about (the owner's, plan 6b's follow-up).** 1985 never says it: Magincia's ghost
  Faultless gives pride's mantra, Humility's turned about ("...is 'MUL'"), and Vesper's Gem says Humility's is its
  opposite; a typist of 1985 turned it about in their head. The port's vocabulary learns a word turned about only from
  five letters (Goeth's, words.ts), so the shrine's list never had it. Now, Humility's alone (no other word or mantra is
  turned about, `u4Lexicon.ts` TURNED_MANTRA, pinned against every TLK): heard whole, the word is kept as said, and the
  shrine's list offers it - a wrong mantra, its 3 spirituality as any - and Humility's own beside it. Keyboard input
  types as ever. The journal shows it as it was heard ("Mantra heard: MUL"), never Humility's own (shrine.test,
  journalPages.test).
- **Entering.** A's Enter (and E) on a shrine's square (TIL_1E) says "Enter the Shrine of" and its virtue (CMD_Enter),
  then C_E72C; the full moons' open gate (phase 4 both: C_2A91's test; the analysis's "new moon" is wrong) flashes the
  view and enters the Shrine of Spirituality, unannounced as the PC's. Either way the party is back on the square it
  stood on (MOD_OUTDOORS), SHRINE.CON shown meanwhile, figures none (C_3C54 draws none in MOD_SHRINE).
- **Fixed (the port's): the full moons after a reload (plan 12c, the pilot's find).** Felucca's counter steps three
  times Trammel's (C_3A80), so the counters' offset fixes the three gates each gate opens onto; the PC began both at 0
  at every load (U4_ANIM.C D_1665, D_1666), so gate 4 always opened onto gate 4 at the full moons. The port began each
  counter at its saved phase, and a game saved late in Trammel's phase came back with the offset moved: gate 4 opened
  onto 6, 7 and 0 only, and the Shrine of Spirituality never came round. Now Felucca's counter is three times Trammel's,
  Trammel's set as far into its phase as the saved phases need (moons.ts), every mode (world.test). (The review's fix:
  the search steps Trammel's counter by two, as the clock does - one step of one left a third of saved phases with it
  odd, and that gate never moved again; world.test asks for every gate in turn and gate 4 at the full moons.)
- **The elevation's vision.** C_E6DF draws RUNE_n (the PC's EGA; CGA and the Upgrade's VGA with their looks) with
  Gra_16 at 0, 0: each picture lies within the view, so the port draws the view's part, cleared first (Gra_10).
  Meditating at an elevated virtue's shrine again gives the vision and the spirituality, the Eighth kept (both).
- **Readers of karma, checked.** A companion joins at 40 or an Eighth (TLK_join); Hawkwind's partial line at 0; Lord
  British's help moves from rule 3 (no Eighth) to the stones once one is held (the Apple's test, plan 3); the mystic
  arms for all eight at 0 (plan 5c). The Codex's "Thou art not ready" is plan 9d's (`codex.ts`).
- **The mystic arms found again (both versions' bug, fixed: the audit's A7).** Search gives the eight robes or the
  eight mystic swords to an Avatar who has none _in stock_ (U4_SRCH.C:180, 198; towne SEAR.s:186, 211); readied arms
  are not stock, so a party that readied them found eight more and 400 experience each search. Arms readied by a
  member of the party count as held: found once, in every mode (search.ts holdsMystic; search.test).
- **"Thou hast lost an Eighth!" read from the player's file.** karma*dec's line (U4_UTIL.C:77) was written into the
  port; it is read from AVATAR.EXE at D_04D0 (the decompile names no D*; "\n Thou hast lost\n an Eighth!\n", the
  audit's D_04D2 its "Thou"), its status-area breaks one space in the log (shrineText.test).
- **What this plan left to the plans after (all done).** A dungeon room's victory judged on a stale tile (A8), and the
  dungeons' altars and stones (C_0311, C_01E1): plan 7a (Dungeons; Karma in rooms). The journal's virtues, visions and
  notes: plan 6b (The journal, below; a mantra counts as heard there only whole, `forStub(m, true)`, and since plan
  "loose ends" a word is learnt for a mantra only as typed it would say it: Talk, "The words heard"). The Abyss's altars
  and the Codex (U4_USE.C:80-140, U4_END.C): plans 9c and 9d.

## The journal (plan 6b, and the pilot's after it)

The port's (`docs/u4-virtue-audit.md` section 6): 1985 left it to the player's own notebook. Ultima V's journal made
Ultima IV's (`journal.ts`, `journalPages.ts`, `journalHints.ts`, `journalScreen.ts`), a look from A's menu or its key,
no turn; kept in the save beside PARTY.SAV, never in it. Each holds a test in `web/tests/u4/` (journal, journalPages,
journalScreen, journalHints).

- **What it keeps (the port's, every mode).** The places entered, the shrines come to, the visions seen, the Word's
  syllables heard, the virtues, runes, stones, the key's parts and the companions had, those who would not join; the
  townsfolk's clues as they were said, with who, where and the move. Only what was heard or seen: a mantra as it was
  heard (Humility's turned about, Virtue), never a square or an answer the party has not had.
- **The hints (the port's).** Y on a line: where to go and whom to ask, never the thing itself - no mantra, syllable,
  square, the stones a key's part takes, the moons' rule or Hawkwind's numbers; who tells of each thing is a fact of the
  player's files (a place and its record, pinned by a test that the record says it), the hints' words the port's.
- **A boast is no clue (the owner's, after 12b).** A place's clues never count a humility question's Yes, which costs
  karma: a humble player can hear them all (journalPages.ts placeCount). The Yes is still taken down when said. Lord
  British's prisoner ("Are you a pirate?") was the case the pilot found.
- **Locked doors and fields (the owner's, after 12c and 12d; 2026-12-14).** The places' line says some wait behind locked
  doors; Valor's rune's hint names its energy fields. No hint names a lock or a key: under Story and Modern each door the
  quest needs is opened by a townsman (keptDoors.ts) - Jhelom's by its housekeeper, the Lycaeum's library by Lady Beth,
  Empath Abbey's grove by Sir Simon, the door to Hythloth's ladder in Lord British's castle by Landri (no ship reaches
  Hythloth's mouth, where the balloon waits) - and the castle prison's corridor stands open, to Zorin (who alone sends
  the party to the three Antos) and the reaper, the cells locked; Classic's players find their own way in. What bars each is pinned by a walk of
  the places' maps (journalHints.ts THINGS_BARRED).
- **How four dungeons are reached (the owner's, after 12d).** Pinned by a walk of WORLD.MAP from each mouth: Deceit's on
  a small isle, Covetous's a lone patch of shore walled in by mountains, Shame's in a hollow an inlet of the sea
  reaches: each "bring a ship"; Hythloth's in a valley no ship reaches, entered from below Lord British's castle; the Abyss's
  isle by an inlet, no grass for a balloon (journalHints.ts DUNGEON_WAYS). Cove's: a lake no sea reaches, where a
  whirlpool carries a ship and the ship stays, or come by balloon (Britannia, Lock Lake).
- **The Abyss's way in and each dungeon's spells (the owner's, after 12e).** The Abyss's hint tells of the inlet's fleet
  (C_280A: eight pirate ships as a ship enters, pinned against `exe.pirateFleet` and WORLD.MAP), best run past across
  the lagoon to the landing, and of the many Dispel, Heal and Undead below. Each dungeon's names the spells it calls
  for, read from its files at run time: Dispel where an energy field bars the way to a goal, Negate for its Reapers and
  Balrons, Tremor for its ghosts and zorns in rock, Undead for its undead (dungeonSpells.ts, dungeonReach.ts).
- **Tips (the owner's, after 12e).** A line on the first page from the start: Tremor reaches foes in rock, Undead puts
  the undead to flight, Dispel opens fields, Negate stills the Reaper's and the Balron's sleep, a poisoned member is not
  slept by a foe (a sleep field still takes one), leaving a room costs no virtue, the gremlin by the rules in play, the
  Abyss's fleet - each pinned by a test of the code it tells of (journalHints.ts tips).

## Dungeons (plan 7a)

The seven dungeons below ground, ported from the PC's U4_DNG.C, U4_3D.C, U4_SRCH2.C and the dungeon halves of U4_EVT.C,
U4_AI.C, U4_COMBB.C, U4_COMBC.C, U4_SPELL.C, U4_USE.C, U4_PEER.C and U4_HOLE.C, checked against the Apple II's `ULT4.s`
and `underworld/` overlays (SEAR.s, USE.s, DNGD.s, TMAP.s) on u4remasteredA2's `documented` branch and the `fixed`
branch's list, and settled with the owner in `docs/u4-dungeon-audit.md` (section 7, the answers). The rule is the
spec's: Classic the Apple's design, a bug fixed in every mode. Here two decisions have Story and Modern rows (decisions
2 and 3); decisions 5, 6 and 7 are plan 7b's (its own section, below). Every line said below
is the player's (AVATAR.EXE's, `data/dungeonText.ts`), the levels and rooms the player's .DNG files, the fields
DNG0-6.CON and CAMP.DNG. Each holds a test in `web/tests/u4/` (dungeonText, dungeon, rooms, reach, dungeonSearch,
dungeonMagic, dungeonView, dungeonPlay).

- **The same in both (checked).** A level of 8x8 cells that wraps, eight levels, read afresh from the file on every
  entry (C_3E94: every orb and chest again, decision 4 keeps it); in on foot at (1,1) facing east, Lord British's ladder
  into Hythloth at (5,5) its way out Hythloth's mouth; out by a ladder up on level 1, X-it or Y-up there, "Leaving...",
  the light out, a balloon by Hythloth. Advance into anything under 0xC0 but an energy field, or a door, room or secret
  door; Retreat only under 0xC0 (never back through a door or room); turning free (no turn passes). The turn (C_87E2):
  sleepers waking one in eight, poison and food, magic back, the creatures' steps and new ones, the light down one, "It's
  Dark!" with none. Two creatures a level, by its depth, never a mimic, never in the party's row or column; their steps
  at random, never into traps, fountains, fields, rooms or walls, back one time in eight, reapers and mimics still; a
  creature met is a fight on its cell's field (DNG0-6.CON), its mark gone, a won fight's chest on bare corridor (not a
  bat's, insects' or slime's). Traps (winds put the light out; rocks and pits strike the party), fields (poison, fire,
  sleep). Chests (Get: the cell cleared, plan 4's trap and gold). Orbs (the hundreds by dungeon, D_2E6E; the stats of
  D_2E7E +5 to 50 though the touch kills), fountains (water, heal, acid, cure, poison; never used up), the stones (once,
  honor +5, 200 experience, never in Hythloth). Rooms: the party's places by the side it came in, the foes the room's,
  four triggers set off each time stepped on, all leaving by one side ("All must use same exit!"), never ended while one
  member is in it - no "Victory!", valor or chest, fleeing free (decision 6 is 7b's) - "Leave Room!" one cell on, facing
  the way left, into a room beyond again; altar rooms (room 15, by x: 3 Love, less Truth, more Courage) leaving by a side
  into the dungeon D_261A names; the key at the middle square (D_010E's four stones, each part once). Light, X-it, Y-up,
  Z-down (32 tries for a bare cell; "Failed!" at the bottom or in the Abyss), Dispel and Energy on the cell ahead; Peer
  and View's level (C_C23B's flood, its glyphs D_2FF2); the camp on CAMP.DNG; the skull. The texts are the PC's (the
  Apple's differ: "Disabled!" for "YOU FIND NOTHING!", "Hmm--Delicious!" for "MMM--DELICIOUS!").
- **The broken rooms (both versions' data, the owner's decision 1: patched in every mode).** Hythloth's level 6 could
  not be crossed on foot (room 7 had no places for the party, room 9 none from the west and not the trigger that opens
  its west wall: B1), and Destard's rooms 12 and 14 put a party come in from the east or west in a wall's corner (B2).
  The Apple II remaster's places and trigger (MagerValp's C64 fixes), byte for byte, at the PC's offsets
  (`data/patches.ts` ROOM_FIXES, applied after v1.01's to GOG's and Steam's copies alike). The reach check
  (`reach.test.ts`) walks every dungeon from its entrance to its stone and every altar room, Hythloth from above and
  below, by the port's own rules; unpatched, Hythloth stops at its sixth level.
- **Light (design: the Apple II's in Classic, the PC's in Story and Modern - decision 2).** A torch or Light: the Apple
  sets 100 turns (a second torch wastes the first's rest), the PC adds 100 (`dungeon.ts light`; the 16-bit Party.f_1dc
  its most). Ignite outside a dungeon: the PC's "Not Here!" (the Apple lights anyway), as the owner's Light row.
- **Hythloth's orbs (design: the Apple II's in Classic, the PC's in Story and Modern - decision 2).** 800 hit points
  (the Apple's table `2,2,2,4,4,4,8,8`) or 600 (the PC's D_2E6E) (`search.ts orbHundreds`).
- **Harm below (1985's in Classic; in Story and Modern it hurts, never kills - decision 3).** A trap's rocks or pit, a
  fire field, an orb's touch, an acid or poison fountain: in Classic as 1985 (they may kill: an orb's 200-800 at once
  can); in Story and Modern each member is left at 1 at the least, as a chest's bomb is there (Combat's "Harm to ship
  and crew by mode") (`dungeon.ts dungeonHarm`). And there what an orb's touch costs is said, on A's Search line and as
  the orb is found, before anyone touches it: "Touch the orb: 200 hit points" (the port's words, by the dungeon's
  hundreds; `search.ts orbCost`). Its stats are given though it would have killed, as in Classic.
- **Karma in rooms (both, as 1985: kept).** A room never says "Victory!" and pays no valor, and fleeing it costs nothing;
  but a member killed in a room still pays sacrifice +1 (C_96B9, foes.ts) and a foe not evil fleeing a room still pays
  compassion and justice +1 each (C_9C56) - the rounds are COM_main's, as any fight's. So in Classic, rooms filling
  again each time they are entered (O3), a room of foes not evil is a small compassion and justice farm, kept as Classic
  keeps its farms; in Story and Modern decision 5 (a room left with none of its foes in it - killed or fled - stays
  empty till the party leaves the dungeon: plan 7b) limits it to once a trip.
- **A trap or field struck again on a turn in place (both versions' bug, fixed: B3).** C_9209 ran before every prompt,
  turning passing no turn: turning round on a pit, or a bad key in fire, hurt each time. The cell acts once a turn has
  passed (`dungeonPlay.ts`). Every mode.
- **The skull left the creatures below (both versions' bug, fixed: B4).** C_05CE cleared the creature list but not
  their marks in the cells, so they stood where they were and fought when met (A2fix: "only immobilizes wandering
  monsters"). Each creature's mark goes with it. Every mode.
- **A room's empty slots given hit points (PC bug, fixed: B5).** C_7FFD's foe test was the table's address
  (`if(loc_A._010)`, always true); only a slot with a tile has a foe, as the Apple's `beq @skip_foe`. Harmless in 1985.
- **The poison field (Apple bug, the PC's: O9).** The Apple's loop stops poisoning at the first member not Good; each
  Good member, one in eight, as the PC's C_91D1.
- **Energy below on a cell not bare (PC bug, fixed: the Apple's).** The PC said "Failed!" and laid the field anyway;
  the Apple fails it, nothing laid (plan 5b's row, now done).
- **The Apple's own (O1), not the port's.** Z-down at the bottom overflowing its stack, a second exit from a room
  underflowing it, its Peer's stack too small for Wrong's fifth level, Wrong's ladders and Covetous's room 11 wrong in
  its data: the PC's are right, and the port is the PC's. Boarding a ladder up spawning a frigate: on the Apple the
  ladder's tile is the first ship's, and B below boarded it; the PC's DNG_main answers B "Not Here!", as the port
  (dungeonPlay.ts). The remaster's own regressions of 1.2.7 (ghosts and zorns kept off swamp, a dungeon creature
  refusing to step south) were never 1985's: the port's ghosts and zorns cross swamp, slowed as 1985 (townsfolk.ts,
  foes.ts), and a creature below refuses only the square it came from, one time in eight allowed (dungeon.ts mayStep).
  The C64's wind after loading a save below: the PC saves no wind and starts it north (U4_INIT.C), and so does the
  port's play screen; it does not turn below ground.
- **The view (the PC's U4_3D.C, in PC EGA).** Four cells and the wall beyond, the faces ahead and beside in ink 1 or 2 by
  the facing's parity, doors, ladders and holes in ink 3: EGA.DRV's table at 0x1F3 makes them green, blue and light grey
  (its Gra_18 blacks a column where its second colour is set, else ORs the first, the same table). Its faces are stepped
  as EGA.DRV steps them, the top moved with the bottom edge (so a door's top slants as its bottom: the PC look as it
  was). The things and creatures are SHAPES.EGA's tiles scaled as Gra_01 widens them (48, 32, 16 and 8 pixels high);
  a trap's glint one draw in 64; nothing in the dark. The border: "L1"-"L8" where the moons are, "DIR: North" where the
  wind is (C_353D). The port draws the view whole each time (the PC's redraw test missed the farthest cell: B6, moot),
  but never under a menu's box. Enhanced and Retro alike (the app draws Retro PC EGA until the art's plans); plan 7c
  draws the Remastered corridor, plan 10 the other machines (`dungeonView.ts lineLook`).
- **Menus for 1985's typed words (the port's).** "Who touches?", "Who drinks?" and "Who opens?" (asked of a party of
  more than one), and the key's four colours: a menu of the stones held, one put in gone from the next (so "Already
  used!" never arises), in either input - with fewer than four held, the menu after the last stone is never shown: "None
  owned!" (D_0100) as 1985's colour not held; B at any of them does nothing and spends no turn (the key's
  B, as 1985's empty answer, says nothing). A's menu below: Klimb or Descend on a ladder, Search first where an orb, a
  fountain or a stone to find lies, Get chest, Ignite (grey with no torch), Use, Cast, Mix, Peer (grey with no gem),
  Hole up, Virtues, Journal, Pass. The keyboard's letters as DNG_main's; A B E F J L O T X Y "Not Here!" (a turn).
- **Get chest in a fight (the port's, plan 4's "not yet" done).** G and A's Get chest take the chest a member stands on
  (C_7337: a room's, or a chest cell's field, whose corridor chest goes with it). Ztats came with plan 8b (below).
- **Saves below (the PC's: the Apple can't).** A save below holds the dungeon as it stands (DNGMAP.SAV) beside PARTY.SAV
  and the creatures, and is taken up there; the game saves itself on each level a ladder reaches (never in a fight),
  as it does outside a place before going in and on coming out (and the Pause menu's Save game saves there: plan "loose ends").
- **Turning, the moons, a room's turns (both, the audit's calls).** Turning is free; the moons stand still below; a
  room's rounds eat no food and count no moves (the owner's fight rule); the whole party on one square kept (O4);
  creatures never hunt (O7); secret doors walked through without finding (O5).
- **What this plan left to the plans after (all done).** Decisions 5, 6 and 7 (rooms left cleared, Modern's valor for
  a room, the map and the fog): plan 7b (below). The Abyss's entrance, altars and rooms: plan 9c (The Abyss). "Who
  opens?" is read from AVATAR.EXE (D_2298), in Britannia too.

## Dungeons (plan 7b)

The dungeon map and the eased rows of `docs/u4-dungeon-audit.md` decisions 5, 6 and 7 (section 7, the owner's
answers), on Ultima V's map made every game's upstream (ultima5 PR #34, `docs/upstream-dungeon-map-core-notes.md`). The
map is the port's (1985 had Peer and View alone); every line on it is the port's own shapes, nothing of the game's.
Each holds a test in `web/tests/u4/` (levelMap, dungeonView, dungeonPlay, rooms, virtue).

- **The dungeon map (the port's, decision 7: every mode).** Ultima V's map over the line view: in the view's corner,
  over the whole view, or off (Settings' Appearance "Dungeon map", Corner by default; and A's "Map:" line below, no
  turn, as it was before Ultima IV had a Pause menu; Appearance's Dungeon map line sets the same). It shows the cells the view has shown (`dungeonView.ts shownCells`: each
  depth's cell C_B4DF reaches, its sides where drawn, the wall beyond where drawn; nothing in the dark), the creature
  the view shows (C_ADEF's first down the line), the party and the way it faces. A trap shows as the passage it lies in
  till it springs (C_9209); a secret door as the wall it looks till it is walked into (`levelMap.ts`). Peer and View
  (the owner's, 2026-12-10, as Ultima V's gem): Enhanced shows their flood (C_C23B) in the map's tiles, Retro in 1985's
  symbols, both the same squares: Enhanced's at half the walked map's size, all 22 a side of the flood (the owner's,
  2026-12-31: at full size it stopped five squares from the party, leaving something off from over half of all squares
  and a ladder from nearly a third; and a level that loops showed copies of its passages the gem had not reached), a plain dungeon map with each passage
  once on the 44 levels whose passages never come round, going on for ever as Ultima V's on the 20 where they do, the
  first-person view small beside it (it had shown what the page off the screen last held, a shake's Britannia: a
  player's report); Story and Modern keep the rock it reached on the map - the level's shape, not what is in it, a secret door
  a gap - and Classic nothing. With light the eight cells round the party are kept too, the diagonals the view never
  faces included (the owner's, 2026-12-11). In the dark the eight cells round the party are felt and shown while it stands there, never kept (Ultima V's
  port's rule, shared). The record is kept per dungeon and level beside the save (`mapped`, a level 64 digits), never in
  PARTY.SAV, so a save carried to DOS still plays; an older save has none, a damaged level is dropped; a new character
  forgets it. Orbs, altars and found traps have shapes of their own on the map (the shared map's new kinds).
- **Walking by the compass (the port's, as Ultima V's).** With the map over the whole view the d-pad is north, east,
  south and west: the party turns to the way pressed (free, as 1985's turning) and Advances (a turn); toward something
  worth a look - rock, a ladder, a chest, an orb, a fountain, a field, a room, the creature it sees - it only turns, no
  turn passing (nothing springs again: B3), and the next press steps. A wall is turned to, not bumped ("Blocked!" spends
  a turn); a secret door turned to is walked through at the next press, as 1985 walks through them. With the map in the
  corner or off, 1985's keys (up Advance, down Retreat, left and right turn).
- **Rooms left cleared (design: Story and Modern, decision 5; Classic 1985's).** A room left with none of the foes it
  began with on the field - each killed or fled - stays empty till the party leaves the dungeon (the dungeon read afresh
  on entry, C_3E94, fills them all again; a save below keeps them); still a room, its triggers and exits as ever. Its
  chests go with its foes (the owner's, 2026-12-10): a room chest holds only gold, and laid again on every return it was
  gold for walking in and out.
  Classic fills it every time (O3, F3). A room left with a foe in it fills again. Counting the fled with the dead limits
  the small compassion-and-justice farm of a room of foes not evil wounded till they flee (7a's karma row, C_9C56) to
  once a trip under Story and Modern.
- **Valor for a room (design: Modern alone, decision 6).** A room of evil foes left with all of them dead pays the Modern
  table's valor +1 (`virtue.ts DEEDS.roomCleared`; Story and Classic nothing, as 1985's room never says "Victory!"):
  once a trip, the room staying empty till the party leaves the dungeon (a fresh trip fills it, and pays again). A foe
  not evil among them, a foe fled, or one alive: nothing.

## Ztats (plan 8b)

CMD_Ztats in both interfaces (`web/src/u4/game/ztats.ts`): Retro draws 1985's pages as the PC drew them, Enhanced Ultima
V's layout with Ultima IV's content; the pages and their order are 1985's, the keys Ultima V's. Each holds a test in
`web/tests/u4/ztats.test.ts`.

- **No turn (the owner's, every mode: a change from 1985).** "Let's not have checking stats cost a turn." 1985's
  CMD_Ztats spent the turn in every loop (U4_MAIN.C, U4_DNG.C, U4_COMBA.C); the port's costs none, in Britannia, below
  and in a fight. Out of a fight no move is counted and nothing of a turn passes - no food eaten, no creature's move,
  no torch burnt below, and not even the clock's tick before the next prompt (the wind, the moons and the creatures'
  frames as they were). In a fight the member keeps their turn and acts after it, as Ultima V's port's Ztats does
  (`game/combat.ts` `again`). B at "Ztats for" spends nothing either.
- **The keys (the port's, Ultima V's).** Right, Down and A turn on, Left and Up back, in 1985's order (after the last
  member the weapons, before the weapons the last member, round the end); B, Escape or Space leave; 1-8 a member, 0 the
  weapons (1985's). A's menu names it Stats (and Klimb Climb), as Ultima V's controller menu does - with Classic
  input's letters too since the owner's ruling of 2026-11-22 (below), which says them so in the log as well. Any other key does nothing - 1985 left the pages on any. On an Enhanced list longer than its box
  Up and Down scroll it (Ultima V's listPage); 1985's pages never scrolled, so Retro's turn.
- **What is shown (display only).** Retro cuts a title to the twelve letters C_45D6 measured it by (1985 printed a
  longer name whole, its closing bracket past the panel); its mixtures stop at X, three columns of eight, as 1985's did.
  Enhanced's lists hold what the party has - the arms the members hold readied counted in, marked \* - a name past
  Ultima V's ten letters shortened ("Mys. Sword"), and scroll to the last.
- **Three figures (the owner's 999, after 12d; display only).** 1985's pages leave two cells for a count. In Retro a
  three-figure count takes its separator's cell, so every line is as wide as 1985's: `C150DAG` beside `G12-SWD`,
  `A999Sulfur Ash` beside `F-5-Black Pearl`, a mixture `A999` beside `B-05`; the equipment's counts are three wide
  where any passes 99 (`999 Torches`, `  5 Keys`), 1985's two while all are under 100. Enhanced's lists already widen
  the count and shorten the name a letter ("999-Sulf. Ash"); its equipment's counts are three wide where any passes
  99, in line. Nothing reaches the frame's column in either look (ztats.test; the browser's screenshots
  `screenshots/u4-999-*.png`, out of git). The menus that show a count (Ready's "Dagger (999)", Mix's "Blink x999",
  the spell card's "Mixed 999", a shop's dial) are wide enough as they are.
- **Four figures (display only).** Enhanced's arms count the readied with the stock, so 999 daggers packed and eight
  readied are 1007: the name a letter shorter again, every line inside the box's 13 cells (ztats.test). Retro shows the
  stock alone, as 1985.
- **The key's line (the Apple's own).** The Apple's Ztats ran the bell's and book's letters into the key's line where
  the candle was not held (a branch past its heading); the PC's U4_Z.C prints each line apart, as the port
  (ztatsRetro.ts itemLines). Its stack overflow in a fight is the Apple's too (Combat).

## The Pause menu (plan "loose ends")

Ultima V's port's Pause menu, Ultima IV's lines (`pause.ts`); 1985 had none - its settings were none and Q saved. Each
holds a test in `web/tests/u4/pause.test.ts`.

- **Opened at a prompt (the port's).** Start, Select or Escape at Britannia's, a place's or the dungeon's prompt, or a
  member's turn in a fight - there Escape by controller only: with letters it is 1985's pass, as Ultima V's port keeps
  it. The window losing focus opens it too with Auto Pause on. No turn, no clock: Resume puts the prompt back as it
  stood. Not inside a command's own menus: there Start (or Select) backs out of the menu, as B does.
  In the middle of an auto-combat turn Start, Select, Escape (either input) or a lost focus opens it too, as Ultima
  V's port does - Auto combat turned off there hands the next turn to the player.
- **Its lines.** Resume; Auto combat (the fight's line too); Audio, Gameplay (the Interface: the screen laid out again
  for Enhanced or Retro where the party stands), Appearance (the Look: Remastered or PC EGA, drawn again), Settings;
  Save game and Save and quit. 1985's Q saved in Britannia and below ground only, and so do these: in a town or a fight
  they are grey, saying why. Party order is 1985's New Order (below), as Ultima V's port has it on its Pause menu:
  grey in a fight or with fewer than two companions, saying why; chosen, the menu closes and New Order asks its two,
  spending the turn. Ultima V's Help, Tips, Update and Load a save are not offered; Cheats is Ultima IV's own (plan 9d,
  below).

## Input (plan 12a)

- **The keyboard read as a controller (the owner's, 2026-11-20; every mode).** In Controller input a keyboard is a pad
  everywhere, Ultima IV's own prompts too - the arrows the d-pad, Z A, X B, Escape Start - as Ultima V reads it; Classic
  input keeps 1985's letters (keyboardPad.ts). X's attack backed out of keeps a fight's turn and holds the clock above
  ground; the gypsy's dilemma takes the letters it names in either input (the review's, plan 12a).
- **Two ways held aboard ship (port bug, fixed: Ultima V's rule, ultima5#40; every mode).** A ship's turn spends the
  move (CMDDIR_Up and its fellows' "Turn North!", move.ts), as 1985's; and 1985's keyboard repeated only the last key
  held. The port's Max input repeats each key held on its own (ui/holds.ts), so two arrow keys held went in turn -
  "Turn North!", "Turn East!" - and the ship never sailed. Aboard ship at Britannia's prompt a held way now goes two at
  a time, turn then sail (Ultima V's ui/inTwos.ts, set by the page's hooks, ui/pageHooks.ts, which ask
  U4Game.sailsInTwos: ultima5#47). Presses go as pressed; on foot, a horse, the balloon, a town or a fight nothing
  changes. W, A, S and D held, the d-pad in Controller input, go so too: each key is read as the way it stands for
  before the rule (the page's InTwos by game/input.ts asPad, as keyboardPad.ts padKey reads them) - read only after it,
  two held only turned the ship, in Ultima V too (its fix, ultima5#47); a letter typed is a letter still, and in
  Classic input they are 1985's W, A, S and D. `web/tests/u4/inTwos.test.ts`, `padFeatures.test.ts`.
- **The d-pad's two ways held (port bug, fixed: Ultima V's ultima5#40; every mode).** Up and right held on the d-pad
  went right alone, and the player rocked the d-pad for a diagonal; two arrow keys held on a keyboard go in turn
  (ui/holds.ts). On Britannia's map, out of a fight, they now go in turn at Max input's pace, as Ultima V's on its world
  map (ui/gamepad.ts, which the page's hooks have ask U4Game.pairsWays: ultima5#47). Not in a
  town (Ultima V's neither), nor below ground, where left and right turn the party. `web/tests/u4/padFeatures.test.ts`.
- **B held passes again (the port's, Ultima V's ultima5#40; every mode).** 1985's Space held repeated, a Pass each
  (KBD_SPACE w_Pass at Britannia's and a place's prompt, U4_MAIN.C, and below ground, U4_DNG.C); a controller's B held
  passed once. At those prompts, waiting for a command out of a fight, B held now passes again at Max input's pace
  (ui/gamepad.ts, by U4Game.passRepeats, which the page asks). A single B in a fight - auto combat's B twice
  turns it off, as Ultima V's - and while a menu or a question is up, where B backs out; held on past one backed out
  of, it passes once the prompt is back, as Ultima V's. `web/tests/u4/padFeatures.test.ts`.
- **Auto combat's B twice by the press (port bug, fixed: Ultima V's fa6b085; every mode).** Auto combat reads the keys
  at each member's turn it plays, a B pressed meanwhile waiting: timed by its reading, two Bs either side of the foes'
  half seemed seconds apart and went unheard, and two a second apart, read together, were taken for twice. Now timed by
  the press (Platform.pressedAt; autocombat.ts). `web/tests/u4/autocombat.test.ts`.
- **Auto combat hears Pause between the foes' turns (port bug, fixed: the rest of Ultima V's fa6b085; every mode).**
  Auto combat read the keys at each member's turn it played, so a Pause - or B twice to stop it - pressed while the
  foes moved waited a whole foes' half, many foes long, before it was heard. Where auto combat plays every turn on
  the party's side - All, or Allies with the Avatar dead or off the field - the keys are now heeded after every turn,
  each foe's in the foes' half too (combat.ts fight, foes.ts foesTurn, autocombat.ts heedKeys): the Pause menu opens,
  or auto combat goes off, as soon as the turn in progress ends. With Allies and the Avatar standing the keys wait for
  the Avatar's own turn, as Ultima V's. `web/tests/u4/autoKeysBetween.test.ts`.
- **Start or Select in a menu opens Pause over it (the port's, Ultima V's PlayHooks.pause, ultima5 c9cfddd; every
  mode).** In play, Start or Select at any of the menus - A's, a fight's, Ready's, a shop's, a talk's, a spell's -
  backed out of it; now, as Ultima V's, it opens the Pause menu over the menu (game/input.ts menuKey asks
  g.play.pause, which U4Play fills), and closing it gives the same menu back, its bar where it was, the command going
  on. A command there is part done, so what would keep or change the game in the middle of it is grey, saying "Not in
  the middle of a command: finish it, then pause." (Ultima V's words): Save game, Save and quit, Party order (itself a
  command) - and Cheats, Ultima V's being open there: Ultima IV's that move the party set the place and return, no
  Relocate thrown through the command as Ultima V's, so the command would go on in a place it was not begun in. At the
  prompt itself the Pause menu is as before. The menu's own watchers (a spell's card, Ztats' experience) are put aside
  while it is up; a townsman's words are drawn again after. The Codex's chamber keeps its own (codex.ts).
  `web/tests/u4/pauseOverMenu.test.ts`.
- **Ultima V's seams, merged (ultima5#47).** The page asks GameCore.pairsWays, passRepeats and sailsInTwos itself
  and reads W, A, S and D as ways, so U4Game's three getters `override` the core's and Ultima IV's start-up sets
  nothing of the pad's after the page's hooks: the stopgap that answered the page's Ultima V prompt names
  (u4/ui/padWiring.ts) is gone. Its tests run on the shared harness (`web/tests/pageHarness.ts`), through
  `web/tests/u4/pageHarness.ts`, a thin wrapper adding Start, Select and a press.
- **The controller played last is read (port bug, fixed upstream: Ultima V's ed5c8c7, #40; every mode).** Every pad
  the browser listed was read as one, so a pad it kept listing after it stopped answering - a Bluetooth pad dropped
  and listed again in a new place, its old place frozen with a way held - walked the party on in Britannia after the
  player let go. The shared page (ui/pads.ts Played, ui/gamepad.ts) now reads only the pad whose buttons or sticks
  changed last; Ultima IV has no pad reading of its own, so it has the fix as it is. Pinned at Ultima IV's prompt
  through the page's hooks: `web/tests/u4/padPlayedLast.test.ts`. The controller page among the debug pages (Ultima
  V's cc64cf8, `web/controllers.html`) is the shared build's and game-neutral: the browser's list, no game loaded.
- **Poison's hit at a turn's end (Ultima V's 64c9e25, #40: not Ultima IV's fault).** Ultima V's port waited each
  poisoned turn's flash and hit out, so a poisoned party paused every step. Ultima IV's turn's end never did: poison's
  hurt is dealt at once (move.ts endTurn), its sound started and not waited for (play.ts, dungeon.ts dungeonTurn), and
  no row is flashed - nor are there falls from a mountain climbed. The blows 1985 shook the screen for (C_1584: the
  whirlpool's, the traps', a chest's bomb) are waited out as 1985 waited them, as Ultima V keeps its other blows.
  Pinned with the hit's sound never ending, in Britannia and below ground, every mode:
  `web/tests/u4/poisonTurn.test.ts`.
- **The log folds a walk (the port's, as Ultima V's: its 0725237, and the seam ultima5#50; every mode).** A move made
  again is counted on the line already there - "North (x3)", a Pass passed again "Pass (x3)" - and a diagonal walk,
  two ways in turn (the d-pad's pair, two keys held), folds into a line for each (ui/text.ts); anything else said again
  is said again in full. Ultima IV's play now tells the log where a turn begins (Text.endTurn) - at its prompt in
  Britannia, the places and below ground, but for a prompt still standing (play.ts run, dungeonPlay.ts), and at each
  member's command in a fight, once the member is named, as at Ultima V's prompt there (combat.ts memberTurn) - and
  that it is a move (Text.moving): a step, a ship's turn or sail, the balloon's drift, an advance, a retreat or a turn
  below ground, a step in a fight, a Pass. As in Ultima V, in every mode and in a fight too. A turn that begins like
  the last and then says more - a step, then the way found blocked - is shown whole, the line it folded taken back and
  printed again; Ultima V's Text drew that line again from its text alone, in the first font, so Ultima IV's prompt
  (0x10, in its own lettering: u4/ui/fonts.ts U4_OWN) would have come back as Ultima V's symbol. Ultima V's seam
  (ultima5#50) keeps each folded line's cells as drawn and draws it again from them - its font, colours and ink - the
  count in the log's own look. `web/tests/u4/logFold.test.ts`.

## Ready, Wear and New Order (plan "loose ends")

1985's R, W and N (CMD_Ready C_7631, CMD_Wear C_7732, CMD_NewOrder C_7034; the Apple's `cmd_ready_weapon`,
`cmd_wear_armour`, `cmd_new_order`), out of a fight, in Britannia, the places and below ground; their words read from
AVATAR.EXE (`armsText.ts`). Each holds a test in `web/tests/u4/ready.test.ts`.

- **By menus (the port's).** Who from a menu of the party (a party of one straight to the Avatar, as AskChara's "1"),
  then what from the party's stock by the file's names, each line keyed by its 1985 letter; New Order - the Pause menu's
  Party order, as Ultima V's port has it, and N with letters - its two from menus of the companions alone. 1985's
  answers are the same: the ware readied, the one put away back in the pack (to its cap: Shops, "Stocks to 999"), the
  ware's name said; the records exchanged whole.
- **What cannot be refused is never offered (the port's).** A ware the member's class may not ready (D_2334) is grey,
  1985's "A <class> may NOT use a <ware>" its note, and cannot be chosen; nothing not in stock is listed ("None left!"
  cannot arise); the Avatar is not among New Order's choices, and with fewer than two companions N says 1985's
  "<Avatar>, You must lead!". 1985 printed the refusal after the choice.
- **The turn (both versions: spent on each, done or not).** Done, the turn is spent, as 1985's; B at any of their menus
  spends none (the port's menus' rule, as Ztats' and "Who opens?").
- **One rule for who may ready what.** The shop's offer, the fight's Ready and these read the same table (`arms.ts`
  classMay), as 1985's C_7631 and C_7732 and the shop's weighing did.

## The title (plan 9a)

TITLE.EXE's opening and view, read from the player's TITLE.EXE, TITLE.EGA, ANIMATE.EGA and SHAPES.EGA (`opening.ts`,
`titleView.ts`, `title.ts`). Each holds a test in `web/tests/u4/opening.test.ts`, `titleView.test.ts` or `title.test.ts`.

- **The opening as 1985's (C_068C).** The signature dot by dot, "and", the line, "Origin Systems Inc." rising from it,
  "present" coming down, "Ultima IV" dissolving in by TITLE.EXE's own masks and generator (D_32D0, GR_B_EGA), "Quest of
  the Avatar" opening from its middle, the box unrolled from its middle with the view in it, the daemon and the dragon
  coming down into the corners as the view starts to play. A key cuts the piece under way short and draws every later
  one whole, and is spent: the menu comes straight up, no view (1985's kbhit cut each piece and C_05A4 read the key).
  1985 timed it by busy loops scaled to the machine; the port's waits are its own (a second for each of 1985's
  `u_delay(1, 1)`, some seventeen seconds in all).
- **The view as 1985's (C_05A4, C_041A, C_034D).** TITLE.EXE's 19 by 5 squares with its script played over them (a
  moongate opens before the castle, a fighter steps out and walks in, ships sail, creatures come and go), a tick of
  the script each of the engine's ticks (18.2 a second; the script comes round every 701, some 39 seconds), the waters
  flowing. It goes on where it was each time it comes, as TITLE.EXE's script pointer did. Not drawn: the castle's flag
  fluttering (Gra_animFlag, as the map in play leaves it) and the dissolve's speaker clicks (plan 11's sounds).
- **Return to the view, and idle (the port's).** 1985's R line is on the title's menu by its own words; 1985 then waited
  for ever, the engine's title goes to the view when left idle, as Ultima V's. Any press ends the view.
- **Both interfaces, 1985's pixels.** The view is SHAPES.EGA's tiles in Enhanced too (Remastered's art is the map's, not
  the title's); Enhanced puts the box in its copper with the view's hole cut, as Ultima V's view.

## Creation (plan 9b)

A new game as TITLE.EXE plays it, after the port's name, Lady or Sir, mirror (Remastered) and Thine Adventure: the
story, the gypsy's reading, the farewell - every word read from the player's TITLE.EXE (D_2EE6's 67 strings), every
picture from its LZW pictures (`storyPages.ts`, `gypsyCards.ts`, `storyPicture.ts`). Each holds a test in
`web/tests/u4/story.test.ts`, `gypsyCards.test.ts`, `storyPicture.test.ts`, `newGame.test.ts` or `titleExe.test.ts`.

- **Lady or Sir (the remaster's neutral choice not taken).** The Apple's remaster adds a neutral symbol to the gender
  question; the port asks 1985's two, Lady or Sir (the shared creation's questions: an upstream file).
- **"Honestly claim" (PC text slip, fixed: B3, the spec's small text fixes).** The dilemma of Honesty and Valor
  (STR(0x02)) reads "thou may Honesty claim obedience" on the PC; the Apple II prints "Honestly" (NEWGAME.s). The
  port fixes the string as it reads it (`data/patches.ts TEXT_FIXES`, applied only where the words are 1985's). Every
  mode. 1985's grammar otherwise kept ("Thou has been prohibited", the dilemmas' "thee did"): the Apple's remaster's
  grammar pass is not taken (audit O14).
- **The story as 1985's (C_2883).** Its 24 pages each under its picture as TITLE.EXE changes them once a page is
  printed, the moongate rising out of the ground on the fourth and sinking on the sixth (C_273E, C_27E0; the keys
  pressed meanwhile let go, as 1985's flush). A key a page; the port's own: Left back a page (its picture as it then
  stood, the gate unmoved), B straight to the gypsy's table - once asked, since the owner's ruling of 2026-11-22
  (below). The Apple's towne tune from the fair's page is plan 11's,
  played there (`music.ts` FAIR_PAGE).
- **The reading by the rules (the owner's decision 1(b)).** Classic: her seven questions on the cards, always, as 1985
  (it never let the player choose). Story and Modern: at her table, "Consult the gypsy" (the cards) or "Choose thy
  virtue" (the virtue's menu; it wins each of its three questions, the others fall as the cards would, and the abacus
  is threaded with those beads); B at the choice does nothing, B at Thy Virtue goes back to it.
- **The cards as 1985's (C_2C12).** The lower virtue's card on the left; the page naming them, a key; the dilemma, A the
  left card's virtue and B the right's; a white bead for the chosen, a black for the other, in the question's row. No
  way back within the reading (both versions). Retro answers as 1985: A or B typed, a controller's A and B. Enhanced
  sets the question across the band under the cards and the answers under it, each across its half of the band, the band
  shared between them as lets all be set largest, no arrows on the answers (the shared choice's layout, ultima5 PR #39;
  the owner's, 2026-11-27), the d-pad lighting a card - its answer white, the card in colour and the other in greys,
  both in greys till one is lit (the owner's, 2026-11-27, in place of the bowl's fire on it: nearer 1985's look) - and A
  taking it; A or B typed with letters input; B at a card nothing.
- **The pages in each interface.** Retro prints them from row 19 as C_271D did, and waits as 1985 (no blinking arrow:
  its six rows fill the band). Enhanced sets them anew in the band under the picture, a paragraph at a time, the port's
  arrow blinking; where the look sets nothing (no fonts), Retro's.
- **The farewell (STR(0x42), STR(0x43))** over the abacus as the reading left it, a key each; then the title, Journey
  Onward lit (Ultima V's creation returns to its title the same way; 1985 left for DOS and AVATAR.EXE).

## The Abyss (plan 9c)

The Great Stygian Abyss from its mouth to its eighth altar: CMD_Enter's C_3FB9 (U4_EXPLO.C) and C_0311 at location
0x18 (U4_USE.C), checked against the Apple's `try_enter_abyss` (ULT4.s) and `use_stone_in_abyss` and `ask_virtue`
(USE.s), settled with the owner in `docs/u4-endgame-audit.md` (sections 2, 3 and 8). Every line said is AVATAR.EXE's
(`data/endText.ts`), the levels and rooms ABYSS.DNG's. Each holds a test in `web/tests/u4/` (abyss, endText, reach,
dungeonPlay).

- **The same in both (checked).** Enter on the mouth's square takes the bell, book and candle held and rung, read and lit
  there, or says "Can't!"; then the Abyss's name and in on foot at (1,1) of level 1 facing east, its way out the mouth.
  Nothing else is asked at the door (the key, the Word, the party of eight and Avatarhood are the Codex's, plan 9d). Below,
  any dungeon's rules (plan 7), magic weapons only, no Y-up or Z-down, no stone to find. Each level's altar asks, when the
  stones are Used on it, the virtue that stems from its principles (the eighth: the one independent of them), then the
  stone, the level's own: "Hmm...No effect!" for a wrong one, "You have none!" for a colour not held, nothing for an
  empty answer; answered, the altar is a ladder down; on the eighth, the Codex. Nothing is lost for a wrong answer.
- **The answers the party knows, marked (the owner's, 2026-12-11).** By controller, in Story and Modern, an answer the
  journal holds is drawn in the ink of a deed that raised the karma (the Standard look's), the cursor started on it:
  each Abyss altar's virtue and stone (the virtues in the Abyss's order; a held stone's journal line names its virtue),
  and the Word's next syllable, only where the journal has it heard (a party that never heard one gets no mark). Story
  marks the eleven too. The last answer, a puzzle rather than a note, is by controller in Story and Modern one of six
  words that might be it (Sosaria, Karma, Infinity, Eternity, Home, Mondain), Story's marked; Classic spells it from the
  runes' letters, marking nothing, as 1985 (abyss.ts answer, codex.ts marked, infinityChosen).
- **By menus (the port's).** A's menu offers Enter on the mouth grey, "Can't!" its note, while a bit is missing, and
  Use first there while one of the three is still to use (as Search goes first where something lies). On an altar of
  the Abyss A's first line is "Use stones" (as U and the stones typed). The virtue is a menu of the eight the party
  knows (all, from the gypsy's reading), the stone a menu of the stones held (as an altar room's), so "You have none!"
  cannot be asked for by pad; B at either is 1985's empty answer - nothing said, the turn spent (both versions spent
  it). In the Enhanced screen the small map is lifted off the log for the whole exchange, the question and the answers
  there to read (abyss.ts voiceView, the Codex's to use), and below ground the log's next line is put under the map,
  in sight.
- **Typed (Keyboard input): four letters (the Apple's, O2).** The PC compared the whole word, the Apple the first four
  letters ("HONE"); the port matches as its shrines and talk do (four letters, a word under four whole).
- **Kept: 1985's data.** Level 2's plain ladder down at (1,1) (O4): the reach test shows it leads only into a pocket of
  level 3 - its row 1 and column 1, the ladder back up the one way on - so it skips nothing (the audit had it skipping
  Love's question). Two altars on levels 2 and 5, either a way down (O5). The Abyss comes back whole on each entry (O6:
  an altar answered is a ladder only in the level held, as both versions; the dungeon audit's decision 4).
- **Fixed: one standing in a room's secret door is struck (every mode, the owner's call).** COM_CheckHitable stopped
  every blow and missile at a secret door (0x49) as at a wall, yet a foe may stand in one and strike out of it: a party
  with no spell that reaches every foe (Tremor, Undead, Sleep, Jinx) could be held in a room's pocket by one (the reach
  pilot met it in a room of level 7). A blow or missile now goes into a secret door with a foe or member in it; an
  empty one still stops it, as the wall it looks (`game/combat.ts` nextStep; any dungeon's rooms, the Abyss's too).
- **The skull in the Abyss (the PC's; the remaster's ban not taken).** The Apple's remaster refuses the skull anywhere
  in the Abyss; the PC's C_05CE works there as anywhere but the mouth, where the skull is cast in (+10 each virtue), and
  so does the port (use.ts). A change of play: kept for the owner.
- **Fixed for the Codex (B2, both versions' slip; read in 9c, used in 9d).** The square a party failing Humility's
  question is sent to is the new game's start beside Magincia (0xBA, 0xAB), grass, not 1985's (0xBA, 0xAC), the sea
  (`data/endText.ts` returns).

## The Codex and the ending (plan 9d)

The Chamber of the Codex below the eighth altar (C_31F4, C_310F, C_2F9D, C_3025 in U4_END.C), checked against the
Apple's END.s, settled with the owner in `docs/u4-endgame-audit.md` (sections 2, 3 and 8: decisions 2(a), 3(a), 4(a),
5(a), 6(a)). Every line said is AVATAR.EXE's (`data/endText.ts`, `data/codexText.ts`), every picture the player's own
(KEY7, HONESTY ... COURAGE, RUNE_5, STONCRCL), in both looks. Each holds a test in `web/tests/u4/` (codex, cheats,
endText, pause).

- **The same in both (checked).** The party put aside and shown as one, the key in the view; the Key of Three Parts,
  the Word of Passage, the party of eight (the dead counted), every virtue at 0 - in that order, each failure out to
  the Abyss's mouth. Neither asks whether the Avatar is alive (C_31F4): a party whose Avatar fell below may finish
  the game, in every mode (the owner's, 2026-11-23: left as 1985 has it). Eleven questions, the eight virtues' then Truth's, Love's and Courage's, each answer drawing one
  stroke of the Codex's symbol over the view, never cleared between; the floor rumbles and shakes, and the last
  question's answer is "infinity". A question failed sends the party to its own square; the Abyss must be gone down
  again. Then the ending's pages and pictures and the congratulations with the moves.
- **The Word by syllables (decision 2(a)).** Nobody says the Word whole: three lists in turn, each of the syllables
  the party has heard of the three lords, the order the player's, the picks typed into the scroll as made. With none
  heard (a save from DOS), the list has one grey line and B is 1985's empty answer.
- **"infinity" by the runes (decision 3(a)).** Nobody says it: a list of the letters the runes have shown (I, N, F,
  T, Y), up to eight picks and Done, each typed into the scroll as made; Cheats' Add word can make it known, and then
  it is offered whole, first.
- **The eleven from one list.** The eight virtues and the three principles, the same list every question, so its order
  gives nothing away (the principles are heard at every altar; the eighth's question now teaches them).
- **Tries (decision 4(a)).** Classic the Apple's one; Story and Modern the PC's three, "I ask again" between.
- **B never throws the party out (the port's).** At the list of answers it does nothing; at the Word's and the letters'
  lists it rubs out the last pick. Start or Select at the chamber's lists opens the Pause menu (its Cheats there), its
  saving grey: the party is put aside in the chamber, and a save would keep it so.
- **Thrown out, Britannia as it was (B1, the PC's bug, every mode).** 1985's PC left the Abyss's creatures standing for
  Britannia's - the ship the party came in gone; the Apple's `return_to_world` reloads ULT4 and jumps to
  `j_game_init` (END.s:426-453), Britannia as it was. The port brings Britannia's creatures and things back, as leaving any
  dungeon does; on foot, the light out, no spell at work, the size put back, no turn spent, the game saved there as any
  way out of a dungeon saves it. Humility's square on land (B2, above).
- **Typed (Keyboard input).** The Word compared whole (both versions); the eleven and "infinity" on four letters (the
  Apple's, O2), as the altars, shrines and talk. An empty line a wrong try; Escape asks again.
- **The pages wait for a key (the Apple's, O9)**; the PC's waited a time or a key. In the scroll in both interfaces, the
  pictures in the view.
- **After the ending (decision 6(a)).** 1985 looped for ever, nothing saved. The port's next press, once the
  congratulations have had a moment, goes back to the title (as Ultima V's port); nothing is saved after the Abyss's
  last level, so Journey Onward goes back below and the ending can be seen again.
- **The chamber's lists in a box low in the view (the port's)**, as Ultima V's shrines' choices, so the key and the
  symbol stay in sight as they are answered.
- **Thrown out of the Codex (the Apple's stack, its own).** The Apple left two BRUN frames on its stack when the Codex
  threw the party out (the remaster's "stack overflow if kicked out of Codex"); the port's every failure returns
  through one way out to the Abyss's mouth (codex.ts sendOut).

## Cheats (plans 9d and 12a)

Ultima IV's own page on its Pause menu, after Settings, as Ultima V's port has its Cheats; 1985 had none (`cheats.ts`;
`cheats.test.ts`).

- **Add word (plan 9d).** Ultima V's letter picker and answers. A word Ultima IV answers to, made known as if heard; the
  Word of Passage whole marks its three syllables heard (the journal shows them), "infinity" is then offered whole at
  the Codex. Both are answered whole only: no "veranda" or "infinite" heard says them.
- **Ultima V's two tiers (the owner's, plan 12a).** The players' tier, always offered, helps with the grind: Full
  restore, Return to castle, Summon a ship, Gold +500, Food +100, gems, keys and torches, the six bought reagents, Add
  word - none of it costing karma (Ultima V charges its Modern Deeds pool; Ultima IV has only the eight virtues the
  quest is made of). The development tier, in red, offered only with the development cheats on (the dev server, `?dev`,
  the desktop's `--dev`, the Konami code), may break a game: Raise every level, Exit dungeon, Auto kill, Slay every foe
  (no experience, no valor), Mix 10 of every spell, nightshade and mandrake, the quest's items, the mystic arms, the
  companions, Raise a virtue (Ultima V's Renew virtue: to 99, then elevated), Go to... Ultima IV's places. None moves
  the party or brings companions in the Codex's chamber.
- **Summon a ship (the owner's, after 12d; the players' tier, every mode).** Offered where the party has no ship to sail
  the sea with - none aboard, none left but on Lock Lake - and not in a fight: a ship left on the open sea's water
  nearest the gate of Lord British's castle (just south of it, as WORLD.MAP has it; the next nearest where something
  stands there), among Britannia's things wherever the party is, its hull the boarding's 50. A ship is otherwise had
  only from a pirate beaten (Britannia, below: Lock Lake).
- **The remasters' trainers (not taken).** Steering the balloon, avoiding combat, rapid travel, no idle pass, a question
  before leaving a town: none is offered; the balloon drifts by the wind alone (move.ts drift), as 1985's.

## Period looks (plan 10a)

The looks drawn from the player's PC files (PC CGA, the Upgrade's VGA; `docs/u4-looks-audit.md`). Each holds a test in
`web/tests/u4/shapes.test.ts`, `pcLooks.test.ts` or `looks.test.ts`.

- **The CGA's colours at low intensity (a bug, fixed in every mode).** The port read SHAPES.CGA and CHARSET.CGA in the
  CGA's palette 1 at high intensity (light cyan, light magenta, white). Both of 1985's drivers set mode 4 with the
  intensity bit clear (AVATAR.EXE's CGA.DRV, `CGA_DRV.ASM:1234-1245`; TITLE.EXE's, `SRC-TITLE/GRAPH.ASM:1383-1395`):
  black, cyan, magenta and light grey, as Ultima V's CGA look has them. `u4/data/shapes.ts CGA_PALETTE`.

## The looks and the sound (plans 8, 10 and 11)

Checked for what changes the game as played (the walkthrough audit's 6.2): no rule, die or turn is a look's or a
sound's - a look never spends the game's random, and the port keeps no real-time clock, so a sound waits out only its
own time. Each look's and sound's fidelity is `docs/u4-looks-audit.md`'s and `docs/u4-sound-audit.md`'s.

- **The spell at work by name and turns (the port's, Enhanced).** The band under the party names the aura - Jinx,
  Negate, Protection, Quickness, or the horn ("Horn", the port's word) - with its turns left (enhanced.ts); 1985 showed
  its letter alone, beside the food (Retro keeps that). The horn's ten turns are those that keep the Isle of Deeds'
  daemons away (Items), now in sight.
- **The Apple's own.** A packed picture corrupted where its header ends on a page boundary, the Mockingboard's
  activation, the music's channels, the title demo's overrun, Ctrl+V's music, the IIgs's and the Echo+'s cards (the
  remaster's fixes and additions): the Apple's own unpacker and sound cards. (Its 1.2.6, the gold given matching the
  gold printed, mended a regression of its own.) The port decodes the PC's pictures (data/lzw.ts, rle.ts) and plays
  its own score.

## The C64 look (plan 10c)

- **The C64's dungeon is the remaster's, unchecked against 1985's.** The C64 look's line view (`u4/game/c64Lines.ts`)
  is drawn from MagerValp's C64 Ultima IV Remastered (`reference/u4remastered/src/patchedgame/dungeon.s`: its tables,
  its column drawing, its things' places), less the two changes its `Changelog.txt` names as its own (things and
  creatures in colour; the view darkening as the torch burns out). 1985's own C64 dungeon code is on the Underworld
  side, which is not in hand (only the Program and Britannia sides are, `gamedata/other`), so the tables and drawing
  have not been checked against it; should that side be found, check `dungeon.s` against its `dung` file (filemap
  offset 0x0CB00). The tiles' animation was checked against 1985's own SUBS (Program side): it is the remaster's.
  `web/tests/u4/c64Lines.test.ts`.

## Played by pad (plan "explore fixes", 2026-11-22)

An exploratory tester's run by controller (`docs/superpowers/plans/2026-11-22-u4-explore-fixes.md`). Each a bug of the
port's, fixed in every mode, with its test in `web/tests/u4/`.

- **A curly apostrophe printed as a down arrow (the port's).** The text layer draws a character's code as a glyph of
  the game's font, so U+2019 in the journal's hints and the cheats' words came out as CP437 0x19. Ultima IV's string
  literals are all ASCII now, a guard reading them with TypeScript's scanner (`asciiText.test.ts`).
- **Start did nothing on the Stats pages (the port's).** Ztats read its keys without asking for the Pause menu; Start
  and Select open it over the page now, as over any menu in play, saving grey (`pauseOverMenu.test.ts`).
- **Auto combat passed thirty turns in a cleared room (the port's).** A room's fight goes on with its foes gone till
  the party walks out (C_7FFD's), so auto combat passed ("Pass (x31)") and turned itself off. A room with no foe left
  is handed back at once for the rest of its fight ("Room cleared"), the setting kept; and a fight left to foes that
  never move (mimics, reapers: C_9CBC) that no member can strike or reach is handed back at once (`autocombat.test.ts`).
- **Board is offered on a ship's square (1985's, kept).** CMD_Board reads the party's own square (`tile_cur`); the
  features doc said "beside a ship", and is corrected.
- **The log's command lines (the port's).** Talk, Open and Jimmy chosen on A's menu named nothing, so an answer stood
  after the prompt ("Health", "Yes", "Opened!"): they say what their keys say ("Talk Dir: East"). Enter saved before it
  said where ("(saved)" after the prompt): it saves once the place is named, the party still outside (and an Enter
  that goes nowhere - "Enter What?", the Abyss's "Can't!" - saves nothing now). The Pause
  menu's Save game is named before its "(saved)". The dungeon's Virtues and Journal are named, as Britannia's are. A
  prompt standing as a cheat moved the party between Britannia and a dungeon is carried with it, not drawn twice, and
  gives its row to the save's note coming up. A
  fighter's line stands while nothing has been said since, not said again after a menu backed out of
  (`logLines.test.ts`). None came from the log's fold (ultima5#50).
- **Retro's Stats strip in a look's own colours (the port's).** C_4649's border over the party panel was laid in
  START's light blue and grey, which a look with frame colours of its own shows as a foreign band left on the panel's
  top: it is laid in the EGA's blue and white there, as START is drawn (`ztats.test.ts`).
- **The Virtues screen ran its columns together (the port's).** "Spirituality" and "Steadfast" are the view's whole
  width; each band stands under its virtue now (`virtue.test.ts`).
- **The talk menus kept no place (the port's).** Each answer opened the next menu on its first line; the bar stays on
  the line last asked, found by what it asks, and Lord British's Help and Health dim once asked, as his other topics
  and a townsman's do (`talkpad.test.ts`).
- **A carried over into the gypsy's cards (the port's).** In Classic the story's pages run straight into the cards,
  and an A pressed on through them answered the first dilemma unread. A press made within 400 ms of a dilemma
  appearing is let go, and Enhanced's cards let go the keys held or waiting from before (`gypsyCards.test.ts`).
- **The log's width (1985's, then the owner's to decide).** 1985 wraps at column 40 (U4_UTIL.C), sixteen columns to
  the screen's edge, START having no border right of the log; "\***\* Combat \*\***" filled a line so in both
  interfaces. The owner has ruled since: the log is narrowed (below).

## Owner's rulings (2026-11-22)

Four rulings, each the port's own. The first three hold in every interface and every rules mode
(`docs/superpowers/plans/2026-11-22-u4-owner-rulings.md`); the fourth is Remastered's
(`docs/superpowers/plans/2026-11-22-u4-shallows-tile.md`).

- **The story asks before it is skipped.** B, Escape (Start on a keyboard), and a pad's Start or Select during the
  opening story once left it at once for the gypsy's table. Now they ask "Skip the story?" in a box over the page, Yes
  and No, the bar on No so a stray press cannot skip it. Yes leaves as before; No, or B (or Start again), puts the
  page back as it was - its picture as last shown (a gate's page with the gate risen), its words, Enhanced's prose at
  the same paragraph - and the story reads on (`storyScreen.ts`; `story.test.ts`). B asks too: it skipped the same
  way, and the ruling's point is that no single press skips. The farewell and the cards never left by B, and still do
  not.
- **Stats and Climb, never Ztats and Klimb.** A wording, not a rule: A's menu said Stats and Climb by controller but
  Ztats and Klimb with Classic input, and the log echoed 1985's words in every mode ("Klimb What?", "Ztats for:").
  Every mode says Stats and Climb now, Classic too: the menus, "Climb What?", "Climb altitude", "Climb to second
  floor!", "Climb Only on foot!", the dungeon's "Climb up!", "Stats" and "Stats for:" (AVATAR.EXE's words begun with
  the owner's: `plainName.ts` plainWord). Classic input's K and Z still climb and show the pages. Jimmy and X-it keep
  1985's names with Classic input, as before (`plainName.test.ts`, `ztats.test.ts`, `keyboardPad.test.ts`).
- **The log inside the frame.** 1985's log ran to the screen's edge, its last column where START's right border
  stands beside the party panel, so a long line in Retro ran past the border's column; the Enhanced screen's log ran
  past its blue column the same way. The log's window ends a column short now (`enhanced.ts` LOG\*RIGHT, 0x26):
  fifteen columns in both interfaces, Ultima V's own panel width, every line word-wrapped to it, the log's fold and
  the talk with it. The frame is left as START draws it: open right of and below the log, so a border down its side
  would close nothing. "\***\* Combat \*\***", sixteen letters, is said in fourteen ("\*\*\* Combat \_\*\*") to keep to one line.
  The log breaks only at spaces, so 1985's two words wider than fifteen are fitted as they are said (`logFit.ts`): the
  poisoned fountain's "Argh-Choke-Gasp!" breaks after "Choke-", and the ending's first word is said without its "!"
  ("CONGRATULATIONS"), not cut with the mark alone below it. Lines of sixteen with a space ("Hmmm--No Effect!",
  "Intelligence + 5") now take two rows, and the ending's lines centred with spaces for sixteen sit half a column right
  (`logWidth.test.ts`, `codex.test.ts`, `dungeonSearch.test.ts`).
- **The shallows their own lighter tile in Remastered (the owner's).** No ship sails the shallows (0x02: move.ts
  `sailable` is `t < 0x02`), but Remastered drew them as Ultima V's shallows (its 0x03), which are its water's blue
  waves on black but for a few light cyan specks, so a coast of them looked sailable. They are new art now
  (`tools/art/u4newTiles.ts` SHALLOWS, the map's `new at 03`): the sea's own light blue for the water, a blue shadow
  under each ripple and light cyan on its crest, drawn in Ultima V's shallows' place so its animator rolls them with
  the water and its shores and sea paint them as theirs - about twice the water's mean luminance
  (`shallows.test.ts`). Retro and the period looks are as they were.

## The Modern full run (2026-11-22)

A bot played a whole Modern game from the title to the ending and reported four things
(`docs/superpowers/plans/2026-11-22-u4-modern-run-fixes.md`). One was the port's and is fixed in every mode; the
rest are 1985's or the bot's own, and no rule was changed.

- **Pause while every member on the field sleeps (fixed, every mode).** In a Reaper room on the Abyss's fifth level
  (nine Reapers and a Gazer, five members walked out, three left asleep) the fight ran on for minutes with no command
  asked, so no key was read: neither Start nor Auto Pause's lost focus could open the Pause menu. 1985 asks no key
  either while no member is conscious (U4_COMBA.C:70-82: the key is read, after `u_delay(25, 1)`, only inside a
  conscious member's turn) and runs the foes' half (C_9F7B, :147) at once again, with no pause of its own between
  such rounds. The port keeps those rounds, but now, while no member on the field can act (`combat.ts noneCanAct`),
  the keys are heeded between the foes' turns and after the round in every Auto combat setting: Start, Select, a lost
  focus, and Escape by controller (with letters Escape is 1985's pass, as at a member's turn; where Auto combat plays
  every turn, Escape in either input, as before) open the Pause menu. Any other key pressed then is let go, no one's
  command: 1985's keyboard buffer kept it for the next member able to act, but a key pressed blind is no one's choice,
  so it is let go in every mode, Classic too (UI, not a rule). Such a round is waited through as a command is
  (`g.awaitingCommand`), so Auto Pause opens the menu when the window loses focus, and again after the menu closes
  mid-round (`autocombat.ts heedKeys`, `combat.ts fight`; `sleepPause.test.ts`; seen in the browser:
  `screenshots/m1fix/`). Saving stays greyed, as in any fight.
- **The sleep itself, faithful.** A Reaper or a Balron, its missile not taken, sleeps the party one turn in four:
  each member on the field who is Good, one time in two (U4*AI.C:414-427) - the poisoned are never slept. A sleeper
  wakes one time in eight after their slot in the round (C_5D14, U4_COMBA.C:167), so the foes' half comes before
  their turn and may sleep them again: what the bot saw. The port's `foes.ts foeTurn` and `combat.ts afterTurn` match.
  By the port's own fight code (200 trials, nine Reapers and a Gazer, three asleep), the first member's turn comes
  after 6.7 rounds on average (median 5, 95th percentile 19, the longest 32); with all eight on the field, 3.4. It
  cannot last for ever: each round each sleeper has at least 1/8 x (7/8)^10, about 3%, of a turn (woken one time in
  eight, then slept again by none of the ten foes, each of which, by its sleep or its sleep missile, takes them at
  most one time in eight). The rounds are
  1985's pace or quicker: about 3.5 s each by the port's waits (most of it the Reapers' sleep warble, 1.76 s, waited
  out as 1985's busy loop did) against about 4.5 s for 1985's speaker sounds each waited in full; in the browser, 12
  rounds in 49 s. The bot's minutes were many such rounds with a member acting now and then, not one unbroken lock.
  \_Options for Story and Modern (the owner's call; Classic stays 1985's):* (a) leave it; (b) a member who wakes keeps
  their next turn - the foes' half that follows cannot sleep them again; (c) a member struck by a blow wakes; (d) the
  wake chance raised (one in four). _Recommended: (b)_, which ends exactly the complaint - woken, then slept before
  acting - and leaves the Reapers' threat and 1985's odds of falling asleep as they are. The owner chose (b) and (c),
  for Story and Modern: "Owner's ruling: sleep in a fight", below.
- **The Avatar dead to the end, faithful.** 1985 plays on while any member lives: the party's death is only when no
  one is alive (C*10FD, U4_UTIL.C:390), Lord British raises the Avatar at the next audience (U4_LB.C:245) and the
  Seer will not speak until he is (U4_SHOPS.C:72), so a dead Avatar with the others living is a state 1985 means to
  allow. The Abyss's last altar calls the chamber (U4_USE.C:135) and the chamber (U4_END.C C_31F4, 163-249) asks the
  Key, the Word, eight in the party (:190, the dead counted) and the virtues - never whether the Avatar lives - so he
  stands alone at 0 hit points and answers, as the port did. \_Options for Story and Modern:* (a) leave it; (b) at the
  last altar the voice will not call a dead Avatar (the port's own words), the party left where it stands to raise him
  (Resurrection, or Lord British); (c) the Avatar's death is the party's, as Ultima V's. _Recommended: (b)_: the
  ending's Avatar alive, nothing spent and no way shut, 1985's play with a dead Avatar elsewhere kept.
- **Lord British out of reach, the bot's.** His throne room on the castle's second floor (LCB_2.ULT) has one door,
  (19,13), between two guards who stand (movement 0) at (18,13) and (20,13); Lord British stands at (19,7), and three
  of the floor's people wander (C_5293, C_51A7), two of them in his hall. Run with `townsfolk.ts` for 200,000 turns,
  the way to a square beside him is shut about 11% of turns, in spells of a turn or two mostly and now and then of
  thirty to sixty. The bot's `talkTo` gives up as "unreached" at the first shut turn after its thirtieth try, which a
  long walk from the ladder spends; the guards and the door are 1985's. Nothing the party leaves outlasts the floor (each
  floor is read afresh from its file on entering or climbing: `town.ts load`), no ship is ever in a place, and a
  fight's chest never stops a townsman.
- **Skara Brae's reagents, the bot's.** Skara Brae's reagent counter is its row 4 (AVATAR.EXE's D_2CD4), its seller
  (SKARA.ULT's slot 29, a merchant) wanders a five-square booth (5-9, 3) behind the counter's letters, and 1985 talks
  across a letter to a merchant on its far side (U4_TALK.C:412-427). Across any of the five squares the seller comes
  in about four turns on average, and now and then some tens of turns (a step back where it came from is refused one
  time in four: U4_NPC.C:38-43). Hundreds of turns a purchase were the bot's own visits: twenty-four turns at a
  square before the next, and in Story and Modern out of the town and in again before each purchase.

## Owner's ruling: sleep in a fight (2026-11-23)

The Modern full run's Reaper room, ruled by the owner: options (b) and (c) above, for Story and Modern; Classic stays
1985's (`docs/superpowers/plans/2026-11-23-u4-sleep-rulings.md`; `sleepRulings.test.ts`).

- **A member who wakes keeps their next turn (b).** 1985 wakes a sleeper one time in eight after their slot (C_5D14,
  U4_COMBA.C:167-169), then runs the foes' half (C_9F7B), where a Reaper's or a Balron's sleep (U4_AI.C:414-427) or a
  sleep missile (C_978C, U4_AI.C:198-207) may take them again before they ever act. In Story and Modern a member who
  wakes in a fight - by that roll, by a blow (below) or by Awaken - is passed over by every foe's sleep till their
  slot has come, acted or passed (Solo's pass too); a sleep missile on them is "Failed.", as on one not Good. Then
  they may be slept again as before (`combat.ts wake`, `sleepable`; `foes.ts`). A chest's sleep trap is the member's
  own act, not a foe's, and still sleeps.
- **The sleep field, unchanged (ruled).** The square under a member acts only after their own turn (C_5D14 calls
  C_9209 only for one conscious, U4_COMBA.C:159-160), by which time their slot has come and the protection ended, so a
  sleep field never meets a protected member: no immunity is needed, and it sleeps as 1985's in every mode.
- **A blow wakes a sleeper (c).** In Story and Modern a foe's blow, missile or magic that does a sleeper harm (more
  than 0) and leaves them alive wakes them, and they keep their next turn as any who wakes. A killing blow leaves them
  dead. A blow of 0 wakes no one. 1985 never wakes one so: hitChara (C_1135, U4_UTIL.C:409-424) takes the hit points
  and marks the dead, and C_96B9 (U4_AI.C:116-140) adds the sound and the death's words - neither touches a sleeper's
  'S'. In a fight a sleeper wakes only by C_5D14's roll (outside one, also by the march's and the dungeon's rolls,
  U4_MAIN.C:124, U4_DNG.C:134).
- **Bump to wake (the owner's, 2026-12-11).** In Story and Modern a member stepping into a sleeping member shakes
  them awake ("<name> wakes!"), the stepper's turn spent and the stepper staying; the woken keep their next turn as
  any who wakes. Awaken stays the way to wake one out of reach. Classic is 1985's "Blocked!" (C_7AE3 blocks any
  member's square).
- **The odds.** The Reaper room measured again (`tools/sim/u4sleep.ts`: the Abyss's room 34, its nine Reapers and its
  first Gazer, three members of the Late stage on the field and all asleep, 200 runs): the first member's turn comes
  after 3.3 rounds on average in Story and Modern (median 2, 95th percentile 9, the longest 14), against Classic's 6.8
  (median 5, 95th percentile 19, the longest 34) - Classic's as before the change, its rolls untouched (the tool's
  own seeds and the room's own places: the Modern full run's 6.7 above was an earlier run's). Each round
  each sleeper wakes one time in eight, and one woken now always acts in the next.

## A fight's feedback (2026-11-23)

The owner's review set Ultima IV's fights beside Ultima V's: every result reached the player as a line of the log and a
sound, and nothing on the field (`docs/superpowers/plans/2026-11-23-u4-combat-feedback.md`; `fightShow.test.ts`,
`fightScreen.test.ts`, `fightLog.test.ts`). No rule, roll or turn changed: the drawing spends none of the game's dice
(the fuzz's 2,000 fights roll the same numbers before and after), and it is drawn only on the play screen.

- **1985's hit tiles, restored (every interface, look and rules).** 1985 laid its hit tile (hit_tile) on the field
  square by square, the view drawn again each time (C_3C54, C_36C7); the port drew none. Now as 1985: a blow's
  square in 0x4D before its hit or miss (C_61D1); a shot or a thrown weapon flown in 0x4D, the magic wand's 0x4E, and
  the magic axe flying back (C_60F1, DrawBlow); the hit, 0x4F (the wand's 0x4E), on the foe while its sound plays
  (TryDamage); a spell's bolt in its own tile - Magic Missile 0x4D, Fireball 0x4F, Iceball 0x4E, Kill 0x8C - square
  by square and on the foe (C_6466); Tremor's and Jinx's 0x4F on each foe struck (SPL_Tremor, CheckJinx); a foe's
  missile in its own tile to the member (C_978C); a foe's blow, 0x4D on the member (C_9BE5); and the member struck,
  their row on the panel inverted about the hurt with the missile on them (C_96B9, C_9764's Gra_11). A field's burn
  draws no tile (C_9F7B: its sound only). The view is drawn as it last stood with the tile on it, so one killed stays
  in sight under its hit; the timings are kept short (a square 35 ms, a hit while its sounds play and 110 ms at least).
- **Retro's active row (1985's).** COM_main inverts the row of the member whose turn it is (Gra_11(activeChara)); the
  port showed nothing. Retro's panel now does, inside START's right border, as the hurt member's row flash.
- **The foes' half paced (the port's).** A foe's turn was paced by its sounds alone, so with the effects off the half
  was instant and with them on a band of foes moved as one: each foe that steps is now seen a beat (60 ms, less where a
  half of many foes would pass half a second).
- **Enhanced's, from Ultima V's.** The member whose turn it is marked round on the field in their bar's colour; the
  fight's marks (that and the snap target's) drawn with every view, so the idle's redraw no longer wipes them (as
  Ultima V's drawCombatMarks); a burst over a member a foe's blow harms, and over a foe or a member as they fall,
  before they are gone; "Auto" on the map's top border in the moons' place while auto combat plays; a fight won cued
  by the view pulsed and a new effect, `victory` (Ultima V's victory tune in the suites; 1985 silent, so Upgrade
  (2001) is too) - in Remastered the effect alone, the view never washed white (the owner's, 2026-12-03); each foe the Sleep spell takes pulsed in turn.
- **The log (the port's).** A member named after another's turn begins a turn of the log's of its own, so the second
  of two members stepping North is no longer counted on the first's line ("North (x2)") till the next name prints;
  one member's moves made again still fold with their name. Every attack in a fight reads "Attack: <way>" on one line -
  the Commands menu's and the snap attack's said no way at all, and A's "Dir:" put its answer on a line of its own.

## Menus and lists (2026-11-23)

The owner's review set Ultima IV's menus beside Ultima V's (`docs/superpowers/plans/2026-11-23-u4-menus.md`;
`restoreView.test.ts`, `playList.test.ts`, `memberPick.test.ts`, `stepBack.test.ts`). No rule, roll or turn changed:
the fuzz's 2,000 fights roll the same numbers before and after.

- **A port bug, fixed in every mode: letters left beside a talk's Yes and No.** The shared menus put the view back
  through the play screen's `restore` hook (game/menu.ts restoreView; Ultima V's playHooks.ts); Ultima IV's play screen
  gave none, and its talk menus put nothing back as they closed, so a Yes and No box was drawn beside the letters and
  frame of the longer topics list before it. Ultima IV's screen now has the hook - the view's text cells cleared, the
  view, a townsman's words and the panel drawn again - and the talk's, the shops', the healers' and Lord British's
  menus put the view back as they close.
- **Lists as boxes (the port's, as Ultima V's playRows).** Ultima IV's own `playRows` (Ultima V's reads Ultima V's
  fight): low in the view, or at its top in a fight where the member whose turn it is stands in the field's lower
  half. Such a box draws no note at its foot, so a line's note (Auto combat's, Change view's, a class's refusal) is a
  card on the party panel while the bar is on it.
- **Member picks on the panel** (Ultima V's selectMember): Ready's and Wear's, Stats', Cast's (each member's magic
  shown), a spell's, Who opens?, New Order's. Told to the tests and the pilot as a menu of the members' names.
- **B one level back.** Ultima V does not do this (checked on its own build: B on Ready's items says Done and returns
  to the prompt); the owner asked for it. From a letter's command (Classic R, C, U, Z) B at its first question is the
  prompt, as before. Mix still spends its turn as 1985's, so it does not step back. At the bare prompt B passes, as
  Ultima V's, but a B within 250 ms of one that backed out of a menu is that press come twice.
- **Wording (Ultima IV's own strings only).** "Talk-North" and "Player: Iolo" on one line where "Talk Dir:" and
  "Stats for:" wrapped their answer; the lists titled in Ultima V's sentence case (Ready weapon, Wear armour; 1985's
  own words in the log kept); the greyed Save game's note in a town shortened to fit its four rows; Ready it? in a
  titled box; the shops' prices in a column; a town's name centred in capitals; the log growing up from its foot.
- **Not done here (shared code).** The new character's boxes (How art thou addressed?, Thine Adventure) are the
  shared characterQuestions.ts and menu.ts framedBox, Ultima V's too. The merchants' words in quotes were done
  after (below, "Merchant quotes (2026-11-25)").

## Merchant quotes (2026-11-25)

Section 4 of `docs/superpowers/specs/2026-11-25-u4-finish-polish-design.md` (plan
`docs/superpowers/plans/2026-11-25-u4-merchant-quotes.md`; `merchantQuotes.test.ts`). With the Dialog setting on Play,
a merchant's words go to the speech box only, framed in quotation marks, as Ultima V's do (its
`game/merchantSpeech.ts`); the shop's sign, who speaks ("Winston says:") and the party's answers go to the log, which
is no second copy of their words. With Dialog on the log, every shop prints exactly as before (the test holds each
kind's log to its digest from before the change), no marks added. No word of 1985's changed: a line is only split, its
words framed.

- **Sorted by hand.** 1985's shop lines have no quotation marks (1988's have, and Ultima V parts them by them), so
  each of the ten kinds says which lines are the merchant's (`say`), which begin with who speaks (`sayAs`, parted at
  the line's own "says:" or "asks:": "Winston says:", "The Innkeeper says:", "He says:", "A blind woman turns to you
  and says:"), and which are told (`narrate`). The shopText fields stay as read from AVATAR.EXE; the split is made
  where they are said.
- **The shop's sign is told.** An unattributed "Welcome to <shop>" printed before "<keeper> says:" (the armouries,
  the grocer, the healer) is the log's: the merchant is named only after it.
- **The leads stay in the log**, as the spec's routing has it (Ultima V's leaves them out of its log).
- **One quotation a question.** The merchant's lines between two questions are one quotation in the box, each line
  its own row; a lead or a told line closes it. Two leads in a row (the pub's welcome and its "Food er Ale?") give
  two quotations.
- **Told after said.** A told line that follows their words (the inn's stroll, the reagent seller's turning away, the
  last sentence after her goodbye's ellipsis) waits until the box is read, so the log goes on in the story's order.
- **Typed answers.** In Keyboard input the box is shown before Hawkwind's or the pub's word is typed (before, it was
  written for the box and not shown till the visit's end).

## Small fixes (2026-11-25)

Section 3 of `docs/superpowers/specs/2026-11-25-u4-finish-polish-design.md` (plan
`docs/superpowers/plans/2026-11-25-u4-small-fixes.md`). No rule, roll or turn changed: the fuzz, fights and sleep
sims print the same before and after.

- **No echo left by B (a port bug, every mode).** A command chosen from a Commands menu - Ready weapon, Wear armour,
  Cast (in a fight too), Get chest above and below - says its name once its first question is answered (the member,
  or for a party of one the ware or the spell), so B there leaves the log as it was. A letter's command (Classic R, W,
  C, G) and Y's Cast say it at once, as before.
- **Get chest under Story** asks Who opens? before the Eighth's question, so B at Who opens? never asks it again.
- **The title's box.** A dialog at the title stops a row above the box's border (pixel 96). In Enhanced the border is
  drawn in the frame's blue, which the copper bevels, as Ultima V's box; Retro keeps 1985's flat light blue. The new
  game's questions empty the top border of "Options:" and its spinner.
- **The name** and its question are centred in the box, over the menu under them (1985's field stood at column 12).
- **Whose journey?** A card names the Avatar's class, AVATAR.EXE's word as Ztats shows it ("Kes, Bard, level 2"),
  where the line fits the menu's 21 columns; a longer one reads as before, name and level.
- **The shops' weighing.** In Enhanced the party box's border says Damage or Defence while the panel shows each
  member's +, = or -- for a ware, as Cast's says Mana.
- **Remastered's white stone ashore** (Ultima V's 0xFE, in its own cell) starts a block of four of its own, never
  among a four-frame figure's frames (unchanged with today's art, whose last block is full).

## Flashes, prompt and panel (2026-11-23)

The third batch of the review that set Ultima IV beside Ultima V (`docs/superpowers/plans/2026-11-23-u4-flashes-panel.md`;
`flashes.test.ts`, `promptCap.test.ts`, and the panel, gem map, log and pause tests). Enhanced only: Retro keeps 1985's
behaviour exactly. No rule, roll or turn changed: the fuzz's 2,000 fights print the same before and after, and a gate
stepped into rolls the same dice in either interface.

- **The long pale wash.** 1985 inverted the view for as long as a warble sounded (Gra_09): a gate washed the screen for
  over two seconds at the gate left and again at the gate reached, the healer and Lord British's blessings and
  level-ups as long. On the colour page that was a flat grey-white wash. Enhanced washes the view half white for 100 ms,
  as Ultima V's castEffect does (a look without the pulse inverts it for that moment), the sound playing to its end and
  waited out; partial Avatarhood and the full moons' gate to Spirituality likewise.
- **The moongate (Ultima V's moongate.ts).** At the gate stepped into, the view is drawn with the party on it, the gate
  drawn in over them a pixel at a time and sinking into the grass - in Remastered a row at a time as Ultima V's, in the
  other looks through Ultima IV's own rising frames turned about - while the gate's sound plays; then the far gate, with
  a moment's pulse. The trip and its moment are 1985's.
- **The prompt.** 1985's white arrow flush against the border stacked into a jagged edge; Enhanced draws Ultima V's
  frame-coloured cap joined to the border, and Ultima V's cursor turns after it while a key is waited for. Switching
  the Interface in play draws a standing prompt again in the new style.
- **The gem map** flashes the party's whole 4x4 square in Enhanced (Ultima V's viewGem), where 1985 flashed one column
  of it at a time.
- **The panel.** An eight-letter name ran into its hit points ("Geoffrey600/600"): a space is always kept, the most
  dropped where both would not fit. Food and gold are plain numbers, the gold at the line's end, as Ultima V's. The food
  line stays straight under an eighth member: the box is nine text rows, with no room for a gap.
- **The moons** stand apart on the top border (cap, space, a moon, space, a moon, space, cap).
- **A ship's lines.** The fifteen-column log cut "Sail South!" and "Slow progress!" to "Sail (x3)" and "Slow (x3)" when
  it counted them. Enhanced says a sail's way alone, as a step does and as Ultima V's ship does, and "Slowed!" for the
  wind's or the ground's hold, both whole with their count.
- **The log's blank lines.** Ultima V says "**_ CONFLICT _**" with no blank line about it; Enhanced's "**_ Combat _**"
  now does the same. The blank line before a place's name and the "(saved)" note stay: Ultima V prints both.
- **Not done here.** A hard edge shows in Remastered where deep water meets shallower water (the shared painter,
  ui/shore.ts); Ultima V shows it too (see "Art fixes" below), so it is for the shared painter.

## Art fixes (2026-11-23)

The fourth batch of the review that set Ultima IV beside Ultima V (`docs/superpowers/plans/2026-11-23-u4-art-fixes.md`;
`viewArt.test.ts`, `remastered.test.ts`, `artMap.test.ts`, `title.test.ts`). Remastered only, but the title's view,
which follows every look. No rule, roll or turn changed: the fuzz's 2,000 fights, the fights' summary and the sleep
runs print the same before and after.

- **The ankh's dais.** 1985 builds Lord British's dais round the ankh's pool, Jhelom's pool corners and the Abyss's
  rooms' stone edging out of the tiles its ship fights use for the hull (the side 0x48, the ends 0x31-0x34), all white
  in its EGA. Remastered drew them as a ship's planks everywhere, and stood the ankh on the castle's floor in the
  water. Every map 1985 ships was scanned: the hull pieces appear only in the four ship fields (SHIPSEA, SHIPSHIP,
  SHIPSHOR, SHORSHIP.CON), LCB_1.ULT, JHELOM.ULT and the Abyss's rooms 8-15 and 38. Away from a ship's field they are
  now Ultima V's own white stone round its water (its tiles 0xE4-0xE7, which its townes lay round their water, the
  stone made afresh each tick from the masks 0xD0-0xD3 over the rolling water) and its white stone (0xFE, from its own
  tile: Remastered's own version is bricks) - a ruling of artMap.ts's second table, ASHORE. The ship fights keep
  their planks. The fight remembers its field's file to tell them apart.
- **A thing in the water.** A thing stands on the ground round it; where no land is round it and water is more than
  half of what is, now on that water (the ankh in its pool) rather than the place's floor. Where land is round it, or
  only a little water among mountains or hills (the Shrine of Compassion), it is drawn as before.
- **The title's view.** "Return to the view" drew 1985's EGA picture in every look. It is drawn in the look chosen now,
  as Ultima V's title scene is: Remastered's art (the shores painted, a figure over its square, a thing over its
  ground), or a period look's own tiles (CGA, VGA, the Apple's, the C64's); PC EGA, and Retro with Remastered chosen,
  keep 1985's picture. The opening's unrolling of the view, the story, the cards, the visions and the ending stay 1985's
  EGA pictures.
- **Not done here.** The new creatures (the hydra, the balron) look a little paler and flatter than Ultima V's beside
  them; that is in their drawings (tools/art/u4newTiles.ts: mostly a light colour, few darks inside), not a tone the
  pipeline sets, so it is left for a redraw. _(Redrawn 2026-11-25, the liche with them: each body now in its darker
  colour, the lighter only on ridges and folds, black lines inside, as Ultima V's dragon and daemon; the tone pipeline
  unchanged. `newArt.test.ts` measures every frame in the colours Remastered paints - its mean brightness over the
  figure's span, the black within it included - and holds it no paler than its Ultima V kin, the hydra the dragon, the
  balron the daemon, the liche the paler of the two, with as much black within its span (the lines inside it and the
  gaps between its limbs). The share of light colours alone could not: by it the daemon is paler than the old
  drawings.)_ The band where deep water meets shallower water shows in Ultima V's
  Remastered too (Britannia at 243,10): the shared painter's (ui/shore.ts), to be fixed there.
