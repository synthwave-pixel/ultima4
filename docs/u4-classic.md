# Classic: Ultima IV as it was made

Classic is the rules setting for anyone who wants Ultima IV as it played in
1985: its rules, its difficulty, its karma kept by 1985's own numbers, and
experience by the kill alone. What it is not is a copy of one floppy disk's
mistakes. This page says what Classic keeps, what it fixes, and how the
choices were made. Every case is written up in full, with the code on both
sides, in [Fixing 1985](fixing-1985.md).

## Two versions, one game

Ultima IV was written for the Apple II and brought to the IBM PC and others.
The port is built from the PC version's decompiled source; the Apple II's
own, disassembled and documented (the Apple II remaster's `documented`
branch), is read beside it. Where the two agree, that is the game. Where
they differ, one of three things is true:

- **One of them has a bug** - a fault neither version meant. It is fixed,
  in every mode, and the other version usually shows what was meant.
- **They differ by design** - each does it its own way, and both work.
  Classic takes the Apple II's, the version the game was written on first,
  unless the owner ruled otherwise (two rulings, below).
- **Both share a bug.** It is fixed in every mode, the remaster's fix taken
  where it had one.

So in Classic you play the Apple II's game, with the PC's faults and the
Apple II's own both put right.

## How the Apple II settled the PC's questions

Some of what the Apple II's code decided, Classic's and often every mode's:

- **The hit.** The PC never missed from 40 dexterity and hit by its own
  rule below it; the Apple II hits under 128 plus twice the dexterity, in 256. The Apple II's, in every mode.
- **How many foes.** The PC read a creature's group size only on one roll
  in 256, so anything could come two to eight strong; the Apple II reads it
  every time. A PC bug, fixed by the Apple II's code.
- **A fight is not a march.** The PC ate rations and counted moves for each
  round of a fight, so a long fight starved the party and brought harder
  creatures nearer; the Apple II does neither.
- **Karma for attacking the innocent.** The Apple II takes Compassion 5,
  Justice 3 and Honor 3; the PC took 5 of each.
- **The wisp.** Its leap ends its turn on the Apple II; the PC's leapt and
  then acted.
- **Chest traps.** The PC's trap roll could only reach two of the four
  traps; the Apple II springs any of them.
- **Fire and lava.** 0-29 a step, the Apple II's (the PC's 16-47).
- **Shops and spells.** The Apple II's armourers, pub rumours, guild and
  inn; a spell paid for at its letter; the balloon's spells; View refused in
  a fight. Each in Fixing 1985.

And where the Apple II is the one in error - the Balron's field, a line
printed wrong, a count shown in the wrong base - the PC's is kept.

## Bugs fixed in every mode

Among them: karma that could wrap round to nothing, totals that wrapped at
65,536, the shop that charged for what its cap threw away, Serpent's Hold's
healer who could not be reached, a horse left in a town that took a
townsman's place, the mystic arms that could be found again for more
experience while readied, and many more ([Fixing 1985](fixing-1985.md)).

## The owner's two rulings

- **An angered townsman's margin** - how often one turns on the party - is
  the PC's, not the Apple II's: the one place Classic takes the PC's design
  over the Apple II's.
- **Experience.** Both versions give a kill's worth to the one who struck
  it; Classic keeps that. (Modern and Story share it, and pay the quest's
  milestones too: [Modern and Story](u4-modern.md).) Experience stops at
  6,400, where the eighth and last level is earned, rather than 1985's
  9,999, which only suggested that grinding past it was worth something
  (2026-12-19). A save's member already past 6,400 keeps their number.

## What every mode shares

The port's way of playing is the same in Classic: menus and controller
input (or Classic input, every command a letter as in 1985), the journal
(never required), the looks and the sound. These change how you give the
game its commands, not the game's rules. What does change the rules is
listed, mode by mode, in [the rules](u4-features.md#the-rules).
