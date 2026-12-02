# Ultima IV: Ranged: Ultima IV / Ranged: Ultima V

Approved in conversation by the owner, 2026-12-02.

## Intent

In a fight, Ultima IV's party can only strike north, south, east or west, and a
foe one column off a member's line is "Out of reach!" even when it is close.
The owner wants a Gameplay switch that lets a player keep 1985's way or play
fights the way Ultima V plays them: aim at any square in range, with walls and
the like in the way, for the party and the foes alike, for weapons and spells.
The owner expects the main effect to be that ranged weapons get stronger, and
wants testing to show that the difficulty stays about the same.

## Goals

- A new line on the Gameplay page: **Ranged: Ultima IV** (the default) or **Ranged: Ultima V**.
- **Ultima IV** plays exactly as today, in every way and every mode.
- **Ultima V** plays fights Ultima V's way, for both the party and the foes:
  - **Free aim:** any square in range, picked with a crosshair. Range is measured
    the way Ultima V measures it, as straight-line distance, so diagonals count.
  - **A clear line:** a missile needs a line to its target that nothing blocks.
  - **Misses scatter:** a missed shot lands on a nearby square and strikes whoever
    stands there, friend or foe.
  - **Melee on all 8 neighbours**, diagonals included, for both the party and the foes.
- The switch is available in every difficulty mode (Classic, Story, Modern),
  because it is the player's explicit choice.

## Non-goals and anti-goals

- No ammunition. Ultima IV has no arrows or quarrels, and Ultima V mode doesn't add any.
- No change to:
  - which foes shoot, what they shoot, or how often (1 turn in 4);
  - damage or Ultima IV's party hit roll.
- **Dispel** stays on the square beside the caster, chosen by direction (the
  owner: a big game change otherwise).
- A ship's cannons on the world map (Fire) are not fight targeting, so they don't change.
- **Anti-goal:** fights that are clearly easier or harder in Ultima V mode. Test
  against Ultima IV mode with the fight simulator, and report the change.

## What each kind of attack does in Ultima V mode

### Ranges: Ultima V's table (DATA.OVL D_1664), matched by name

Ultima V's 15 reaches anywhere on the 11 by 11 field.

| Ultima IV weapon | Range | Notes |
|---|---|---|
| Hands, Staff, Mace, Axe, Sword, Magic Sword, Mystic Sword | 1 | all 8 neighbours |
| Dagger | 3 | strikes from the hand at a neighbour; thrown and spent further out (Ultima V's HELD and THROWN) |
| Sling | 4 | |
| Flaming Oil | 4 | thrown at the chosen square, which replaces the 1-9 range dial; spent; sets the square alight as today |
| Halberd | 2 | strikes where it reaches, over whatever is between (Ultima V's REACH); a neighbour too |
| Bow | 7 | |
| Crossbow | 8 | |
| Magic Axe | 15 | flies back |
| Magic Bow | 15 | |
| Magic Wand | 15 | no Ultima V match: the owner's call, like the Magic Bow and Ultima V's spells |

Story and Modern's "last dagger or oil kept" keeps working: that member strikes at arm's length only, range 1.

### Spells

Magic Missile, Fireball, Iceball, Kill and Energy Field:
- aim with the crosshair, range 15, and need a clear line;
- never miss, as Ultima IV's spells already never miss and Ultima V's attack spells don't.

Energy Field lays its field on the chosen square, where the ground takes it.
Dispel, Sleep, Tremor, Jinx and the rest are unchanged.

### Foes that shoot: Ultima V's creature reach (D_159c), matched by name

| Reach | Foes |
|---|---|
| 9 | Lord British, Serpent, Daemon, Dragon, Reaper |
| 7 | Mage (the townsman and the creature), Squid |
| 5 | Seahorse, Troll, Gazer, Ettin |
| 3 | Python |
| 2 | Mimic |

The owner's calls, for foes with no Ultima V match:

| Foe | Reach | Like |
|---|---|---|
| Nixie | 5 | Ultima V's Spear |
| Liche | 7 | the Mage |
| Hydra | 9 | the Dragon |
| Cyclops | 5 | the Ettin |
| Lava Lizard | 5 | the Troll and Gazer |
| Balron | 9 | the Daemon and Shadow Lord |
| Giant Spider | 3 | the Python. In Ultima V the spider doesn't shoot, but Ultima IV's keeps its poison. |

**How a foe shoots:** it shoots when a party member is within its reach with a
clear line. It aims at that member's square.

**Whether it hits:** in Story, the member's armour can turn it, using the roll
Ultima IV already makes for a foe's blow (armourTurns). In Modern and Classic,
a shot that reaches a member always lands, as 1985's do. The owner decided this
on 2026-12-02, after the balance run. Ultima V rolls dexterity against
dexterity, but Ultima IV's foes have none, so this is the owner's call.
- A turned shot scatters.
- Poison and sleep keep Ultima IV's own chance to resist.

**Who it strikes:**
- On a hit, it strikes the target.
- On a miss, it strikes whoever is on the scattered square, a foe included.
- A shot that lands on no one leaves lava where it falls, as today.

**Foe melee** reaches all 8 neighbours.

### The party's hit roll

- Ultima IV's own (memberHits, by dexterity).
- A miss scatters, as in Ultima V.

## Controls (Ultima V mode)

- **A's Attack:**
  - one **Attack** line that opens a crosshair, in place of the four direction lines;
  - the crosshair starts on the snap target;
  - d-pad or arrows move it, A or Enter strikes, B backs out without spending the turn;
  - LB and RB jump between the foes in reach;
  - Modern's "Attack!" warning for an innocent foe shows when the crosshair rests on one.
- **Attack spells:** a crosshair the same way.
- **X (Snap attacks):** strikes the snap target at once: the nearest foe in reach
  with a clear line, the weaker of two as near, or the one struck last.
- **The crosshair mark:** Ultima V's target mark (draw.aim), which both looks already draw.
- **Keyboard (Letters input):** A then the crosshair.

## Auto combat

- Targets: the foes in reach with a clear line.
- Members step toward the nearest square they'd strike from, as today, but "in
  reach" now means Ultima V's reach, so they walk less.

## Approaches

1. **Ultima IV's own targeting module (chosen).**
   - A new module: straight-line squares, the clear-line check, reach by
     distance, the scatter, and the crosshair, built on Ultima IV's battle field
     and its blocking ground (unstruck).
   - Combat, spells, foes, snap and auto combat branch on the switch.
   - It keeps Ultima IV mode's code path untouched.
2. **Extract Ultima V's aim and flight code into shared code (rejected).**
   - Ultima V's is tied to its own game state, pixel-based flight paths and maps.
   - Pulling it apart is a large upstream change for no gain to Ultima V.
3. **Diagonals only (rejected).** The owner chose Ultima V's free aim instead.

## Shared code

- The Gameplay page and the settings type are shared with Ultima V.
- First step: a pull request to Ultima V that lets a game add its own Gameplay
  lines (a hook). Ultima V shows nothing new.
- Ultima IV keeps `ranged` in the same saved settings object, which saving already round-trips.
- Merging that pull request is the owner's call. Ultima IV's work brings it in once it's merged.

## Testing

- **Unit tests** for:
  - reach by distance;
  - the line and its blocking (walls, mountains, the secret-door square, the field's edge);
  - the scatter;
  - each weapon's range and its special cases;
  - spells;
  - foes' reach, aim, armour roll and diagonal melee;
  - snap and auto combat;
  - the crosshair keys;
  - the Gameplay line and its saving.
- **Ultima IV mode is unchanged:** the existing combat tests run as they are, with Ultima IV as the default.
- **Difficulty:** the fight simulator (tools/sim/u4fights.ts) gets a `ranged=` choice. Compare the two modes over:
  - every stage and creature;
  - Classic, Story and Modern;
  - many seeds.
  Compare win, lose and flee rates, hit points lost and members fallen. Report the change, and flag any matchup that moves much.
- **The pilot automated runner** plays in Ultima V mode as well.
- **Exploratory play** in the browser.

## Settled after the builder check (Ultima V's code, or the builder's call - marked)

1. **Distance** is Ultima V's `distance()` (src/game/combat.ts): the whole part of
   the square root of dx² + dy². So a diagonal neighbour is 1, (2,2) is 2, (3,1)
   is 3, and (4,4) is 5.
2. **A missile's line** is blocked only by ground, as Ultima V's clearShot checks
   only ground. Ultima IV's `unstruck` decides which ground blocks: mountains and
   walls do; water, fields and lava don't; the secret-door square only blocks
   with no one on it.
   - Creatures don't block the line. The missile lands on its target square, or
     on the scattered square, and strikes only whoever stands there (Ultima V's missileAt).
3. **A shot that scatters onto someone** strikes them with the shot's own blow:
   - **A member's miss:**
     - Onto a foe: the weapon's damage, and XP if it kills, as any blow.
     - Onto a member: the weapon's damage to them. No karma, no XP (builder's call: an accident).
   - **A foe's miss:**
     - Onto a member: that member is struck as if aimed at.
     - Onto a foe: a foe's blow's damage; a sleep shot puts it to sleep (builder's call).
4. **The armour roll applies to every foe shot in Story**, poison and sleep
   included. Poison and sleep then still roll Ultima IV's resist. In Modern and
   Classic there is no armour roll on a shot. The owner's call, after the
   balance run showed the roll made fights about 10% easier.
5. **A foe's turn:**
   - It rolls its 1-in-4 shot only when a member is in its reach with a clear line.
     Otherwise it moves or strikes in melee as today.
   - It aims at the nearest such member, as Ultima IV's `nearest` and Ultima V's `nearestFoe` do.
   - The Balron and Reaper's sleep over the whole party, and the Mimic's chest-or-mimic switch, don't change.
6. **Difficulty:** the simulator's numbers are reported to the owner with a
   proposal if a matchup moves much. Nothing is tuned without the owner (builder's call).
7. **The Ultima V pull request** (the Gameplay hook) is opened first.
   - Ultima IV's work is built and tested on top of that commit.
   - It goes to Ultima IV's main only after the owner merges the pull request and Ultima V is merged in.
8. **The dagger and the halberd:**
   - A thrown dagger is spent, hit or miss, as today. It rolls to hit like any missile.
   - The halberd strikes a target within 2 over whatever is between (Ultima V's
     REACH: no flight, no line needed), and rolls to hit as a blow.
9. **Energy Field and oil on an occupied or bad square:**
   - Energy Field keeps today's rule: laid only where the ground is walkable, "Failed" otherwise. Whoever stands there takes it as a field.
   - Oil strikes whoever is there if it hits, and the square catches fire, as today.

## Left to the builder

- Module and function names, and how the crosshair is drawn and stepped. Follow Ultima V's controls where they fit.
- Which nearby squares a miss may land on: Ultima V's nearSquare in spirit, any square around the target, never the shooter's.
