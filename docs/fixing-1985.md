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
