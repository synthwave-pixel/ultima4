# The story's toned pictures: the gate, the cards and the table (short design)

## Intent

Remastered tones Ultima IV's story pictures (2026-11-26-u4-toned-scenes-design.md). The owner, playing them
(2026-11-27), wants three things changed:

- **The moongate:** the toned gate has lost its pop. Use the in-game tile's colours instead. Remastered's moongate is
  Ultima V's tile, a deep blue (#0106A7) glowing to cyan and white, which is the PC's own blue (#0000AA).
- **The cards:** keep their original colours, untoned.
- **The gypsy's table:** draw it in the vegetation's darker green (TONED's green, #3C7A32), and draw the abacus's
  shadow on it in grey (TONED's dark grey), so it doesn't vanish into the table (the owner's choice).

## Goals

- The gate's own pixels stay the PC's colours on the pages it stands on (story pages 3 and 4), and through its rising
  and sinking. The grass and stones around it are toned, as now.
- The cards' rectangles stay the PC's colours wherever cards are laid: the cards' pages, the beads after, and the
  farewell.
- On the ABACUS pictures in Remastered (story page 23, the cards' pages, the beads, the farewell, Choose thy virtue),
  the table's light green (EGA 10) is drawn as the dark green (EGA 2's tone), and the shadow's dark green (2) as the
  dark grey (8's tone).

## Non-goals

- The period looks: unchanged. The table's recolour applies only where Remastered tones.
- The card shimmer: it is the port's own (Ultima V's bowl fire, fx.stage, on the lit card), not 1985's. (Revised the
  same day: gone; the cards are in greys while none is lit, and the card not lit in greys after,
  instead - gypsyCards.ts chooseCard, storyPicture.ts greyCard.)
- The gate's glow: the story's gate is flat blue, and stays so.

## Constraints

- Ultima IV's own code only. Ultima V and the shared toning (`'scene'`) are unchanged.
- No 1985 picture or colour table shipped. The pictures are the player's, read at run time.

## Approach (chosen)

Each story picture is drawn twice (storyScreen.ts `show`): in the PC's colours, then its lit pixels as a toned scene
(litOver). A picture now carries its dress (storyPicture.ts, kept beside it):

- **keep:** a mask of pixels left out of the toned pass, so they show the PC's colours. It marks the gate's pixels as
  gateStep lays them in, and the cards' rectangles as placeCard lays them in.
- **table:** set on the ABACUS pictures. `show` recolours the toned pass's copy (10 to 2, 2 to 8) where Remastered
  tones.

The other approach, rejected: a new shared picture kind with per-colour overrides. It means an Ultima V change for
something only Ultima IV's pictures need.

## Tests

- The gate's mask, whole and part-risen. It marks only the gate's pixels (blue and grey), and nothing once it has sunk.
- Page 3's picture keeps the gate; page 23's is a table.
- Laid cards are kept.
- The table's recolour.
- `show`'s toned pass in Remastered recolours and keeps; in PC EGA it keeps but doesn't recolour.

## Revised (2026-11-27): the gate as the in-game tile

The owner, seeing the PC's flat blue, asked for the gate to match the in-game tile, glow and all. In Remastered the
story's gate is now drawn as the moongate's own tile (artTile 0x43, Ultima V's), grown to the gate's 24 by 24 place
(Effects.figureLarge, Ultima V's #74: see-through about it, within a clip), standing on the ground the gate stands on,
toned: the willow's picture with no gate, rising; what it leaves, sinking. Rising and sinking, the tile is cut at the
gate's foot, the ground's row. The gate is no longer kept out of the toned pass. The cards' margins (the table seen about
them) are the table's, dark green; only the cards' own pixels are kept.

