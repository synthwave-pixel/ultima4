# Ranged: Ultima IV vs Ultima V, balance (2026-12-02)

## How it was measured

`tools/sim/u4fights.ts fights=60` ran the fight simulator over:
- 9 creatures: Rat, Orc, Skeleton, Troll, Ettin, Mage, Daemon, Dragon, Balron;
- 4 party stages: Start L1 alone, Early L3, Mid L5, Late L8;
- 3 rules: Story, Modern, Classic;
- both Ranged modes, on the same seeds.

That's 12,960 fights, all played by auto combat. None broke.

**Cost** of a matchup is the chance of losing plus the fraction of hit points a
won fight cost: 0 is free, 1 is always lost. Lower is easier.

## Overall: Ultima V mode is about 10% easier

| Rules | Cost, Ultima IV | Cost, Ultima V | Ultima V ÷ Ultima IV | Wins, Ultima IV | Wins, Ultima V |
|---|---|---|---|---|---|
| Story | 0.229 | 0.206 | 0.90 | 87.1% | 89.1% |
| Modern | 0.229 | 0.206 | 0.90 | 87.1% | 89.1% |
| Classic | 0.233 | 0.209 | 0.90 | 86.9% | 88.8% |

### By party stage

| Stage | Ultima IV | Ultima V | Ratio |
|---|---|---|---|
| Start (L1) | 0.667 | 0.632 | 0.95 |
| Early (L3) | 0.205 | 0.164 | 0.80 |
| Mid (L5) | 0.044 | 0.029 | 0.65 |
| Late (L8) | 0.005 | 0.002 | 0.30 |

The late stages' ratios look large, but there's almost nothing to lose there in either mode.

### By creature

| Creature | Ultima IV | Ultima V | Ratio |
|---|---|---|---|
| Rat | 0.044 | 0.039 | 0.89 |
| Orc | 0.110 | 0.113 | 1.02 |
| Skeleton | 0.059 | 0.053 | 0.89 |
| Troll | 0.223 | 0.191 | 0.86 |
| Ettin | 0.282 | 0.237 | 0.84 |
| Mage | 0.380 | 0.342 | 0.90 |
| Daemon | 0.291 | 0.264 | 0.91 |
| Dragon | 0.409 | 0.359 | 0.88 |
| Balron | 0.276 | 0.262 | 0.95 |

### Matchups that moved more than 25% and 0.05

Only one: the **Dragon against the Early (L3) party**, in every rules mode.

| Rules | Wins | Losses | Cost |
|---|---|---|---|
| Classic | 85% → 97% | 15% → 3% | 0.55 → 0.41 |
| Story and Modern | 92% → 100% | 8% → 0% | 0.51 → 0.38 |

## Why: the armour roll on foes' shots

The rerun without the armour turning foes' shots puts Ultima V mode at
Ultima IV's difficulty. It was run on Modern, Ultima V mode only, on the same seeds.

| Modern | Cost | Ultima V ÷ Ultima IV |
|---|---|---|
| Ultima IV | 0.229 | 1.00 |
| Ultima V, as built (armour may turn a foe's shot) | 0.206 | 0.90 |
| Ultima V, no armour roll on foe shots | 0.233 | 1.02 |

- **What the armour roll does:** Ultima IV's foes have no dexterity for
  Ultima V's hit roll, so the spec used the roll Ultima IV makes for a foe's
  blow, where the armour can turn it. That roll makes foes' shots weaker than
  1985's, where a shot that reaches a member always lands.
- **The party's side:** the party gains reach and diagonals, which cost foes
  about what their own exact aim gains them.

## Decided: the armour roll for Story alone (the owner's, 2026-12-02)

The armour turns a foe's shot in Story only. In Modern and Classic, a shot that
reaches a member lands. The full run again, as built (12,960 fights, none broken):

| Rules | Cost, Ultima IV | Cost, Ultima V | Ultima V ÷ Ultima IV | Wins, Ultima IV | Wins, Ultima V |
|---|---|---|---|---|---|
| Story | 0.229 | 0.206 | 0.90 | 87.1% | 89.1% |
| Modern | 0.229 | 0.233 | 1.02 | 87.1% | 87.0% |
| Classic | 0.233 | 0.237 | 1.02 | 86.9% | 86.8% |

The only matchup that still moves more than 25% and 0.05 is Story's Dragon
against the Early (L3) party. Its cost goes from 0.51 to 0.38, and its wins from
92% to 100%. That is Story's ease, as chosen.
