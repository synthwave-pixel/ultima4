# A follower who finds his way (short design)

## Intent

Jhelom's Nostro is walled in the passage that runs inside the town wall; freed (Dispel), he follows the party
(movement 0x80). 1985's follow step (U4_NPC.C C_51A7, `townsfolk.ts` `tryMove`) is one straight step toward the party,
across or down, and nothing else: he falls behind at the first corner and is stuck for good once the party leaves the
passage. The owner wants him to find his way (2026-11-27).

## Goals

- In Story and Modern, a follower **who has a conversation** (movement 0x80, a talk record) steps along a shortest way
  to a square beside the party, round corners and through secret doors, over ground he may stand on.
  - Today that is Nostro alone. The rule, not his slot, so a modder's follower gets it too (the owner's choice).
- Ties broken by keeping off the line's squares (where the line's members are drawn, `viewArt.ts` `figuresOf`): among
  the equally short ways, the one over the fewest of them. The goal still wins: where the only square beside the party
  is a line square, he takes it.
- The step itself is 1985's (C_4E94 `mayStep`): never onto a wall, another person or the party; slow ground may cost
  the turn.
- He stops beside the party, as now. His following ends as in 1985: leaving the place reloads it from its file (he is
  back in his corner), and a save made there resumes outside.

## Non-goals

- The 31 shopkeepers (0x80, no conversation): 1985's step, which keeps them behind their counters.
- The hostile (0xff): 1985's step and random tries.
- Any reward for leading him out, or a goal beyond the party.
- How the line is drawn round him (`figuresOf` is unchanged).

## Constraints

- Rules policy: a change to play, so Story and Modern only; Classic is 1985's step.
- Ultima IV's own code (`u4/game/townsfolk.ts`, `play.ts`); nothing shared changes, Ultima V is untouched.
- No 1985 text or art.

## Approaches

1. **(Chosen) A breadth-first way from the squares beside the party,** each turn, counting line squares along the way
   for ties. First planned round the place's other people; where they close every way, planned through them (they
   move), the step then waiting on whoever stands there. No way at all (walled in by fields): 1985's step.
2. **1985's step with a wall-following fallback.** Rejected: it still dead-ends in loops and side rooms.
3. **A\* toward the party's square.** Rejected: a 32-square place makes a full breadth-first pass trivially cheap, and
   it gives every square's distance for the tie-break at once.

## Left to the builder

- How the line's squares reach `moveTownsfolk` (the trail as it stands after the party's step, as many as the line
  draws; none where no line is drawn).
- How the remaining ties are picked (the game's dice).
- Tests: round a corner Story and Modern arrive where Classic sticks; a shopkeeper keeps 1985's step; the tie-break off
  a line square; the goal over a line square; others in the way gone round; walled in, unmoved; in play in Jhelom's
  passage by the pad alone.
