# Ultima IV: timed camp (Hole up) — design

Status: proposal, 2026-12-09; built since (ebe1d9ff and its follow-ups).

## Why

Ultima IV has no clock but its turn count, and several things wait on it: the hundred-turn timers (a camp's heal, a
shrine's weary mind, Hawkwind, a healer's blood), the moons that move and steer the moongates, mana coming back. In 1985
the only way to wait was to press Pass, up to a hundred times. Ultima V's camp asks how long; this brings that idea to
Ultima IV, in the terms Ultima IV has: what you are waiting *for*, not hours.

## Goals

- One Hole up that can rest, wait a little, wait a long while, or wait on a moongate, from a short list.
- Every count shown as relative ("in 37 turns"), never as an absolute turn number.
- No surprise costs: food and poison shown before you commit; a question where hunger would hurt.

## Non-goals

- Classic changes nothing: the 1985 one-turn camp, its one 1-in-8 ambush roll, "No effect." within a hundred.
- No watch or guard (Ultima V's): Ultima IV has no rules for one.
- No moongate destinations shown: reading the moons stays the player's.
- No plain Wait command outside camping (a later idea, if wanted).

## Rules (Story and Modern)

Hole up as today — on foot, in Britannia or a dungeon, out of a fight — then a list, "Camp", in the play area:

| Line | Waits | Shown when |
|------|-------|------------|
| Until Rested | to the next hundred turns (1–100) | always; grey, "Rested lately.", if a camp has healed this hundred — still to be chosen (a plain wait) |
| Short Wait | 20 turns | always |
| Long Wait | 100 turns (always takes in the heal) | always |
| Next Phase | to Felucca's next phase (20–24 turns) | the party on or beside an **open** gate; grey, "This gate closes first.", where the next change also moves the gate |
| Gate Opens | until this site's gate is fully open (up to ~450 turns) | the party on or beside a **closed** gate site it has **seen open** before |

Next Phase and Gate Opens never both show (a site is open or closed). Neither shows in a dungeon (the moons stand still
there).

- **The turns pass one by one, as Pass passes them:** food eaten, poison, sleepers waking, mana back, the wind, the
  moons (on the surface), spells running out, the turn count. The creatures on the map take no turns while the party
  camps; the ambush roll stands in for them.
- **The heal** comes the turn the count reaches a new hundred, as today's camp's ("Players Healed!"), mid-wait if so.
- **Ambush:** today's 1 in 8 when the camp begins, and one more roll for each further hundred the wait reaches. An
  ambush ends the wait there, the fight on the camp's field as today.
- **On the gate:** a party camped *on* a gate site that is open when a Next Phase or Gate Opens wait ends goes
  through, to where Felucca then points — as if it had stepped in. (Until Rested, Short and Long Wait leave it where it
  is.)
- **Seen open:** a gate site counts once an open or opening gate has been in view, or the party has come out of it. Kept
  with the save; older saves start with none.
- **B while waiting** wakes the party early, the turns so far spent; a heal already earned stays.
- **Pace:** about 20 ms a turn (a Long Wait about 2 seconds), the moons turning in the top border, the camp's field and
  sleepers in the view.

## The display

The list is about 20 characters wide, so each line's turns sit in a right-hand column; the note at the foot says what
the line under the bar comes to.

```
┌──────────────────┐
│ Until Rested   37│
│ Short Wait     20│
│ Long Wait     100│
│ Gate Opens    310│
└──────────────────┘
 Heals in 37 turns.
 Food: 300 → 297.
```

The note's lines, as they apply:

- `Heals in 37 turns.` — where the wait reaches a new hundred and a heal is still to come; else `Rested lately.`
- `Food: 300 → 275.` — the F: figure now and at the wait's end; `Food runs out in 212 turns.` where it would.
- `Poisoned: 2 a turn.` — someone poisoned.
- `This gate closes first.` — Next Phase where the next change moves the gate.

**Food confirmation (Modern only, where hunger hurts):** choosing a wait that runs the food out asks first:

```
┌──────────────────┐
│ Food runs out    │
│ in 212 turns.    │
│  No              │
│  Camp anyway     │
└──────────────────┘
```

The bar starts on No; B is No, back to the list. In Story, where hunger never hurts, there is no question; the note
says so.

## Approaches considered

1. **A dial of turns** (Ultima V's hours, 10–100). Flexible, but a number of turns means nothing to a player until
   they know the hundred-turn rule and the moons' pace.
2. **A list of goals** (chosen). Each line is a reason to wait; the counts come from the game, exact.
3. **Pass repeated** (a "Pass ×N"). Cheapest, but leaves the player to work out how many.

## Left to the builder

- The counts come from the game itself: the turns to the next hundred; Next Phase and Gate Opens by stepping a copy of
  the moons (moons.ts) until Felucca's phase changes, or the site's gate is fully open.
- Keyboard play gets the same list (arrows and Enter, or the lines' letters).
- Tests per line: shown or hidden, grey and its note, the turns counted, food and poison over the wait, the heal
  mid-wait, ambush rolls per hundred, the trip through the gate, B to wake, Classic untouched.
