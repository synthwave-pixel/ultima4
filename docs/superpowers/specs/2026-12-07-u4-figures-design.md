# Ultima IV: figures, townsfolk and evil magic (Enhanced)

The owner's requests and answers, 2026-12-07. Everything here is for the
Enhanced (Remastered) look only: Retro keeps 1985's tiles and 1985's single
missile tile, and no rules change.

## Why

Several of Ultima IV's tiles have no real art of their own in Enhanced: four
trades borrow Ultima V's Avatar, and all townsmen wear Ultima V's merchant.
Towns look samey, there is no woman's figure, and an evil mage looks just like
a party mage. The goal is towns with visible variety, every trade recognisable,
and evil magic you can tell apart from the party's at a glance. All of it should
come mostly from the creator's tooling (the mirror's figures, skins, hair and
clothes), not a lot of new drawing.

## Decisions

### Small art fixes

1. **Missile (4D):** Ultima V's small ball, moved to the centre of its square.
2. **Sign tops and boards (60-79, 7A-7D):** the board's gold top line becomes a
   slightly lighter grey, on the plain board and every sign drawn on it.
3. **Nixie (84-85):** her skin goes back to 1985's teal, so she still reads as a
   mermaid but more alien.
4. **Cyclops (D8-DB):** redrawn a bit narrower: a distinct head with one eye in
   the middle, looking up and down as 1985's does, and a body a bit sturdier
   than 1985's.

### Six new mirror figures

Four trades and two women's figures, each four walking frames, drawn as
Ultima V's figures are (16x16 in the EGA's colours, in the new-art sheet), with
a hand-drawn region mask per frame (skin, hair, main clothes, trim) so the
mirror can recolour them:

- **Druid** (26-27), **tinker** (28-29), **paladin** (2A-2B), **ranger**
  (2C-2D): each with its own silhouette and prop (for example the druid robed
  with a staff, the tinker in an apron with a hammer, the paladin in plate with
  a shield, the ranger cloaked with a bow). They replace the borrowed Avatar on
  the map and in fights.
- **Gown** and **working dress**: two women's figures.

All six join the mirror's figure list, for the Avatar and the companions.

### Townsfolk dressed for variety

Each person in town gets a look from the creator, chosen once from their town
and their place in it, so it is the same on every visit:

- **The trades** (20-2F, 129 people): their trade's figure, with skin, hair and
  clothes varied.
- **Townsmen** (52/53): one who stands still behind a shop's counter (the one
  you trade with across it) keeps the merchant (Ultima V's grocer). Every other
  townsman takes the shepherd's figure (2E/2F's art), varied.
- **Women:** the conversations name 68 people "she". A woman of a trade keeps
  that trade's figure (a mage, then, has no beard); a woman townsman wears the
  gown or the working dress.
- Guards, jesters, beggars, children, minstrels and Lord British keep their own
  art.

### Shots by weapon

Drawn as Ultima V draws the same weapons, as new art of our own (Ultima V's
files are never read in Ultima IV): sling a stone; bow and crossbow an arrow,
pointing its way; dagger a spinning dagger; magic axe a spinning axe; flaming
oil fire sparks. The magic wand keeps its blue star. Creatures' shots stay as
they are, but for evil magic, below.

### Evil magic is red

- **Evil mage (E0-E3):** Ultima V's mage dressed by the creator in a black
  robe, a white beard and hair, and red trim, the glow on its staff red.
- **Liche (E4-E7):** the glow on its staff red too.
- **Daemon (F0-F3):** casts red too (the owner's, 2026-12-07).
- **Their spells in a fight:** the magic sphere they cast (4E) drawn red, so
  evil magic is red everywhere and the party's stays blue.

## Constraints

- The mirror's figure list, the region rules and masks, the dressing and the
  Appearance screen are shared files (`src/game`, `src/ui`). They change in
  Ultima V first, as a pull request the owner merges: the list and the masks
  made open to figures a game adds, Ultima V's own unchanged. Ultima IV's six
  figures, their art and masks live in `src/u4` and `tools/art`.
- New art is drawn by code in `tools/art/u4newTiles.ts`, as the rest of 8f's.
- Saves: a look that names a new figure must load in a copy without it (it
  falls back to the Fighter), and old saves load unchanged.

## Approaches

- **(Chosen) New figures in the mirror, townsfolk dressed by the creator.**
  Six new figures drawn once, every other look made by the creator's
  recolouring. More work than art alone, but players can wear them, and towns
  vary without drawing a figure per person.
- **New art for the four trades' tiles only.** Smaller, but companions could
  never look like their trade, and towns stay samey.
- **A woman's version of every figure.** The most variety, about twice the
  drawing of two women's figures.

## Settled after the builder check (my calls)

- **Which casters are red:** the evil mage (E0-E3), the liche (E4-E7) and
  the daemon (F0-F3). Their sphere is still tile 4E in the rules; Enhanced
  draws it red when one of them casts it. The party's wand, Lord British and
  the seahorse keep 4E's blue.
- **Shots:** a Remastered-only drawing of the shot in place of 4D, by the
  weapon. 4D and the rules are unchanged. A dagger or axe turns once a square.
  The magic axe flies back as the axe. An arrow points the way of its flight,
  to the nearest of eight. A plan of its own.
- **Townsfolk looks are not saved:** each comes from the town and the
  person's place in it every time, so a later change to the scheme may
  re-dress a town. That's only cosmetic.
- **Companions:** in Ultima IV the druid's, tinker's, paladin's and ranger's
  companions (Jaana, Julia, Dupre, Shamino) wear their trade's new figure by
  default. A look already chosen in the mirror and saved stays as saved.
- **Figure list:** the six are added after Ultima V's five. A look is saved by
  figure index, so a figure the copy doesn't have falls back to the Fighter.
- **Data:** "she" comes from the conversation's pronoun (talk.ts already
  reads it). The shopkeeper is the one the game already trades with across a
  counter (play.ts talkable), standing still.
- **Frames:** each new figure has four walking frames in the art sheet. The
  trades' map tiles show two of them, as the other figures do. The gown and the
  working dress have no map tile: they're only drawn for dressed people.
- **Order:** the small fixes ship first. The Ultima V change goes up as a pull
  request. The Ultima IV figure work is built and tested against it on a
  branch, and lands after the owner merges it.

## Left to the builder

- Each new figure's exact design, its colours as drawn, and its masks.
- How a townsperson's look is chosen from their town and place (any stable
  scheme), and the spread of skins, hair and clothes.
- The shape of the shared change in Ultima V, so long as Ultima V's mirror and
  figures are unchanged.
- The split into plans: the small fixes can ship first, without waiting for the
  Ultima V change.

## Open

- Whether the two women's figures (and the four trades) are offered to Ultima V's
  mirror too. Not part of this work unless the owner asks.
