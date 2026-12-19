# Ultima IV's actions and karma: what the controller shows, what it costs, what to flag

> **Superseded (2026-12-18):** the Story/Modern karma was reworked; see `docs/superpowers/specs/2026-12-18-u4-karma-rework-design.md`. Kept for the history of the design.

2026-11-29. A review of every action the player can take in the port, as the controller's menus offer them, for
karma: what each costs today, whether the player is told, where a label or mark would tell the truth (Ultima V's
port turned an owned thing's Get into "Steal" for this reason: Iolo's crops), and which first uses could be
achievement-style karma in the new model (`docs/superpowers/specs/2026-11-29-u4-modern-karma-design.md`). Analysis
only: nothing changed. Paths under `web/src/u4/game/`.

## What each action costs today

**Britannia, towns and castles** (play.ts `offers`): Board / Mount horse, X-it, Yell (on a horse), Enter, Open, Jimmy,
Klimb / Descend / Land balloon, Fire (aboard), Ready, Wear, Mix, Peer, Hole up, Pass and the looks (Ztats, Virtues,
Journal, Map) cost nothing. The ones that do:

| Action | Cost | Told? |
|---|---|---|
| Steal chest (a town's own chest; a fight's chest is "Get chest") | Honesty, Justice, Honor -1 | the label, every mode; Story asks before an Eighth |
| Attack! (anyone in a town, or a creature not evil) | Compassion -5, Justice -3, Honor -3; the town's guards and Lord British turn on the party; Modern: each kill more | the label, every mode; Story asks before an Eighth |
| Search, "You find" | Honor +5 (a gain) | no |
| Use: the skull away from the Abyss ("Skull!") / cast into it | every virtue -5 / +10 once | the label; Story asks |
| Talk | below | |
| Walking into an evil creature | attacks it (no cost) | - |

**Talk, shops, care**:

| Action | Cost | Told? |
|---|---|---|
| A humility question answered Yes | Humility -5 | **no** - a plain Yes |
| answered No | Humility +10 (Story, Modern: once per asker) | no |
| Give to a beggar | Compassion +2; the last gold Sacrifice +3 | no |
| Reagents: "You pay" dial set under the total | Honesty, Justice, Honor -4 each | **no** (Story asks only at an Eighth) |
| Reagents paid in full | Honesty, Justice, Honor +2 (Story, Modern: once a visit) | no |
| Healer's blood: Yes / No | Sacrifice +5 / -5 | "No!" (Story, Modern) |
| Hawkwind's farewell | Spirituality +3 | no |
| Lord British, the inn, the other shops | nothing | - |

**Dungeons** (dungeonPlay.ts): Search shows "Touch (orb)" (its cost in hit points told in Story and Modern), "Drink
(fountain)" (a foul one unwarned), "Search (altar)" (a stone, Honor +5 once); a dungeon's chests are never theft;
Ignite, Klimb, Descend, Use stones (the altars) cost nothing.

**Fights** (combat.ts): Flee! at the field's edge, the member unhurt and the foe evil, a wandering fight: Valor and
Sacrifice -2 (marked "Flee!" and told in Story and Modern); the last member leaving, the foe evil: "Battle is lost!",
Valor -2 (**not marked** when that member is hurt); Attack! on a foe not evil in a fight the party began (Modern only:
the kill costs); victory over evil Valor +1 (Classic a coin); all fled from an innocent foe, none harmed, Compassion
and Justice +2; a foe not evil flees +1; a member killed Sacrifice +1 (Classic).

**Shrines, the Abyss, moongates**: meditation Spirituality +3 a cycle, a wrong mantra -3; the moongates nothing.

## Top risks: what bites a player first

1. **Cast Open on a town's chest is theft, unlabelled** (checked: magic.ts `open` calls chest.ts `openChest`, which
   charges `townChest`). Get on the same chest says "Steal chest" and Story asks before an Eighth; the spell says
   neither. This is the Ultima V crops problem, here. **A bug to fix in Story and Modern** (the mark and Story's
   question), whatever karma model is used.
2. **The boast.** A humility question is a plain Yes / No, and Yes - the natural answer to "art thou proud?" or "art
   thou the most valiant?" - costs Humility -5 with nothing said.
3. **Paying short for reagents.** The dial below the total costs three virtues -4 each, silently.
4. **The last member walking off hurt**: "Battle is lost!" costs Valor -2 with no "Flee!" mark (the mark covers only
   the unhurt case).
5. **Attack! in a town** says it costs karma, not that every guard - and Lord British - will turn on the party.
6. **Inconsistencies**: a broadside (Fire) kills a creature that isn't evil at no cost, where a blow costs; a bump on a
   locked town door jimmies it and spends a key without asking (not karma, but unasked).

The marks ("Steal chest", "Attack!", "Skull!") show in every mode, Classic too - the code's comment calls them Ultima
V's port's ("what costs karma says so"), while the virtue audit's decision 5 says Story and Modern. To settle.

## Labels and marks to propose (Story and Modern; no new dialog - the port's own menu words)

**Superseded (2026-11-30).** The proposals below and the first uses after them were settled by the owner's
answers and built as `docs/superpowers/specs/2026-11-29-u4-modern-karma-design.md` says (plan
`docs/superpowers/plans/2026-11-30-u4-modern-karma.md`; the pilot in `docs/u4-karma-pilot.md`). Where this table and
the spec differ, the spec is what the game does. Kept as the review's record.

| Where | Proposal |
|---|---|
| Cast > Open on a town chest | "Open (steal chest)" or the spell line marked as Steal chest is; Story's Eighth question (risk 1) |
| Reagents' "You pay" dial | a "Short!" mark on any amount under the total |
| The last member off the field, hurt, the foe evil | the same "Flee!" mark and warning as the unhurt case |
| Attack! in a town | its note: the guards will turn on the party |
| Fire with an innocent in the line | "Fire!" (and, in the new model, the innocent's cost - a rule change for Story and Modern) |
| A humility question | **no mark** (it would give the test away); in the new model the boast is small (-2 in actions, the question left open for a humble answer later) and the reply's red tint says it after |
| A lie to a checkable question | no mark, the tint after (as the boast) |
| A bump that jimmies a locked door | ask, or say a key was spent (not karma) |

## First uses for the new model's once-only actions

Beside the catalog's round 2 (the owner's: first win with a companion dead, first raise, each reagent first mixed,
first poisoning; and the rest), the review finds hooks for:

| First | Virtue | Hook |
|---|---|---|
| a gem peered into | Spirituality | peer.ts `peer` |
| a moongate travelled (each of 8) | Spirituality | move.ts `moongate` |
| a ship boarded (taken from a pirate, or the first bought) | Valor | move.ts `board` |
| a torch lit in a dungeon | Valor | dungeon.ts `ignite` |
| a camp made (resting the party first) | Humility | camp.ts `holeUp` |
| a spell first cast (each) | Spirituality | magic.ts |
| an altar's stone placed in the Abyss | its virtue | (deeds already: the altars) |

Each keys on a flag in the new record (as `g.virtue`'s `alms` and `humble` do today).

## Owner's decisions (2026-11-29)

The spec's "Warnings and feedback" section has them: the test (would a player expect a karma change? then the tint
after; if not, a subtle mark before), no karma loss from any bump (a locked door no longer jimmied by a bump), "Short!"
on the reagents' dial in every mode, and the tint - not a mark - for Cast Open on a town chest, the boast, a lie and
the cannon.
