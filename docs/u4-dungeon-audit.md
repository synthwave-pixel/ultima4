# Ultima IV's dungeons: an audit for plan 7

2026-11-18. For the owner and the writer of plan 7 ("Dungeons. DNG levels and rooms, the PC line dungeon, the dungeon
map, orbs, fountains, altars, stones; then the Remastered corridor", `docs/superpowers/specs/2026-11-17-ultima4-port-design.md`,
order of work step 7, "Dungeon art", "Looks", "Rules", "Quality-of-life mapping"). What 1985's dungeons do, where the PC
and the Apple II differ, what is wrong, farmable or a dead end, what Ultima V's dungeon in this repo gives, and the
decisions the owner is asked to make. Rows already settled in `docs/fixing-1985.md` are cited, not re-opened.

**How places are cited.**
- PC: `reference/u4-decompiled/SRC/`, written `U4_DNG.C:127`. `CGA_DRV.ASM` is `SRC-DRV/` (EGA.DRV is not decompiled).
- Apple II: u4remasteredA2's `documented` branch, `src/patchedgame/<dir>/<FILE>.s`: `ULT4.s` (program/), and the
  dungeon disk's overlays `SEAR.s`, `USE.s`, `DNGD.s` (the view), `TMAP.s` (Peer's map), all underworld/. `A2fix:` is
  the `fixed` branch and its README's fix list.
- Data: GOG's v1.01 `.DNG` files (FIXES.TXT lists no dungeon change, so Steam's v1.00 is the same), walked by a throwaway
  script as U4_DNG.C and C_7FFD walk them (moves by C_88E8, ladders, rooms by their placements, exits and triggers, the
  walkable tiles of D_0904, U4_MAP.C:236-242).
- Port: `web/src/u4/game/<file>.ts:<line>`; Ultima V's modules `web/src/game/<file>.ts`, `web/src/ui/<file>.ts`.

## 1. What 1985's dungeons do

### The cells

A level is 8x8 cells and wraps at its edges (`& 7` everywhere: U4.H:45-48, U4_3D.C:299-324); eight levels; the high
nibble is the kind, the low its detail (`web/src/u4/data/dungeons.ts`, the reader, complete). Directions are W 0, N 1,
E 2, S 3 (U4.H:25-28; steps D_080C/D_0810, U4_MAIN2.C:25-26).

| Nibble | Kind | What 1985 does with it | Peer's glyph (D_2FF2, U4_PEER.C:20) |
|---|---|---|---|
| 0 | corridor | walked; a creature's mark in the low nibble (below) | blank |
| 1, 2, 3 | ladder up, down, both | Klimb (1, 3), Descend (2, 3) | 0x06, 0x05, 0x04 |
| 4 | chest (0x40 exactly) | Get | `$` |
| 5, 6 | hole above, hole below | drawn only (U4_3D.C:547-548); no rule reads them. **None in any shipped file** | blank |
| 7 | orb | Search | 0x0F |
| 8 | trap: 0x80 winds, 0x81-0x87 falling rocks, 0x88+ pit | sprung each turn stood on (below); never drawn but a 1-in-64 glint | `T` |
| 9 | fountain: low nibble 0 water, 1 heal, 2 acid, 3 cure, 4 poison | Search | `F` |
| A | field: low 0 poison, 1 energy (lightning), 2 fire, 3 sleep | walked into but energy (C_88E8); acts each turn stood on | `^` |
| B | altar | Search (a stone); Use (the Abyss's) | 0x00 |
| C | door | Advance through, not Retreat | 0x0E |
| D | room, low nibble its number | a fight on the room's own map (C_7FFD) | 0x0E |
| E | secret door | drawn as a wall (U4_3D.C:552-553, 522-523); Advance walks through it - no Search finds it | 0x02 |
| F | wall | | 0x03 |

**What the shipped files hold** (per dungeon: chests; orbs; traps winds/rocks/pits; fountains by kind; fields
poison/energy/fire/sleep; the stone's altar; the altar rooms on level 8):

| Dungeon | Chests | Orbs | Traps | Fountains | Fields | Stone's altar | Altar rooms (L8) |
|---|---|---|---|---|---|---|---|
| Deceit | 22 | 4 | 3/13/2 | water 2, heal 1 | 2/1/2/2 | L7 (1,7) | (1,1) Truth |
| Despise | 20 | 4 | 5/2/0 | water 2, heal 2, poison 1 | 2/3/0/0 | L5 (3,5) | (3,3) Love |
| Destard | 21 | 4 | 6/0/0 | acid 1, cure 1 | none | L7 (3,7) | (7,7) Courage |
| Wrong | 14 | 4 | 46/0/0 (level 5 is a grid of winds) | water 1, heal 4 | 2/6/0/2 | L8 (6,3) | (1,1) Truth, (3,3) Love |
| Covetous | 31 | 4 | 12/2/3 | acid 1, cure 1 | 3/0/0/0 | L7 (7,1) | (3,3) Love, (7,7) Courage |
| Shame | 22 | 5 | none | heal 3, acid 1 | 0/4/0/0 | L2 (7,7) | (1,1) Truth, (7,7) Courage |
| Hythloth | 0 | 4 | none | heal 1 | 9/4/0/0 | L1 (1,5): no stone | all three |

Four of the six stones (Deceit, Despise, Wrong, Covetous) are reached only through energy fields, so Dispel (or a
room's trigger, itself behind a field in Covetous's rooms 6 and 7) is part of the design. Every entrance (1,1) of level
1 is a ladder up (Shame's up and down).

### System by system

| System | 1985 | PC | Apple II | Port | PC vs Apple |
|---|---|---|---|---|---|
| **Entering** | Enter on a dungeon's square, on foot only ("Only on foot!"); Britannia's creatures kept (OUTMONST.SAV), the level map read afresh **from the .DNG file on every entry**, no creatures; at (1,1), level 1, facing east. Lord British's basement ladder on its second row: Hythloth at (5,5), its way out set to (0xEF, 0xF0). The Abyss needs the bell, book and candle used (plan 9) | U4_EXPLO.C:46-80, 122-153; castle 425-432; Abyss 104-120 | try_enter_dungeon, begin_dng_load ULT4.s:2217-2257; castle 2108-2146 | Enter says "Not open yet" (town.ts:82), the castle's ladder too (town.ts:248) | same |
| **Leaving** | Klimb up a level-1 ladder (any of them), X-it, or Y-up on level 1: "Leaving...", out at the dungeon's square (out_x, out_y), the light put out (f_1dc = 0). Leaving onto (0xEF, 0xF0) leaves a balloon at (0xE9, 0xF2) | U4_DNG.C:87-90, U4_MAP.C:107-130 | cmd_klimb ULT4.s:2790-2826 (`leave_to_world`) | leave() has the balloon (town.ts:117-120) | same |
| **Saving** | The PC's Q saves in a dungeon; a restore in one reads DNGMAP.SAV and goes straight to DNG_main | U4_DNG.C:53, U4_MAIN.C:20-27 | none: A2fix adds "quit-&-save in dungeon" | DNGMAP.SAV read and written (state/objects.ts:19-28); a save in a dungeon not yet restored (saves.ts:82-88 handles towns only) | PC saves; Apple can't |
| **Commands** | Arrows: up Advance, down Retreat, left/right turn. C, D, G, H, I, K, M, N, P, Q, R, S, U, V, W, Z. A, B, E, F, J, L, O, T, X, Y: "Not Here!" | U4_DNG.C:34-79 | cmd_table, ULT4.s:333-359 | - | same set |
| **Moving** | Advance: the cell ahead not 0xA1 (energy) and under 0xC0, or a door, room or secret door. Retreat: only under 0xC0 and not 0xA1 - never back through a door or room. "Blocked" | C_88E8, U4_DNG.C:177-216 | dng_can_advance, dng_can_retreat ULT4.s:8122-8145; moves 459-502 | - | same |
| **Turning** | Free: no turn passes (no food, light, creatures, moves) | D_07F8 = 0, U4_DNG.C:218-231, 84-87 | `jmp next_turn`, skipping cmd_done: ULT4.s:603-622, 709-725 | - | same |
| **Klimb, Descend** | On 1/3, "Klimb up! To level n"; on 2/3, "Descend down to level n"; else "What?". No level 8 has a ladder down (checked) | U4_DNG.C:234-267 | ULT4.s:2056-2087, 2790-2826 | - | same (text) |
| **The turn** (anything but a turn or a bad key) | sleepers wake 1 in 8, poison 2; food; magic back; creatures move, then spawn; light down 1; moves +1; the aura's count; "It's Dark!" with no light; a creature in the party's cell: the fight; a room cell: the room, again while the party stands in one | C_87E2, U4_DNG.C:127-175 | cmd_done ULT4.s:4246-4319, end_turn 5645-5679 | - | same |
| **The cell's effect** | Before every prompt - so on every key, turns and bad keys included: a trap (winds: light out; rocks, pit: C_1584 on the party), a field (poison: each Good member 1 in 8; fire: C_1584; sleep: each awake 1 in 4) | C_9209 called at U4_DNG.C:26; U4_EVT.C:9-33, 78-94 | tile_effect at next_turn: ULT4.s:164-166, 4404-4500 | C_1584 is wanderers.ts partyHit (the owner's harm by mode) | same; the Apple's poison loop stops at the first member not Good (O9) |
| **Light** | Torch (I, "Ignite Torch!"): PC adds 100 turns, stacking; Apple sets 100. Light spell: same rule each. Down 1 a turn; 0 draws nothing and says "It's Dark!" each turn. Outside a dungeon: PC "Not Here!"; Apple lights anyway | U4_GET.C:205-220; U4_SPELL.C:379-388; U4_3D.C:565-580 | cmd_ignite ULT4.s:2749-2763; spell_light 1691-1698; IT'S DARK 5669-5677 | - (Light outdoors decided: fixing-1985.md:269-272) | **differ**: add vs set (decision 2) |
| **Moons** | Stand still below ground: only Britannia's view steps them | t_callback U4_ANIM.C:422-426 (no C_3A80; it is in C_3B35, 297) | update_moons only from update_britannia (SUBS.s:759-761) | moons.step outside towns only (play.ts:349) | same |
| **Readouts** | "DIR: North" in the bottom border where the wind is; "L1"-"L8" in the top | U4_ANIM.C:36-51, 423 | j_print_direction | - | same |

### The things

| Thing | 1985 | PC | Apple II | Port | PC vs Apple |
|---|---|---|---|---|---|
| **Chest** | Get, "Who opens?": the cell cleared, a trap (the decided row), gold. A corridor fight won leaves a chest in the party's cell if it is bare corridor (0), but not for a bat, insects or slime | U4_GET.C:67-99; C_8283 U4_COMBC.C:536-541 | get_in_dungeon ULT4.s:2596-2611; foes_vanquished 6954-6970 | chest.ts (traps, gold: fixing-1985.md:80-82) | same (decided) |
| **Orb** | Search: "You find a Magical Ball... Who touches?" A conscious member: the orb gone, damage 100 x (2, 2, 2, 4, 4, 4, 6, 6) by dungeon, then +5 (cap 50): Deceit int; Despise dex; Destard str; Wrong dex, int; Covetous str, dex; Shame str, int; Hythloth all three; the Abyss none (it has no orbs). The stats are given even if the touch kills | C_B795 U4_SRCH2.C:44-70; tables 36-41; C_B730 15-25; C_B770 28-34 | find_orb SEAR.s:49-99; tables 382-389 (damage `2,2,2,4,4,4,8,8`: the hundreds) | stub: search.ts:217-221 ("Nothing Here!") | **differ**: Hythloth's orbs 600 (PC) vs 800 (Apple) (decision 2) |
| **Fountain** | Search: "You find a Fountain. Who drinks?" Water: "Hmmm--No Effect!"; heal to full (no effect at full); acid: "Bleck--Nasty!", 100; cure poison; poison: poisoned and 100 (no effect if poisoned). Never used up | C_B863 U4_SRCH2.C:73-116 | find_fountain SEAR.s:101-189 (heals at full too; max hit points are whole hundreds, so its hundreds-only copy is exact) | stub | same |
| **Stone** | Search at the altar: the dungeon's stone (D_0884: blue, yellow, red, green, orange, purple), honor +5, 200 experience to the first member; once; never in Hythloth or the Abyss | C_B93F U4_SRCH2.C:119-134 | find_altar SEAR.s:191-240 | stub; the journal's line ready (journalPages.ts:299-312) | same |
| **Stones at a corridor altar** | "Hmm...No effect!" but in the Abyss (plan 9: its altars become ladders down, U4_USE.C:138) | C_0311 U4_USE.C:99-103 | use_stone USE.s:105-114 | use.ts:111-112 says "No place to Use them!" | same |
| **Traps** | As "the cell's effect" above. Never seen but the glint: one frame in 64 a rocks trap draws the hole above, a pit the hole below; winds never | U4_3D.C:147-154 | @its_a_trap DNGD.s:1147-1160 | - | same |
| **Fields** | Drawn as the wall's face filled with the field's tile, animated (U4_3D.C:58-68, 156-164). Dispel the one ahead; Energy lays one ahead | U4_SPELL.C:221-231, 296-304 | ULT4.s:1457-1474, 1499-1520 | magic.ts:138-141 stub | Energy on an occupied cell: decided, the Apple's fail (fixing-1985.md:287-289) |

### Rooms, altar rooms and the key

- **Entering.** A room cell is entered by Advance (never Retreat). The room's 256 bytes are read from the file each
  time (16 a dungeon; the Abyss 16 a pair of levels), and fought on its 11x11 map (U4_COMBC.C:410-501;
  do_dungeon_room ULT4.s:5789-5922). The party stands at one of four sets of eight places by the side it came in
  (block = `((dir - 1) ^ 2) & 3`: 0 from the north, 1 east, 2 south, 3 west; U4_COMBC.C:450-475). The 16 foes are
  placed with hit points `P/2 | rand(P)`; a mimic shows as a chest (U4_COMBC.C:483-495).
- **Triggers.** Four: stepping on a square changes up to two others to a tile, every time it is stepped on (C_7A15,
  U4_COMBB.C:142-168). They open walls (Covetous room 11's east side, room 6's) and secret ways in.
- **Leaving.** Off an edge; once one member has gone by a side, the rest must use it ("All must use same exit!",
  U4_COMBB.C:108-139). The room ends only when every member has left, never when the foes are dead
  (IsCombatEnded U4_COMBA.C:43-45; check_scene_over ULT4.s:6753-6756): "Leave Room!", the party faces the way it went
  and steps one cell on (U4_COMBC.C:598-625; combat_exit_room ULT4.s:6805-6862). So a room never says "Victory!", pays
  no valor and leaves no chest, and fleeing it costs nothing (C_7962's test is MOD_COMBAT, U4_COMBB.C:101).
  **The virtue audit's A8 (a room's victory judged on a stale tile) cannot happen: closed.**
- **Altar rooms.** Room 15 on level 8, but not in the Abyss: "The Altar Room of" Love where x = 3, Truth x < 3, Courage
  x > 3 (U4_COMBC.C:437-449; ULT4.s:5827-5850, "clever! maps authored so X coords always..."). Leaving one by a side
  takes the party into another dungeon at the same level and cell (D_261A, U4_COMBC.C:563-575, 611-620;
  altar_room_exits ULT4.s:6865-6877): north the principle's own (Deceit, Despise, Destard), south Hythloth, east and
  west the two-principle dungeons. All 36 links land on open cells (checked).
- **The key.** A member on the middle square (5,5) Uses the stones: four colours asked, each held and not repeated;
  Truth blue, green, purple, white; Love yellow, green, orange, white; Courage red, orange, purple, white (D_010E); a
  part not held: "Thou doth find one third of the Three Part Key!" (C_01E1, U4_USE.C:19-78; use_stone USE.s:97-182).
  Port: use.ts:111-112 (stub).
- Port: the battle has no room mode (combat.ts ends on either side gone, `ended`, 506; no triggers, no common exit).

### Wandering creatures and corridor fights

- **Spawning.** Two slots a level (z\*4 and z\*4+1); each turn an empty slot tries one random cell that is bare
  corridor (exactly 0), not in the party's row nor its column; the kind `(rand(4) + z) * 4 + 0x90` - level 1 rats,
  bats, spiders, ghosts; level 8 reapers, insects, gazers - never a mimic (U4_AI.C:78-103; spawn_dungeon
  ULT4.s:4752-4806). Kept as the creature's number in the cell's low nibble.
- **Moving.** At random, never toward the party; not into traps, fountains, fields, rooms, walls or a creature, and
  back to its last cell one time in eight; mimics and reapers never move (U4_AI.C:9-76; mobs_act_dungeon
  ULT4.s:5250-5348, legal_move_dungeon 8087-8118).
- **Meeting.** A creature's mark in the party's cell (stepped into, or it stepped in) is a fight, the mark cleared
  (C_8743 U4_DNG.C:95-125; dng_check_attacked ULT4.s:5700-5768), on DNG0-6.CON by the cell: corridor and all else 0,
  ladders 1-3, chest 4, door 5, secret door 6 (D_256E, U4_COMBC.C:279-302; dungeon_arena ULT4.s:5771-5787). A wandering
  fight in both (MOD_COMBAT; `mode_combat_wandering`, ULT4.s:6036-6042): the flee penalty, "Battle is lost", Victory's
  valor all apply. Port: plan 4's fight machinery serves; the DNG fields are not in battle.ts's list (74, 96-97).
- **Sight.** A creature is drawn in the view (its frame at random) within the four cells (U4_3D.C:223-249).

### Spells, Search, Peer, camping, Use

| | 1985 | PC | Apple II | Port |
|---|---|---|---|---|
| Light, X-it, Y-up, Z-down | "Dungeon Only!" elsewhere. X-it out at once; Y-up/Z-down a level, to a random bare cell (32 tries, else "Failed!"); Y-up on level 1 leaves; neither in the Abyss; Z-down fails on level 8; X-it works in the Abyss (plan 9) | U4_SPELL.C:97-105, 379-388, 539-605 | ULT4.s:1691-1698, 1883-1950 (Z-down at 8: "BUG: stack overflow", 1926) | magic.ts:138-141 stub |
| Dispel, Energy | the cell ahead; Dispel any field to corridor, else "Failed!" | U4_SPELL.C:221-231, 296-304 | ULT4.s:1457-1474, 1499-1520 | magic.ts:184-187 stub |
| View, Peer (a gem) | the level from the party's cell outward: a flood through every cell but walls, each drawn as its glyph (traps, secret doors and fields shown), 22x22 characters, the level repeated as it wraps; a key ends it | C_C23B U4_PEER.C:178-237, C_C403 239-246 | TMAP.s (a 256-byte stack: Wrong's level 5 not drawn whole, A2fix) | peer.ts:90-97 stub |
| Search | orb, fountain, altar; else "You find Nothing!" | C_B9B2 U4_SRCH2.C:137-146 | SEAR.s:22-47 | search.ts:76-77 stub; `somethingHere` never in a dungeon (search.ts:159) |
| Hole up | on CAMP.DNG; one in eight ambushed by the same foes as Britannia's camp (D_26B8); else the hundred-move rest | U4_HOLE.C:11, 29-79 | HOLE overlay, its CAMP file off the dungeon disk | camp.ts:56-57: reads CAMP.DNG already; drawn in a dungeon untried |
| The skull | in a corridor clears the creature list (0-31) but not the marks in the cells, so they stand where they were and still fight when met; in a room takes its foes (decided: fixing-1985.md:352-357) | C_05CE U4_USE.C:263-268 | use_skull USE.s:292-328 (no effect in a room) | use.ts |

### Karma below ground

The stone's +5 honor (once each); a corridor fight's deeds (flee penalty, "Battle is lost", Victory's 0-1 valor); a
companion killed (+1 sacrifice). Orbs, fountains, chests, traps and the altar rooms move none, and a room's end none -
no valor, no flee penalty (virtue audit section 1; U4_COMBC.C:585-626) - but a room's rounds are COM_main's: a member
killed there pays sacrifice +1 (C_96B9) and a foe not evil fleeing one compassion and justice +1 (C_9C56), so in Classic,
rooms refilling, a room of foes not evil is a small farm (kept; Story's and Modern's decision 5 limits it: plan 7a's
review, `docs/fixing-1985.md` "Karma in rooms"). The Abyss's altars ask virtues' names (plan 9).

## 2. Bugs and oddities

**Bug**: a fault neither version meant - fixed in every mode. **Design**: as 1985 meant it, or a difference of design -
the owner's call.

| # | What | Where | Class | Proposed |
|---|---|---|---|---|
| B1 | **Hythloth's level 6 can't be crossed on foot.** Its west and east halves meet only through rooms 7, 8, 9 on row 3. Room 7 has no places for the party at all (every entry 0,0: a walled corner, whose only way is back out); room 9 has none from the west and lacks the trigger that opens its west wall. From the top the walk ends at level 6 (levels 7-8 and the three altar rooms unreached, Dispel allowed); coming up from an altar room the party can't get above level 7. A2fix (MagerValp's C64 fix, "Hythloth level 6 impassable if entered from below") adds room 7's east and south places, room 9's trigger `16 98 05 04` and west places; with them every level and altar room is reached (checked on the PC's file). Not quest-blocking: the Abyss is entered from the surface, and Z-down or X-it get past | HYTHLOTH.DNG rooms 7, 9 | Bug (data, both) | Patch the data, as patches.ts patches v1.00 (decision 1) |
| B2 | **Destard's level-8 rooms 12 and 14 have no places from the east or west** (A2fix "some dungeon rooms lack proper entry placements"): the eight stand on the wall corner (0,0) and can only step back out north or west | DESTARD.DNG | Bug (data, both) | Patch with A2fix's places (decision 1) |
| B3 | **A trap or field strikes again on a turn in place.** C_9209 runs before every prompt, but turning passes no turn: turning round on a pit or in fire hurts each time | U4_DNG.C:26, 218-231; ULT4.s:164-166, 603-622 | Bug (both) | The cell acts once a turn passed |
| B4 | **The skull leaves the dungeon's creatures in their cells** (see above; A2fix: "only immobilizes wandering monsters, doesn't kill them") | U4_USE.C:263-268; USE.s:311-316 | Bug (both) | Clear the marks on the level too |
| B5 | **C_7FFD's foe test is `if(loc_A._010)`**, always true (the decompiler's note): an empty slot gets hit points, no foe | U4_COMBC.C:485-486 | Bug (PC, harmless) | Test the slot, as the Apple (`beq @skip_foe`) |
| B6 | **The view isn't redrawn for a change three cells off**: C_B677 compares `STA_L == STA_L` and never the farthest cell | U4_3D.C:609 | Bug (PC, cosmetic) | The port draws each frame |
| O1 | The Apple's own: Z-down at level 8 overflows the stack; a second exit from a room underflows it ("BUG: not entered via JSR", ULT4.s:7287-7296); its Peer's stack is too small for Wrong level 5 (the PC's 600-entry stack never fills: every start cell of every level checked); Wrong's ladders and Covetous room 11's wall are wrong in its data (the PC's ladders all match; its room 11 row is open) | A2fix | Bug (Apple) | Nothing: the port is the PC's here |
| O9 | The Apple's poison field stops poisoning at the first member not Good (`bne @done`, ULT4.s:4466-4474) | | Bug (Apple) | The PC's, every mode |
| O2 | **A room never ends in victory** (section 1): no valor, no chest, fleeing free; the virtue audit's A8 is moot | | Design (both) | Keep in Classic; Modern's valor (decision 6) |
| O3 | **Rooms are refilled every time they are entered**, even stepping out and straight back in, and the room loop re-enters at once if the step out lands in another room | U4_COMBC.C:428-432; U4_DNG.C:168-173 | Design (both) | Decision 5 |
| O4 | **Eight on one square**: some entries put the whole party on one square (Despise 4, Wrong 11, Covetous 0, 3, 11, Shame 10); Shame's level-1 rooms 6 and 7 from the north put them on a wall square their trigger opens | data | Design | Keep: they step off |
| O5 | **Secret doors need no finding**: Advance walks through; only the view hides them. **Retreat never goes back through a door or room** | U4_DNG.C:177-191 | Design (both) | Keep |
| O6 | **The orb gives its stats though the touch kills**, and a touch can kill: 200-800 at once to a member of 100-800 | U4_SRCH2.C:56-69 | Design (both) | Decision 3 |
| O7 | **Creatures never hunt**: at most two a level, at random, never in the party's row or column | U4_AI.C:83-99 | Design (both) | Keep |
| O8 | Texts differ (PC "Disabled!" for an orb or fountain no one can touch, the Apple "YOU FIND NOTHING!"; "Hmm--Delicious!" vs "MMM--DELICIOUS!"; "Already used!" vs "NONE OWNED!") | | - | The PC's, the player's files |

### Farms (Design: Classic keeps them)

| # | What | Proposed for Story and Modern |
|---|---|---|
| F1 | **The level map comes back on each entry** (C_3E94 loads the file, U4_EXPLO.C:50; the Apple's `load_dungeon_map`): every orb and chest again. Four or five orbs a dungeon, +5 each: every member to 50 in all three stats by repeated trips, paid in hit points; 14-31 chests a dungeon, 0-99 gold each (Classic) | Keep (decision 4) |
| F2 | **Fountains are never used up**: a heal fountain is a free healer; a cure fountain a free cure | Keep |
| F3 | **Rooms refill** (O3): their foes again for experience | Decision 5 |
| F4 | The stone is once (a bit in `stones`): no farm | - |

### Already decided (fixing-1985.md; cite, do not re-open)

Chests' traps and gold (80-82); a dungeon's entrance fought on DUNGEON.CON (98-100); the dungeon's file at death
(121-122); Energy on an occupied cell, the Apple's fail (287-289); Light outside a dungeon, the PC's "Dungeon Only!"
(269-272); when a spell is paid for (254-260); harm to the party by mode, C_1584 (83-92); the skull in a fight (352-357);
the stones outside a dungeon (344-347); the night's healing at camp (369-373); stubs for plan 7 (394-397).

## 3. The look

### What the PC draws (U4_3D.C)

- **Four cells ahead and a back wall** (C_B4DF, 529-562): for depth 0 (the party's cell) to 3, the left and right
  neighbours' sides then what stands in the cell; a door, room, wall or field ahead stops the walk (a door at depth 0
  doesn't). Depth 4 draws only a wall. Walls are four-sided shapes (Gra_18, filled column by column: CGA.DRV C_0815)
  from the Wall_x/y tables (9-12): the face ahead and the faces beside the party in ink 1 or 2 by the party's
  facing parity (394, 405, 416, 427, 438), so the two directions of wall are told apart by colour. Doors: the door's
  outline in ink 3 on the wall (C_B35C, C_B3AE, C_B3E3: 443-473); a room is drawn as a door.
- **Lines** in ink 3 (Gra_line): ladders (two-pixel stiles and three rungs, head-on a single pole: 329-375) and the
  holes above and below (110-136), which also mark the ladders' ends.
- **Things and creatures are the look's own tiles, scaled** (C_AC23, 189-221): 48, 32, 16 and 8 pixels high at depths
  0-3, centred low in the corridor - the chest TIL_3C, the orb TIL_4E, a fountain TIL_02 (shallow water), the altar
  TIL_4A, a creature its tile plus a random frame (223-249). A field fills the wall's whole face with its tile,
  animated (58-68, 156-164).
- **No light**: the view cleared, nothing drawn (565-580). Redrawn when the party, its cell or the cells ahead change
  (583-614), and animated each clock tick (C_ADEF, 252-265).
- **Colours**: inks 1-3 go through the driver's table. EGA.DRV is not decompiled; Peer's dots use its table at 0x1F3
  (green, blue, light grey: fixing-1985.md:365). Whether Gra_18 reads the same table is to be confirmed against
  EGA.DRV or a screenshot before the PC EGA look is called done.

### What the per-machine renderer needs (spec "Looks")

One line renderer, table-driven: the PC's geometry (U4_3D.C:9-38) and ink numbers, each look giving its palette (PC
EGA now; CGA, the Upgrade's VGA in plan 10) and its tiles for the things and creatures. **The Apple's dungeon is not the
PC's in another ink**: DNGD.s has its own geometry, wall patterns (`set_wall_pattern_a/b`), its own field drawing and
sprites at four sizes with doubled widths (`draw_sprite_0-3`, `double_sprite_width`); the orb its "attack blue" tile,
the altar 0x4A (get_item_sprite, DNGD.s:1115-1175). So the renderer takes a machine's geometry as a table too, and
plan 10 fills the Apple's (and the C64's, not checked here). Plan 7 builds the PC's.

### The Remastered corridor from Ultima V's

`portDungeon(look, tiles)` (ui/skins.ts:445-447) is true for Remastered alone, and then Ultima V's dungeon composes the
PC's DNG1-3 wall pieces (28 each), ITEMS's 20 things and MON0-7's creatures at depths 0-3, recoloured in the port's
stone (ui/standardPictures.ts `restyle`), with a dark drawing that leaves only what gives its own light
(dungeon.ts:414-465, `fx.darkenUnlit`). Its depth and walk are Ultima IV's (four cells, the far wall). For Ultima IV:

- **The pieces must be baked** into Ultima IV's own sheet (spec "Tiles and art": DNG1-3/ITEMS/MON are the player's U5
  files); skins.ts's piece list (PIECES, PieceFile) already names them, so the bake keeps their places.
- **Cell to piece**: corridor, walls, doors, ladders up/down/both, chest, fountain (Ultima V's sparkle), fields (its
  crackle, coloured by kind), the holes above and below; a secret door as a wall; a room as a door. Ultima V's own
  heavy room door is a candidate for the room.
- **What Ultima V has no piece for**: the orb, the altar, the trap's glint (the hole pieces will do), and Ultima IV's
  creatures. Plan 7c draws them as the Remastered tiles scaled, as 1985 does; new pieces are plan 8's art (decision 8).

## 4. Ultima V's dungeon, for Ultima IV

Ultima V's dungeon is in this repo, parked (`docs/u4-cutover-notes.md:54`: dungeonMap and interiorMap for plan 7).
`web/src/game/dungeon.ts` is 1988's rules (its cells: 0x50 fountain, 0x60 pit, 0x80 field, 0xA0/0xF0 room doors, 0xC0
rubble: dungeonMap.ts:87-117) and stays Ultima V's; Ultima IV's goes in new files (spec "Merge discipline").

| Ultima V's | What it does | For Ultima IV | Shared change (upstream first) |
|---|---|---|---|
| The first-person corridor (dungeon.ts drawDungeon, piece, sideWall, contents) | composes the PC's pieces; the Standard look's dark drawing; the slide (`fx.viewSlide`) | the Remastered corridor (7c), through a U4 cell-to-piece table; the line view is new (U4_3D.C) | the piece source baked, not the player's U5 files (skins.ts/standardPictures.ts: a seam for where a piece's picture comes from) |
| The dungeon map (dungeonMap.ts) | the graph paper over the view, 'small' (a corner; the Standard look's five cells round the party under the panel) or 'full' (the whole view); only cells seen; each cell drawn in the look's tiles; the party as its leader with a pointer | carries over as it is: 8x8, wraps | **yes**: `kindOf` and `cellLook` read Ultima V's cell bytes and tile numbers, `DUNGEON_CREATURES` its creatures, and the Game is Ultima V's: a seam (the game gives each cell's kind, its tiles, the creatures seen, the party's cell and facing) |
| The seen record (fog.ts) | each cell marked when the view shows it (`cellsInSight`: the cell, the eight round, down each passage); in the dark the eight round felt but not kept (`feltCells`); saved in the save, run-length packed | the same, keyed by dungeon and level; Peer and View mark the whole flood (decision 7) | **yes**: Fog lives on Ultima V's Game (Ultima IV's GameCore has none), sizes by Ultima V's settlements, the dark by `d58a6`/`d58a7`, sight by Ultima V's cells: move it to GameCore behind a small interface |
| Settings (settings.ts DungeonMap, DungeonView; menu.ts Appearance's "Dungeon map") | the map off/corner/whole; the Standard look's view or whole map, switched by a Map command | as they are | none |
| Walking by the compass (dungeonMap.ts byCompass, dungeon.ts compassStep) | with the whole map up, the d-pad steps by the compass (turning first, and only turning toward what is worth a look) | carries over: a turn is free in Ultima IV, so a compass step is a turn and an Advance, as 1985 | none (U4's own module) |
| Bump to act (dungeon.ts:1089-1105) | walking into a wall searches it, into a creature attacks it | into a secret door 1985 already walks through; into a wall "Blocked"; a creature is met by stepping into its cell | none |
| A's menu names what is here (targets.ts show/hide by cell) | Klimb, Search, Open... offered where they apply | Ultima IV's own offers (as play.ts:405-503): Klimb/Descend on a ladder, Search first on an orb, fountain or altar (`somethingHere`), Get chest, Ignite (grey with none), Use stones at an altar room's middle, Cast, Peer, Hole up | none |
| Rooms cleared (dungeon.ts:875-897) | 1988 marks a won room cleared | a Story/Modern row (decision 5) | none |
| Camp below ground (campInDungeon) | | camp.ts already | none |
| Look, Read sign, Drink by way | 1988's | none in 1985 (fountains and orbs are under the party, by Search) | - |

## 5. A proposed split

1. **7a, the rules, in the PC line view.** `web/src/u4/game/dungeon.ts` (DNG_main, C_87E2, C_9209's dungeon half, the
   moves, Klimb, Descend, light), the creatures (C_9414, C_95AA, C_8743) and corridor fights on DNG0-6.CON, chests,
   orbs, fountains, stones, traps, fields; rooms in combat.ts (placements, triggers, the common exit, "Leave Room!",
   the altar rooms' links, the key at (5,5)); the spells' dungeon effects, Search, Peer's and View's level, the skull,
   camp on CAMP.DNG; Enter, the castle's ladder and leaving; saves in a dungeon (DNGMAP.SAV); the data patches (B1, B2);
   the line view (U4_3D.C) in PC EGA with the border's DIR and level, in Enhanced and Retro; A's menu for the dungeon;
   the journal's "entered". Ends **playable** in PC EGA: down any dungeon to its stone and altar room on foot. Tested
   headless as plans 4-6 are (each cell's effect, a room's exits and triggers, every altar-room link, the PC's numbers),
   with the reachability check above as a data test.
2. **7b, the map and the eased rules.** The fog and dungeon-map seams upstream in ultima5 first, then merged; the map
   'small'/'full', the seen record, Peer and View marking it, compass walking; the Story and Modern rows decided below.
   Ends playable with the map on; tested by the rows' tests and pad-only tests.
3. **7c, the Remastered corridor.** The U5 pieces baked into Ultima IV's sheet by a tool (as plan 8's bake), the cell
   to piece table, the scaled tiles for the orb, altar and creatures, the dark drawing. Ends with Remastered drawing
   every cell and creature (screenshot tests as Ultima V's looks have).

## 6. Decisions for the owner

1. **The broken rooms' data** (B1, B2: Hythloth's level 6 can't be crossed on foot; Destard's rooms 12 and 14 put the
   party in a wall corner from east or west). (a) Patch the data in every mode, with the remaster's places and room
   9's trigger, beside the v1.01 patches (patches.ts); (b) Classic as shipped, Story and Modern patched; (c) leave them.
   *Recommended: (a)*, as a bug: places of all zeroes are unfinished data, and the C64 and Apple remasters both fixed
   it.
2. **Where the PC and the Apple differ in design.** A torch or Light: the PC adds 100 turns (they stack), the Apple
   sets 100 (a second torch wastes the first's rest). Hythloth's orbs: 600 (PC) or 800 (Apple). (a) Classic the
   Apple's, Story and Modern the PC's; (b) the Apple's in every mode; (c) the PC's in every mode. *Recommended: (a)*:
   Classic is the Apple's design by the spec's rule, and stacking light is an easing worth keeping.
3. **Harm below ground under Story and Modern** (traps, fire fields, an orb's touch, a foul fountain; O6). (a) As the
   owner's rule for a chest's bomb (fixing-1985.md:89-92): they hurt, never kill (a member left at 1), and A's menu
   says what an orb's touch costs ("Touch the orb: 200 hit points"); (b) the warning only; (c) 1985's. *Recommended: (a).*
4. **The level coming back on each entry** (F1: orbs and chests again). (a) Keep 1985's in every mode; (b) Modern: each
   orb once a game; (c) Story and Modern: orbs and chests once a game. *Recommended: (a)*: unlike the karma farms it
   cheapens nothing (stats stop at 50, paid in hit points), and cutting it would make the eased modes harder.
5. **Rooms refilling** (O3, F3). (a) Story and Modern: a room left with all its foes dead stays empty until the party
   leaves the dungeon; Classic refills every time; (b) cleared for the whole game (1988's rule); (c) 1985's.
   *Recommended: (a)*: no fighting the same room on the way back up, and a fresh trip is a fresh dungeon.
6. **Valor for a room under Modern** (O2: a room never says "Victory!"). (a) Modern: a room of evil foes left with all
   of them dead pays the Modern table's valor +1 (the owner's answer 8 to the virtue audit); (b) nothing, as 1985.
   *Recommended: (a).*
7. **What the dungeon map shows** (in every mode, as Ultima V's map). (a) Cells seen in the view; a trap only once
   sprung or seen by Peer or View, a secret door only once walked through or seen by Peer or View; Peer and View mark
   the whole flood, so a gem keeps its worth; (b) everything about a cell once seen (traps and secret doors at once);
   (c) as (a), but no map in Classic. *Recommended: (a).*
8. **The Remastered corridor's missing pieces** (the orb, the altar, Ultima IV's creatures). (a) Plan 7c draws them as
   the Remastered tiles scaled, as 1985 draws its tiles; new pieces with plan 8's art; (b) new pieces drawn in plan 7c.
   *Recommended: (a).*

**Not decisions (bugs, every mode):** the trap or field striking again on a turn in place (B3); the skull leaving the
creatures' marks (B4); C_7FFD's slot test (B5); the Apple's poison loop (O9). The Apple's own crashes and data errors
(O1) are not the port's.

**My calls** (say if any should be a decision): turning stays free (both versions); Ignite outside a dungeon says "Not
Here!" (the PC's, as the owner's Light row); the PC's texts; a save in a dungeon restores in it (the PC's Q; Ultima V's
saving); the moons stand still below ground (both); a room's turns eat no food and count no moves (the owner's fight
rule, fixing-1985.md:74-76); the whole party on one square kept (O4); the creatures' spawning and steps as both
versions; a room's dead member leaves no tile, a sleeper must wake to leave (both); the PC's Peer flood (22x22, wraps);
the keyboard as 1985 (up Advance, down Retreat, left and right turn), the d-pad the same, by the compass with the whole
map up; the Abyss's X-it, altars and rooms left to plan 9 (X-it works there in both: U4_SPELL.C:539-546, ULT4.s:1883-1886).

## 7. The owner's answers (2026-11-18)

Every recommendation in section 6 was taken, and the calls under it stand:

1. The broken rooms: **(a)** patched in every mode (B1, B2), beside the v1.01 patches.
2. The PC and the Apple: **(a)** Classic the Apple's (a torch or Light sets 100; Hythloth's orbs 800); Story and
   Modern the PC's (100 added; 600).
3. Harm below ground under Story and Modern: **(a)** it hurts, never kills (a member left at 1), and A's menu says what
   an orb's touch costs.
4. The level coming back: **(a)** 1985's in every mode.
5. Rooms refilling: **(a)** Story and Modern: a room left with all its foes dead stays empty until the party leaves
   the dungeon; Classic refills.
6. Valor for a room under Modern: **(a)** +1 for a room of evil foes left with all of them dead.
7. The dungeon map: **(a)** cells seen; traps and secret doors once found or seen by Peer or View; Peer and View mark
   the whole flood; in every mode.
8. The Remastered corridor: **(a)** 7c draws the missing pieces as the Remastered tiles scaled; new pieces with plan 8.
