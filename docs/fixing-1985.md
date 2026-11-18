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
- **Angered into a fight: the PC at a margin of 0x40, the Apple II at 0x80 (design difference, for the owner).** Every
  answer first rolls a random byte against the record's turn-away chance; under it, the townsman turns away - or, the
  margin large enough, cries "On guard! Fool!" and turns hostile. The PC (C_A4B4) fights at a margin of 0x40, the
  Apple (`talk_prompt`, TALK.s) at 0x80. Five records have chances of 64 or more: Suzanna (Empath Abbey), Gimble
  (Minoc) and a guard of Trinsic at 64 (the PC: a fight one talk in 256; the Apple: never), Vorpal (Yew) at 96 (the
  PC: one in eight; the Apple: never), Brigant (Buccaneer's Den) at 128 (the PC: one in four; the Apple: one in 256).
  Kept as the PC has it until the owner decides (Classic as the Apple would be a rules row).
- **The humility question agrees.** Both weigh it only where the record says, a boast -5 and modesty +10 once in a
  while (the PC by sixteen moves, the Apple by the tens digit of its decimal move count: kept as the PC).
- **Bye.** The PC says "Bye."; the Apple "<pronoun> says: Bye." Kept as the PC.
