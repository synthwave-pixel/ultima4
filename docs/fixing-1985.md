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
