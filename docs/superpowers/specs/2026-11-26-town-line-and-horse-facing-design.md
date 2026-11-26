# The town line at four, and the horse facing its way (short design)

## Intent

Two things the owner noticed in the demo reel (2026-11-26), for both games:

- In a settlement the party walks in a line behind its leader (Ultima V `game/world.ts` `drawView`, `g.trail`;
  Ultima IV `u4/game/viewArt.ts` `figuresOf`, `play.ts` `trail`). With a full party it is too long: Ultima IV's is
  eight figures, Ultima V's six.
- The party on horseback should face the way it last went east or west. The rules already turn it (Ultima IV
  `u4/game/move.ts` HORSE_W/HORSE_E, Ultima V `game/outdoors.ts` `turnParty` 0x12/0x13), but in Remastered the
  rider does not visibly turn. In the reel's clip the rider faces east throughout.

## Goals

- **The line is at most four figures:** the leader and up to three followers.
  - Who walks: the living members who are not asleep, as these rules choose them:
    - The leader is the Avatar (member one) when he is alive and awake. Otherwise it is the first member who is,
      as now.
    - Poisoned members are chosen first, then the rest in party order, until four are chosen.
    - The chosen walk in party order behind the leader.
  - Worked example (Ultima IV, eight members):
    - Member 1 dead, member 6 poisoned: the line is 2, 3, 4, 6.
    - Member 6 cured: it becomes 2, 3, 4, 5.
    - All alive and member 6 poisoned: 1, 2, 3, 6.
  - Applies in every look the line is drawn in (Enhanced, any tile look). Retro draws no line, as now.
- **The mounted party faces its last east or west move:** north and south keep the facing.
  - In Remastered this is drawn as the rules already say. The rule itself is unchanged (1985's and 1988's).
  - The fix is in drawing: why Remastered's rider shows one facing is the builder's to find.

## Non-goals

- The party out in the world on foot (one figure), aboard, or in a fight.
- The period looks' horse tiles, which already turn as their machines drew them. Change them only if they are
  found wrong too, and then report it.

## Constraints

- Shared files change upstream first, in an Ultima V PR. Ultima V gets both fixes too: the owner's choice.
- Ultima IV's own line (`viewArt.ts`) changes in Ultima IV.
- Rules policy: this is drawing, not rules, so it applies in every mode (Story, Modern, Classic).
- Never ship Ultima IV's art or text.

## Approaches

1. **(Chosen) Cap and choose in each game's line code.** Fix the rider where Remastered draws it.
   - Ultima V: its partyFigures and line.
   - Ultima IV: its figuresOf.
   - Each game keeps its own line code, as now.
2. **One shared line chooser** both games call. Rejected: the two lines are built from different state (Ultima V's
   `s.members` statuses, Ultima IV's party record), so sharing it would add a seam for a few lines of choice.

## Left to the builder

- Where the rider loses its facing in Remastered, in either game, and the smallest fix.
- How the trail's length follows the cap. The trail may stay longer, as long as only four are drawn.
- Tests:
  - the chooser on the worked example;
  - a sleeping member skipped;
  - the leader when the Avatar is dead;
  - the rider's cell differing between west and east in Remastered, after an east move then a north move.
- Screenshots of both games: a full party in town, and the rider going west then east.
