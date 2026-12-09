# Fewer "which member?" questions (Ultima IV)

Approved by the owner 2026-12-09 ("Fix all three"), after a play-test: a companion joined, and the A menu's Get chest
began asking who opens it. Ultima V's port asks only where the answer could change something (bumpAct.ts picks by the
job; input.ts whoActs takes the only one able); Ultima IV's asked whenever the party was more than one.

## What changes (every rule set: no rule changes, only questions skipped)

1. **Chests from the A menu** (Get chest, Steal chest, in towns, outdoors and below): no question - the most
   dexterous member able opens it (chest.ts deftest, already the question's starting place, since dexterity evades the
   trap), and the log names them. The keyboard's G keeps 1985's "Who opens?".
2. **One possible answer, no question** (Ultima V's whoActs): the member taken without asking where they alone could
   be -
   - a chest's opener, by the A menu or G: the only one awake and unpoisoned-or-poisoned (status G or P);
   - Cast's caster, out of a fight: the only one awake with a spell they could cast now;
   - a spell's member (Cure, Awaken, Resurrect, Heal): the only one it could help.
     B at the spells, the caster taken so, leaves the command, as for a party of one.
3. **The healer's "Who is in need?"**: the bar starts on the member the treatment chosen is for (Cure: the first
   poisoned; Heal: the most hurt by share of hit points; Resurrect: the first dead); where exactly one is, no question,
   their name echoed as a choice would be.

## Not changed

Fountains and orbs (who drinks and who touches is the point), Ready and Wear, Ztats, New order, a caster where two or
more could cast, and fights (the turn's member acts). No setting: nothing a player would answer differently is skipped.

## Approaches considered

- A setting ("Ask who acts: Always / When it matters"): rejected - Ultima V has none, and the skipped questions have one
  sensible answer.
- Ultima V's bump to act for chests (walk into it): Ultima IV's chests are stood on, not walked into; the A menu's
  offer is its counterpart, so the A menu takes the role.
