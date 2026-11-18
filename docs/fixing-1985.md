# Fixing 1985

What the port found where the PC version of Ultima IV (u4-decompiled, the port's base) differs from the Apple II's
(u4remasteredA2's `documented` branch) or meets an item of the remaster's `fixed` list, and what was decided. A bug -
a fault neither version meant - is fixed in every mode; a difference of design that changes how the game plays as
players have known it is brought to the owner first, and becomes a Thine Adventure rules row or a fix by their word.
(Ultima V's counterpart is `docs/fixing-1988.md` in ultima5.)

## Towns (plan 3)

- **Open and Jimmy east and west only (PC), any way (Apple II).** The PC's CMD_Open and CMD_Jimmy (U4_EXPLO.C) refuse
  a door north or south ("Not Here!"); the Apple's `cmd_open_door` and `cmd_jimmy_lock` (ULT4.s) take any of the four.
  Every one of the 57 doors in the sixteen places' maps is reached from the east or the west, so the two never differ
  in play. Kept as the PC has it. (Checked 2026-11-18, against GOG's .ULT files.)

## Talk (plan 3)

- **Karma could wrap round (PC bug, fixed).** karma_dec (U4_UTIL.C) takes a virtue down and sets it to 1 "if it is 0
  or less" - but the virtues are unsigned 16-bit, so 3 less 5 is 65534, never caught; the next karma_inc then caps it
  at 99, an Avatar's worst made best. The port keeps a virtue at 1 at least, as the code means. (Talk's humility
  question takes 5; the plans to come take more.) Every mode.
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

## Lord British (plan 3)

- **His help's fourth rule: the PC ANDs the karmas' bits (PC bug, fixed).** C_E21E (U4_LB.C) sends the party to the
  Seer Hawkwind when no virtue is yet elevated - written `_hones & _compa & ... & _humil`, a bitwise AND, which two
  karmas sharing no bit end (32 and 64: none elevated, yet the rule fails and he speaks of the stones). The Apple II
  (`lb_help`, u4remastered's lord_british_help.s) tests each virtue for 0, as the PC means. The port asks the Apple's
  question. Its sixth rule (any not elevated) ORs them, which is right either way. Every mode.
- **The Abyss's answer stops short on the PC (PC bug, fixed).** In AVATAR.EXE (GOG's and Steam's alike) the answer
  to "abyss" (D_6DF2) has seven stray bytes and a NUL after "...remaining in Britannia!", so the PC prints a little
  garbage there and stops; the rest - "It is said that in the deepest recesses of the Abyss is the Chamber of the
  Codex! ... such as an Avatar!!!" - lies unread behind the NUL. The Apple II says all of it. The port reads on past
  the stray bytes (avatarExe.ts). Every mode.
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

## Combat (plan 4)

The owner's rules for combat (2026-11-18): Classic is the Apple II's design with the PC's bugs fixed, but for two
choices of the owner's (the angered townsman's margin, above, and experience). Every row is every mode unless it names
one; `A2:` lines are `ULT4.s` on u4remasteredA2's `documented` branch. Each holds a test in `web/tests/u4/`.

- **The hit (design: the Apple II's).** The PC never misses from 40 dexterity and hits 129 + dex in 256 below it
  (TryDamage, U4_COMBA.C:290); the Apple hits under 128 + 2 dex (A2:7484-7495). The Apple's, in every mode
  (blows.ts memberHits; blows.test).
- **Experience (the owner's).** Both versions give a kill's worth to the killer. Classic keeps that; Story and Modern
  share it among the living as Ultima V's eased rules do (blows.ts giveXp).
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
- **Harm to ship and crew by mode (the owner's).** Classic: the Apple's, above. Modern: a broadside or a serpent's
  fire the same; a whirlpool hurts the hull but never sinks her, and the crew never killed; a twister or a chest's bomb
  hurts, never kills (each member left 1). Story: as Modern, but never the hull - broadsides and fire hurt the crew
  alone (they may still kill: the party can sail away) (wanderers.ts harmFor).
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
- **A foe's hit points signed (PC bug, fixed).** `char _HP` (U4_COMBA.C:182): a foe left above 127 read as dead, and
  one struck more than 128 past 0 as standing. Unsigned, as the Apple's borrow.
- **A creature's blow read as BCD (PC bug, fixed).** C_96B9 rolls 0 to power/4 less one and then reads it as BCD,
  `(x >> 4) * 10 + x % 10`: 39 at most, and some values never. The roll, as the Apple's.
- **A sleep field takes the strong (PC bug, fixed).** C_9F7B sleeps a creature when its hit points are a roll or more;
  the Apple, when the roll is (A2:6606-6612), as xu4. The Apple's: the weak sleep.
- **A rogue's theft wraps (PC bug, fixed).** C_9BA6 took the gold as unsigned and wrapped to about 65,000 when there
  was less than it took; none left instead.
- **A chest in a creature's slot (PC bug, fixed).** C_8228's precedence (`si >= cond ? 8 : 0`) let a chest left
  outdoors take one of the eight creatures' slots; slots 8-31 only.
- **Townsfolk's strength (PC bug, fixed).** C_7C25 added a townsman's tile unhalved, past the power table into the
  next (the remaster's "enemy strength for non-monsters"); halved.
- **Oil at range 0 (PC bug, avoided).** C_60F1's loop never ran and left its result unset; the range dial is 1-9.
- **The dungeon's file left open at death (PC bug, nothing to do).** C_0EB1 zeroes the TLK's handle where it means
  the dungeon's; the port holds no files.
- **The remaster's fixes for combat.** Bridge trolls never come at the balloon aloft (landed on a bridge with the
  party aboard, they come as on foot: the owner's); a chest is never attacked, nor talked
  to (C_7DFE clears the slot's talk with it); townsfolk's strength (above). Its stack overflows are the Apple's own.
  The skull in a fight is magic's plan.
- **The owner's for the controller and the eased rules.** Y casts in a fight, as C. The last dagger or flask of oil
  kept in Story and Modern (Ultima V's): struck at arm's length, never thrown away. A round in which no member can act
  (all asleep) is shown before the next. A member burned to death is Killed!, as from a blow. What costs karma says
  so (Ultima V's port): Attack! for a townsman or a creature not evil, Steal chest for a town's own; the same action
  underneath, and the keyboard's A and G as 1985's. Walking into anyone never attacks (1985's Blocked!).
- **The armour bonus (plan 4b, the owner's).** Story adds 8 to a member's armour before a foe's blow is rolled,
  as Ultima V's ARMOUR_BONUS (half a step of the armour table, which rises by 16), none with no food; Classic and
  Modern none, the Apple's armour alone. The fight simulator (`web/tools/sim/u4fights.ts`, 200 fights a matchup) puts
  a Story fight's cost at 97-99% of Classic's. Armour turns blows only; spells, breath and missiles go round it. A
  larger bonus was weighed and set aside: Modern 16 and Story 48 left Magic Plate (in Story) and the Mystic Robe (in
  both) turning every blow, and still could not halve a fight's cost (past +128 every blow is turned, and a fight
  costs 71%).
- **Auto combat (plan 4b, Ultima V's).** The Commands menu's Auto combat: Off, Allies (the Avatar the player's),
  All; B twice turns it off. Each turn played strikes the snap target, else steps the shortest way to a square to
  strike from, round walls and over nothing that burns, poisons or sleeps where it can. A dagger only at arm's
  length; oil (but for the last flask, kept), and a halberd with a foe beside (it reaches two squares, not one), left
  to the player for that turn: the party's stock theirs to throw. Thirty turns, or twelve rounds, with no foe hurt hand the fight
  back. Until Ultima IV has a Pause menu, the line is the fight's.
- **The same in both (checked).** Magic points back each round; sacrifice up 1 when a member is killed; a gremlin
  takes 25 rations; a town's own chest costs honesty, justice and honor 1 each.
